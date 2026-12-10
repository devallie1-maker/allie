import express from 'express';
import User from '../models/User.js';
import Order from '../models/Order.js';
import { isDbConnected } from '../config/db.js';
import { getSupabaseAdmin } from '../config/supabase.js';
import { isSupabaseDbReady, mapOrderFromDb, mapUserFromDb } from '../config/supabaseDb.js';
import { readLocalDb, writeLocalDb } from '../data/store.js';
import {
  requireAuth,
  requireSuperAdmin,
  verifySuperKey,
  signSuperToken,
  getSuperAdminKey,
  hasSuperClearance,
} from '../middleware/auth.js';
import { enrichUserWithOrders, getUserWithOrders } from '../utils/profileSync.js';

const router = express.Router();

// In-memory rate limiter for Super Key attempts (max 5 failed attempts per 15 min)
const superKeyAttempts = new Map();
const MAX_SUPER_ATTEMPTS = 5;
const SUPER_LOCKOUT_MS = 15 * 60 * 1000;

// GET /api/auth/me - Authenticated user's full profile + connected orders
router.get('/me', requireAuth, async (req, res) => {
  try {
    const data = await getUserWithOrders(req.user);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/auth/profile - Update current user's profile & saved shipping address
router.patch('/profile', requireAuth, async (req, res) => {
  try {
    const { fullName, phone, preferredSize, defaultAddress, avatarUrl } = req.body;

    const cleanAddress = defaultAddress
      ? {
          line1: String(defaultAddress.line1 || '').trim(),
          city: String(defaultAddress.city || '').trim(),
          state: String(defaultAddress.state || '').trim(),
          postalCode: String(defaultAddress.postalCode || '').trim(),
          country: String(defaultAddress.country || 'India').trim() || 'India',
        }
      : undefined;

    if (isSupabaseDbReady()) {
      const sb = getSupabaseAdmin();
      const patch = { updated_at: new Date().toISOString() };
      if (fullName !== undefined) patch.full_name = String(fullName).trim();
      if (phone !== undefined) patch.phone = String(phone).trim();
      if (preferredSize !== undefined) patch.preferred_size = String(preferredSize).trim();
      if (avatarUrl !== undefined) patch.avatar_url = String(avatarUrl).trim();
      if (cleanAddress) patch.default_address = cleanAddress;

      const { data: updated, error } = await sb
        .from('allie_users')
        .update(patch)
        .eq('id', req.user._id)
        .select('*')
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!updated) return res.status(404).json({ error: 'User not found' });
      return res.json(await getUserWithOrders(mapUserFromDb(updated)));
    }

    if (isDbConnected()) {
      const updates = {};
      if (fullName !== undefined) updates.fullName = String(fullName).trim();
      if (phone !== undefined) updates.phone = String(phone).trim();
      if (preferredSize !== undefined) updates.preferredSize = String(preferredSize).trim();
      if (avatarUrl !== undefined) updates.avatarUrl = String(avatarUrl).trim();
      if (cleanAddress) updates.defaultAddress = cleanAddress;

      const updated = await User.findByIdAndUpdate(req.user._id, updates, { new: true });
      if (!updated) return res.status(404).json({ error: 'User not found' });
      const data = await getUserWithOrders(updated);
      return res.json(data);
    }

    const db = readLocalDb();
    const idx = db.users.findIndex((u) => u._id === req.user._id);
    if (idx === -1) return res.status(404).json({ error: 'User not found' });

    db.users[idx] = {
      ...db.users[idx],
      ...(fullName !== undefined ? { fullName: String(fullName).trim() } : {}),
      ...(phone !== undefined ? { phone: String(phone).trim() } : {}),
      ...(preferredSize !== undefined ? { preferredSize: String(preferredSize).trim() } : {}),
      ...(avatarUrl !== undefined ? { avatarUrl: String(avatarUrl).trim() } : {}),
      ...(cleanAddress
        ? { defaultAddress: { ...(db.users[idx].defaultAddress || {}), ...cleanAddress } }
        : {}),
      updatedAt: new Date().toISOString(),
    };
    writeLocalDb(db);
    const data = await getUserWithOrders(db.users[idx]);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/auth/super-key/verify - Super Key check strictly for superadmin role (rate-limited)
router.post('/super-key/verify', requireAuth, (req, res) => {
  if (req.user.role !== 'superadmin') {
    return res.status(403).json({
      error: 'Only Super Admin accounts can unlock with a Super Key.',
      code: 'SUPER_ADMIN_ROLE_REQUIRED',
    });
  }
  if (!getSuperAdminKey()) {
    return res.status(503).json({
      error: 'SUPER_ADMIN_KEY is not configured on the server.',
      code: 'SUPER_KEY_NOT_CONFIGURED',
    });
  }

  const rateKey = `${req.user._id}:${req.ip}`;
  const now = Date.now();
  const record = superKeyAttempts.get(rateKey);
  if (record && record.count >= MAX_SUPER_ATTEMPTS && now - record.firstAt < SUPER_LOCKOUT_MS) {
    const minsLeft = Math.ceil((SUPER_LOCKOUT_MS - (now - record.firstAt)) / 60000);
    return res.status(429).json({
      error: `Too many failed Super Key attempts. Locked for ${minsLeft} minute(s).`,
    });
  }
  if (record && now - record.firstAt >= SUPER_LOCKOUT_MS) {
    superKeyAttempts.delete(rateKey);
  }

  const { superKey } = req.body || {};
  if (!verifySuperKey(superKey)) {
    const curr = superKeyAttempts.get(rateKey);
    if (!curr || now - curr.firstAt >= SUPER_LOCKOUT_MS) {
      superKeyAttempts.set(rateKey, { count: 1, firstAt: now });
    } else {
      curr.count += 1;
    }
    return res.status(403).json({ error: 'Invalid Super Key. Access denied.' });
  }

  superKeyAttempts.delete(rateKey);
  const superToken = signSuperToken(req.user);
  res.json({ verified: true, superToken });
});

// GET /api/auth/super-key/status
router.get('/super-key/status', requireAuth, (req, res) => {
  res.json({
    isSuperAdmin: req.user.role === 'superadmin',
    keyConfigured: Boolean(getSuperAdminKey()),
    unlocked: req.user.role === 'superadmin' && hasSuperClearance(req),
  });
});

// GET /api/auth/users (Super Admin) - All users enriched with live order stats
router.get('/users', requireSuperAdmin, async (_req, res) => {
  try {
    if (isSupabaseDbReady()) {
      const sb = getSupabaseAdmin();
      const [{ data: uRows }, { data: oRows }] = await Promise.all([
        sb.from('allie_users').select('*').order('created_at', { ascending: false }),
        sb
          .from('allie_orders')
          .select('id, order_number, user_id, customer_email, total, payment_status, created_at'),
      ]);
      const orders = (oRows || []).map(mapOrderFromDb);
      return res.json((uRows || []).map((u) => enrichUserWithOrders(mapUserFromDb(u), orders)));
    }

    if (isDbConnected()) {
      const [users, orders] = await Promise.all([
        User.find().sort({ createdAt: -1 }),
        Order.find().select('orderNumber userId customerEmail total paymentStatus createdAt'),
      ]);
      return res.json(users.map((u) => enrichUserWithOrders(u, orders)));
    }

    const db = readLocalDb();
    const enriched = (db.users || []).map((u) => enrichUserWithOrders(u, db.orders || []));
    res.json(enriched);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/auth/users/:id (Super Admin) - Full profile & order history for one user
router.get('/users/:id', requireSuperAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    if (isSupabaseDbReady()) {
      const sb = getSupabaseAdmin();
      const { data: uRow } = await sb.from('allie_users').select('*').eq('id', id).maybeSingle();
      if (!uRow) return res.status(404).json({ error: 'User not found' });
      return res.json(await getUserWithOrders(mapUserFromDb(uRow)));
    }

    if (isDbConnected()) {
      const user = await User.findById(id);
      if (!user) return res.status(404).json({ error: 'User not found' });
      return res.json(await getUserWithOrders(user));
    }

    const db = readLocalDb();
    const user = (db.users || []).find((u) => u._id === id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(await getUserWithOrders(user));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/auth/users/:id (Super Admin: change role or ban/unban)
router.patch('/users/:id', requireSuperAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { role, isBanned } = req.body;
    const updates = {};
    if (role && ['user', 'admin', 'superadmin'].includes(role)) updates.role = role;
    if (typeof isBanned === 'boolean') updates.isBanned = isBanned;

    if (
      String(req.user._id) === String(id) &&
      (updates.isBanned || (updates.role && updates.role !== 'superadmin'))
    ) {
      return res
        .status(400)
        .json({ error: 'Cannot demote or ban your own active Super Admin account.' });
    }

    if (isSupabaseDbReady()) {
      const sb = getSupabaseAdmin();
      const patch = { updated_at: new Date().toISOString() };
      if (updates.role) patch.role = updates.role;
      if (typeof updates.isBanned === 'boolean') patch.is_banned = updates.isBanned;
      const { data: uRow, error } = await sb
        .from('allie_users')
        .update(patch)
        .eq('id', id)
        .select('*')
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!uRow) return res.status(404).json({ error: 'User not found' });
      return res.json(mapUserFromDb(uRow));
    }

    if (isDbConnected()) {
      const user = await User.findByIdAndUpdate(id, updates, { new: true });
      if (!user) return res.status(404).json({ error: 'User not found' });
      return res.json(user);
    }

    const db = readLocalDb();
    const idx = db.users.findIndex((u) => u._id === id);
    if (idx === -1) return res.status(404).json({ error: 'User not found' });
    db.users[idx] = { ...db.users[idx], ...updates };
    writeLocalDb(db);
    res.json(db.users[idx]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/auth/users/:id (Super Admin)
router.delete('/users/:id', requireSuperAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    if (String(req.user._id) === String(id)) {
      return res.status(400).json({ error: 'Cannot delete your own active Super Admin account.' });
    }
    if (isSupabaseDbReady()) {
      const sb = getSupabaseAdmin();
      await sb.from('allie_users').delete().eq('id', id);
      return res.json({ deleted: true, id });
    }
    if (isDbConnected()) {
      await User.findByIdAndDelete(id);
      return res.json({ deleted: true, id });
    }
    const db = readLocalDb();
    db.users = db.users.filter((u) => u._id !== id);
    writeLocalDb(db);
    res.json({ deleted: true, id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
