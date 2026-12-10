import crypto from 'crypto';
import { getSupabaseAdmin } from '../config/supabase.js';
import { isSupabaseDbReady, mapUserFromDb } from '../config/supabaseDb.js';
import { isDbConnected } from '../config/db.js';
import User from '../models/User.js';
import { readLocalDb, writeLocalDb } from '../data/store.js';

const SUPER_TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

const EMPTY_ADDRESS = {
  line1: '',
  city: '',
  state: '',
  postalCode: '',
  country: 'India',
};

export function getSuperAdminKey() {
  return (process.env.SUPER_ADMIN_KEY || '').trim();
}

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function verifySuperKey(inputKey) {
  const configured = getSuperAdminKey();
  if (!configured) return false;
  return safeEqual(String(inputKey || '').trim(), configured);
}

export function signSuperToken(user) {
  const secret = getSuperAdminKey();
  if (!secret) return null;
  const payload = Buffer.from(
    JSON.stringify({
      uid: String(user._id),
      sid: user.supabaseId,
      email: user.email,
      exp: Date.now() + SUPER_TOKEN_TTL_MS,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySuperToken(token, user) {
  const secret = getSuperAdminKey();
  if (!secret || !token || typeof token !== 'string' || !user) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  if (!safeEqual(sig, expectedSig)) return false;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.exp || data.exp < Date.now()) return false;
    return data.uid === String(user._id) || data.sid === user.supabaseId;
  } catch {
    return false;
  }
}

export function hasSuperClearance(req) {
  const token = req.headers['x-super-token'];
  if (token && verifySuperToken(token, req.user)) return true;
  const directKey = req.headers['x-super-key'];
  if (directKey && verifySuperKey(directKey)) return true;
  return false;
}

async function syncUserProfile({ supabaseId, email, fullName, avatarUrl, provider, phone, phoneVerified }) {
  const superAdminEmail = (process.env.SUPER_ADMIN_EMAIL || 'admin@ALLIE.store').toLowerCase();
  const normalizedEmail = (email || (phone ? `${phone.replace(/[^0-9]/g, '')}@phone.allie.local` : '')).toLowerCase();
  const isBootstrapAdmin = normalizedEmail === superAdminEmail;

  if (isSupabaseDbReady()) {
    const sb = getSupabaseAdmin();
    const { data: existing } = await sb
      .from('allie_users')
      .select('*')
      .or(`supabase_id.eq.${supabaseId},email.eq.${normalizedEmail}`)
      .limit(1)
      .maybeSingle();

    const nowIso = new Date().toISOString();
    if (!existing) {
      const row = {
        id: `user-${Date.now()}`,
        supabase_id: supabaseId,
        email: normalizedEmail,
        full_name: fullName || (phone ? `Member ${phone.slice(-4)}` : normalizedEmail.split('@')[0]),
        avatar_url: avatarUrl || '',
        provider: provider || 'oauth',
        role: isBootstrapAdmin ? 'superadmin' : 'user',
        is_banned: false,
        phone: phone || '',
        phone_verified: Boolean(phoneVerified),
        preferred_size: 'UK 8',
        default_address: { ...EMPTY_ADDRESS },
        order_count: 0,
        total_spent: 0,
        orders: [],
        last_login_at: nowIso,
      };
      const { data: inserted, error } = await sb
        .from('allie_users')
        .insert(row)
        .select('*')
        .single();
      if (error) throw new Error(error.message);
      return mapUserFromDb(inserted);
    }

    const patch = {
      supabase_id: supabaseId,
      last_login_at: nowIso,
      updated_at: nowIso,
    };
    if (fullName && !existing.full_name) patch.full_name = fullName;
    if (avatarUrl) patch.avatar_url = avatarUrl;
    if (phone) patch.phone = phone;
    if (phoneVerified) patch.phone_verified = true;
    if (provider && existing.provider === 'email') patch.provider = provider;
    if (isBootstrapAdmin && existing.role !== 'superadmin') patch.role = 'superadmin';

    const { data: updated, error } = await sb
      .from('allie_users')
      .update(patch)
      .eq('id', existing.id)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return mapUserFromDb(updated);
  }

  if (isDbConnected()) {
    let user = await User.findOne({ $or: [{ supabaseId }, { email: email.toLowerCase() }] });
    if (!user) {
      user = await User.create({
        supabaseId,
        email: email.toLowerCase(),
        fullName: fullName || email.split('@')[0],
        avatarUrl: avatarUrl || '',
        provider: provider || 'oauth',
        role: isBootstrapAdmin ? 'superadmin' : 'user',
        phone: '',
        preferredSize: 'UK 8',
        defaultAddress: { ...EMPTY_ADDRESS },
        orderCount: 0,
        totalSpent: 0,
        orders: [],
        lastLoginAt: new Date(),
      });
    } else {
      user.supabaseId = supabaseId;
      if (fullName && !user.fullName) user.fullName = fullName;
      if (avatarUrl) user.avatarUrl = avatarUrl;
      if (provider && user.provider === 'email') user.provider = provider;
      if (isBootstrapAdmin && user.role !== 'superadmin') {
        user.role = 'superadmin';
      }
      user.lastLoginAt = new Date();
      await user.save();
    }
    return user.toObject();
  }

  // Local fallback store
  const db = readLocalDb();
  let idx = db.users.findIndex(
    (u) => u.supabaseId === supabaseId || u.email.toLowerCase() === email.toLowerCase()
  );

  if (idx === -1) {
    const newUser = {
      _id: `user-${Date.now()}`,
      supabaseId,
      email: email.toLowerCase(),
      fullName: fullName || email.split('@')[0],
      avatarUrl: avatarUrl || '',
      provider: provider || 'oauth',
      role: isBootstrapAdmin ? 'superadmin' : 'user',
      isBanned: false,
      phone: '',
      preferredSize: 'UK 8',
      defaultAddress: { ...EMPTY_ADDRESS },
      orderCount: 0,
      totalSpent: 0,
      lastOrderAt: null,
      orders: [],
      createdAt: new Date().toISOString(),
      lastLoginAt: new Date().toISOString(),
    };
    db.users.push(newUser);
    writeLocalDb(db);
    return newUser;
  }

  db.users[idx] = {
    ...db.users[idx],
    supabaseId,
    fullName: db.users[idx].fullName || fullName || email.split('@')[0],
    avatarUrl: avatarUrl || db.users[idx].avatarUrl || '',
    provider: provider || db.users[idx].provider || 'oauth',
    role: isBootstrapAdmin ? 'superadmin' : db.users[idx].role,
    phone: db.users[idx].phone || '',
    preferredSize: db.users[idx].preferredSize || 'UK 8',
    defaultAddress: { ...EMPTY_ADDRESS, ...(db.users[idx].defaultAddress || {}) },
    orderCount: db.users[idx].orderCount || 0,
    totalSpent: db.users[idx].totalSpent || 0,
    orders: db.users[idx].orders || [],
    lastLoginAt: new Date().toISOString(),
  };
  writeLocalDb(db);
  return db.users[idx];
}

export async function optionalAuth(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    const supabase = getSupabaseAdmin();

    if (token && supabase) {
      const { data, error } = await supabase.auth.getUser(token);
      if (!error && data?.user) {
        const sbUser = data.user;
        const user = await syncUserProfile({
          supabaseId: sbUser.id,
          email: sbUser.email,
          fullName: sbUser.user_metadata?.full_name || sbUser.user_metadata?.name || '',
          avatarUrl: sbUser.user_metadata?.avatar_url || '',
          provider: sbUser.app_metadata?.provider || 'oauth',
          phone: sbUser.phone || '',
          phoneVerified: Boolean(sbUser.phone_confirmed_at),
        });
        if (!user.isBanned) req.user = user;
      }
    } else if (!supabase && process.env.NODE_ENV !== 'production' && req.headers['x-demo-user']) {
      // Demo mode ONLY when Supabase env vars are not configured and not in production
      try {
        const parsed = JSON.parse(req.headers['x-demo-user']);
        if (parsed?.email) {
          const user = await syncUserProfile({
            supabaseId: parsed.supabaseId || `demo-${parsed.email}`,
            email: parsed.email,
            fullName: parsed.fullName || 'ALLIE Member',
            avatarUrl: '',
            provider: 'demo',
          });
          if (!user.isBanned) req.user = user;
        }
      } catch {
        // ignore invalid demo header
      }
    }
  } catch (err) {
    console.warn('[Auth] optionalAuth error:', err.message);
  }
  next();
}

export async function requireAuth(req, res, next) {
  await optionalAuth(req, res, () => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required. Please sign in.' });
    }
    if (req.user.isBanned) {
      return res.status(403).json({ error: 'Account suspended.' });
    }
    next();
  });
}

export async function requireSuperAdmin(req, res, next) {
  await requireAuth(req, res, () => {
    if (req.user.role !== 'superadmin') {
      return res.status(403).json({
        error: 'Super Admin role required.',
        code: 'SUPER_ADMIN_ROLE_REQUIRED',
      });
    }
    if (!getSuperAdminKey()) {
      return res.status(503).json({
        error: 'SUPER_ADMIN_KEY is not configured on the server.',
        code: 'SUPER_KEY_NOT_CONFIGURED',
      });
    }
    if (!hasSuperClearance(req)) {
      return res.status(403).json({
        error: 'Super Key clearance required.',
        code: 'SUPER_KEY_REQUIRED',
      });
    }
    next();
  });
}

