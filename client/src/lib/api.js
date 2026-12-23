import { supabase } from './supabase';

const API_BASE = import.meta.env.VITE_API_URL || '/api';
export const SUPER_TOKEN_STORAGE_KEY = 'ALLIE_super_token';

export async function apiFetch(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (supabase) {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  } else {
    const demoUser = localStorage.getItem('ALLIE_demo_user');
    if (demoUser) {
      headers['x-demo-user'] = demoUser;
    }
  }

  const superToken = sessionStorage.getItem(SUPER_TOKEN_STORAGE_KEY);
  if (superToken) {
    headers['x-super-token'] = superToken;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    cache: 'no-store',
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (data.code === 'SUPER_KEY_REQUIRED' || data.code === 'SUPER_ADMIN_ROLE_REQUIRED') {
      sessionStorage.removeItem(SUPER_TOKEN_STORAGE_KEY);
    }
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.code = data.code;
    err.status = res.status;
    throw err;
  }
  return data;
}
