# ALLIE — Go-Live Deployment Guide

This MERN stack application is designed so you can go live in under an hour:

## 1. Local Development (Works Immediately)
```bash
npm run dev
```
- **Frontend**: `http://localhost:5173`
- **Backend API**: `http://localhost:5000`
- Without `.env` keys, the app automatically runs in local fallback mode (pre-seeded alien footwear catalog, Demo Super Admin login, and Demo Checkout) so you can preview and test everything immediately.

## 2. Connect Production Services (Go Live)
1. **MongoDB Atlas**
   - Create a free M0 cluster on [MongoDB Atlas](https://www.mongodb.com/atlas).
   - Copy the connection string into `server/.env` as `MONGODB_URI`.
   - Run `npm run seed` to populate the initial ALLIE shoe collection.

2. **Supabase (OAuth + Image Storage)**
   - Create a project on [Supabase](https://supabase.com).
   - In **Authentication → Providers**, enable **Google** and/or **GitHub** OAuth.
   - In **Storage**, create a public bucket named `ALLIE-products` for Super Admin shoe image uploads.
   - Add `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY` to `server/.env`, and `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` to `client/.env`.
   - Set `SUPER_ADMIN_EMAIL` in `server/.env` to your email so you are automatically granted `superadmin` access on first sign-in.

3. **Payment Gateway (Razorpay / Stripe)**
   - Add `RAZORPAY_KEY_ID` + `RAZORPAY_KEY_SECRET` (and `VITE_RAZORPAY_KEY_ID` in `client/.env`) and/or `STRIPE_SECRET_KEY`.

## 3. Deploy to Production (1-Click Render or Split Vercel + Render)
- **Single-Server Deploy (Render)**: Push to GitHub and connect `render.yaml` (`npm run install:all && npm run build`, start `npm start`). Express serves both `/api/*` and the built React `client/dist`.
- **SEO Verification**: Once live, submit `https://yourdomain.com/sitemap.xml` to Google Search Console.

