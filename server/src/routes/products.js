import express from 'express';
import Product from '../models/Product.js';
import { isDbConnected } from '../config/db.js';
import { getSupabaseAdmin } from '../config/supabase.js';
import { isSupabaseDbReady, mapProductFromDb } from '../config/supabaseDb.js';
import { readLocalDb, writeLocalDb } from '../data/store.js';
import { requireSuperAdmin } from '../middleware/auth.js';

const router = express.Router();

const makeSlug = (name) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

// GET /api/products
router.get('/', async (req, res) => {
  try {
    const { type, search, includeInactive } = req.query;

    if (isSupabaseDbReady()) {
      const sb = getSupabaseAdmin();
      let query = sb
        .from('allie_products')
        .select('*')
        .order('featured', { ascending: false })
        .order('created_at', { ascending: false });
      if (!includeInactive) query = query.eq('active', true);
      if (type && type !== 'all') query = query.eq('type', type);
      const { data: rows, error } = await query;
      if (error) throw new Error(error.message);
      let list = (rows || []).map(mapProductFromDb);
      if (search) {
        const q = String(search).toLowerCase();
        list = list.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q) ||
            (p.category || '').toLowerCase().includes(q)
        );
      }
      return res.json(list);
    }

    if (isDbConnected()) {
      const filter = {};
      if (!includeInactive) filter.active = true;
      if (type && type !== 'all') filter.type = type;
      if (search) {
        filter.$or = [
          { name: { $regex: search, $options: 'i' } },
          { description: { $regex: search, $options: 'i' } },
          { category: { $regex: search, $options: 'i' } },
        ];
      }
      const products = await Product.find(filter).sort({ featured: -1, createdAt: -1 });
      return res.json(products);
    }

    const db = readLocalDb();
    let list = db.products;
    if (!includeInactive) list = list.filter((p) => p.active !== false);
    if (type && type !== 'all') list = list.filter((p) => p.type === type);
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q)
      );
    }
    res.json(list);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/products/:slugOrId
