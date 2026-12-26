import express from 'express';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import User from '../models/User.js';
import Contact from '../models/Contact.js';
import Subscriber from '../models/Subscriber.js';
import SiteConfig from '../models/SiteConfig.js';
import { isDbConnected } from '../config/db.js';
import { getSupabaseAdmin } from '../config/supabase.js';
import {
  isSupabaseDbReady,
  mapConfigFromDb,
  mapContactFromDb,
  mapOrderFromDb,
  mapProductFromDb,
  mapSubscriberFromDb,
} from '../config/supabaseDb.js';
import { readLocalDb, writeLocalDb } from '../data/store.js';
import { getSuperAdminKey, requireSuperAdmin } from '../middleware/auth.js';

const router = express.Router();

router.use(requireSuperAdmin);

function buildDashboardStats({ productsList, ordersList, usersCount, unreadContacts, subscribersCount }) {
  const revenue = ordersList
    .filter((o) => o.paymentStatus === 'paid')
    .reduce((sum, o) => sum + Number(o.total || 0), 0);

  const pendingRevenue = ordersList
    .filter((o) => o.paymentStatus === 'pending' && o.orderStatus !== 'cancelled')
    .reduce((sum, o) => sum + Number(o.total || 0), 0);

  const orderStatusCounts = {
    pending: 0,
    processing: 0,
    shipped: 0,
    delivered: 0,
    cancelled: 0,
  };
  for (const o of ordersList) {
    const st = o.orderStatus || 'pending';
    if (orderStatusCounts[st] !== undefined) orderStatusCounts[st] += 1;
  }

  const paidOrders = ordersList.filter((o) => o.paymentStatus === 'paid');
  const refundedOrders = ordersList.filter((o) => o.paymentStatus === 'refunded');
  const refundedRevenue = refundedOrders.reduce((sum, o) => sum + Number(o.total || 0), 0);
  const avgOrderValue = paidOrders.length ? Math.round(revenue / paidOrders.length) : 0;

  const lowStockProducts = productsList
    .filter((p) => Number(p.stock || 0) <= 5)
    .map((p) => ({ _id: p._id, name: p.name, stock: p.stock, type: p.type }));

  return {
    stats: {
      products: productsList.length,
      orders: ordersList.length,
      revenue,
      pendingRevenue,
      refundedRevenue,
      refundedCount: refundedOrders.length,
      avgOrderValue,
      users: usersCount,
      unreadContacts,
      subscribers: subscribersCount,
      orderStatusCounts,
      lowStockCount: lowStockProducts.length,
    },
    lowStockProducts,
    recentOrders: ordersList.slice(0, 6),
    connections: {
      database: isSupabaseDbReady()
        ? 'supabase-postgres'
        : isDbConnected()
          ? 'mongodb'
          : 'local-json',
      supabase: Boolean(getSupabaseAdmin()),
      superKeyActive: Boolean(getSuperAdminKey()),
    },
  };
}

