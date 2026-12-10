import { createContext, useContext, useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { apiFetch, SUPER_TOKEN_STORAGE_KEY } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [userOrders, setUserOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [superKeyUnlocked, setSuperKeyUnlocked] = useState(false);

  const checkSuperKeyStatus = async (currentUser) => {
    if (!currentUser || currentUser.role !== 'superadmin') {
      sessionStorage.removeItem(SUPER_TOKEN_STORAGE_KEY);
      setSuperKeyUnlocked(false);
      return false;
    }
    const token = sessionStorage.getItem(SUPER_TOKEN_STORAGE_KEY);
    if (!token) {
      setSuperKeyUnlocked(false);
      return false;
    }
    try {
      const status = await apiFetch('/auth/super-key/status');
      const unlocked = Boolean(status.unlocked);
      if (!unlocked) sessionStorage.removeItem(SUPER_TOKEN_STORAGE_KEY);
      setSuperKeyUnlocked(unlocked);
      return unlocked;
    } catch {
      sessionStorage.removeItem(SUPER_TOKEN_STORAGE_KEY);
      setSuperKeyUnlocked(false);
      return false;
    }
  };

  const syncMe = async () => {
    try {
      const res = await apiFetch('/auth/me');
      setUser(res.user);
      setUserOrders(res.orders || []);
      await checkSuperKeyStatus(res.user);
      return res;
    } catch {
      setUser(null);
      setUserOrders([]);
      setSuperKeyUnlocked(false);
      return null;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isSupabaseConfigured && supabase) {
      supabase.auth.getSession().then(({ data }) => {
        if (data?.session) {
          syncMe();
        } else {
          setLoading(false);
        }
      });

      const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
        if (session) {
          syncMe();
        } else {
          setUser(null);
          setUserOrders([]);
          setSuperKeyUnlocked(false);
          sessionStorage.removeItem(SUPER_TOKEN_STORAGE_KEY);
          setLoading(false);
        }
      });

      return () => listener.subscription.unsubscribe();
    } else {
      const saved = localStorage.getItem('ALLIE_demo_user');
      if (saved) {
        syncMe();
      } else {
        setLoading(false);
      }
    }
  }, []);

  const signInWithOAuth = async (provider) => {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: window.location.origin + window.location.pathname },
      });
      if (error) throw error;
      return;
    }
    // Local dev demo OAuth simulation when Supabase keys aren't set yet
    const demoUser = {
      supabaseId: `demo-${provider}-${Date.now()}`,
      email: provider === 'superadmin' ? 'admin@ALLIE.store' : `explorer@ALLIE.store`,
      fullName: provider === 'superadmin' ? 'ALLIE Commander' : 'Sector Explorer',
    };
    localStorage.setItem('ALLIE_demo_user', JSON.stringify(demoUser));
    await syncMe();
    setAuthModalOpen(false);
  };

  const signInWithEmail = async (email) => {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: window.location.origin + window.location.pathname },
      });
      if (error) throw error;
      return { magicLinkSent: true };
    }
    const demoUser = {
      supabaseId: `demo-${email}`,
      email,
      fullName: email.split('@')[0],
    };
    localStorage.setItem('ALLIE_demo_user', JSON.stringify(demoUser));
    await syncMe();
    setAuthModalOpen(false);
    return { magicLinkSent: false };
  };

  const signInWithPassword = async (email, password) => {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      await syncMe();
      setAuthModalOpen(false);
      return;
    }
    await signInWithEmail(email);
  };

  const sendPhoneOtp = async (phone) => {
    const cleanPhone = String(phone || '').trim();
    if (!cleanPhone.startsWith('+')) {
      throw new Error('Include country code (e.g. +919876543210).');
    }
    if (isSupabaseConfigured && supabase) {
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData?.session) {
        const { error } = await supabase.auth.updateUser({ phone: cleanPhone });
        if (error) throw error;
        return { mode: 'phone_change' };
      }
      const { error } = await supabase.auth.signInWithOtp({ phone: cleanPhone });
      if (error) throw error;
      return { mode: 'sms' };
    }
    throw new Error('Supabase Phone OTP requires Supabase configuration.');
  };

  const verifyPhoneOtp = async (phone, token, mode = 'sms') => {
    const cleanPhone = String(phone || '').trim();
    const cleanToken = String(token || '').trim();
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.verifyOtp({
        phone: cleanPhone,
        token: cleanToken,
        type: mode === 'phone_change' ? 'phone_change' : 'sms',
      });
      if (error) throw error;
      await syncMe();
      setAuthModalOpen(false);
      return true;
    }
    throw new Error('Supabase Phone OTP requires Supabase configuration.');
  };

  const updateProfile = async (profilePayload) => {
    const res = await apiFetch('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(profilePayload),
    });
    setUser(res.user);
    setUserOrders(res.orders || userOrders);
    return res.user;
  };

  const verifySuperKey = async (superKey) => {
    const res = await apiFetch('/auth/super-key/verify', {
      method: 'POST',
      body: JSON.stringify({ superKey }),
    });
    if (res.superToken) {
      sessionStorage.setItem(SUPER_TOKEN_STORAGE_KEY, res.superToken);
      setSuperKeyUnlocked(true);
    }
    return res;
  };

  const lockSuperAdmin = () => {
    sessionStorage.removeItem(SUPER_TOKEN_STORAGE_KEY);
    setSuperKeyUnlocked(false);
  };

  const signOut = async () => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    }
    localStorage.removeItem('ALLIE_demo_user');
    sessionStorage.removeItem(SUPER_TOKEN_STORAGE_KEY);
    setUser(null);
    setUserOrders([]);
    setSuperKeyUnlocked(false);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        userOrders,
        loading,
        isSuperAdmin: user?.role === 'superadmin',
        superKeyUnlocked,
        authModalOpen,
        setAuthModalOpen,
        signInWithOAuth,
        signInWithEmail,
        signInWithPassword,
        sendPhoneOtp,
        verifyPhoneOtp,
        updateProfile,
        verifySuperKey,
        lockSuperAdmin,
        signOut,
        refreshUser: syncMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
