import { getSupabaseAdmin } from './supabase.js';

let supabaseDbReady = false;

export const isSupabaseDbReady = () => supabaseDbReady;

export async function initSupabaseDb() {
  const sb = getSupabaseAdmin();
  if (!sb) {
    supabaseDbReady = false;
    return false;
  }

  try {
    const { error } = await sb.from('allie_site_config').select('id').limit(1);
    if (error) {
      console.warn(
        `[DB] Supabase Postgres tables not ready (${error.message}). Run server/supabase-schema.sql in Supabase SQL Editor, then run "npm run seed:supabase".`
      );
      supabaseDbReady = false;
      return false;
    }
    supabaseDbReady = true;
    console.log('[DB] Supabase Postgres connected.');
    return true;
  } catch (err) {
    console.warn(`[DB] Supabase Postgres check failed (${err.message}).`);
    supabaseDbReady = false;
    return false;
  }
}

// Row mappers between Postgres snake_case and App camelCase (_id)
export const mapUserFromDb = (r) =>
  !r
    ? null
    : {
        _id: r.id,
        supabaseId: r.supabase_id,
        email: r.email,
        fullName: r.full_name || '',
        avatarUrl: r.avatar_url || '',
        provider: r.provider || 'oauth',
        role: r.role || 'user',
        isBanned: Boolean(r.is_banned),
        phone: r.phone || '',
        preferredSize: r.preferred_size || 'UK 8',
        defaultAddress: r.default_address || {
          line1: '',
          city: '',
          state: '',
          postalCode: '',
          country: 'India',
        },
        orderCount: Number(r.order_count || 0),
        totalSpent: Number(r.total_spent || 0),
        lastOrderAt: r.last_order_at || null,
        orders: r.orders || [],
        lastLoginAt: r.last_login_at,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      };

export const mapProductFromDb = (r) =>
  !r
    ? null
    : {
        _id: r.id,
        name: r.name,
        slug: r.slug,
        category: r.category,
        type: r.type,
        price: Number(r.price),
        compareAtPrice: r.compare_at_price != null ? Number(r.compare_at_price) : null,
        description: r.description,
        lore: r.lore || '',
        badge: r.badge || '',
        badgeColor: r.badge_color || 'green',
        image: r.image,
        gallery: r.gallery || [],
        sizes: r.sizes || ['UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10', 'UK 11'],
        stock: Number(r.stock ?? 20),
        featured: Boolean(r.featured),
        active: r.active !== false,
        seoTitle: r.seo_title || '',
        seoDescription: r.seo_description || '',
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      };

export const mapOrderFromDb = (r) =>
  !r
    ? null
    : {
        _id: r.id,
        orderNumber: r.order_number,
        userId: r.user_id || null,
        customerEmail: r.customer_email,
        customerName: r.customer_name,
        customerPhone: r.customer_phone || '',
        shippingAddress: r.shipping_address || {},
        items: r.items || [],
        subtotal: Number(r.subtotal),
        shippingFee: Number(r.shipping_fee || 0),
        total: Number(r.total),
        currency: r.currency || 'INR',
        paymentMethod: r.payment_method || 'razorpay',
        paymentStatus: r.payment_status || 'pending',
        paymentId: r.payment_id || '',
        gatewayOrderId: r.gateway_order_id || '',
        orderStatus: r.order_status || 'pending',
        trackingCode: r.tracking_code || '',
        adminNotes: r.admin_notes || '',
        statusHistory: r.status_history || [],
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      };

export const mapContactFromDb = (r) =>
  !r
    ? null
    : {
        _id: r.id,
        name: r.name,
        email: r.email,
        subject: r.subject,
        message: r.message,
        status: r.status || 'new',
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      };

export const mapSubscriberFromDb = (r) =>
  !r
    ? null
    : {
        _id: r.id,
        email: r.email || '',
        whatsapp: r.whatsapp || '',
        source: r.source || 'notify_launch',
        createdAt: r.created_at,
      };

export const mapConfigFromDb = (r) => {
  if (!r) return null;
  const rawMarquee = Array.isArray(r.marquee_items) ? r.marquee_items : [];
  const layoutPrefix = '__ALLIE_LAYOUT__:';
  let layoutSettings = {};
  const marqueeItems = [];
  for (const item of rawMarquee) {
    if (typeof item === 'string' && item.startsWith(layoutPrefix)) {
      try {
        layoutSettings = JSON.parse(item.slice(layoutPrefix.length)) || {};
      } catch {
        layoutSettings = {};
      }
    } else {
      marqueeItems.push(item);
    }
  }
  return {
    key: r.id,
    brandName: r.brand_name,
    heroEyebrow: r.hero_eyebrow,
    heroTitle: r.hero_title,
    heroSubtitle: r.hero_subtitle,
    heroDescription: r.hero_description,
    marqueeItems,
    layoutSettings,
    contactEmail: r.contact_email,
    dmcaEmail: r.dmca_email,
    instagramUrl: r.instagram_url,
    countdownEnabled: r.countdown_enabled !== false,
    updatedAt: r.updated_at,
  };
};