router.get('/:slugOrId', async (req, res) => {
  try {
    const { slugOrId } = req.params;

    if (isSupabaseDbReady()) {
      const sb = getSupabaseAdmin();
      let { data: row } = await sb
        .from('allie_products')
        .select('*')
        .eq('slug', slugOrId)
        .maybeSingle();
      if (!row) {
        const byId = await sb
          .from('allie_products')
          .select('*')
          .eq('id', slugOrId)
          .maybeSingle();
        row = byId.data;
      }
      if (!row) return res.status(404).json({ error: 'Object not found' });
      return res.json(mapProductFromDb(row));
    }

    if (isDbConnected()) {
      const product =
        (await Product.findOne({ slug: slugOrId })) ||
        (slugOrId.match(/^[0-9a-fA-F]{24}$/) ? await Product.findById(slugOrId) : null);
      if (!product) return res.status(404).json({ error: 'Object not found' });
      return res.json(product);
    }

    const db = readLocalDb();
    const product = db.products.find((p) => p.slug === slugOrId || p._id === slugOrId);
    if (!product) return res.status(404).json({ error: 'Object not found' });
    res.json(product);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/products (Super Admin)
router.post('/', requireSuperAdmin, async (req, res) => {
  try {
    const body = req.body;
    const slug = body.slug
      ? makeSlug(body.slug)
      : `${makeSlug(body.name)}-${Date.now().toString().slice(-4)}`;

    if (isSupabaseDbReady()) {
      const sb = getSupabaseAdmin();
      const row = {
        id: `prod-${Date.now()}`,
        name: body.name,
        slug,
        category: body.category || 'ALLIE / Footwear',
        type: body.type || 'shoes',
        price: Number(body.price),
        compare_at_price: body.compareAtPrice != null ? Number(body.compareAtPrice) : null,
        description: body.description,
        lore: body.lore || '',
        badge: body.badge || '',
        badge_color: body.badgeColor || 'green',
        image: body.image,
        gallery: body.gallery || [],
        sizes: body.sizes || ['UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10', 'UK 11'],
        stock: Number(body.stock ?? 20),
        featured: Boolean(body.featured),
        active: body.active !== false,
        seo_title: body.seoTitle || '',
        seo_description: body.seoDescription || '',
      };
      const { data: created, error } = await sb
        .from('allie_products')
        .insert(row)
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      return res.status(201).json(mapProductFromDb(created));
    }

    if (isDbConnected()) {
      const created = await Product.create({ ...body, slug });
      return res.status(201).json(created);
    }

    const db = readLocalDb();
    const newProduct = {
      _id: `prod-${Date.now()}`,
      category: 'ALLIE / Footwear',
      type: 'shoes',
      badge: '',
      badgeColor: 'green',
      sizes: ['UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10', 'UK 11'],
      stock: 20,
      featured: false,
      active: true,
      ...body,
      slug,
      createdAt: new Date().toISOString(),
    };
    db.products.unshift(newProduct);
    writeLocalDb(db);
    res.status(201).json(newProduct);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// PUT /api/products/:id (Super Admin)
router.put('/:id', requireSuperAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    if (isSupabaseDbReady()) {
      const sb = getSupabaseAdmin();
      const b = req.body;
      const patch = { updated_at: new Date().toISOString() };
      if (b.name !== undefined) patch.name = b.name;
      if (b.slug !== undefined) patch.slug = b.slug;
      if (b.category !== undefined) patch.category = b.category;
      if (b.type !== undefined) patch.type = b.type;
      if (b.price !== undefined) patch.price = Number(b.price);
      if (b.compareAtPrice !== undefined)
        patch.compare_at_price = b.compareAtPrice != null ? Number(b.compareAtPrice) : null;
      if (b.description !== undefined) patch.description = b.description;
      if (b.lore !== undefined) patch.lore = b.lore;
      if (b.badge !== undefined) patch.badge = b.badge;
      if (b.badgeColor !== undefined) patch.badge_color = b.badgeColor;
      if (b.image !== undefined) patch.image = b.image;
      if (b.gallery !== undefined) patch.gallery = b.gallery;
      if (b.sizes !== undefined) patch.sizes = b.sizes;
      if (b.stock !== undefined) patch.stock = Number(b.stock);
      if (b.featured !== undefined) patch.featured = Boolean(b.featured);
      if (b.active !== undefined) patch.active = Boolean(b.active);
      if (b.seoTitle !== undefined) patch.seo_title = b.seoTitle;
      if (b.seoDescription !== undefined) patch.seo_description = b.seoDescription;

      const { data: updated, error } = await sb
        .from('allie_products')
        .update(patch)
        .eq('id', id)
        .select('*')
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!updated) return res.status(404).json({ error: 'Object not found' });
      return res.json(mapProductFromDb(updated));
    }

    const allowedFields = [
      'name',
      'slug',
      'category',
      'type',
      'price',
      'compareAtPrice',
      'description',
      'lore',
      'badge',
      'badgeColor',
      'image',
      'gallery',
      'sizes',
      'stock',
      'featured',
      'active',
      'seoTitle',
      'seoDescription',
    ];
    const safeUpdate = {};
    for (const key of allowedFields) {
      if (req.body[key] !== undefined) safeUpdate[key] = req.body[key];
    }

    if (isDbConnected()) {
      const updated = await Product.findByIdAndUpdate(id, safeUpdate, { new: true });
      if (!updated) return res.status(404).json({ error: 'Object not found' });
      return res.json(updated);
    }

    const db = readLocalDb();
    const idx = db.products.findIndex((p) => p._id === id);
    if (idx === -1) return res.status(404).json({ error: 'Object not found' });
    db.products[idx] = { ...db.products[idx], ...safeUpdate, updatedAt: new Date().toISOString() };
    writeLocalDb(db);
    res.json(db.products[idx]);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// DELETE /api/products/:id (Super Admin)
router.delete('/:id', requireSuperAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    if (isSupabaseDbReady()) {
      const sb = getSupabaseAdmin();
      const { error } = await sb.from('allie_products').delete().eq('id', id);
      if (error) throw new Error(error.message);
      return res.json({ deleted: true, id });
    }

    if (isDbConnected()) {
      const deleted = await Product.findByIdAndDelete(id);
      if (!deleted) return res.status(404).json({ error: 'Object not found' });
      return res.json({ deleted: true, id });
    }

    const db = readLocalDb();
    const before = db.products.length;
    db.products = db.products.filter((p) => p._id !== id);
    if (db.products.length === before) return res.status(404).json({ error: 'Object not found' });
    writeLocalDb(db);
    res.json({ deleted: true, id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
