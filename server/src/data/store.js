import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { INITIAL_PRODUCTS, INITIAL_CONFIG } from './seedData.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCAL_DB_PATH = path.join(__dirname, 'local-db.json');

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

export function readLocalDb() {
  try {
    if (!fs.existsSync(LOCAL_DB_PATH)) {
      fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(defaultData, null, 2), 'utf-8');
      return JSON.parse(JSON.stringify(defaultData));
    }
    const raw = fs.readFileSync(LOCAL_DB_PATH, 'utf-8');
    const parsed = JSON.parse(raw);
    return {
      ...defaultData,
      ...parsed,
      config: { ...INITIAL_CONFIG, ...(parsed.config || {}) },
    };
  } catch {
    return JSON.parse(JSON.stringify(defaultData));
  }
}

export function writeLocalDb(data) {
  fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
}

