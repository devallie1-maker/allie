import 'dotenv/config';
import { getSupabaseAdmin } from './config/supabase.js';
import { readLocalDb } from './data/store.js';
import { INITIAL_PRODUCTS, INITIAL_CONFIG } from './data/seedData.js';

async function run() {
  const sb = getSupabaseAdmin();
  if (!sb) {
    console.error('[Seed] Supabase is not configured in server/.env.');
    process.exit(1);
  }

  const db = readLocalDb();
  const products = db.products?.length ? db.products : INITIAL_PRODUCTS;
  const config = db.config || INITIAL_CONFIG;
  const users = db.users || [];
  const orders = db.orders || [];
  const contacts = db.contacts || [];
  const subscribers = db.subscribers || [];

  // 1. Site Config
  const { error: cfgErr } = await sb.from('allie_site_config').upsert({
    id: 'main',
    brand_name: config.brandName || 'ALLIE',
    hero_eyebrow: config.heroEyebrow || '',
    hero_title: config.heroTitle || 'ALLIE',
    hero_subtitle: config.heroSubtitle || '',
    hero_description: config.heroDescription || '',
    marquee_items: config.marqueeItems || [],
    contact_email: config.contactEmail || 'support.allie@gmail.com',
    dmca_email: config.dmcaEmail || 'legal@ALLIE.store',
    instagram_url: config.instagramUrl || 'https://instagram.com',
  });
  if (cfgErr) throw new Error(`Config seed failed: ${cfgErr.message}`);

  // 2. Products
  if (products.length) {
    const prodRows = products.map((p) => ({
      id: p._id,
      name: p.name,
      slug: p.slug,
      category: p.category || 'ALLIE / Footwear',
      type: p.type || 'shoes',
      price: Number(p.price),
      compare_at_price: p.compareAtPrice != null ? Number(p.compareAtPrice) : null,
      description: p.description,
      lore: p.lore || '',
      badge: p.badge || '',
      badge_color: p.badgeColor || 'green',
      image: p.image,
      gallery: p.gallery || [],
      sizes: p.sizes || ['UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10', 'UK 11'],
      stock: Number(p.stock ?? 20),
      featured: Boolean(p.featured),
      active: p.active !== false,
      seo_title: p.seoTitle || '',
      seo_description: p.seoDescription || '',
      created_at: p.createdAt || new Date().toISOString(),
    }));
    const { error: prodErr } = await sb
      .from('allie_products')
      .upsert(prodRows, { onConflict: 'slug' });
    if (prodErr) throw new Error(`Products seed failed: ${prodErr.message}`);
  }

  // 3. Users
  if (users.length) {
    const userRows = users.map((u) => ({
      id: u._id,
      supabase_id: u.supabaseId,
      email: u.email.toLowerCase(),
      full_name: u.fullName || '',
      avatar_url: u.avatarUrl || '',
      provider: u.provider || 'oauth',
      role: u.role || 'user',
      is_banned: Boolean(u.isBanned),
      phone: u.phone || '',
      preferred_size: u.preferredSize || 'UK 8',
      default_address: u.defaultAddress || {
        line1: '',
        city: '',
        state: '',
        postalCode: '',
        country: 'India',
      },
      order_count: Number(u.orderCount || 0),
      total_spent: Number(u.totalSpent || 0),
      last_order_at: u.lastOrderAt || null,
      orders: u.orders || [],
      last_login_at: u.lastLoginAt || new Date().toISOString(),
      created_at: u.createdAt || new Date().toISOString(),
    }));
    const { error: userErr } = await sb
      .from('allie_users')
      .upsert(userRows, { onConflict: 'email' });
    if (userErr) throw new Error(`Users seed failed: ${userErr.message}`);
  }

  // 4. Orders
  if (orders.length) {
    const orderRows = orders.map((o) => ({
      id: o._id,
      order_number: o.orderNumber,
      user_id: o.userId || null,
      customer_email: o.customerEmail.toLowerCase(),
      customer_name: o.customerName,
      customer_phone: o.customerPhone || '',
      shipping_address: o.shippingAddress || {},
      items: o.items || [],
      subtotal: Number(o.subtotal),
      shipping_fee: Number(o.shippingFee || 0),
      total: Number(o.total),
      currency: o.currency || 'INR',
      payment_method: o.paymentMethod || 'razorpay',
      payment_status: o.paymentStatus || 'pending',
      payment_id: o.paymentId || '',
      gateway_order_id: o.gatewayOrderId || '',
      order_status: o.orderStatus || 'pending',
      tracking_code: o.trackingCode || '',
      admin_notes: o.adminNotes || '',
      status_history: o.statusHistory || [],
      created_at: o.createdAt || new Date().toISOString(),
    }));
    const { error: ordErr } = await sb
      .from('allie_orders')
      .upsert(orderRows, { onConflict: 'order_number' });
    if (ordErr) throw new Error(`Orders seed failed: ${ordErr.message}`);
  }

  // 5. Contacts
  if (contacts.length) {
    const contactRows = contacts.map((c) => ({
      id: c._id,
      name: c.name,
      email: c.email,
      subject: c.subject || 'General Transmission',
      message: c.message,
      status: c.status || 'new',
      created_at: c.createdAt || new Date().toISOString(),
    }));
    const { error: contErr } = await sb.from('allie_contacts').upsert(contactRows);
    if (contErr) throw new Error(`Contacts seed failed: ${contErr.message}`);
  }

  // 6. Subscribers
  if (subscribers.length) {
    const subRows = subscribers.map((s) => ({
      id: s._id,
      email: s.email.toLowerCase(),
      source: s.source || 'signal_newsletter',
      created_at: s.createdAt || new Date().toISOString(),
    }));
    const { error: subErr } = await sb
      .from('allie_subscribers')
      .upsert(subRows, { onConflict: 'email' });
    if (subErr) throw new Error(`Subscribers seed failed: ${subErr.message}`);
  }

  console.log(
    `[Seed] Migrated to Supabase Postgres: ${products.length} products, ${users.length} users, ${orders.length} orders, ${contacts.length} contacts, ${subscribers.length} subscribers.`
  );
}

run().catch((err) => {
  console.error(err.message);
  process.exit(1);
});

