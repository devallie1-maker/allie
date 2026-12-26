import express from 'express';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import { isDbConnected } from '../config/db.js';
import { getSupabaseAdmin } from '../config/supabase.js';
import { isSupabaseDbReady, mapOrderFromDb, mapProductFromDb } from '../config/supabaseDb.js';
import { readLocalDb, writeLocalDb } from '../data/store.js';
import { optionalAuth, requireAuth, requireSuperAdmin } from '../middleware/auth.js';
import { syncOrderToUserProfile } from '../utils/profileSync.js';

const router = express.Router();

function getFamGatewayConfig() {
  const apiKey = (process.env.FAMGATEWAY_API_KEY || '').trim();
  const baseUrl = (process.env.FAMGATEWAY_BASE_URL || 'https://famgateway.in').replace(/\/+$/, '');
  if (!apiKey || apiKey.includes('your-')) return null;
  return { apiKey, baseUrl };
}

function extractFamGatewayState(raw) {
  const data = raw?.data || raw?.result || raw || {};
  const statusStr = String(
    data?.status ?? data?.payment_status ?? data?.txn_status ?? data?.order_status ?? ''
  )
    .trim()
    .toLowerCase();
  const hasStatusField = Boolean(
    statusStr ||
      data?.is_paid !== undefined ||
      data?.paid !== undefined ||
      raw?.is_paid !== undefined
  );
  const isPaid = Boolean(
    data?.is_paid === true ||
      data?.is_paid === 1 ||
      data?.is_paid === '1' ||
      String(data?.is_paid || '').toLowerCase() === 'true' ||
      data?.paid === true ||
      data?.paid === 1 ||
      raw?.is_paid === true ||
      ['success', 'paid', 'completed', 'settled', 'captured', 'approved', 'true'].includes(
        statusStr
      )
  );
  const utr = String(
    data?.utr || data?.utr_number || data?.transaction_id || data?.txn_id || data?.rrn || ''
  ).trim();
  const paidAmount = data?.amount ?? data?.payable_amount ?? data?.paid_amount ?? null;
  return { hasStatusField, isPaid, utr, paidAmount, status: statusStr || 'pending', raw };
}

async function verifyFamGatewayOrder(fgOrderId) {
  const fg = getFamGatewayConfig();
  if (!fg) throw new Error('UPI payment gateway is not configured on the server.');

  const fetchWithTimeout = async (url, options = {}, ms = 7000) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);
    try {
      const resp = await fetch(url, { ...options, signal: controller.signal });
      const raw = await resp.json().catch(() => ({}));
      return { ok: resp.ok, parsed: extractFamGatewayState(raw) };
    } finally {
      clearTimeout(timer);
    }
  };

  const attempts = [
    fetchWithTimeout(
      `${fg.baseUrl}/api/verify-order.php?api_key=${encodeURIComponent(fg.apiKey)}&order_id=${encodeURIComponent(fgOrderId)}`,
      {
        method: 'GET',
        headers: { 'X-Api-Key': fg.apiKey, Authorization: `Bearer ${fg.apiKey}` },
      }
    ),
    fetchWithTimeout(`${fg.baseUrl}/api/verify-order.php`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Api-Key': fg.apiKey,
      },
      body: JSON.stringify({ api_key: fg.apiKey, order_id: fgOrderId }),
    }),
    fetchWithTimeout(
      `${fg.baseUrl}/api/checkout-status.php?order_id=${encodeURIComponent(fgOrderId)}`,
      { method: 'GET' }
    ),
    fetchWithTimeout(`${fg.baseUrl}/api/check-order-status`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Api-Key': fg.apiKey,
        Authorization: `Bearer ${fg.apiKey}`,
      },
      body: JSON.stringify({ api_key: fg.apiKey, order_id: fgOrderId }),
    }),
  ];

  const settled = await Promise.allSettled(attempts);
  let lastParsed = { isPaid: false, utr: '', paidAmount: null, status: 'pending', raw: {} };

  for (const res of settled) {
    if (res.status !== 'fulfilled') continue;
    const { ok, parsed } = res.value;
    if (parsed.isPaid) return parsed;
    if (ok && parsed.hasStatusField) lastParsed = parsed;
  }

  return lastParsed;
}

async function findOrderByNumberOrGatewayId(identifier) {
  const key = String(identifier || '').trim();
  if (!key) return null;
  if (isSupabaseDbReady()) {
    const sb = getSupabaseAdmin();
    const { data } = await sb
      .from('allie_orders')
      .select('*')
      .or(`order_number.eq.${key},gateway_order_id.eq.${key}`)
      .limit(1)
      .maybeSingle();
    return mapOrderFromDb(data);
  }
  if (isDbConnected()) {
    return await Order.findOne({ $or: [{ orderNumber: key }, { gatewayOrderId: key }] });
  }
  const db = readLocalDb();
  return (db.orders || []).find((o) => o.orderNumber === key || o.gatewayOrderId === key) || null;
}

