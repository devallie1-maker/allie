import User from '../models/User.js';
import Order from '../models/Order.js';
import { isDbConnected } from '../config/db.js';
import { getSupabaseAdmin } from '../config/supabase.js';
import { isSupabaseDbReady, mapOrderFromDb, mapUserFromDb } from '../config/supabaseDb.js';
import { readLocalDb, writeLocalDb } from '../data/store.js';

export function matchUserOrder(order, user) {
  if (!order || !user) return false;
  const uidMatch = order.userId && String(order.userId) === String(user._id);
  const emailMatch =
    order.customerEmail &&
    user.email &&
    order.customerEmail.toLowerCase() === user.email.toLowerCase();
  return Boolean(uidMatch || emailMatch);
}

export function computeOrderStats(orders = []) {
  const sorted = [...orders].sort(
    (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
  );
  const totalSpent = sorted
    .filter((o) => o.paymentStatus === 'paid')
    .reduce((sum, o) => sum + Number(o.total || 0), 0);
  return {
    orderCount: sorted.length,
    totalSpent,
    lastOrderAt: sorted[0]?.createdAt || null,
    orders: sorted.map((o) => o.orderNumber),
  };
}

export function enrichUserWithOrders(user, allOrders = []) {
  const userObj = typeof user.toObject === 'function' ? user.toObject() : { ...user };
  const matched = allOrders.filter((o) => matchUserOrder(o, userObj));
  const stats = computeOrderStats(matched);
  return {
    ...userObj,
    phone: userObj.phone || '',
    preferredSize: userObj.preferredSize || 'UK 8',
    defaultAddress: {
      line1: '',
      city: '',
      state: '',
      postalCode: '',
      country: 'India',
      ...(userObj.defaultAddress || {}),
    },
    ...stats,
  };
}

export async function getUserWithOrders(user) {
  if (isSupabaseDbReady()) {
    const sb = getSupabaseAdmin();
    const email = String(user.email || '').toLowerCase();
    const { data: orderRows } = await sb
      .from('allie_orders')
      .select('*')
      .or(`user_id.eq.${user._id},customer_email.eq.${email}`)
      .order('created_at', { ascending: false });
    const orders = (orderRows || []).map(mapOrderFromDb);
    return {
      user: enrichUserWithOrders(user, orders),
      orders,
    };
  }

  if (isDbConnected()) {
    const orders = await Order.find({
      $or: [{ userId: String(user._id) }, { customerEmail: user.email.toLowerCase() }],
    }).sort({ createdAt: -1 });
    return {
      user: enrichUserWithOrders(user, orders),
      orders,
    };
  }

  const db = readLocalDb();
  const orders = (db.orders || [])
    .filter((o) => matchUserOrder(o, user))
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  return {
    user: enrichUserWithOrders(user, orders),
    orders,
  };
}

export async function syncOrderToUserProfile({
  userId,
  customerEmail,
  customerName,
  customerPhone,
  shippingAddress,
  saveToProfile = true,
}) {
  const email = (customerEmail || '').toLowerCase().trim();

  if (isSupabaseDbReady()) {
    const sb = getSupabaseAdmin();
    const filter = userId ? `id.eq.${userId},email.eq.${email}` : `email.eq.${email}`;
    const { data: userRow } = await sb
      .from('allie_users')
      .select('*')
      .or(filter)
      .limit(1)
      .maybeSingle();
    if (!userRow) return null;

    const { data: orderRows } = await sb
      .from('allie_orders')
      .select('*')
      .or(`user_id.eq.${userRow.id},customer_email.eq.${userRow.email.toLowerCase()}`)
      .order('created_at', { ascending: false });
    const stats = computeOrderStats((orderRows || []).map(mapOrderFromDb));

    const patch = {
      order_count: stats.orderCount,
      total_spent: stats.totalSpent,
      last_order_at: stats.lastOrderAt,
      orders: stats.orders,
      updated_at: new Date().toISOString(),
    };

    if (saveToProfile) {
      if (!userRow.full_name && customerName) patch.full_name = customerName;
      if (customerPhone) patch.phone = customerPhone;
      if (shippingAddress?.line1) {
        patch.default_address = {
          line1: shippingAddress.line1 || userRow.default_address?.line1 || '',
          city: shippingAddress.city || userRow.default_address?.city || '',
          state: shippingAddress.state || userRow.default_address?.state || '',
          postalCode: shippingAddress.postalCode || userRow.default_address?.postalCode || '',
          country: shippingAddress.country || userRow.default_address?.country || 'India',
        };
      }
    }

    const { data: updated } = await sb
      .from('allie_users')
      .update(patch)
      .eq('id', userRow.id)
      .select('*')
      .single();
    return mapUserFromDb(updated);
  }

  if (isDbConnected()) {
    const query = userId ? { $or: [{ _id: userId }, { email }] } : { email };
    const user = await User.findOne(query);
    if (!user) return null;

    const orders = await Order.find({
      $or: [{ userId: String(user._id) }, { customerEmail: user.email.toLowerCase() }],
    }).sort({ createdAt: -1 });
    const stats = computeOrderStats(orders);

    user.orderCount = stats.orderCount;
    user.totalSpent = stats.totalSpent;
    user.lastOrderAt = stats.lastOrderAt;
    user.orders = stats.orders;

    if (saveToProfile) {
      if (!user.fullName && customerName) user.fullName = customerName;
      if (customerPhone) user.phone = customerPhone;
      if (shippingAddress?.line1) {
        user.defaultAddress = {
          line1: shippingAddress.line1 || user.defaultAddress?.line1 || '',
          city: shippingAddress.city || user.defaultAddress?.city || '',
          state: shippingAddress.state || user.defaultAddress?.state || '',
          postalCode: shippingAddress.postalCode || user.defaultAddress?.postalCode || '',
          country: shippingAddress.country || user.defaultAddress?.country || 'India',
        };
      }
    }

    await user.save();
    return user.toObject();
  }

  const db = readLocalDb();
  const idx = db.users.findIndex(
    (u) => (userId && u._id === userId) || (email && u.email.toLowerCase() === email)
  );
  if (idx === -1) return null;

  const user = db.users[idx];
  const matched = (db.orders || []).filter((o) => matchUserOrder(o, user));
  const stats = computeOrderStats(matched);

  const nextUser = {
    ...user,
    orderCount: stats.orderCount,
    totalSpent: stats.totalSpent,
    lastOrderAt: stats.lastOrderAt,
    orders: stats.orders,
  };

  if (saveToProfile) {
    if (!nextUser.fullName && customerName) nextUser.fullName = customerName;
    if (customerPhone) nextUser.phone = customerPhone;
    if (shippingAddress?.line1) {
      nextUser.defaultAddress = {
        line1: shippingAddress.line1 || nextUser.defaultAddress?.line1 || '',
        city: shippingAddress.city || nextUser.defaultAddress?.city || '',
        state: shippingAddress.state || nextUser.defaultAddress?.state || '',
        postalCode: shippingAddress.postalCode || nextUser.defaultAddress?.postalCode || '',
        country: shippingAddress.country || nextUser.defaultAddress?.country || 'India',
      };
    }
  }

  db.users[idx] = nextUser;
  writeLocalDb(db);
  return nextUser;
}

