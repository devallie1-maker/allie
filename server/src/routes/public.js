import express from 'express';
import Contact from '../models/Contact.js';
import Subscriber from '../models/Subscriber.js';
import SiteConfig from '../models/SiteConfig.js';
import Product from '../models/Product.js';
import { isDbConnected } from '../config/db.js';
import { getSupabaseAdmin } from '../config/supabase.js';
import { isSupabaseDbReady, mapConfigFromDb } from '../config/supabaseDb.js';
import { readLocalDb, writeLocalDb } from '../data/store.js';
import { INITIAL_CONFIG } from '../data/seedData.js';

const router = express.Router();

// GET /api/health
router.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'ALLIE Footwear MERN API',
    database: isSupabaseDbReady()
      ? 'supabase-postgres'
      : isDbConnected()
        ? 'mongodb'
        : 'local-fallback',
    supabaseConfigured: Boolean(
      process.env.SUPABASE_URL && !process.env.SUPABASE_URL.includes('your-project-id')
    ),
    gateways: {
      razorpay: Boolean(
        process.env.RAZORPAY_KEY_ID &&
          process.env.RAZORPAY_KEY_SECRET &&
          !process.env.RAZORPAY_KEY_ID.includes('xxxxx')
      ),
      stripe: Boolean(
        process.env.STRIPE_SECRET_KEY && !process.env.STRIPE_SECRET_KEY.includes('xxxxx')
      ),
    },
    timestamp: new Date().toISOString(),
  });
});

// GET /api/config
router.get('/config', async (_req, res) => {
  try {
    if (isSupabaseDbReady()) {
      const sb = getSupabaseAdmin();
      const { data: row } = await sb
        .from('allie_site_config')
        .select('*')
        .eq('id', 'main')
        .maybeSingle();
      if (row) return res.json(mapConfigFromDb(row));
      return res.json(INITIAL_CONFIG);
    }

    if (isDbConnected()) {
      let config = await SiteConfig.findOne({ key: 'main' });
      if (!config) config = await SiteConfig.create(INITIAL_CONFIG);
      return res.json(config);
    }
    const db = readLocalDb();
    res.json(db.config || INITIAL_CONFIG);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/contact
router.post('/contact', async (req, res) => {
  try {
    const { name, email, subject, message } = req.body;
    if (!name || !email || !subject || !message) {
      return res.status(400).json({ error: 'All fields are required.' });
    }

    if (isSupabaseDbReady()) {
      const sb = getSupabaseAdmin();
      const id = `msg-${Date.now()}`;
      const { error } = await sb.from('allie_contacts').insert({
        id,
        name,
        email,
        subject,
        message,
        status: 'new',
      });
      if (error) throw new Error(error.message);
      return res.status(201).json({ ok: true, id });
    }

    if (isDbConnected()) {
      const created = await Contact.create({ name, email, subject, message });
      return res.status(201).json({ ok: true, id: created._id });
    }

    const db = readLocalDb();
    const item = {
      _id: `msg-${Date.now()}`,
      name,
      email,
      subject,
      message,
      status: 'new',
      createdAt: new Date().toISOString(),
    };
    db.contacts.unshift(item);
    writeLocalDb(db);
    res.status(201).json({ ok: true, id: item._id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/subscribe
router.post('/subscribe', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email || !email.includes('@')) {
      return res.status(400).json({ error: 'Valid email is required.' });
    }

    const normalized = email.toLowerCase().trim();

    if (isSupabaseDbReady()) {
      const sb = getSupabaseAdmin();
      const { data: existing } = await sb
        .from('allie_subscribers')
        .select('id')
        .eq('email', normalized)
        .maybeSingle();
      if (existing) return res.json({ ok: true, message: 'Already in the ALLIE signal.' });
      const { error } = await sb.from('allie_subscribers').insert({
        id: `sub-${Date.now()}`,
        email: normalized,
        source: 'signal_newsletter',
      });
      if (error) throw new Error(error.message);
      return res.status(201).json({ ok: true, message: 'Signal confirmed.' });
    }

    if (isDbConnected()) {
      const existing = await Subscriber.findOne({ email: normalized });
      if (existing) return res.json({ ok: true, message: 'Already in the ALLIE signal.' });
      await Subscriber.create({ email: normalized });
      return res.status(201).json({ ok: true, message: 'Signal confirmed.' });
    }

    const db = readLocalDb();
    const exists = db.subscribers.some((s) => s.email.toLowerCase() === normalized);
    if (!exists) {
      db.subscribers.unshift({
        _id: `sub-${Date.now()}`,
        email: normalized,
        source: 'signal_newsletter',
        createdAt: new Date().toISOString(),
      });
      writeLocalDb(db);
    }
    res.status(201).json({ ok: true, message: 'Signal confirmed.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/sitemap.xml - Dynamic SEO sitemap
router.get('/sitemap.xml', async (req, res) => {
  try {
    const baseUrl = process.env.CLIENT_URL || `${req.protocol}://${req.get('host')}`;
    const staticRoutes = ['/', '/about', '/contact', '/dmca', '/privacy-policy', '/terms'];

    let products = [];
    if (isSupabaseDbReady()) {
      const sb = getSupabaseAdmin();
      const { data: rows } = await sb
        .from('allie_products')
        .select('slug, updated_at')
        .eq('active', true);
      products = rows || [];
    } else if (isDbConnected()) {
      products = await Product.find({ active: true }).select('slug updatedAt');
    } else {
      products = readLocalDb().products.filter((p) => p.active !== false);
    }

    const urls = [
      ...staticRoutes.map(
        (route) =>
          `<url><loc>${baseUrl}${route}</loc><changefreq>weekly</changefreq><priority>${
            route === '/' ? '1.0' : '0.8'
          }</priority></url>`
      ),
      ...products.map(
        (p) =>
          `<url><loc>${baseUrl}/product/${p.slug}</loc><changefreq>daily</changefreq><priority>0.9</priority></url>`
      ),
    ];

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join(
      '\n'
    )}\n</urlset>`;

    res.header('Content-Type', 'application/xml');
    res.send(xml);
  } catch (err) {
    res.status(500).send(err.message);
  }
});

export default router;