async function markOrderPaidInDb(orderKey, paymentId, verifiedGatewayOrderId, verifiedAmountPaise) {
  const assertOrderMatchesGateway = (orderTotal, gatewayOrderId) => {
    if (gatewayOrderId && verifiedGatewayOrderId && gatewayOrderId !== verifiedGatewayOrderId) {
      throw new Error('Gateway order ID mismatch.');
    }
    const expectedPaise = Math.round(Number(orderTotal) * 100);
    // Allow small P2P dynamic UPI decimal variance (up to +/- ₹5)
    if (verifiedAmountPaise != null && Math.abs(verifiedAmountPaise - expectedPaise) > 500) {
      throw new Error('Gateway payment amount mismatch.');
    }
  };

  const nowIso = new Date().toISOString();

  if (isSupabaseDbReady()) {
    const sb = getSupabaseAdmin();
    const { data: existing } = await sb
      .from('allie_orders')
      .select('*')
      .or(`order_number.eq.${orderKey},gateway_order_id.eq.${orderKey}`)
      .limit(1)
      .maybeSingle();
    if (!existing) return null;
    assertOrderMatchesGateway(existing.total, existing.gateway_order_id);

    const wasPaid = existing.payment_status === 'paid';
    const nextStatus = existing.order_status === 'pending' ? 'processing' : existing.order_status;
    const nextHistory = [
      ...(existing.status_history || []),
      {
        status: nextStatus,
        note: `Payment verified (${paymentId}). Queued for processing.`,
        updatedAt: nowIso,
        updatedBy: 'upi-gateway',
      },
    ];

    const { data: updated, error } = await sb
      .from('allie_orders')
      .update({
        payment_status: 'paid',
        payment_id: paymentId,
        order_status: nextStatus,
        status_history: nextHistory,
        updated_at: nowIso,
      })
      .eq('id', existing.id)
      .select('*')
      .single();
    if (error) throw new Error(error.message);

    if (!wasPaid) {
      await decrementProductStock(existing.items);
    }

    await syncOrderToUserProfile({
      userId: existing.user_id,
      customerEmail: existing.customer_email,
      saveToProfile: false,
    });

    return mapOrderFromDb(updated);
  }

  if (isDbConnected()) {
    const existing = await Order.findOne({
      $or: [{ orderNumber: orderKey }, { gatewayOrderId: orderKey }],
    });
    if (!existing) return null;
    assertOrderMatchesGateway(existing.total, existing.gatewayOrderId);

    const wasPaid = existing.paymentStatus === 'paid';
    existing.paymentStatus = 'paid';
    existing.paymentId = paymentId;
    if (existing.orderStatus === 'pending') existing.orderStatus = 'processing';
    existing.statusHistory = [
      ...(existing.statusHistory || []),
      {
        status: existing.orderStatus,
        note: `Payment verified (${paymentId}). Queued for processing.`,
        updatedAt: nowIso,
        updatedBy: 'upi-gateway',
      },
    ];
    await existing.save();

    if (!wasPaid) {
      await decrementProductStock(existing.items);
    }

    await syncOrderToUserProfile({
      userId: existing.userId,
      customerEmail: existing.customerEmail,
      saveToProfile: false,
    });

    return existing;
  }

  const db = readLocalDb();
  const idx = (db.orders || []).findIndex(
    (o) => o.orderNumber === orderKey || o.gatewayOrderId === orderKey
  );
  if (idx === -1) return null;
  assertOrderMatchesGateway(db.orders[idx].total, db.orders[idx].gatewayOrderId);

  const wasPaid = db.orders[idx].paymentStatus === 'paid';
  const nextStatus =
    db.orders[idx].orderStatus === 'pending' ? 'processing' : db.orders[idx].orderStatus;
  db.orders[idx].paymentStatus = 'paid';
  db.orders[idx].paymentId = paymentId;
  db.orders[idx].orderStatus = nextStatus;
  db.orders[idx].statusHistory = [
    ...(db.orders[idx].statusHistory || []),
    {
      status: nextStatus,
      note: `Payment verified (${paymentId}). Queued for processing.`,
      updatedAt: nowIso,
      updatedBy: 'famgateway',
    },
  ];
  writeLocalDb(db);

  if (!wasPaid) {
    await decrementProductStock(db.orders[idx].items);
  }

  await syncOrderToUserProfile({
    userId: db.orders[idx].userId,
    customerEmail: db.orders[idx].customerEmail,
    saveToProfile: false,
  });

  return db.orders[idx];
}

