import express from 'express';
import crypto from 'crypto';
import Razorpay from 'razorpay';
import Stripe from 'stripe';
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

function getRazorpay() {
  if (
    process.env.RAZORPAY_KEY_ID &&
    process.env.RAZORPAY_KEY_SECRET &&
    !process.env.RAZORPAY_KEY_ID.includes('xxxxx')
  ) {
    return new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET,
    });
  }
  return null;
}

function getStripe() {
  if (process.env.STRIPE_SECRET_KEY && !process.env.STRIPE_SECRET_KEY.includes('xxxxx')) {
    return new Stripe(process.env.STRIPE_SECRET_KEY);
  }
  return null;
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
      paymentMethod = 'razorpay',
      saveToProfile = true,
    } = req.body;

    if (!items || !items.length) {
      return res.status(400).json({ error: 'Cart is empty.' });
    }
    if (!customerName || !customerEmail || !shippingAddress?.line1) {
      return res.status(400).json({ error: 'Customer and shipping details are required.' });
    }

    if (!['razorpay', 'stripe'].includes(paymentMethod)) {
      return res.status(400).json({ error: 'Unsupported payment gateway.' });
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

    let gatewayOrderId = '';
    let stripeUrl = '';
    const gatewayMode = paymentMethod;

    const amountPaise = Math.round(total * 100);
    if (amountPaise < 100) {
      return res.status(400).json({ error: 'Order amount must be at least ₹1 (100 paise).' });
    }

    if (paymentMethod === 'razorpay') {
      const rzp = getRazorpay();
      if (!rzp) {
        return res.status(503).json({
          error:
            'Razorpay payment gateway is not configured. Orders can only be confirmed after gateway payment.',
          code: 'GATEWAY_NOT_CONFIGURED',
        });
      }
      try {
        const rzpOrder = await rzp.orders.create({
          amount: amountPaise,
          currency: 'INR',
          receipt: orderNumber,
        });
        gatewayOrderId = rzpOrder.id;
      } catch (rzpErr) {
        const status = rzpErr?.statusCode === 401 ? 401 : 500;
        return res.status(status).json({
          error:
            rzpErr?.error?.description ||
            rzpErr?.message ||
            'Failed to create Razorpay order.',
        });
      }
    } else if (paymentMethod === 'stripe') {
      const stripe = getStripe();
      if (!stripe) {
        return res.status(503).json({
          error:
            'Stripe payment gateway is not configured. Orders can only be confirmed after gateway payment.',
          code: 'GATEWAY_NOT_CONFIGURED',
        });
      }
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        mode: 'payment',
        customer_email: normalizedEmail,
        line_items: verifiedItems.map((item) => ({
          price_data: {
            currency: 'inr',
            product_data: {
              name: `${item.name} (${item.size || 'UK 8'})`,
              images: item.image ? [item.image] : [],
            },
            unit_amount: Math.round(item.price * 100),
          },
          quantity: item.quantity,
        })),
        success_url: `${process.env.CLIENT_URL || 'http://localhost:5173'}/checkout/success?order=${orderNumber}&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${process.env.CLIENT_URL || 'http://localhost:5173'}/checkout?cancelled=true`,
        metadata: { orderNumber },
      });
      gatewayOrderId = session.id;
      stripeUrl = session.url;
    }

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
        currency: 'INR',
        razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
        stripeUrl,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/orders/verify-payment - Strictly verify Razorpay signature or Stripe session
router.post('/verify-payment', async (req, res) => {
  try {
    const {
      orderNumber,
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      stripe_session_id,
    } = req.body || {};

    const hasRazorpayFields = Boolean(
      razorpay_order_id && razorpay_payment_id && razorpay_signature
    );
    if (!orderNumber || (!hasRazorpayFields && !stripe_session_id)) {
      return res.status(400).json({
        error: 'Missing required payment verification fields.',
      });
    }

    let verified = false;
    let paymentId = '';
    let verifiedGatewayOrderId = '';
    let verifiedAmountPaise = null;

    if (razorpay_order_id && razorpay_payment_id && razorpay_signature) {
      const secret = process.env.RAZORPAY_KEY_SECRET;
      if (secret && !secret.includes('xxxx')) {
        const expected = crypto
          .createHmac('sha256', secret)
          .update(`${razorpay_order_id}|${razorpay_payment_id}`)
          .digest('hex');
        const sigBuf = Buffer.from(String(razorpay_signature), 'utf8');
        const expBuf = Buffer.from(expected, 'utf8');
        verified = sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);
        paymentId = razorpay_payment_id;
        verifiedGatewayOrderId = razorpay_order_id;
      }
    } else if (stripe_session_id) {
      const stripe = getStripe();
      if (stripe) {
        const session = await stripe.checkout.sessions.retrieve(stripe_session_id);
        if (
          session &&
          session.payment_status === 'paid' &&
          (!orderNumber || session.metadata?.orderNumber === orderNumber)
        ) {
          verified = true;
          paymentId = String(session.payment_intent || session.id);
          verifiedGatewayOrderId = session.id;
          verifiedAmountPaise = session.amount_total;
        }
      }
    }

    if (!verified || !paymentId) {
      return res.status(400).json({
        error: 'Gateway payment verification failed. Order cannot be confirmed without paid gateway proof.',
      });
    }

    const assertOrderMatchesGateway = (orderTotal, gatewayOrderId) => {
      if (gatewayOrderId && verifiedGatewayOrderId && gatewayOrderId !== verifiedGatewayOrderId) {
        throw new Error('Gateway order ID mismatch.');
      }
      if (verifiedAmountPaise != null && verifiedAmountPaise !== Math.round(Number(orderTotal) * 100)) {
        throw new Error('Gateway payment amount mismatch.');
      }
    };

    const nowIso = new Date().toISOString();

    if (isSupabaseDbReady()) {
      const sb = getSupabaseAdmin();
      const { data: existing } = await sb
        .from('allie_orders')
        .select('*')
        .eq('order_number', orderNumber)
        .maybeSingle();
      if (!existing) return res.status(404).json({ error: 'Order not found' });
      assertOrderMatchesGateway(existing.total, existing.gateway_order_id);

      const wasPaid = existing.payment_status === 'paid';
      const nextStatus = existing.order_status === 'pending' ? 'processing' : existing.order_status;
      const nextHistory = [
        ...(existing.status_history || []),
        {
          status: nextStatus,
          note: `Payment verified (${paymentId}). Queued for processing.`,
          updatedAt: nowIso,
          updatedBy: 'payment-gateway',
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

      return res.json({ verified: true, order: mapOrderFromDb(updated) });
    }

    if (isDbConnected()) {
      const existing = await Order.findOne({ orderNumber });
      if (!existing) return res.status(404).json({ error: 'Order not found' });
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
          updatedBy: 'payment-gateway',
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

      return res.json({ verified: true, order: existing });
    }

    const db = readLocalDb();
    const idx = db.orders.findIndex((o) => o.orderNumber === orderNumber);
    if (idx === -1) return res.status(404).json({ error: 'Order not found' });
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
        updatedBy: 'payment-gateway',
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

    res.json({ verified: true, order: db.orders[idx] });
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