// GET /api/admin/dashboard
router.get('/dashboard', async (_req, res) => {
  try {
    if (isSupabaseDbReady()) {
      const sb = getSupabaseAdmin();
      const [
        { data: prodRows },
        { data: ordRows },
        { count: usersCount },
        { count: unreadContacts },
        { count: subscribersCount },
      ] = await Promise.all([
        sb.from('allie_products').select('id, name, stock, type'),
        sb.from('allie_orders').select('*').order('created_at', { ascending: false }),
        sb.from('allie_users').select('id', { count: 'exact', head: true }),
        sb
          .from('allie_contacts')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'new'),
        sb.from('allie_subscribers').select('id', { count: 'exact', head: true }),
      ]);

      return res.json(
        buildDashboardStats({
          productsList: (prodRows || []).map(mapProductFromDb),
          ordersList: (ordRows || []).map(mapOrderFromDb),
          usersCount: usersCount || 0,
          unreadContacts: unreadContacts || 0,
          subscribersCount: subscribersCount || 0,
        })
      );
    }

    if (isDbConnected()) {
      const [productsList, ordersList, usersCount, unreadContacts, subscribersCount] =
        await Promise.all([
          Product.find().select('name stock type'),
          Order.find().sort({ createdAt: -1 }),
          User.countDocuments(),
          Contact.countDocuments({ status: 'new' }),
          Subscriber.countDocuments(),
        ]);

      return res.json(
        buildDashboardStats({
          productsList,
          ordersList,
          usersCount,
          unreadContacts,
          subscribersCount,
        })
      );
    }

    const db = readLocalDb();
    const ordersList = [...(db.orders || [])].sort(
      (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
    );

    res.json(
      buildDashboardStats({
        productsList: db.products || [],
        ordersList,
        usersCount: (db.users || []).length,
        unreadContacts: (db.contacts || []).filter((c) => c.status === 'new').length,
        subscribersCount: (db.subscribers || []).length,
      })
    );
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Contacts CRUD
router.get('/contacts', async (_req, res) => {
  if (isSupabaseDbReady()) {
    const sb = getSupabaseAdmin();
    const { data: rows } = await sb
      .from('allie_contacts')
      .select('*')
      .order('created_at', { ascending: false });
    return res.json((rows || []).map(mapContactFromDb));
  }
  if (isDbConnected()) {
    return res.json(await Contact.find().sort({ createdAt: -1 }));
  }
  res.json(readLocalDb().contacts);
});

router.patch('/contacts/:id', async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  if (isSupabaseDbReady()) {
    const sb = getSupabaseAdmin();
    const { data: row } = await sb
      .from('allie_contacts')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select('*')
      .maybeSingle();
    if (!row) return res.status(404).json({ error: 'Not found' });
    return res.json(mapContactFromDb(row));
  }
  if (isDbConnected()) {
    return res.json(await Contact.findByIdAndUpdate(id, { status }, { new: true }));
  }
  const db = readLocalDb();
  const idx = db.contacts.findIndex((c) => c._id === id);
  if (idx === -1) return res.status(404).json({ error: 'Not found' });
  db.contacts[idx].status = status;
  writeLocalDb(db);
  res.json(db.contacts[idx]);
});

router.delete('/contacts/:id', async (req, res) => {
  const { id } = req.params;
  if (isSupabaseDbReady()) {
    const sb = getSupabaseAdmin();
    await sb.from('allie_contacts').delete().eq('id', id);
    return res.json({ deleted: true });
  }
  if (isDbConnected()) {
    await Contact.findByIdAndDelete(id);
    return res.json({ deleted: true });
  }
  const db = readLocalDb();
  db.contacts = db.contacts.filter((c) => c._id !== id);
  writeLocalDb(db);
  res.json({ deleted: true });
});

// Subscribers
router.get('/subscribers', async (_req, res) => {
  if (isSupabaseDbReady()) {
    const sb = getSupabaseAdmin();
    const { data: rows } = await sb
      .from('allie_subscribers')
      .select('*')
      .order('created_at', { ascending: false });
    return res.json((rows || []).map(mapSubscriberFromDb));
  }
  if (isDbConnected()) {
    return res.json(await Subscriber.find().sort({ createdAt: -1 }));
  }
  res.json(readLocalDb().subscribers);
});

router.delete('/subscribers/:id', async (req, res) => {
  const { id } = req.params;
  if (isSupabaseDbReady()) {
    const sb = getSupabaseAdmin();
    await sb.from('allie_subscribers').delete().eq('id', id);
    return res.json({ deleted: true });
  }
  if (isDbConnected()) {
    await Subscriber.findByIdAndDelete(id);
    return res.json({ deleted: true });
  }
  const db = readLocalDb();
  db.subscribers = db.subscribers.filter((s) => s._id !== id);
  writeLocalDb(db);
  res.json({ deleted: true });
});

// Site Config CMS
router.put('/config', async (req, res) => {
  try {
    if (isSupabaseDbReady()) {
      const sb = getSupabaseAdmin();
      const b = req.body || {};
      const layoutPrefix = '__ALLIE_LAYOUT__:';
      const nextMarquee = Array.isArray(b.marqueeItems)
        ? b.marqueeItems.map(String).filter((x) => !x.startsWith(layoutPrefix))
        : [];

      if (b.layoutSettings && typeof b.layoutSettings === 'object') {
        nextMarquee.push(`${layoutPrefix}${JSON.stringify(b.layoutSettings)}`);
      } else {
        const { data: existing } = await sb
          .from('allie_site_config')
          .select('marquee_items')
          .eq('id', 'main')
          .maybeSingle();
        const prevLayout = (existing?.marquee_items || []).find(
          (x) => typeof x === 'string' && x.startsWith(layoutPrefix)
        );
        if (prevLayout) nextMarquee.push(prevLayout);
      }

      const { data: updated, error } = await sb
        .from('allie_site_config')
        .upsert({
          id: 'main',
          brand_name: b.brandName || 'ALLIE',
          hero_eyebrow: b.heroEyebrow || '',
          hero_title: b.heroTitle || 'ALLIE',
          hero_subtitle: b.heroSubtitle || '',
          hero_description: b.heroDescription || '',
          marquee_items: nextMarquee,
          contact_email: b.contactEmail || '',
          dmca_email: b.dmcaEmail || '',
          instagram_url: b.instagramUrl || '',
          countdown_enabled: b.countdownEnabled !== false,
          updated_at: new Date().toISOString(),
        })
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      return res.json(mapConfigFromDb(updated));
    }

    const b = req.body || {};
    const safeConfig = {};
    if (b.brandName !== undefined) safeConfig.brandName = String(b.brandName);
    if (b.heroEyebrow !== undefined) safeConfig.heroEyebrow = String(b.heroEyebrow);
    if (b.heroTitle !== undefined) safeConfig.heroTitle = String(b.heroTitle);
    if (b.heroSubtitle !== undefined) safeConfig.heroSubtitle = String(b.heroSubtitle);
    if (b.heroDescription !== undefined) safeConfig.heroDescription = String(b.heroDescription);
    if (Array.isArray(b.marqueeItems)) safeConfig.marqueeItems = b.marqueeItems.map(String);
    if (b.contactEmail !== undefined) safeConfig.contactEmail = String(b.contactEmail);
    if (b.dmcaEmail !== undefined) safeConfig.dmcaEmail = String(b.dmcaEmail);
    if (b.instagramUrl !== undefined) safeConfig.instagramUrl = String(b.instagramUrl);
    if (typeof b.countdownEnabled === 'boolean') safeConfig.countdownEnabled = b.countdownEnabled;
    if (b.layoutSettings && typeof b.layoutSettings === 'object') {
      safeConfig.layoutSettings = b.layoutSettings;
    }

    if (isDbConnected()) {
      const updated = await SiteConfig.findOneAndUpdate(
        { key: 'main' },
        { ...safeConfig, key: 'main' },
        { new: true, upsert: true }
      );
      return res.json(updated);
    }
    const db = readLocalDb();
    db.config = { ...db.config, ...safeConfig };
    writeLocalDb(db);
    res.json(db.config);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Supabase Storage image upload helper (accepts base64 dataUrl)
router.post('/upload', async (req, res) => {
  try {
    const { fileName, dataUrl } = req.body;
    if (!dataUrl) return res.status(400).json({ error: 'dataUrl required' });

    const supabase = getSupabaseAdmin();
    if (!supabase) {
      return res.json({ url: dataUrl, storage: 'inline-fallback' });
    }

    const matches = dataUrl.match(/^data:(.+);base64,(.+)$/);
    if (!matches) return res.status(400).json({ error: 'Invalid base64 image' });

    const contentType = matches[1];
    const buffer = Buffer.from(matches[2], 'base64');
    const safeName = `${Date.now()}-${(fileName || 'shoe.png').replace(/[^a-zA-Z0-9.-]/g, '_')}`;

    const { error } = await supabase.storage
      .from('ALLIE-products')
      .upload(safeName, buffer, { contentType, upsert: true });

    if (error) {
      return res.json({ url: dataUrl, storage: 'inline-fallback', warning: error.message });
    }

    const { data: pub } = supabase.storage.from('ALLIE-products').getPublicUrl(safeName);
    res.json({ url: pub.publicUrl, storage: 'supabase' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Gemini AI Studio Image Edit (requires GEMINI_API_KEY in server env)
router.post('/ai-image-edit', async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(400).json({
        error: 'GEMINI_API_KEY is not configured on the server. Add it to server/.env and Vercel Environment Variables.',
      });
    }

    const { dataUrl, imageUrl, prompt } = req.body || {};
    let mimeType = 'image/jpeg';
    let base64Data = '';

    if (dataUrl && typeof dataUrl === 'string') {
      const matches = dataUrl.match(/^data:(.+?);base64,(.+)$/);
      if (!matches) return res.status(400).json({ error: 'Invalid base64 dataUrl' });
      mimeType = matches[1];
      base64Data = matches[2];
    } else if (imageUrl && typeof imageUrl === 'string') {
      const imgRes = await fetch(imageUrl);
      if (!imgRes.ok) {
        return res.status(400).json({ error: `Could not fetch source image (${imgRes.status})` });
      }
      mimeType = imgRes.headers.get('content-type')?.split(';')[0] || 'image/jpeg';
      const arrayBuf = await imgRes.arrayBuffer();
      base64Data = Buffer.from(arrayBuf).toString('base64');
    } else {
      return res.status(400).json({ error: 'Provide dataUrl or imageUrl to edit.' });
    }

    const defaultInstruction =
      'Remove the background completely and place this exact product centered on a pure solid #FFFFFF white studio background with balanced commercial product lighting, crisp edges, and a subtle natural contact shadow. Preserve the exact product shape, colors, logo, and label text without distorting them.';
    const finalPrompt = (prompt && String(prompt).trim()) || defaultInstruction;
    const model = process.env.GEMINI_IMAGE_MODEL || 'gemini-2.5-flash-image';

    const geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: finalPrompt },
                { inlineData: { mimeType, data: base64Data } },
              ],
            },
          ],
          generationConfig: {
            responseModalities: ['IMAGE', 'TEXT'],
          },
        }),
      }
    );

    const payload = await geminiRes.json();
    if (!geminiRes.ok) {
      return res.status(geminiRes.status).json({
        error: payload?.error?.message || 'Gemini image edit request failed.',
      });
    }

    const parts = payload?.candidates?.[0]?.content?.parts || [];
    const imagePart = parts.find((p) => p.inlineData?.data);
    if (!imagePart) {
      const textPart = parts.find((p) => p.text)?.text;
      return res.status(422).json({
        error: textPart || 'Gemini did not return an edited image. Try a clearer studio prompt.',
      });
    }

    const outMime = imagePart.inlineData.mimeType || 'image/png';
    const outDataUrl = `data:${outMime};base64,${imagePart.inlineData.data}`;
    res.json({ dataUrl: outDataUrl, mimeType: outMime, model });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