async function restoreProductStock(items = []) {
  if (!items.length) return;

  if (isSupabaseDbReady()) {
    const sb = getSupabaseAdmin();
    for (const item of items) {
      const qty = Math.max(1, Number(item.quantity || 1));
      const { data: prod } = await sb
        .from('allie_products')
        .select('id, stock')
        .or(`id.eq.${item.productId},name.eq.${item.name}`)
        .limit(1)
        .maybeSingle();
      if (prod) {
        await sb
          .from('allie_products')
          .update({ stock: Number(prod.stock || 0) + qty })
          .eq('id', prod.id);
      }
    }
    return;
  }

  if (isDbConnected()) {
    for (const item of items) {
      const qty = Math.max(1, Number(item.quantity || 1));
      if (item.productId && String(item.productId).match(/^[0-9a-fA-F]{24}$/)) {
        const prod = await Product.findById(item.productId);
        if (prod) {
          prod.stock = Number(prod.stock || 0) + qty;
          await prod.save();
        }
      }
    }
    return;
  }

  const db = readLocalDb();
  let changed = false;
  for (const item of items) {
    const qty = Math.max(1, Number(item.quantity || 1));
    const idx = (db.products || []).findIndex(
      (p) => p._id === item.productId || p.name === item.name
    );
    if (idx !== -1) {
      db.products[idx].stock = Number(db.products[idx].stock || 0) + qty;
      changed = true;
    }
  }
  if (changed) writeLocalDb(db);
}

async function decrementProductStock(items = []) {
  if (!items.length) return;

  if (isSupabaseDbReady()) {
    const sb = getSupabaseAdmin();
    for (const item of items) {
      const qty = Math.max(1, Number(item.quantity || 1));
      const { data: prod } = await sb
        .from('allie_products')
        .select('id, stock')
        .or(`id.eq.${item.productId},name.eq.${item.name}`)
        .limit(1)
        .maybeSingle();
      if (prod) {
        await sb
          .from('allie_products')
          .update({ stock: Math.max(0, Number(prod.stock || 0) - qty) })
          .eq('id', prod.id);
      }
    }
    return;
  }

  if (isDbConnected()) {
    for (const item of items) {
      const qty = Math.max(1, Number(item.quantity || 1));
      if (item.productId && String(item.productId).match(/^[0-9a-fA-F]{24}$/)) {
        const prod = await Product.findById(item.productId);
        if (prod) {
          prod.stock = Math.max(0, Number(prod.stock || 0) - qty);
          await prod.save();
        }
      }
    }
    return;
  }

  const db = readLocalDb();
  let changed = false;
  for (const item of items) {
    const qty = Math.max(1, Number(item.quantity || 1));
    const idx = (db.products || []).findIndex(
      (p) => p._id === item.productId || p.name === item.name
    );
    if (idx !== -1) {
      db.products[idx].stock = Math.max(0, Number(db.products[idx].stock || 0) - qty);
      changed = true;
    }
  }
  if (changed) writeLocalDb(db);
}

async function resolveVerifiedOrderItems(rawItems = []) {
  const verifiedItems = [];

  for (const item of rawItems) {
    const qty = Number(item.quantity || 1);
    if (!Number.isInteger(qty) || qty < 1 || qty > 20) {
      throw new Error('Invalid item quantity.');
    }

    let prod = null;
    const pid = String(item.productId || '').trim();

    if (isSupabaseDbReady()) {
      const sb = getSupabaseAdmin();
      if (pid) {
        const { data } = await sb.from('allie_products').select('*').eq('id', pid).maybeSingle();
        if (data) prod = mapProductFromDb(data);
      }
      if (!prod && item.name) {
        const { data } = await sb
          .from('allie_products')
          .select('*')
          .eq('name', String(item.name))
          .maybeSingle();
        if (data) prod = mapProductFromDb(data);
      }
    } else if (isDbConnected()) {
      if (pid && pid.match(/^[0-9a-fA-F]{24}$/)) {
        prod = await Product.findById(pid);
      }
      if (!prod && item.name) {
        prod = await Product.findOne({ name: String(item.name) });
      }
    } else {
      const db = readLocalDb();
      prod = (db.products || []).find(
        (p) => (pid && p._id === pid) || (item.name && p.name === item.name)
      );
    }

    if (!prod || prod.active === false) {
      throw new Error(`Product "${item.name || pid}" is unavailable.`);
    }
    if (Number(prod.stock || 0) < qty) {
      throw new Error(`Insufficient stock for "${prod.name}".`);
    }

    verifiedItems.push({
      productId: String(prod._id),
      name: prod.name,
      price: Number(prod.price),
      size: String(item.size || prod.sizes?.[0] || 'UK 8').slice(0, 32),
      quantity: qty,
      image: prod.image || '',
    });
  }

  return verifiedItems;
}

