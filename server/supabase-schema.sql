-- ALLIE Footwear — Supabase Postgres Schema
-- Run this in Supabase Dashboard -> SQL Editor -> New Query

create table if not exists public.allie_users (
  id text primary key,
  supabase_id text unique not null,
  email text unique not null,
  full_name text default '',
  avatar_url text default '',
  provider text default 'oauth',
  role text not null default 'user' check (role in ('user', 'admin', 'superadmin')),
  is_banned boolean not null default false,
  phone text default '',
  preferred_size text default 'UK 8',
  default_address jsonb not null default '{"line1":"","city":"","state":"","postalCode":"","country":"India"}'::jsonb,
  order_count integer not null default 0,
  total_spent numeric not null default 0,
  last_order_at timestamptz,
  orders jsonb not null default '[]'::jsonb,
  last_login_at timestamptz default now(),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.allie_products (
  id text primary key,
  name text not null,
  slug text unique not null,
  category text default 'ALLIE / Footwear',
  type text default 'shoes',
  price numeric not null,
  compare_at_price numeric,
  description text not null,
  lore text default '',
  badge text default '',
  badge_color text default 'green',
  image text not null,
  gallery jsonb not null default '[]'::jsonb,
  sizes jsonb not null default '["UK 6","UK 7","UK 8","UK 9","UK 10","UK 11"]'::jsonb,
  stock integer not null default 20,
  featured boolean not null default false,
  active boolean not null default true,
  seo_title text default '',
  seo_description text default '',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.allie_orders (
  id text primary key,
  order_number text unique not null,
  user_id text,
  customer_email text not null,
  customer_name text not null,
  customer_phone text default '',
  shipping_address jsonb not null default '{}'::jsonb,
  items jsonb not null default '[]'::jsonb,
  subtotal numeric not null,
  shipping_fee numeric not null default 0,
  total numeric not null,
  currency text not null default 'INR',
  payment_method text not null default 'razorpay',
  payment_status text not null default 'pending',
  payment_id text default '',
  gateway_order_id text default '',
  order_status text not null default 'pending',
  tracking_code text default '',
  admin_notes text default '',
  status_history jsonb not null default '[]'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.allie_contacts (
  id text primary key,
  name text not null,
  email text not null,
  subject text default 'General Transmission',
  message text not null,
  status text not null default 'new',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.allie_subscribers (
  id text primary key,
  email text default '',
  whatsapp text default '',
  source text default 'notify_launch',
  created_at timestamptz default now()
);

create table if not exists public.allie_site_config (
  id text primary key default 'main',
  brand_name text default 'ALLIE',
  hero_eyebrow text default 'ALLIE / SECTOR 09 — EXTRATERRESTRIAL DROP',
  hero_title text default 'ALLIE',
  hero_subtitle text default 'BEYOND ORDINARY',
  hero_description text default '',
  marquee_items jsonb not null default '[]'::jsonb,
  contact_email text default 'support.allie@gmail.com',
  dmca_email text default 'legal@ALLIE.store',
  instagram_url text default 'https://instagram.com',
  countdown_enabled boolean not null default true,
  updated_at timestamptz default now()
);

-- Grant full access to Supabase service_role for backend API
grant usage on schema public to service_role, anon, authenticated;
grant all on table
  public.allie_users,
  public.allie_products,
  public.allie_orders,
  public.allie_contacts,
  public.allie_subscribers,
  public.allie_site_config
to service_role;

