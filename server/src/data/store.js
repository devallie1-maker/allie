import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { INITIAL_PRODUCTS, INITIAL_CONFIG } from './seedData.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BUNDLED_DB_PATH = path.join(__dirname, 'local-db.json');
const LOCAL_DB_PATH = process.env.VERCEL
  ? '/tmp/allie-local-db.json'
  : BUNDLED_DB_PATH;

const defaultData = {
  products: INITIAL_PRODUCTS,
  orders: [],
  users: [
    {
      _id: 'user-demo-superadmin',
      supabaseId: 'demo-superadmin',
      email: 'admin@ALLIE.store',
      fullName: 'ALLIE Commander',
      avatarUrl: '',
      provider: 'demo',
      role: 'superadmin',
      isBanned: false,
      phone: '',
      preferredSize: 'UK 8',
      defaultAddress: { line1: '', city: '', state: '', postalCode: '', country: 'India' },
      orderCount: 0,
      totalSpent: 0,
      lastOrderAt: null,
      orders: [],
      createdAt: new Date().toISOString(),
      lastLoginAt: new Date().toISOString(),
    },
  ],
  contacts: [],
  subscribers: [],
  config: INITIAL_CONFIG,
};

let memoryStore = null;

export function readLocalDb() {
  if (memoryStore) {
    return memoryStore;
  }
  try {
    const sourcePath = fs.existsSync(LOCAL_DB_PATH)
      ? LOCAL_DB_PATH
      : fs.existsSync(BUNDLED_DB_PATH)
        ? BUNDLED_DB_PATH
        : null;

    if (!sourcePath) {
      memoryStore = JSON.parse(JSON.stringify(defaultData));
      return memoryStore;
    }

    const raw = fs.readFileSync(sourcePath, 'utf-8');
    const parsed = JSON.parse(raw);
    memoryStore = {
      ...defaultData,
      ...parsed,
      config: { ...INITIAL_CONFIG, ...(parsed.config || {}) },
    };
    return memoryStore;
  } catch {
    memoryStore = JSON.parse(JSON.stringify(defaultData));
    return memoryStore;
  }
}

export function writeLocalDb(data) {
  memoryStore = data;
  try {
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.warn('[Store] Unable to persist local-db to disk:', err.message);
  }
}