// POST /api/orders - Create order, initiate payment gateway & connect to user profile
router.post('/', optionalAuth, async (req, res) => {
  try {
    const {
      customerName,
      customerEmail,
      customerPhone,
      shippingAddress,
      items,
      paymentMethod = 'famgateway',
      saveToProfile = true,
    } = req.body;

    if (!items || !items.length) {
      return res.status(400).json({ error: 'Cart is empty.' });
    }
    if (!customerName || !customerEmail || !shippingAddress?.line1) {
      return res.status(400).json({ error: 'Customer and shipping details are required.' });
    }

    if (paymentMethod !== 'famgateway') {
      return res.status(400).json({ error: 'Only UPI checkout is enabled right now.' });
    }

    let verifiedItems;
    try {
      verifiedItems = await resolveVerifiedOrderItems(items);
    } catch (itemErr) {
      return res.status(400).json({ error: itemErr.message });
    }

    const normalizedEmail = String(customerEmail).trim().toLowerCase();
    const subtotal = verifiedItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
    const shippingFee = 0;
    const total = subtotal;
    const orderNumber = `ALLIE-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

    const amountPaise = Math.round(total * 100);
    if (amountPaise < 100) {
      return res.status(400).json({ error: 'Order amount must be at least ₹1 (100 paise).' });
    }

    const fg = getFamGatewayConfig();
    if (!fg) {
      return res.status(503).json({
        error:
          'UPI payment gateway is not configured on the server. Add your gateway API key to enable live checkout.',
        code: 'GATEWAY_NOT_CONFIGURED',
      });
    }

    const forwardedProto = req.headers['x-forwarded-proto'] || req.protocol || 'https';
    const forwardedHost = req.headers['x-forwarded-host'] || req.get('host');
    const requestOrigin = forwardedHost ? `${forwardedProto}://${forwardedHost}` : '';
    const clientBase = (
      (process.env.CLIENT_URL && !process.env.CLIENT_URL.includes('localhost')
        ? process.env.CLIENT_URL
        : requestOrigin) ||
      process.env.CLIENT_URL ||
      'http://localhost:5173'
    ).replace(/\/+$/, '');
    const fgController = new AbortController();
    const fgTimeout = setTimeout(() => fgController.abort(), 12000);
    let fgResp;
    try {
      fgResp = await fetch(`${fg.baseUrl}/api/create-order`, {
        method: 'POST',
        signal: fgController.signal,
        headers: {
          'Content-Type': 'application/json',
          'X-Api-Key': fg.apiKey,
        },
        body: JSON.stringify({
          api_key: fg.apiKey,
          order_id: orderNumber,
          amount: Number(total).toFixed(2),
          customer_name: String(customerName).trim(),
          customer_email: normalizedEmail,
          customer_phone: String(customerPhone || '').trim() || '9999999999',
          note: `ALLIE Order ${orderNumber}`,
          redirect_url: `${clientBase}/checkout?order=${orderNumber}&gateway=famgateway`,
          webhook_url: `${clientBase}/api/orders/famgateway-webhook`,
        }),
      });
    } catch (fetchErr) {
      if (fetchErr?.name === 'AbortError') {
        return res.status(504).json({
          error: 'Payment gateway timed out while creating UPI QR. Please try again.',
        });
      }
      throw fetchErr;
    } finally {
      clearTimeout(fgTimeout);
    }

    const fgRaw = await fgResp.json().catch(() => ({}));
    const fgData = fgRaw?.data || fgRaw;
    if (!fgResp.ok || fgRaw?.success === false || fgRaw?.status === false) {
      return res.status(fgResp.status === 401 ? 401 : 502).json({
        error:
          fgRaw?.message ||
          fgRaw?.error ||
          fgData?.message ||
          'Failed to create UPI payment order.',
      });
    }

    const gatewayOrderId = String(fgData?.order_id || orderNumber);
    const checkoutUrl = fgData?.checkout_url || fgData?.payment_url || '';
    const qrUrl = fgData?.qr_url || fgData?.qr_code || '';
    const upiIntent = fgData?.upi_intent || fgData?.intent || '';
    const upiId = fgData?.upi_id || '';
    const payableAmount = Number(fgData?.payable_amount || total);
    const gatewayMode = 'famgateway';

    let resolvedUserId = req.user?._id ? String(req.user._id) : null;
    if (!resolvedUserId) {
      if (isSupabaseDbReady()) {
        const sb = getSupabaseAdmin();
        const { data: uRow } = await sb
          .from('allie_users')
          .select('id')
          .eq('email', normalizedEmail)
          .maybeSingle();
        if (uRow) resolvedUserId = uRow.id;
      } else if (isDbConnected()) {
        const existingUser = await User.findOne({ email: normalizedEmail }).select('_id');
        if (existingUser) resolvedUserId = String(existingUser._id);
      } else {
        const db = readLocalDb();
        const existingUser = (db.users || []).find(
          (u) => u.email.toLowerCase() === normalizedEmail
        );
        if (existingUser) resolvedUserId = existingUser._id;
      }
    }

    const nowIso = new Date().toISOString();
    const orderPayload = {
      orderNumber,
      userId: resolvedUserId,
      customerEmail: normalizedEmail,
      customerName: String(customerName).trim(),
      customerPhone: String(customerPhone || '').trim(),
      shippingAddress: {
        line1: String(shippingAddress.line1 || '').trim(),
        city: String(shippingAddress.city || '').trim(),
        state: String(shippingAddress.state || '').trim(),
        postalCode: String(shippingAddress.postalCode || '').trim(),
        country: String(shippingAddress.country || 'India').trim() || 'India',
      },
      items: verifiedItems,
      subtotal,
      shippingFee,
      total,
      currency: 'INR',
      paymentMethod: gatewayMode,
      paymentStatus: 'pending',
      gatewayOrderId,
      orderStatus: 'pending',
      trackingCode: '',
      adminNotes: '',
      statusHistory: [
        {
          status: 'pending',
          note: 'Order created and awaiting payment verification.',
          updatedAt: nowIso,
          updatedBy: req.user?.email || normalizedEmail,
        },
      ],
    };

    let savedOrder;
    if (isSupabaseDbReady()) {
      const sb = getSupabaseAdmin();
      const { data: inserted, error } = await sb
        .from('allie_orders')
        .insert({
          id: `ord-${Date.now()}`,
          order_number: orderPayload.orderNumber,
          user_id: orderPayload.userId,
          customer_email: orderPayload.customerEmail,
          customer_name: orderPayload.customerName,
          customer_phone: orderPayload.customerPhone,
          shipping_address: orderPayload.shippingAddress,
          items: orderPayload.items,
          subtotal: orderPayload.subtotal,
          shipping_fee: orderPayload.shippingFee,
          total: orderPayload.total,
          currency: orderPayload.currency,
          payment_method: orderPayload.paymentMethod,
          payment_status: orderPayload.paymentStatus,
          gateway_order_id: orderPayload.gatewayOrderId,
          order_status: orderPayload.orderStatus,
          tracking_code: orderPayload.trackingCode,
          admin_notes: orderPayload.adminNotes,
          status_history: orderPayload.statusHistory,
          created_at: nowIso,
        })
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      savedOrder = mapOrderFromDb(inserted);
    } else if (isDbConnected()) {
      savedOrder = await Order.create(orderPayload);
    } else {
      const db = readLocalDb();
      savedOrder = {
        _id: `ord-${Date.now()}`,
        ...orderPayload,
        createdAt: nowIso,
      };
      db.orders.unshift(savedOrder);
      writeLocalDb(db);
    }

    await syncOrderToUserProfile({
      userId: resolvedUserId,
      customerEmail: normalizedEmail,
      customerName: orderPayload.customerName,
      customerPhone: orderPayload.customerPhone,
      shippingAddress: orderPayload.shippingAddress,
      saveToProfile: Boolean(saveToProfile && req.user),
    });

    res.status(201).json({
      order: savedOrder,
      gateway: {
        mode: gatewayMode,
        gatewayOrderId,
        amount: amountPaise,
        payableAmount,
        currency: 'INR',
        checkoutUrl,
        qrUrl,
        upiIntent,
        upiId,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/orders/verify-payment - Auto-verify FamGateway UPI payment status
router.post('/verify-payment', async (req, res) => {
  try {
    const { orderNumber, gatewayOrderId } = req.body || {};
    if (!orderNumber) {
      return res.status(400).json({ error: 'orderNumber is required.' });
    }

    // If webhook already confirmed the order, return immediately
    const existingOrder = await findOrderByNumberOrGatewayId(orderNumber);
    if (existingOrder && existingOrder.paymentStatus === 'paid') {
      return res.json({ verified: true, order: existingOrder });
    }

    const lookupId = String(gatewayOrderId || existingOrder?.gatewayOrderId || orderNumber);
    const fgCheck = await verifyFamGatewayOrder(lookupId);

    if (!fgCheck.isPaid) {
      return res.json({
        verified: false,
        pending: true,
        status: fgCheck.status,
      });
    }

    const paymentId = fgCheck.utr || lookupId;
    const verifiedAmountPaise =
      fgCheck.paidAmount != null ? Math.round(Number(fgCheck.paidAmount) * 100) : null;

    const updated = await markOrderPaidInDb(
      orderNumber,
      paymentId,
      lookupId,
      verifiedAmountPaise
    );
    if (!updated) return res.status(404).json({ error: 'Order not found' });

    return res.json({ verified: true, order: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/orders/famgateway-webhook - Server-to-server webhook from FamGateway
router.post('/famgateway-webhook', async (req, res) => {
  try {
    const body = req.body || {};
    const fgOrderId = String(body.order_id || body.orderNumber || '').trim();
    if (!fgOrderId) return res.status(400).json({ error: 'order_id required' });

    const fgCheck = await verifyFamGatewayOrder(fgOrderId);
    if (!fgCheck.isPaid) {
      return res.status(202).json({ received: true, paid: false });
    }

    const paymentId = fgCheck.utr || fgOrderId;
    const verifiedAmountPaise =
      fgCheck.paidAmount != null ? Math.round(Number(fgCheck.paidAmount) * 100) : null;

    const updated = await markOrderPaidInDb(
      fgOrderId,
      paymentId,
      fgOrderId,
      verifiedAmountPaise
    );
    res.json({ received: true, paid: Boolean(updated), orderNumber: updated?.orderNumber || fgOrderId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/orders/my - Authenticated user's orders
router.get('/my', requireAuth, async (req, res) => {
  try {
    if (isSupabaseDbReady()) {
      const sb = getSupabaseAdmin();
      const email = req.user.email.toLowerCase();
      const { data: rows } = await sb
        .from('allie_orders')
        .select('*')
        .or(`user_id.eq.${req.user._id},customer_email.eq.${email}`)
        .order('created_at', { ascending: false });
      return res.json((rows || []).map(mapOrderFromDb));
    }

    if (isDbConnected()) {
      const orders = await Order.find({
        $or: [{ userId: String(req.user._id) }, { customerEmail: req.user.email.toLowerCase() }],
      }).sort({ createdAt: -1 });
      return res.json(orders);
    }

    const db = readLocalDb();
    const orders = (db.orders || [])
      .filter(
        (o) =>
          o.userId === req.user._id ||
          (o.customerEmail || '').toLowerCase() === req.user.email.toLowerCase()
      )
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    res.json(orders);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/orders - All orders (Super Admin)
router.get('/', requireSuperAdmin, async (req, res) => {
  try {
    const { status, search } = req.query;

    if (isSupabaseDbReady()) {
      const sb = getSupabaseAdmin();
      let query = sb.from('allie_orders').select('*').order('created_at', { ascending: false });
      if (status && status !== 'all') query = query.eq('order_status', status);
      const { data: rows, error } = await query;
      if (error) throw new Error(error.message);
      let list = (rows || []).map(mapOrderFromDb);
      if (search) {
        const q = String(search).toLowerCase();
        list = list.filter(
          (o) =>
            (o.orderNumber || '').toLowerCase().includes(q) ||
            (o.customerName || '').toLowerCase().includes(q) ||
            (o.customerEmail || '').toLowerCase().includes(q)
        );
      }
      return res.json(list);
    }

    if (isDbConnected()) {
      const filter = {};
      if (status && status !== 'all') filter.orderStatus = status;
      if (search) {
        filter.$or = [
          { orderNumber: { $regex: search, $options: 'i' } },
          { customerName: { $regex: search, $options: 'i' } },
          { customerEmail: { $regex: search, $options: 'i' } },
        ];
      }
      const orders = await Order.find(filter).sort({ createdAt: -1 });
      return res.json(orders);
    }

    const db = readLocalDb();
    let list = [...(db.orders || [])].sort(
      (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
    );
    if (status && status !== 'all') list = list.filter((o) => o.orderStatus === status);
    if (search) {
      const q = String(search).toLowerCase();
      list = list.filter(
        (o) =>
          (o.orderNumber || '').toLowerCase().includes(q) ||
          (o.customerName || '').toLowerCase().includes(q) ||
          (o.customerEmail || '').toLowerCase().includes(q)
      );
    }
    res.json(list);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/orders/:id - Update order status/payment/tracking/notes (Super Admin)
router.patch('/:id', requireSuperAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { orderStatus, paymentStatus, trackingCode, adminNotes } = req.body;
    const nowIso = new Date().toISOString();

    if (isSupabaseDbReady()) {
      const sb = getSupabaseAdmin();
      const { data: existing } = await sb
        .from('allie_orders')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (!existing) return res.status(404).json({ error: 'Order not found' });

      const nextHistory = [...(existing.status_history || [])];
      if (orderStatus && orderStatus !== existing.order_status) {
        nextHistory.push({
          status: orderStatus,
          note: trackingCode ? `Updated by admin (Tracking: ${trackingCode})` : 'Updated by Super Admin',
          updatedAt: nowIso,
          updatedBy: req.user.email,
        });
      }

      const patch = { updated_at: nowIso, status_history: nextHistory };
      if (orderStatus) patch.order_status = orderStatus;
      if (paymentStatus) patch.payment_status = paymentStatus;
      if (trackingCode !== undefined) patch.tracking_code = trackingCode;
      if (adminNotes !== undefined) patch.admin_notes = adminNotes;

      const { data: updated, error } = await sb
        .from('allie_orders')
        .update(patch)
        .eq('id', id)
        .select('*')
        .single();
      if (error) throw new Error(error.message);

      await syncOrderToUserProfile({
        userId: updated.user_id,
        customerEmail: updated.customer_email,
        saveToProfile: false,
      });

      return res.json(mapOrderFromDb(updated));
    }

    if (isDbConnected()) {
      const order = await Order.findById(id);
      if (!order) return res.status(404).json({ error: 'Order not found' });

      const prevStatus = order.orderStatus;
      if (orderStatus) order.orderStatus = orderStatus;
      if (paymentStatus) order.paymentStatus = paymentStatus;
      if (trackingCode !== undefined) order.trackingCode = trackingCode;
      if (adminNotes !== undefined) order.adminNotes = adminNotes;

      if (orderStatus && orderStatus !== prevStatus) {
        order.statusHistory = [
          ...(order.statusHistory || []),
          {
            status: orderStatus,
            note: trackingCode ? `Updated by admin (Tracking: ${trackingCode})` : 'Updated by Super Admin',
            updatedAt: nowIso,
            updatedBy: req.user.email,
          },
        ];
      }

      await order.save();
      await syncOrderToUserProfile({
        userId: order.userId,
        customerEmail: order.customerEmail,
        saveToProfile: false,
      });
      return res.json(order);
    }

    const db = readLocalDb();
    const idx = db.orders.findIndex((o) => o._id === id);
    if (idx === -1) return res.status(404).json({ error: 'Order not found' });

    const prevStatus = db.orders[idx].orderStatus;
    const nextHistory = [...(db.orders[idx].statusHistory || [])];
    if (orderStatus && orderStatus !== prevStatus) {
      nextHistory.push({
        status: orderStatus,
        note: trackingCode ? `Updated by admin (Tracking: ${trackingCode})` : 'Updated by Super Admin',
        updatedAt: nowIso,
        updatedBy: req.user.email,
      });
    }

    db.orders[idx] = {
      ...db.orders[idx],
      ...(orderStatus ? { orderStatus } : {}),
      ...(paymentStatus ? { paymentStatus } : {}),
      ...(trackingCode !== undefined ? { trackingCode } : {}),
      ...(adminNotes !== undefined ? { adminNotes } : {}),
      statusHistory: nextHistory,
      updatedAt: nowIso,
    };
    writeLocalDb(db);

    await syncOrderToUserProfile({
      userId: db.orders[idx].userId,
      customerEmail: db.orders[idx].customerEmail,
      saveToProfile: false,
    });

    res.json(db.orders[idx]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/orders/:id/refund - Issue refund, restore stock, and sync customer profile (Super Admin)
router.post('/:id/refund', requireSuperAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { refundAmount, refundReason = 'Refund issued by Super Admin', refundReference = '' } =
      req.body || {};
    const nowIso = new Date().toISOString();

    const buildRefundNote = (orderTotal) => {
      const amt = Number(refundAmount || orderTotal || 0);
      const refPart = refundReference ? ` · Refund Ref: ${refundReference}` : '';
      return `Refunded Rs. ${amt.toLocaleString('en-IN')}${refPart} · Reason: ${refundReason}`;
    };

    if (isSupabaseDbReady()) {
      const sb = getSupabaseAdmin();
      const { data: existing } = await sb
        .from('allie_orders')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (!existing) return res.status(404).json({ error: 'Order not found' });

      const amt = Number(refundAmount || existing.total || 0);
      if (amt <= 0 || amt > Number(existing.total || 0)) {
        return res.status(400).json({ error: 'Invalid refund amount.' });
      }

      const wasPaid = existing.payment_status === 'paid';
      const refundNote = buildRefundNote(existing.total);
      const nextHistory = [
        ...(existing.status_history || []),
        {
          status: 'refunded',
          note: refundNote,
          updatedAt: nowIso,
          updatedBy: req.user.email,
        },
      ];
      const nextAdminNotes = existing.admin_notes
        ? `${existing.admin_notes}\n[REFUND ${nowIso}] ${refundNote}`
        : `[REFUND ${nowIso}] ${refundNote}`;

      const { data: updated, error } = await sb
        .from('allie_orders')
        .update({
          payment_status: 'refunded',
          order_status: 'cancelled',
          admin_notes: nextAdminNotes,
          status_history: nextHistory,
          updated_at: nowIso,
        })
        .eq('id', id)
        .select('*')
        .single();
      if (error) throw new Error(error.message);

      if (wasPaid) await restoreProductStock(existing.items);

      await syncOrderToUserProfile({
        userId: existing.user_id,
        customerEmail: existing.customer_email,
        saveToProfile: false,
      });

      return res.json(mapOrderFromDb(updated));
    }

    if (isDbConnected()) {
      const order = await Order.findById(id);
      if (!order) return res.status(404).json({ error: 'Order not found' });

      const amt = Number(refundAmount || order.total || 0);
      if (amt <= 0 || amt > Number(order.total || 0)) {
        return res.status(400).json({ error: 'Invalid refund amount.' });
      }

      const wasPaid = order.paymentStatus === 'paid';
      const refundNote = buildRefundNote(order.total);
      order.paymentStatus = 'refunded';
      order.orderStatus = 'cancelled';
      order.adminNotes = order.adminNotes
        ? `${order.adminNotes}\n[REFUND ${nowIso}] ${refundNote}`
        : `[REFUND ${nowIso}] ${refundNote}`;
      order.statusHistory = [
        ...(order.statusHistory || []),
        {
          status: 'refunded',
          note: refundNote,
          updatedAt: nowIso,
          updatedBy: req.user.email,
        },
      ];
      await order.save();

      if (wasPaid) await restoreProductStock(order.items);

      await syncOrderToUserProfile({
        userId: order.userId,
        customerEmail: order.customerEmail,
        saveToProfile: false,
      });

      return res.json(order);
    }

    const db = readLocalDb();
    const idx = (db.orders || []).findIndex((o) => o._id === id);
    if (idx === -1) return res.status(404).json({ error: 'Order not found' });

    const existing = db.orders[idx];
    const amt = Number(refundAmount || existing.total || 0);
    if (amt <= 0 || amt > Number(existing.total || 0)) {
      return res.status(400).json({ error: 'Invalid refund amount.' });
    }

    const wasPaid = existing.paymentStatus === 'paid';
    const refundNote = buildRefundNote(existing.total);
    db.orders[idx] = {
      ...existing,
      paymentStatus: 'refunded',
      orderStatus: 'cancelled',
      adminNotes: existing.adminNotes
        ? `${existing.adminNotes}\n[REFUND ${nowIso}] ${refundNote}`
        : `[REFUND ${nowIso}] ${refundNote}`,
      statusHistory: [
        ...(existing.statusHistory || []),
        {
          status: 'refunded',
          note: refundNote,
          updatedAt: nowIso,
          updatedBy: req.user.email,
        },
      ],
      updatedAt: nowIso,
    };
    writeLocalDb(db);

    if (wasPaid) await restoreProductStock(existing.items);

    await syncOrderToUserProfile({
      userId: existing.userId,
      customerEmail: existing.customerEmail,
      saveToProfile: false,
    });

    res.json(db.orders[idx]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/orders/:id - Delete an order (Super Admin)
router.delete('/:id', requireSuperAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    if (isSupabaseDbReady()) {
      const sb = getSupabaseAdmin();
      const { data: target } = await sb
        .from('allie_orders')
        .select('id, user_id, customer_email')
        .eq('id', id)
        .maybeSingle();
      if (!target) return res.status(404).json({ error: 'Order not found' });
      await sb.from('allie_orders').delete().eq('id', id);
      await syncOrderToUserProfile({
        userId: target.user_id,
        customerEmail: target.customer_email,
        saveToProfile: false,
      });
      return res.json({ deleted: true, id });
    }

    if (isDbConnected()) {
      const deleted = await Order.findByIdAndDelete(id);
      if (!deleted) return res.status(404).json({ error: 'Order not found' });
      await syncOrderToUserProfile({
        userId: deleted.userId,
        customerEmail: deleted.customerEmail,
        saveToProfile: false,
      });
      return res.json({ deleted: true, id });
    }

    const db = readLocalDb();
    const target = db.orders.find((o) => o._id === id);
    if (!target) return res.status(404).json({ error: 'Order not found' });
    db.orders = db.orders.filter((o) => o._id !== id);
    writeLocalDb(db);
    await syncOrderToUserProfile({
      userId: target.userId,
      customerEmail: target.customerEmail,
      saveToProfile: false,
    });
    res.json({ deleted: true, id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
