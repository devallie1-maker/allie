import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

import { connectDB, isDbConnected } from './config/db.js';
import { initSupabaseDb, isSupabaseDbReady } from './config/supabaseDb.js';
import productsRoutes from './routes/products.js';
import ordersRoutes from './routes/orders.js';
import authRoutes from './routes/auth.js';
import publicRoutes from './routes/public.js';
import adminRoutes from './routes/admin.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 5000;

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  })
);
app.use(
  cors({
    origin: process.env.CLIENT_URL
      ? [process.env.CLIENT_URL, 'http://localhost:5173', 'http://localhost:5174']
      : true,
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' }));
app.use(morgan('dev'));

// Ensure DB/Supabase connections initialize once (and retry if a previous cold start failed)
let initPromise = null;
function ensureInitialized() {
  if (!initPromise) {
    initPromise = Promise.all([connectDB(), initSupabaseDb()]).finally(() => {
      if (!isDbConnected() && !isSupabaseDbReady()) {
        initPromise = null;
      }
    });
  }
  return initPromise;
}

app.use(async (_req, _res, next) => {
  await ensureInitialized();
  next();
});

app.use('/api', (_req, res, next) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  next();
});

// API Routes
app.use('/api/products', productsRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', publicRoutes);

// Serve sitemap.xml at root too for SEO crawlers
app.get('/sitemap.xml', (req, res) => res.redirect(301, '/api/sitemap.xml'));

// Serve built React frontend in non-Vercel production if present
if (!process.env.VERCEL) {
  const clientDist = path.resolve(__dirname, '../../client/dist');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  ensureInitialized().then(() => {
    app.listen(PORT, () => {
      console.log(`[ALLIE] Server running on http://localhost:${PORT}`);
    });
  });
}

export default app;

