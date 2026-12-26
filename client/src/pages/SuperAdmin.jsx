import { useEffect, useRef, useState } from 'react';
import {
  Lock,
  Shield,
  RefreshCw,
  Download,
  Eye,
  Radio,
  Printer,
  Globe,
  Sliders,
  Sparkles,
  LayoutGrid,
  Images,
  Plus,
  Trash2,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { isSupabaseConfigured } from '../lib/supabase';
import { DEFAULT_IMAGE_ADJUST, processStudioImage } from '../lib/imageStudio';
import { DEFAULT_LAYOUT_SETTINGS, mergeLayoutSettings } from '../lib/layoutDefaults';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import SEO from '../components/SEO';

const EMPTY_PRODUCT = {
  name: '',
  category: 'ALLIE / Footwear',
  type: 'shoes',
  price: 7999,
  compareAtPrice: '',
  description: '',
  lore: '',
  badge: 'NEW / LIMITED',
  badgeColor: 'green',
  image: '',
  gallery: [],
  sizes: ['UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10', 'UK 11'],
  stock: 20,
  featured: true,
  active: true,
  seoTitle: '',
  seoDescription: '',
};

const ORDER_STATUSES = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];
const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refunded'];

export default function SuperAdmin() {
  const {
    user,
    isSuperAdmin,
    superKeyUnlocked,
    verifySuperKey,
    lockSuperAdmin,
    signInWithOAuth,
    signInWithEmail,
    signInWithPassword,
    signOut,
  } = useAuth();
  const { showToast } = useCart();

  const [adminEmail, setAdminEmail] = useState('dev.allie1@gmail.com');
  const [adminPassword, setAdminPassword] = useState('');
  const [authMsg, setAuthMsg] = useState('');
  const [superKeyInput, setSuperKeyInput] = useState('');
  const [unlocking, setUnlocking] = useState(false);

  const [tab, setTab] = useState('overview');
  const [stats, setStats] = useState({});
  const [connections, setConnections] = useState({});
  const [lowStockProducts, setLowStockProducts] = useState([]);
  const [recentOrders, setRecentOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [users, setUsers] = useState([]);
  const [contacts, setContacts] = useState([]);
  const [subscribers, setSubscribers] = useState([]);
  const [config, setConfig] = useState(null);

  const [autoSync, setAutoSync] = useState(true);
  const lastOrderCountRef = useRef(null);

  // Order hub filters & inspector
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [orderPaymentFilter, setOrderPaymentFilter] = useState('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [orderDraft, setOrderDraft] = useState(null);
  const [savingOrder, setSavingOrder] = useState(false);
  const [refundForm, setRefundForm] = useState({
    refundAmount: '',
    refundReference: '',
    refundReason: 'Customer requested refund',
  });
  const [refundingOrder, setRefundingOrder] = useState(false);

  // User search & inspector
  const [userSearch, setUserSearch] = useState('');
  const [selectedUserDetail, setSelectedUserDetail] = useState(null);

  // Product editor
  const [editingId, setEditingId] = useState(null);
  const [prodForm, setProdForm] = useState(EMPTY_PRODUCT);
  const [loading, setLoading] = useState(false);

  // Studio Image Auto-Fit & Editor state
  const [rawImageSrc, setRawImageSrc] = useState('');
  const [rawFileName, setRawFileName] = useState('product.jpg');
  const [imgAdjust, setImgAdjust] = useState(DEFAULT_IMAGE_ADJUST);
  const [imgPreview, setImgPreview] = useState('');
  const [processingImg, setProcessingImg] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiEditing, setAiEditing] = useState(false);
  const [galleryUrlInput, setGalleryUrlInput] = useState('');
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [uploadingDeptId, setUploadingDeptId] = useState('');

  const loadAll = async (silent = false) => {
    try {
      const [dash, prods, ords, usrs, conts, subs, cfg] = await Promise.all([
        apiFetch('/admin/dashboard'),
        apiFetch('/products?includeInactive=true'),
        apiFetch('/orders'),
        apiFetch('/auth/users'),
        apiFetch('/admin/contacts'),
        apiFetch('/admin/subscribers'),
        apiFetch('/config'),
      ]);
      const nextCount = (ords || []).length;
      if (
        silent &&
        lastOrderCountRef.current !== null &&
        nextCount > lastOrderCountRef.current
      ) {
        const diff = nextCount - lastOrderCountRef.current;
        showToast(`${diff} new incoming order${diff > 1 ? 's' : ''} received!`);
      }
      lastOrderCountRef.current = nextCount;

      setStats(dash.stats || {});
      setConnections(dash.connections || {});
      setLowStockProducts(dash.lowStockProducts || []);
      setRecentOrders(dash.recentOrders || []);
      setProducts(prods);
      setOrders(ords);
      setUsers(usrs);
      setContacts(conts);
      setSubscribers(subs);
      setConfig(cfg);
    } catch (err) {
      if (!silent) showToast(err.message || 'Failed to load control panel telemetry.');
      if (err.code === 'SUPER_KEY_REQUIRED') {
        lockSuperAdmin();
      }
    }
  };

  useEffect(() => {
    if (isSuperAdmin && superKeyUnlocked) {
      loadAll(false);
    }
  }, [isSuperAdmin, superKeyUnlocked]);

  useEffect(() => {
    if (!isSuperAdmin || !superKeyUnlocked || !autoSync) return undefined;
    const timer = setInterval(() => {
      loadAll(true);
    }, 15000);
    return () => clearInterval(timer);
  }, [isSuperAdmin, superKeyUnlocked, autoSync]);

  // 1. Not signed in OR not superadmin role
  if (!user || !isSuperAdmin) {
    const handleAdminEmailLogin = async (e) => {
      e.preventDefault();
      setAuthMsg('');
      try {
        if (adminPassword) {
          await signInWithPassword(adminEmail, adminPassword);
        } else {
          const res = await signInWithEmail(adminEmail);
          if (res.magicLinkSent) {
            setAuthMsg('Magic link sent to your admin email.');
          }
        }
      } catch (err) {
        setAuthMsg(err.message);
      }
    };

    return (
      <div className="page-wrap">
        <SEO title="Super Admin Access | ALLIE Footwear" canonicalPath="/malak45" />
        <div className="glass-panel" style={{ maxWidth: 480, margin: 'auto' }}>
          <div className="section-label">RESTRICTED / SUPER ADMIN ONLY</div>
          <h1 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 30, marginBottom: 10 }}>
            ALLIE Control Gate
          </h1>
          <p style={{ color: 'var(--muted)', marginBottom: 20, fontSize: 13, lineHeight: 1.6 }}>
            {user
              ? `Signed in as ${user.email} (role: ${user.role}). Only a verified Super Admin account can enter the Super Key and access this panel.`
              : 'Sign in with your Super Admin account first. Super Key verification is required in the next step.'}
          </p>

          {!user && (
            <>
              <div style={{ display: 'grid', gap: 10, marginBottom: 18 }}>
                <button
                  className="btn btn-primary"
                  onClick={() => signInWithOAuth('google').catch((err) => setAuthMsg(err.message))}
                >
                  Sign in with Google OAuth
                </button>
                {!isSupabaseConfigured && (
                  <button
                    className="btn"
                    style={{ borderColor: 'rgba(24,255,109,0.45)', color: 'var(--green)' }}
                    onClick={() => signInWithEmail('admin@allie.store')}
                  >
                    Enter Local Super Admin (admin@allie.store) →
                  </button>
                )}
              </div>

              <form onSubmit={handleAdminEmailLogin} className="form-grid">
                <div className="field">
                  <label>Super Admin Email</label>
                  <input
                    type="email"
                    required
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="dev.allie1@gmail.com"
                  />
                </div>
                <div className="field">
                  <label>Password (Optional — avoids magic-link rate limit)</label>
                  <input
                    type="password"
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Leave blank for magic link"
                  />
                </div>
                <button className="btn" type="submit">
                  {adminPassword
                    ? 'Sign In with Password →'
                    : isSupabaseConfigured
                      ? 'Send Admin Magic Link →'
                      : 'Sign In with Email →'}
                </button>
              </form>
            </>
          )}

          {user && (
            <button className="btn" style={{ width: '100%', marginTop: 12 }} onClick={signOut}>
              Sign Out ({user.email})
            </button>
          )}

          {authMsg && <p style={{ color: 'var(--green)', fontSize: 12, marginTop: 12 }}>{authMsg}</p>}
        </div>
      </div>
    );
  }

  // 2. Superadmin authenticated, awaiting Super Key clearance
  if (!superKeyUnlocked) {
    const handleUnlock = async (e) => {
      e.preventDefault();
      setAuthMsg('');
      setUnlocking(true);
      try {
        await verifySuperKey(superKeyInput);
        setSuperKeyInput('');
        showToast('Super Key verified. Control Panel unlocked.');
      } catch (err) {
        setAuthMsg(err.message || 'Invalid Super Key.');
      } finally {
        setUnlocking(false);
      }
    };

    return (
      <div className="page-wrap">
        <SEO title="Super Key Verification | ALLIE Footwear" canonicalPath="/malak45" />
        <div className="glass-panel" style={{ maxWidth: 480, margin: 'auto' }}>
          <div className="section-label">STEP 2 / SUPER KEY VAULT</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <Lock size={22} color="var(--gold)" />
            <h1 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 28 }}>
              Enter Super Key
            </h1>
          </div>
          <p style={{ color: 'var(--muted)', marginBottom: 20, fontSize: 13, lineHeight: 1.6 }}>
            Authenticated as <strong style={{ color: 'white' }}>{user.email}</strong> (Super Admin).
            Enter your server Super Key to unlock order receiving, user profiles, and inventory
            controls.
          </p>

          <form onSubmit={handleUnlock} className="form-grid">
            <div className="field">
              <label htmlFor="super-key-input">Super Admin Secret Key</label>
              <input
                id="super-key-input"
                type="password"
                required
                autoFocus
                value={superKeyInput}
                onChange={(e) => setSuperKeyInput(e.target.value)}
                placeholder="Enter SUPER_ADMIN_KEY..."
              />
            </div>
            <button className="btn btn-primary" type="submit" disabled={unlocking}>
              <Shield size={16} /> {unlocking ? 'Verifying Key...' : 'Unlock Control Panel →'}
            </button>
          </form>

          {authMsg && <p style={{ color: '#ff8aa0', fontSize: 12, marginTop: 12 }}>{authMsg}</p>}

          <button className="btn" style={{ width: '100%', marginTop: 14 }} onClick={signOut}>
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  const uploadProcessedDataUrl = async (dataUrl, fileName) => {
    const res = await apiFetch('/admin/upload', {
      method: 'POST',
      body: JSON.stringify({ fileName, dataUrl }),
    });
    setProdForm((f) => ({ ...f, image: res.url }));
    showToast(
      res.storage === 'supabase'
        ? 'Studio-fitted image uploaded to Supabase Storage.'
        : 'Studio-fitted image ready.'
    );
  };

  // Handlers
  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const raw = String(reader.result || '');
      const baseName = file.name.replace(/\.[^.]+$/, '') + '-studio.jpg';
      setRawImageSrc(raw);
      setRawFileName(baseName);
      setImgAdjust(DEFAULT_IMAGE_ADJUST);
      setProcessingImg(true);
      try {
        const fitted = await processStudioImage(raw, DEFAULT_IMAGE_ADJUST);
        setImgPreview(fitted);
        await uploadProcessedDataUrl(fitted, baseName);
      } catch (err) {
        showToast(err.message || 'Auto-fit failed, uploading original.');
        try {
          await uploadProcessedDataUrl(raw, file.name);
        } catch (upErr) {
          showToast(upErr.message);
        }
      } finally {
        setProcessingImg(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleApplyImageAdjust = async () => {
    const src = rawImageSrc || prodForm.image;
    if (!src) return;
    setProcessingImg(true);
    try {
      const fitted = await processStudioImage(src, imgAdjust);
      setImgPreview(fitted);
      await uploadProcessedDataUrl(fitted, rawFileName);
    } catch (err) {
      showToast(err.message || 'Could not apply image adjustments.');
    } finally {
      setProcessingImg(false);
    }
  };

  const handleAiImageEdit = async () => {
    const src = rawImageSrc || prodForm.image;
    if (!src) return;
    setAiEditing(true);
    try {
      const payload = src.startsWith('data:')
        ? { dataUrl: src, prompt: aiPrompt }
        : { imageUrl: src, prompt: aiPrompt };

      const aiRes = await apiFetch('/admin/ai-image-edit', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      const baseName = (rawFileName || 'product').replace(/\.[^.]+$/, '') + '-ai.jpg';
      setRawImageSrc(aiRes.dataUrl);
      setRawFileName(baseName);
      setImgAdjust(DEFAULT_IMAGE_ADJUST);
      const fitted = await processStudioImage(aiRes.dataUrl, DEFAULT_IMAGE_ADJUST);
      setImgPreview(fitted);
      await uploadProcessedDataUrl(fitted, baseName);
      showToast('AI Studio Edit complete & uploaded.');
    } catch (err) {
      showToast(err.message || 'AI image edit failed.');
    } finally {
      setAiEditing(false);
    }
  };

  const handleGalleryUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploadingGallery(true);
    try {
      const uploadedUrls = [];
      for (const file of files) {
        const raw = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
          reader.readAsDataURL(file);
        });
        const baseName = file.name.replace(/\.[^.]+$/, '') + '-gallery.jpg';
        const fitted = await processStudioImage(raw, DEFAULT_IMAGE_ADJUST);
        const res = await apiFetch('/admin/upload', {
          method: 'POST',
          body: JSON.stringify({ fileName: baseName, dataUrl: fitted }),
        });
        if (res?.url) uploadedUrls.push(res.url);
      }
      setProdForm((f) => ({
        ...f,
        gallery: Array.from(new Set([...(f.gallery || []), ...uploadedUrls])),
      }));
      showToast(`Added ${uploadedUrls.length} image(s) to product gallery.`);
    } catch (err) {
      showToast(err.message || 'Gallery upload failed.');
    } finally {
      setUploadingGallery(false);
      e.target.value = '';
    }
  };

  const handleAddGalleryUrl = () => {
    const url = galleryUrlInput.trim();
    if (!url) return;
    setProdForm((f) => ({
      ...f,
      gallery: Array.from(new Set([...(f.gallery || []), url])),
    }));
    setGalleryUrlInput('');
  };

  const handleRemoveGalleryImg = (idx) => {
    setProdForm((f) => ({
      ...f,
      gallery: (f.gallery || []).filter((_, i) => i !== idx),
    }));
  };

  const handleMoveGalleryImg = (idx, dir) => {
    setProdForm((f) => {
      const list = [...(f.gallery || [])];
      const target = idx + dir;
      if (target < 0 || target >= list.length) return f;
      [list[idx], list[target]] = [list[target], list[idx]];
      return { ...f, gallery: list };
    });
  };

  const handleSetMainFromGallery = (idx) => {
    setProdForm((f) => {
      const list = [...(f.gallery || [])];
      const chosen = list[idx];
      if (!chosen) return f;
      const nextGallery = list.filter((_, i) => i !== idx);
      if (f.image && f.image !== chosen) nextGallery.unshift(f.image);
      return { ...f, image: chosen, gallery: nextGallery };
    });
    setRawImageSrc('');
    setImgPreview('');
    showToast('Updated main product image.');
  };

  const layoutDraft = mergeLayoutSettings(config?.layoutSettings);

  const updateLayoutDraft = (patch) => {
    setConfig((prev) => ({
      ...(prev || {}),
      layoutSettings: {
        ...mergeLayoutSettings(prev?.layoutSettings),
        ...patch,
      },
    }));
  };

  const updateDepartmentCard = (deptId, patch) => {
    const current = mergeLayoutSettings(config?.layoutSettings);
    const nextDepts = current.departments.map((d) => (d.id === deptId ? { ...d, ...patch } : d));
    updateLayoutDraft({ departments: nextDepts });
  };

  const handleDepartmentImageUpload = async (deptId, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingDeptId(deptId);
    try {
      const raw = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read image'));
        reader.readAsDataURL(file);
      });
      const fitted = await processStudioImage(raw, DEFAULT_IMAGE_ADJUST);
      const baseName = `${deptId}-${Date.now()}.jpg`;
      const res = await apiFetch('/admin/upload', {
        method: 'POST',
        body: JSON.stringify({ fileName: baseName, dataUrl: fitted }),
      });
      updateDepartmentCard(deptId, { image: res.url });
      showToast('Department image fitted & uploaded. Click Save Layout to publish.');
    } catch (err) {
      showToast(err.message || 'Department image upload failed.');
    } finally {
      setUploadingDeptId('');
      e.target.value = '';
    }
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = {
        ...prodForm,
        price: Number(prodForm.price),
        stock: Number(prodForm.stock),
        compareAtPrice: prodForm.compareAtPrice ? Number(prodForm.compareAtPrice) : null,
      };
      if (editingId) {
        await apiFetch(`/products/${editingId}`, { method: 'PUT', body: JSON.stringify(payload) });
        showToast('Product updated.');
      } else {
        await apiFetch('/products', { method: 'POST', body: JSON.stringify(payload) });
        showToast('New product added.');
      }
      setEditingId(null);
      setProdForm(EMPTY_PRODUCT);
      loadAll(false);
    } catch (err) {
      showToast(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteProduct = async (id) => {
    if (!window.confirm('Remove this product permanently?')) return;
    await apiFetch(`/products/${id}`, { method: 'DELETE' });
    showToast('Object removed.');
    loadAll(false);
  };

  const openOrderInspector = (order) => {
    setSelectedOrder(order);
    setOrderDraft({
      orderStatus: order.orderStatus || 'pending',
      paymentStatus: order.paymentStatus || 'pending',
      trackingCode: order.trackingCode || '',
      adminNotes: order.adminNotes || '',
    });
    setRefundForm({
      refundAmount: String(order.total || ''),
      refundReference: '',
      refundReason: 'Customer requested refund',
    });
  };

  const handleIssueRefund = async (orderId) => {
    if (!orderId) return;
    if (!window.confirm('Issue refund, mark order cancelled/refunded, and restore product stock?')) {
      return;
    }
    setRefundingOrder(true);
    try {
      const updated = await apiFetch(`/orders/${orderId}/refund`, {
        method: 'POST',
        body: JSON.stringify({
          refundAmount: Number(refundForm.refundAmount || 0),
          refundReference: refundForm.refundReference,
          refundReason: refundForm.refundReason,
        }),
      });
      setSelectedOrder(updated);
      setOrderDraft({
        orderStatus: updated.orderStatus,
        paymentStatus: updated.paymentStatus,
        trackingCode: updated.trackingCode || '',
        adminNotes: updated.adminNotes || '',
      });
      showToast(`Refund recorded for ${updated.orderNumber}. Stock & profile synced.`);
      loadAll(false);
    } catch (err) {
      showToast(err.message || 'Refund failed.');
    } finally {
      setRefundingOrder(false);
    }
  };

  const handleSaveOrderInspector = async (e) => {
    e.preventDefault();
    if (!selectedOrder || !orderDraft) return;
    setSavingOrder(true);
    try {
      const updated = await apiFetch(`/orders/${selectedOrder._id}`, {
        method: 'PATCH',
        body: JSON.stringify(orderDraft),
      });
      setSelectedOrder(updated);
      showToast(`Order ${updated.orderNumber} updated & synced to customer profile.`);
      loadAll(false);
    } catch (err) {
      showToast(err.message);
    } finally {
      setSavingOrder(false);
    }
  };

  const handleQuickOrderUpdate = async (id, patch) => {
    try {
      await apiFetch(`/orders/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      showToast('Order updated.');
      loadAll(false);
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleDeleteOrder = async (id) => {
    if (!window.confirm('Delete this order record permanently?')) return;
    await apiFetch(`/orders/${id}`, { method: 'DELETE' });
    setSelectedOrder(null);
    showToast('Order removed.');
    loadAll(false);
  };

  const handleExportOrdersCsv = () => {
    const header = [
      'OrderNumber',
      'Date',
      'CustomerName',
      'CustomerEmail',
      'Phone',
      'City',
      'Country',
      'TotalINR',
      'PaymentMethod',
      'PaymentStatus',
      'OrderStatus',
      'TrackingCode',
    ];
    const rows = filteredOrders.map((o) => [
      o.orderNumber,
      o.createdAt,
      o.customerName,
      o.customerEmail,
      o.customerPhone || '',
      o.shippingAddress?.city || '',
      o.shippingAddress?.country || '',
      o.total,
      o.paymentMethod,
      o.paymentStatus,
      o.orderStatus,
      o.trackingCode || '',
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `allie-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleUserUpdate = async (id, updates) => {
    try {
      await apiFetch(`/auth/users/${id}`, { method: 'PATCH', body: JSON.stringify(updates) });
      showToast('User permissions updated.');
      loadAll(false);
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleInspectUser = async (id) => {
    try {
      const detail = await apiFetch(`/auth/users/${id}`);
      setSelectedUserDetail(detail);
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleDeleteUser = async (id) => {
    if (!window.confirm('Delete user record?')) return;
    try {
      await apiFetch(`/auth/users/${id}`, { method: 'DELETE' });
      showToast('User deleted.');
      loadAll(false);
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    await apiFetch('/admin/config', { method: 'PUT', body: JSON.stringify(config) });
    showToast('Site configuration saved.');
  };

  const countdownEnabled = config ? config.countdownEnabled !== false : true;

  const handleToggleCountdown = async () => {
    const nextEnabled = !countdownEnabled;
    try {
      const updated = await apiFetch('/admin/config', {
        method: 'PUT',
        body: JSON.stringify({ ...(config || {}), countdownEnabled: nextEnabled }),
      });
      setConfig(updated);
      showToast(
        nextEnabled
          ? 'Countdown & Pre-Launch Blur enabled.'
          : 'Countdown disabled — Website is now LIVE!'
      );
    } catch (err) {
      showToast(err.message || 'Failed to update launch mode.');
    }
  };

  const filteredOrders = orders.filter((o) => {
    if (orderStatusFilter !== 'all' && o.orderStatus !== orderStatusFilter) return false;
    if (orderPaymentFilter !== 'all' && o.paymentStatus !== orderPaymentFilter) return false;
    if (orderSearch.trim()) {
      const q = orderSearch.trim().toLowerCase();
      return (
        (o._id || '').toLowerCase().includes(q) ||
        (o.orderNumber || '').toLowerCase().includes(q) ||
        (o.paymentId || '').toLowerCase().includes(q) ||
        (o.gatewayOrderId || '').toLowerCase().includes(q) ||
        (o.customerName || '').toLowerCase().includes(q) ||
        (o.customerEmail || '').toLowerCase().includes(q) ||
        (o.trackingCode || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const refundedOrders = orders.filter((o) => o.paymentStatus === 'refunded');
  const paidOrdersForRefund = orders.filter((o) => o.paymentStatus === 'paid');

  const filteredUsers = users.filter((u) => {
    if (!userSearch.trim()) return true;
    const q = userSearch.trim().toLowerCase();
    return (
      (u.fullName || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.phone || '').toLowerCase().includes(q) ||
      (u.defaultAddress?.city || '').toLowerCase().includes(q)
    );
  });

  const statusCounts = stats.orderStatusCounts || {};

  return (
    <div className="page-wrap">
      <SEO title="Super Admin Control | ALLIE Footwear" canonicalPath="/malak45" />

      {/* HEADER */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          flexWrap: 'wrap',
          gap: 16,
          marginBottom: 24,
        }}
      >
        <div>
          <div className="section-label">SUPER ADMIN / COMMAND CENTER</div>
          <h1 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 40 }}>
            ALLIE Control & Admin Panel
          </h1>
          <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
            <span className="size-chip active" style={{ fontSize: 11 }}>
              ✓ Super Key Clearance: {user.email}
            </span>
            <span className="size-chip" style={{ fontSize: 11 }}>
              DB: {connections.database || 'local-json'}
            </span>
            <span className="size-chip" style={{ fontSize: 11 }}>
              Supabase: {connections.supabase ? 'Connected' : 'Fallback'}
            </span>
            <span
              className={`size-chip ${!countdownEnabled ? 'active' : ''}`}
              style={{ fontSize: 11 }}
            >
              {countdownEnabled ? '⏳ Pre-Launch Blur: ON' : '🟢 Website: LIVE'}
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button
            className={`btn ${countdownEnabled ? 'btn-primary' : ''}`}
            onClick={handleToggleCountdown}
            title="Toggle Jan 1 countdown & pre-launch blur"
          >
            <Globe size={15} />{' '}
            {countdownEnabled ? 'Disable Countdown & Go Live' : 'Enable Countdown'}
          </button>
          <button
            className={`btn ${autoSync ? 'btn-primary' : ''}`}
            onClick={() => setAutoSync((v) => !v)}
            title="Auto-poll for incoming orders every 15 seconds"
          >
            <Radio size={15} /> {autoSync ? 'Live Feed: ON' : 'Live Feed: OFF'}
          </button>
          <button className="btn" onClick={() => loadAll(false)}>
            <RefreshCw size={15} /> Refresh
          </button>
          <button
            className="btn"
            style={{ borderColor: 'rgba(255,212,0,0.45)', color: 'var(--gold)' }}
            onClick={() => {
              lockSuperAdmin();
              showToast('Control Panel locked.');
            }}
          >
            <Lock size={15} /> Lock Panel
          </button>
        </div>
      </div>

      {/* DB PERSISTENCE WARNING */}
      {connections.database === 'local-fallback' && (
        <div
          className="glass-panel"
          style={{
            marginBottom: 20,
            padding: 18,
            borderColor: 'rgba(201, 151, 0, 0.45)',
            background: 'rgba(201, 151, 0, 0.08)',
            fontSize: 13,
            lineHeight: 1.6,
          }}
        >
          <strong style={{ color: 'var(--gold)' }}>
            ⚠ Temporary Fallback Mode Active (`local-fallback`):
          </strong>{' '}
          Supabase Postgres tables are not accessible yet, so changes will reset across serverless
          refreshes. Run <code>server/supabase-schema.sql</code> in{' '}
          <strong>Supabase → SQL Editor</strong> to save all edits, countdown state, and orders
          permanently.
        </div>
      )}

      {/* KPI STATS */}
      <div className="stat-grid">
        <div className="stat-card">
          <small>Paid Revenue</small>
          <strong>Rs. {Number(stats.revenue || 0).toLocaleString('en-IN')}</strong>
        </div>
        <div className="stat-card">
          <small>Pending Value</small>
          <strong style={{ color: 'var(--gold)' }}>
            Rs. {Number(stats.pendingRevenue || 0).toLocaleString('en-IN')}
          </strong>
        </div>
        <div className="stat-card">
          <small>Refunded ({stats.refundedCount || 0})</small>
          <strong style={{ color: '#c62828' }}>
            Rs. {Number(stats.refundedRevenue || 0).toLocaleString('en-IN')}
          </strong>
        </div>
        <div className="stat-card">
          <small>Orders Received</small>
          <strong>{stats.orders || 0}</strong>
        </div>
        <div className="stat-card">
          <small>Avg Order Value</small>
          <strong>Rs. {Number(stats.avgOrderValue || 0).toLocaleString('en-IN')}</strong>
        </div>
        <div className="stat-card">
          <small>Catalog Objects</small>
          <strong>{stats.products || 0}</strong>
        </div>
        <div className="stat-card">
          <small>Connected Users</small>
          <strong>{stats.users || 0}</strong>
        </div>
      </div>

      {/* TABS */}
      <div className="filters" style={{ marginBottom: 24 }}>
        {[
          ['overview', 'Overview'],
          ['orders', `Orders (${orders.length})`],
          ['refunds', `Refunds (${refundedOrders.length})`],
          ['products', `Products (${products.length})`],
          ['layout', 'Storefront Layout'],
          ['users', `Customers (${users.length})`],
          ['inquiries', `Notify & Inquiries (${subscribers.length + contacts.length})`],
          ['cms', 'Site & SEO'],
        ].map(([key, label]) => (
          <button
            key={key}
            className={`filter ${tab === key ? 'active' : ''}`}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {/* OVERVIEW TAB */}
      {tab === 'overview' && (
        <div style={{ display: 'grid', gap: 24 }}>
          {/* Quick Actions Bar */}
          <div className="glass-panel" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div className="section-label" style={{ marginBottom: 4 }}>QUICK COMMANDS</div>
              <div style={{ fontSize: 13, color: 'var(--muted)' }}>
                Jump straight to common store management tasks.
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setEditingId(null);
                  setProdForm(EMPTY_PRODUCT);
                  setRawImageSrc('');
                  setImgPreview('');
                  setTab('products');
                }}
              >
                <Plus size={15} /> Add Product
              </button>
              <button type="button" className="btn" onClick={() => setTab('layout')}>
                <LayoutGrid size={15} /> Edit Storefront Layout
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setOrderStatusFilter('pending');
                  setTab('orders');
                }}
              >
                Pending Orders ({statusCounts.pending || 0})
              </button>
            </div>
          </div>

          <div className="glass-panel">
            <h2 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 20, marginBottom: 14 }}>
              Order Fulfillment Pipeline
            </h2>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                gap: 12,
              }}
            >
              {ORDER_STATUSES.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setOrderStatusFilter(st);
                    setTab('orders');
                  }}
                  style={{
                    padding: 16,
                    borderRadius: 16,
                    border: '1px solid var(--line)',
                    background: 'rgba(255,255,255,0.6)',
                    color: 'var(--text)',
                    textAlign: 'left',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontSize: 10, textTransform: 'uppercase', color: 'var(--muted)' }}>
                    {st}
                  </div>
                  <div
                    style={{
                      fontFamily: 'Space Grotesk, sans-serif',
                      fontSize: 26,
                      fontWeight: 700,
                      color: st === 'cancelled' ? '#ff8aa0' : 'var(--green)',
                      marginTop: 4,
                    }}
                  >
                    {statusCounts[st] || 0}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
              gap: 24,
            }}
          >
            <div className="glass-panel">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 14,
                }}
              >
                <h2 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 20 }}>
                  Latest Incoming Orders
                </h2>
                <button className="size-chip" onClick={() => setTab('orders')}>
                  View All →
                </button>
              </div>
              {recentOrders.length === 0 ? (
                <p style={{ color: 'var(--muted)', fontSize: 13 }}>No orders received yet.</p>
              ) : (
                <div style={{ display: 'grid', gap: 10 }}>
                  {recentOrders.map((o) => (
                    <div
                      key={o._id}
                      onClick={() => openOrderInspector(o)}
                      style={{
                        padding: 12,
                        borderRadius: 14,
                        border: '1px solid var(--line)',
                        background: 'rgba(255,255,255,0.025)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <div>
                        <strong>{o.orderNumber}</strong>
                        <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                          {o.customerName} · {o.customerEmail}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontWeight: 700, color: 'var(--green)' }}>
                          Rs. {Number(o.total).toLocaleString('en-IN')}
                        </div>
                        <div style={{ fontSize: 10, textTransform: 'uppercase', color: 'var(--gold)' }}>
                          {o.orderStatus}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="glass-panel">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 14,
                }}
              >
                <h2 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 20 }}>
                  Inventory Alerts (Stock ≤ 5)
                </h2>
                <button className="size-chip" onClick={() => setTab('products')}>
                  Manage Catalog →
                </button>
              </div>
              {lowStockProducts.length === 0 ? (
                <p style={{ color: 'var(--green)', fontSize: 13 }}>
                  All catalog objects have healthy stock levels.
                </p>
              ) : (
                <div style={{ display: 'grid', gap: 10 }}>
                  {lowStockProducts.map((p) => (
                    <div
                      key={p._id}
                      style={{
                        padding: 12,
                        borderRadius: 14,
                        border: '1px solid rgba(255,76,108,0.35)',
                        display: 'flex',
                        justifyContent: 'space-between',
                      }}
                    >
                      <span>{p.name}</span>
                      <strong style={{ color: '#ff8aa0' }}>{p.stock} left</strong>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ORDERS TAB */}
      {tab === 'orders' && (
        <div style={{ display: 'grid', gap: 20 }}>
          <div
            className="glass-panel"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12,
              padding: 20,
            }}
          >
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {['all', ...ORDER_STATUSES].map((st) => (
                <button
                  key={st}
                  className={`size-chip ${orderStatusFilter === st ? 'active' : ''}`}
                  onClick={() => setOrderStatusFilter(st)}
                  style={{ textTransform: 'capitalize' }}
                >
                  {st}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <select
                value={orderPaymentFilter}
                onChange={(e) => setOrderPaymentFilter(e.target.value)}
                style={{
                  padding: '10px 12px',
                  borderRadius: 12,
                  border: '1px solid var(--line)',
                  background: '#050607',
                  color: 'white',
                }}
              >
                <option value="all">All Payments</option>
                <option value="paid">Gateway Paid</option>
                <option value="pending">Pending Payment</option>
                <option value="failed">Failed</option>
                <option value="refunded">Refunded</option>
              </select>
              <input
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="Search order #, txn ID, gateway ID, email..."
                style={{
                  padding: '10px 14px',
                  borderRadius: 12,
                  border: '1px solid var(--line)',
                  background: '#050607',
                  color: 'white',
                  minWidth: 230,
                }}
              />
              <button className="btn" onClick={handleExportOrdersCsv}>
                <Download size={15} /> Export CSV
              </button>
            </div>
          </div>

          <div className="glass-panel admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Order &amp; IDs</th>
                  <th>Customer</th>
                  <th>Items</th>
                  <th>Total</th>
                  <th>Payment &amp; Txn ID</th>
                  <th>Fulfillment</th>
                  <th>Tracking</th>
                  <th>Inspect</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((o) => (
                  <tr key={o._id}>
                    <td>
                      <strong>{o.orderNumber}</strong>
                      <div style={{ fontSize: 10, color: 'var(--muted)' }}>
                        DB: <code>{o._id}</code>
                      </div>
                      {o.gatewayOrderId && (
                        <div style={{ fontSize: 10, color: 'var(--muted)' }}>
                          GW: <code>{o.gatewayOrderId}</code>
                        </div>
                      )}
                      <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                        {new Date(o.createdAt).toLocaleString()}
                      </div>
                    </td>
                    <td>
                      <strong>{o.customerName}</strong>
                      <div style={{ fontSize: 11, color: 'var(--muted)' }}>{o.customerEmail}</div>
                      {o.customerPhone && (
                        <div style={{ fontSize: 11, color: 'var(--muted)' }}>{o.customerPhone}</div>
                      )}
                    </td>
                    <td>
                      {(o.items || []).reduce((s, i) => s + Number(i.quantity || 1), 0)} item(s)
                    </td>
                    <td style={{ fontWeight: 700 }}>
                      Rs. {Number(o.total).toLocaleString('en-IN')}
                    </td>
                    <td>
                      <div
                        style={{
                          fontWeight: 700,
                          color:
                            o.paymentStatus === 'paid'
                              ? 'var(--green)'
                              : o.paymentStatus === 'refunded'
                                ? '#ff8aa0'
                                : 'var(--gold)',
                        }}
                      >
                        {(o.paymentMethod === 'famgateway' ? 'UPI' : o.paymentMethod?.toUpperCase())} (
                        {o.paymentStatus})
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                        Txn: <code>{o.paymentId || 'Pending'}</code>
                      </div>
                    </td>
                    <td>
                      <select
                        value={o.orderStatus}
                        onChange={(e) =>
                          handleQuickOrderUpdate(o._id, { orderStatus: e.target.value })
                        }
                        style={{
                          background: '#050607',
                          color: 'white',
                          border: '1px solid var(--line)',
                          padding: '6px 10px',
                          borderRadius: 10,
                        }}
                      >
                        {ORDER_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>{o.trackingCode || <span style={{ color: 'var(--muted)' }}>—</span>}</td>
                    <td>
                      <button className="size-chip active" onClick={() => openOrderInspector(o)}>
                        <Eye size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                        Manage
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredOrders.length === 0 && (
                  <tr>
                    <td colSpan={8} style={{ color: 'var(--muted)', textAlign: 'center', padding: 28 }}>
                      No matching orders found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* REFUNDS TAB */}
      {tab === 'refunds' && (
        <div style={{ display: 'grid', gap: 24 }}>
          <div className="stat-grid">
            <div className="stat-card">
              <small>Refunded Orders</small>
              <strong>{refundedOrders.length}</strong>
            </div>
            <div className="stat-card">
              <small>Total Refunded Value</small>
              <strong style={{ color: '#c62828' }}>
                Rs. {Number(stats.refundedRevenue || 0).toLocaleString('en-IN')}
              </strong>
            </div>
            <div className="stat-card">
              <small>Paid Orders Eligible for Refund</small>
              <strong style={{ color: 'var(--green)' }}>{paidOrdersForRefund.length}</strong>
            </div>
          </div>

          <div className="glass-panel admin-table-wrap">
            <h2 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 20, marginBottom: 14 }}>
              Refunded Orders Log
            </h2>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Order &amp; IDs</th>
                  <th>Customer</th>
                  <th>Transaction / UTR</th>
                  <th>Amount</th>
                  <th>Refund Details</th>
                  <th>Inspect</th>
                </tr>
              </thead>
              <tbody>
                {refundedOrders.map((o) => {
                  const lastRefund = [...(o.statusHistory || [])]
                    .reverse()
                    .find((h) => h.status === 'refunded');
                  return (
                    <tr key={o._id}>
                      <td>
                        <strong>{o.orderNumber}</strong>
                        <div style={{ fontSize: 10, color: 'var(--muted)' }}>
                          GW: <code>{o.gatewayOrderId || '—'}</code>
                        </div>
                      </td>
                      <td>
                        <strong>{o.customerName}</strong>
                        <div style={{ fontSize: 11, color: 'var(--muted)' }}>{o.customerEmail}</div>
                      </td>
                      <td>
                        <code>{o.paymentId || '—'}</code>
                      </td>
                      <td style={{ fontWeight: 700, color: '#c62828' }}>
                        Rs. {Number(o.total).toLocaleString('en-IN')}
                      </td>
                      <td style={{ fontSize: 12, color: 'var(--muted)', maxWidth: 280 }}>
                        {lastRefund?.note || 'Marked refunded'}
                      </td>
                      <td>
                        <button className="size-chip active" onClick={() => openOrderInspector(o)}>
                          Inspect
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {refundedOrders.length === 0 && (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', color: 'var(--muted)', padding: 24 }}>
                      No refunded orders yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="glass-panel admin-table-wrap">
            <h2 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 20, marginBottom: 14 }}>
              Paid Orders — Issue Refund
            </h2>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Order #</th>
                  <th>Customer</th>
                  <th>Transaction / UTR ID</th>
                  <th>Paid Amount</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {paidOrdersForRefund.map((o) => (
                  <tr key={o._id}>
                    <td>
                      <strong>{o.orderNumber}</strong>
                      <div style={{ fontSize: 10, color: 'var(--muted)' }}>
                        {new Date(o.createdAt).toLocaleString()}
                      </div>
                    </td>
                    <td>
                      <strong>{o.customerName}</strong>
                      <div style={{ fontSize: 11, color: 'var(--muted)' }}>{o.customerEmail}</div>
                    </td>
                    <td>
                      <code>{o.paymentId || '—'}</code>
                    </td>
                    <td style={{ fontWeight: 700, color: 'var(--green)' }}>
                      Rs. {Number(o.total).toLocaleString('en-IN')}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn"
                        style={{ minHeight: 34, padding: '0 14px', fontSize: 12, borderColor: 'rgba(255,76,108,0.45)', color: '#c62828' }}
                        onClick={() => openOrderInspector(o)}
                      >
                        Open Refund Panel →
                      </button>
                    </td>
                  </tr>
                ))}
                {paidOrdersForRefund.length === 0 && (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', color: 'var(--muted)', padding: 24 }}>
                      No paid orders available to refund.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PRODUCTS TAB */}
      {tab === 'products' && (
        <div style={{ display: 'grid', gap: 26 }}>
          <form className="glass-panel form-grid" onSubmit={handleSaveProduct}>
            <h2 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 22 }}>
              {editingId ? 'Edit Product' : 'Add New Product'}
            </h2>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: 14,
              }}
            >
              <div className="field">
                <label>Name</label>
                <input
                  required
                  value={prodForm.name}
                  onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                  placeholder="NEBULA / 02"
                />
              </div>
              <div className="field">
                <label>Type</label>
                <select
                  value={prodForm.type}
                  onChange={(e) => {
                    const type = e.target.value;
                    const sizes =
                      type === 'perfume'
                        ? ['100 ml']
                        : type === 'apparel'
                          ? ['S', 'M', 'L', 'XL']
                          : ['UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10', 'UK 11'];
                    const category =
                      type === 'perfume'
                        ? 'ALLIE / Fragrance'
                        : type === 'apparel'
                          ? 'ALLIE / Apparel'
                          : type === 'high-tops'
                            ? 'ALLIE / High-Tops'
                            : type === 'boots'
                              ? 'ALLIE / Boots'
                              : type === 'runners'
                                ? 'ALLIE / Runners'
                                : 'ALLIE / Footwear';
                    setProdForm({ ...prodForm, type, sizes, category });
                  }}
                >
                  <option value="shoes">Low & Architectural</option>
                  <option value="runners">Runners</option>
                  <option value="high-tops">High-Tops</option>
                  <option value="boots">Monolith Boots</option>
                  <option value="perfume">Perfume</option>
                  <option value="apparel">T-Shirts & Apparel</option>
                </select>
              </div>
              <div className="field">
                <label>Price (Rs. )</label>
                <input
                  type="number"
                  required
                  value={prodForm.price}
                  onChange={(e) => setProdForm({ ...prodForm, price: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Compare At Price (Rs. )</label>
                <input
                  type="number"
                  value={prodForm.compareAtPrice || ''}
                  onChange={(e) => setProdForm({ ...prodForm, compareAtPrice: e.target.value })}
                  placeholder="Optional"
                />
              </div>
              <div className="field">
                <label>Stock</label>
                <input
                  type="number"
                  required
                  value={prodForm.stock}
                  onChange={(e) => setProdForm({ ...prodForm, stock: e.target.value })}
                />
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: 14,
              }}
            >
              <div className="field">
                <label>Badge</label>
                <input
                  value={prodForm.badge}
                  onChange={(e) => setProdForm({ ...prodForm, badge: e.target.value })}
                  placeholder="NEW / LIMITED"
                />
              </div>
              <div className="field">
                <label>Image URL (or Upload below)</label>
                <input
                  required
                  value={prodForm.image}
                  onChange={(e) => setProdForm({ ...prodForm, image: e.target.value })}
                  placeholder="https://images.unsplash.com/..."
                />
              </div>
              <div className="field">
                <label>Upload Image (Auto-Fits Size &amp; Opacity)</label>
                <input type="file" accept="image/*" onChange={handleImageUpload} />
              </div>
            </div>

            {(rawImageSrc || prodForm.image) && (
              <div
                style={{
                  borderRadius: 18,
                  border: '1px solid var(--line)',
                  background: 'rgba(255,255,255,0.65)',
                  padding: 18,
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: 18,
                  alignItems: 'center',
                }}
              >
                <div
                  style={{
                    borderRadius: 16,
                    background: 'linear-gradient(135deg, #edf3fa 0%, #f7eff5 100%)',
                    height: 240,
                    display: 'grid',
                    placeItems: 'center',
                    padding: 12,
                    overflow: 'hidden',
                  }}
                >
                  <img
                    src={imgPreview || prodForm.image}
                    alt="Studio Preview"
                    style={{
                      maxWidth: '100%',
                      maxHeight: '100%',
                      objectFit: 'contain',
                      mixBlendMode: 'multiply',
                      opacity: rawImageSrc ? 1 : imgAdjust.opacity,
                      transform: rawImageSrc ? 'none' : `scale(${imgAdjust.scale})`,
                      filter: rawImageSrc
                        ? 'none'
                        : `brightness(${imgAdjust.brightness}) contrast(${imgAdjust.contrast})`,
                    }}
                  />
                </div>

                <div className="form-grid" style={{ gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 13 }}>
                    <Sliders size={15} color="var(--plum)" /> Studio Image Editor (Size, Opacity &amp; Blend)
                  </div>

                  <label style={{ fontSize: 11, color: 'var(--muted)', display: 'grid', gap: 4 }}>
                    Size / Zoom ({Math.round(imgAdjust.scale * 100)}%)
                    <input
                      type="range"
                      min="0.6"
                      max="1.45"
                      step="0.05"
                      value={imgAdjust.scale}
                      onChange={(e) =>
                        setImgAdjust((a) => ({ ...a, scale: Number(e.target.value) }))
                      }
                    />
                  </label>

                  <label style={{ fontSize: 11, color: 'var(--muted)', display: 'grid', gap: 4 }}>
                    Opacity ({Math.round(imgAdjust.opacity * 100)}%)
                    <input
                      type="range"
                      min="0.4"
                      max="1"
                      step="0.05"
                      value={imgAdjust.opacity}
                      onChange={(e) =>
                        setImgAdjust((a) => ({ ...a, opacity: Number(e.target.value) }))
                      }
                    />
                  </label>

                  <label style={{ fontSize: 11, color: 'var(--muted)', display: 'grid', gap: 4 }}>
                    Brightness ({Math.round(imgAdjust.brightness * 100)}%) / Contrast ({Math.round(imgAdjust.contrast * 100)}%)
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      <input
                        type="range"
                        min="0.75"
                        max="1.3"
                        step="0.03"
                        value={imgAdjust.brightness}
                        onChange={(e) =>
                          setImgAdjust((a) => ({ ...a, brightness: Number(e.target.value) }))
                        }
                      />
                      <input
                        type="range"
                        min="0.8"
                        max="1.4"
                        step="0.03"
                        value={imgAdjust.contrast}
                        onChange={(e) =>
                          setImgAdjust((a) => ({ ...a, contrast: Number(e.target.value) }))
                        }
                      />
                    </div>
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={imgAdjust.cleanBg}
                      onChange={(e) =>
                        setImgAdjust((a) => ({ ...a, cleanBg: e.target.checked }))
                      }
                    />
                    Auto-remove white background for studio blend
                  </label>

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ minHeight: 38, padding: '0 16px', fontSize: 12 }}
                      disabled={processingImg || aiEditing}
                      onClick={handleApplyImageAdjust}
                    >
                      {processingImg ? 'Fitting...' : 'Apply & Upload Fit'}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      style={{ minHeight: 38, padding: '0 14px', fontSize: 12 }}
                      onClick={() => {
                        setImgAdjust(DEFAULT_IMAGE_ADJUST);
                        setImgPreview('');
                      }}
                    >
                      Reset Auto-Fix
                    </button>
                  </div>

                  <div
                    style={{
                      marginTop: 6,
                      paddingTop: 10,
                      borderTop: '1px dashed var(--line)',
                      display: 'grid',
                      gap: 8,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 12 }}>
                      <Sparkles size={14} color="var(--plum)" /> AI Studio Edit (Gemini)
                    </div>
                    <input
                      value={aiPrompt}
                      onChange={(e) => setAiPrompt(e.target.value)}
                      placeholder="Optional prompt (default: pure white #FFFFFF studio background & crisp lighting)"
                      style={{ fontSize: 12, padding: '8px 10px' }}
                    />
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                      {[
                        {
                          label: 'Pure White Studio',
                          text: 'Remove the background completely and place this exact product centered on a pure solid #FFFFFF white studio background with crisp commercial lighting and a subtle natural shadow.',
                        },
                        {
                          label: 'Luxury Bottle Glow',
                          text: 'Enhance this fragrance bottle with clean studio reflections and balanced lighting on a pure solid #FFFFFF white background, preserving the exact logo and label.',
                        },
                      ].map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          className="btn"
                          style={{ minHeight: 28, padding: '0 10px', fontSize: 11 }}
                          onClick={() => setAiPrompt(preset.text)}
                        >
                          {preset.label}
                        </button>
                      ))}
                      <button
                        type="button"
                        className="btn btn-primary"
                        style={{ minHeight: 34, padding: '0 14px', fontSize: 12, marginLeft: 'auto' }}
                        disabled={aiEditing || processingImg}
                        onClick={handleAiImageEdit}
                      >
                        <Sparkles size={13} style={{ marginRight: 6 }} />
                        {aiEditing ? 'AI Editing...' : 'AI Studio Edit'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* MULTIPLE PRODUCT IMAGES (GALLERY) */}
            <div
              style={{
                borderRadius: 18,
                border: '1px solid var(--line)',
                background: 'rgba(255,255,255,0.65)',
                padding: 18,
                display: 'grid',
                gap: 14,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, fontSize: 13 }}>
                  <Images size={15} color="var(--plum)" /> Multiple Product Images (Gallery · {(prodForm.gallery || []).length})
                </div>
                <label className="btn" style={{ minHeight: 34, padding: '0 14px', fontSize: 12, cursor: 'pointer' }}>
                  <Plus size={14} style={{ marginRight: 6 }} />
                  {uploadingGallery ? 'Uploading & Fitting...' : 'Upload Multiple Images'}
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    style={{ display: 'none' }}
                    onChange={handleGalleryUpload}
                    disabled={uploadingGallery}
                  />
                </label>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input
                  value={galleryUrlInput}
                  onChange={(e) => setGalleryUrlInput(e.target.value)}
                  placeholder="Or paste an extra image URL and click Add..."
                  style={{ flex: 1, minWidth: 220, fontSize: 12 }}
                />
                <button
                  type="button"
                  className="btn"
                  style={{ minHeight: 36, padding: '0 14px', fontSize: 12 }}
                  onClick={handleAddGalleryUrl}
                >
                  Add URL
                </button>
              </div>

              {(prodForm.gallery || []).length > 0 ? (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))',
                    gap: 12,
                  }}
                >
                  {(prodForm.gallery || []).map((imgUrl, idx) => (
                    <div
                      key={`${imgUrl}-${idx}`}
                      style={{
                        borderRadius: 14,
                        border: '1px solid var(--line)',
                        background: 'white',
                        padding: 8,
                        display: 'grid',
                        gap: 8,
                      }}
                    >
                      <div
                        style={{
                          height: 110,
                          borderRadius: 10,
                          background: 'linear-gradient(135deg, #edf3fa 0%, #f7eff5 100%)',
                          display: 'grid',
                          placeItems: 'center',
                          overflow: 'hidden',
                          padding: 6,
                        }}
                      >
                        <img
                          src={imgUrl}
                          alt={`Gallery ${idx + 1}`}
                          style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', mixBlendMode: 'multiply' }}
                        />
                      </div>
                      <div style={{ display: 'flex', gap: 4, justifyContent: 'space-between', alignItems: 'center' }}>
                        <button
                          type="button"
                          className="btn"
                          style={{ minHeight: 26, padding: '0 7px', fontSize: 10 }}
                          title="Set as main product image"
                          onClick={() => handleSetMainFromGallery(idx)}
                        >
                          Set Main
                        </button>
                        <div style={{ display: 'flex', gap: 2 }}>
                          <button
                            type="button"
                            className="icon-btn"
                            style={{ width: 24, height: 24 }}
                            disabled={idx === 0}
                            onClick={() => handleMoveGalleryImg(idx, -1)}
                            title="Move left"
                          >
                            <ArrowLeft size={12} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            style={{ width: 24, height: 24 }}
                            disabled={idx === (prodForm.gallery || []).length - 1}
                            onClick={() => handleMoveGalleryImg(idx, 1)}
                            title="Move right"
                          >
                            <ArrowRight size={12} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            style={{ width: 24, height: 24, color: '#c62828' }}
                            onClick={() => handleRemoveGalleryImg(idx)}
                            title="Remove image"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                  No extra gallery images yet. Upload multiple angles or lifestyle shots above — they appear as clickable thumbnails on the product specifications page.
                </div>
              )}
            </div>

            <div className="field">
              <label>Description</label>
              <textarea
                rows={2}
                required
                value={prodForm.description}
                onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
              />
            </div>

            <div className="field">
              <label>Full Specifications / Fragrance Notes (shown on product page)</label>
              <textarea
                rows={2}
                value={prodForm.lore || ''}
                onChange={(e) => setProdForm({ ...prodForm, lore: e.target.value })}
                placeholder="e.g. Top: White peony · Heart: Bergamot · Base: Cashmere musk & White amber"
              />
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: 14,
              }}
            >
              <div className="field">
                <label>Category Label</label>
                <input
                  value={prodForm.category || ''}
                  onChange={(e) => setProdForm({ ...prodForm, category: e.target.value })}
                  placeholder="ALLIE / FRAGRANCE"
                />
              </div>
              <div className="field">
                <label>Gallery Image URLs (comma-separated)</label>
                <input
                  value={(prodForm.gallery || []).join(', ')}
                  onChange={(e) =>
                    setProdForm({
                      ...prodForm,
                      gallery: e.target.value
                        .split(',')
                        .map((u) => u.trim())
                        .filter(Boolean),
                    })
                  }
                  placeholder="/allie-mystery-perfume.jpeg, /allie-mystery-perfume-orbit.jpeg"
                />
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: 14,
              }}
            >
              <div className="field">
                <label>SEO Page Title (optional)</label>
                <input
                  value={prodForm.seoTitle || ''}
                  onChange={(e) => setProdForm({ ...prodForm, seoTitle: e.target.value })}
                  placeholder="Mystery Eau de Parfum | ALLIE"
                />
              </div>
              <div className="field">
                <label>SEO Meta Description (optional)</label>
                <input
                  value={prodForm.seoDescription || ''}
                  onChange={(e) => setProdForm({ ...prodForm, seoDescription: e.target.value })}
                  placeholder="Short description for search engines..."
                />
              </div>
            </div>

            <div className="field">
              <label>Product options / sizes (comma-separated)</label>
              <input
                value={(prodForm.sizes || []).join(', ')}
                onChange={(e) =>
                  setProdForm({
                    ...prodForm,
                    sizes: e.target.value
                      .split(',')
                      .map((option) => option.trim())
                      .filter(Boolean),
                  })
                }
                placeholder="UK 6, UK 7, UK 8 or 100 ml, 150 ml"
              />
            </div>

            <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', fontSize: 12 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={prodForm.active !== false}
                  onChange={(e) => setProdForm({ ...prodForm, active: e.target.checked })}
                />
                Visible on Storefront (Active)
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={Boolean(prodForm.featured)}
                  onChange={(e) => setProdForm({ ...prodForm, featured: e.target.checked })}
                />
                Featured Drop
              </label>
            </div>

            <div style={{ display: 'flex', gap: 12 }}>
              <button className="btn btn-primary" type="submit" disabled={loading}>
                {editingId ? 'Save Changes' : 'Add Product +'}
              </button>
              {editingId && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setEditingId(null);
                    setProdForm(EMPTY_PRODUCT);
                  }}
                >
                  Cancel Edit
                </button>
              )}
            </div>
          </form>

          <div className="glass-panel admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Object</th>
                  <th>Type</th>
                  <th>Price</th>
                  <th>Stock</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p._id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <img
                          src={p.image}
                          alt={p.name}
                          style={{ width: 44, height: 44, borderRadius: 10, objectFit: 'cover' }}
                        />
                        <div>
                          <strong>{p.name}</strong>
                          <div style={{ fontSize: 11, color: 'var(--muted)' }}>{p.slug}</div>
                        </div>
                      </div>
                    </td>
                    <td>{p.type}</td>
                    <td>Rs. {Number(p.price).toLocaleString('en-IN')}</td>
                    <td style={{ color: Number(p.stock) <= 5 ? '#ff8aa0' : 'inherit' }}>
                      {p.stock}
                    </td>
                    <td style={{ color: p.active !== false ? 'var(--green)' : '#ff8aa0' }}>
                      {p.active !== false ? 'Active' : 'Hidden'}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          className="size-chip"
                          onClick={() => {
                            setEditingId(p._id);
                            setProdForm({ ...EMPTY_PRODUCT, ...p });
                            window.scrollTo({ top: 200, behavior: 'smooth' });
                          }}
                        >
                          Edit
                        </button>
                        <button
                          className="size-chip"
                          style={{ borderColor: 'rgba(255,76,108,0.4)', color: '#ff8aa0' }}
                          onClick={() => handleDeleteProduct(p._id)}
                        >
                          Remove
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* USERS TAB */}
      {tab === 'users' && (
        <div style={{ display: 'grid', gap: 20 }}>
          <div className="glass-panel" style={{ padding: 20 }}>
            <input
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search users by name, email, phone, or city..."
              style={{
                padding: '10px 14px',
                borderRadius: 12,
                border: '1px solid var(--line)',
                background: '#050607',
                color: 'white',
                width: 'min(360px, 100%)',
              }}
            />
          </div>

          <div className="glass-panel admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>User Profile</th>
                  <th>Contact & Location</th>
                  <th>Provider</th>
                  <th>Orders / Spent</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u) => (
                  <tr key={u._id}>
                    <td>
                      <strong>{u.fullName || 'Member'}</strong>
                      <div style={{ fontSize: 11, color: 'var(--muted)' }}>{u.email}</div>
                    </td>
                    <td>
                      <div style={{ fontSize: 12 }}>{u.phone || 'No phone'}</div>
                      <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                        {u.defaultAddress?.city
                          ? `${u.defaultAddress.city}, ${u.defaultAddress.country || 'India'}`
                          : 'No address saved'}
                      </div>
                    </td>
                    <td>{u.provider}</td>
                    <td>
                      <strong>{u.orderCount || 0}</strong> orders
                      <div style={{ fontSize: 11, color: 'var(--green)' }}>
                        Rs. {Number(u.totalSpent || 0).toLocaleString('en-IN')}
                      </div>
                    </td>
                    <td>
                      <select
                        value={u.role}
                        onChange={(e) => handleUserUpdate(u._id, { role: e.target.value })}
                        style={{
                          background: '#050607',
                          color: 'white',
                          border: '1px solid var(--line)',
                          padding: '6px 10px',
                          borderRadius: 10,
                        }}
                      >
                        <option value="user">user</option>
                        <option value="admin">admin</option>
                        <option value="superadmin">superadmin</option>
                      </select>
                    </td>
                    <td>{u.isBanned ? 'Suspended' : 'Active'}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button
                          className="size-chip active"
                          onClick={() => handleInspectUser(u._id)}
                        >
                          Profile
                        </button>
                        <button
                          className="size-chip"
                          onClick={() => handleUserUpdate(u._id, { isBanned: !u.isBanned })}
                        >
                          {u.isBanned ? 'Unban' : 'Ban'}
                        </button>
                        <button
                          className="size-chip"
                          style={{ color: '#ff8aa0' }}
                          onClick={() => handleDeleteUser(u._id)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* INQUIRIES & SUBSCRIBERS TAB */}
      {tab === 'inquiries' && (
        <div style={{ display: 'grid', gap: 24 }}>
          <div className="glass-panel admin-table-wrap">
            <h2 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 20, marginBottom: 14 }}>
              Contact Inquiries
            </h2>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>From</th>
                  <th>Subject & Message</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {contacts.map((c) => (
                  <tr key={c._id}>
                    <td>
                      <strong>{c.name}</strong>
                      <div style={{ fontSize: 11, color: 'var(--muted)' }}>{c.email}</div>
                    </td>
                    <td>
                      <strong>{c.subject}</strong>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>{c.message}</div>
                    </td>
                    <td>
                      <select
                        value={c.status}
                        onChange={async (e) => {
                          await apiFetch(`/admin/contacts/${c._id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ status: e.target.value }),
                          });
                          loadAll(false);
                        }}
                        style={{
                          background: '#050607',
                          color: 'white',
                          border: '1px solid var(--line)',
                          padding: '6px 10px',
                          borderRadius: 10,
                        }}
                      >
                        <option value="new">new</option>
                        <option value="read">read</option>
                        <option value="resolved">resolved</option>
                      </select>
                    </td>
                    <td>
                      <button
                        className="size-chip"
                        style={{ color: '#ff8aa0' }}
                        onClick={async () => {
                          await apiFetch(`/admin/contacts/${c._id}`, { method: 'DELETE' });
                          loadAll(false);
                        }}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="glass-panel admin-table-wrap">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12,
                marginBottom: 14,
              }}
            >
              <h2 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 20 }}>
                Launch Notify List — Email &amp; WhatsApp ({subscribers.length})
              </h2>
              {subscribers.length > 0 && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    const csv = [
                      ['Email', 'WhatsApp', 'Source', 'Joined'],
                      ...subscribers.map((s) => [
                        s.email || '',
                        s.whatsapp || '',
                        s.source || 'notify_launch',
                        s.createdAt || '',
                      ]),
                    ]
                      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
                      .join('\n');
                    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `allie-notify-list-${new Date().toISOString().slice(0, 10)}.csv`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                >
                  <Download size={14} /> Export Notify CSV
                </button>
              )}
            </div>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Email</th>
                  <th>WhatsApp</th>
                  <th>Joined</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {subscribers.map((s) => {
                  const waDigits = (s.whatsapp || '').replace(/\D/g, '');
                  return (
                    <tr key={s._id}>
                      <td>
                        {s.email ? (
                          <a href={`mailto:${s.email}`} style={{ color: 'var(--accent)', fontWeight: 600 }}>
                            {s.email}
                          </a>
                        ) : (
                          <span style={{ color: 'var(--muted)' }}>—</span>
                        )}
                      </td>
                      <td>
                        {s.whatsapp ? (
                          <a
                            href={`https://wa.me/${waDigits}`}
                            target="_blank"
                            rel="noreferrer"
                            style={{ color: 'var(--green)', fontWeight: 600 }}
                          >
                            {s.whatsapp} ↗
                          </a>
                        ) : (
                          <span style={{ color: 'var(--muted)' }}>—</span>
                        )}
                      </td>
                      <td>{new Date(s.createdAt).toLocaleDateString()}</td>
                      <td>
                        <button
                          className="size-chip"
                          style={{ color: '#c43e52' }}
                          onClick={async () => {
                            await apiFetch(`/admin/subscribers/${s._id}`, { method: 'DELETE' });
                            loadAll(false);
                          }}
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* STOREFRONT LAYOUT TAB */}
      {tab === 'layout' && config && (
        <form className="glass-panel form-grid" onSubmit={handleSaveConfig} style={{ gap: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <div className="section-label" style={{ marginBottom: 4 }}>STOREFRONT LAYOUT EDITOR</div>
              <h2 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 22 }}>
                Homepage Sections, Grids &amp; Department Cards
              </h2>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn"
                onClick={() => updateLayoutDraft(DEFAULT_LAYOUT_SETTINGS)}
              >
                Reset Default Layout
              </button>
              <button className="btn btn-primary" type="submit">
                Save Layout &amp; Publish
              </button>
            </div>
          </div>

          {/* Section Visibility & Grid Columns */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: 16,
            }}
          >
            <div
              style={{
                borderRadius: 16,
                border: '1px solid var(--line)',
                background: 'rgba(255,255,255,0.6)',
                padding: 16,
                display: 'grid',
                gap: 10,
              }}
            >
              <div style={{ fontWeight: 700, fontSize: 13 }}>Visible Storefront Sections</div>
              {[
                ['showHeroSection', 'Hero Fragrance Showcase'],
                ['showCollectionSection', 'Product Collection Grid'],
                ['showDepartmentsSection', 'Departments Showcase (Attar / Scent / Shoe / T-Shirt)'],
                ['showValuesSection', 'Trust & Brand Values Row'],
                ['showNotifySection', 'Notify Us / Launch Signup'],
              ].map(([key, label]) => (
                <label
                  key={key}
                  style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, cursor: 'pointer' }}
                >
                  <input
                    type="checkbox"
                    checked={layoutDraft[key] !== false}
                    onChange={(e) => updateLayoutDraft({ [key]: e.target.checked })}
                  />
                  {label}
                </label>
              ))}
            </div>

            <div
              style={{
                borderRadius: 16,
                border: '1px solid var(--line)',
                background: 'rgba(255,255,255,0.6)',
                padding: 16,
                display: 'grid',
                gap: 12,
                alignContent: 'start',
              }}
            >
              <div style={{ fontWeight: 700, fontSize: 13 }}>Grid Columns (Desktop)</div>
              <div className="field">
                <label>Product Collection Columns</label>
                <select
                  value={layoutDraft.collectionColumns}
                  onChange={(e) => updateLayoutDraft({ collectionColumns: Number(e.target.value) })}
                >
                  <option value={2}>2 Columns (Large Editorial Cards)</option>
                  <option value={3}>3 Columns (Balanced Default)</option>
                  <option value={4}>4 Columns (Compact Grid)</option>
                </select>
              </div>
              <div className="field">
                <label>Departments Showcase Layout</label>
                <select
                  value={layoutDraft.departmentsColumns}
                  onChange={(e) => updateLayoutDraft({ departmentsColumns: Number(e.target.value) })}
                >
                  <option value={2}>2×2 Split Cards (Default)</option>
                  <option value={4}>4 Columns in Single Row</option>
                </select>
              </div>
            </div>
          </div>

          {/* Departments Heading */}
          <div
            style={{
              borderRadius: 16,
              border: '1px solid var(--line)',
              background: 'rgba(255,255,255,0.6)',
              padding: 16,
              display: 'grid',
              gap: 12,
            }}
          >
            <div style={{ fontWeight: 700, fontSize: 13 }}>Departments Section Heading</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
              <div className="field">
                <label>Eyebrow Label</label>
                <input
                  value={layoutDraft.departmentsLabel || ''}
                  onChange={(e) => updateLayoutDraft({ departmentsLabel: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Section Title</label>
                <input
                  value={layoutDraft.departmentsTitle || ''}
                  onChange={(e) => updateLayoutDraft({ departmentsTitle: e.target.value })}
                />
              </div>
            </div>
            <div className="field">
              <label>Section Subtitle</label>
              <input
                value={layoutDraft.departmentsSubtitle || ''}
                onChange={(e) => updateLayoutDraft({ departmentsSubtitle: e.target.value })}
              />
            </div>
          </div>

          {/* 4 Department Cards Editor */}
          <div style={{ display: 'grid', gap: 14 }}>
            <div style={{ fontWeight: 700, fontSize: 14 }}>
              Department Showcase Cards (Attar · Scent · Shoe · T-Shirt)
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                gap: 16,
              }}
            >
              {layoutDraft.departments.map((dept) => (
                <div
                  key={dept.id}
                  style={{
                    borderRadius: 18,
                    border: '1px solid var(--line)',
                    background: 'rgba(255,255,255,0.75)',
                    padding: 16,
                    display: 'grid',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                    <strong style={{ fontSize: 15 }}>{dept.title}</strong>
                    <div style={{ display: 'flex', gap: 10, fontSize: 12 }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 5, cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={dept.visible !== false}
                          onChange={(e) => updateDepartmentCard(dept.id, { visible: e.target.checked })}
                        />
                        Show
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 5, cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={Boolean(dept.comingSoon)}
                          onChange={(e) => updateDepartmentCard(dept.id, { comingSoon: e.target.checked })}
                        />
                        Coming Soon
                      </label>
                    </div>
                  </div>

                  <div
                    style={{
                      height: 130,
                      borderRadius: 12,
                      background: 'linear-gradient(135deg, #edf3fa 0%, #f7eff5 100%)',
                      display: 'grid',
                      placeItems: 'center',
                      overflow: 'hidden',
                      padding: 8,
                    }}
                  >
                    <img
                      src={dept.image}
                      alt={dept.title}
                      style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', mixBlendMode: 'multiply' }}
                    />
                  </div>

                  <div className="field">
                    <label>Tag Pill</label>
                    <input
                      value={dept.tag || ''}
                      onChange={(e) => updateDepartmentCard(dept.id, { tag: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>Card Title</label>
                    <input
                      value={dept.title || ''}
                      onChange={(e) => updateDepartmentCard(dept.id, { title: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>Description</label>
                    <textarea
                      rows={2}
                      value={dept.desc || ''}
                      onChange={(e) => updateDepartmentCard(dept.id, { desc: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>Image URL</label>
                    <input
                      value={dept.image || ''}
                      onChange={(e) => updateDepartmentCard(dept.id, { image: e.target.value })}
                    />
                  </div>
                  <label className="btn" style={{ minHeight: 34, fontSize: 12, cursor: 'pointer', width: 'fit-content' }}>
                    {uploadingDeptId === dept.id ? 'Uploading & Fitting...' : 'Upload & Auto-Fit Image'}
                    <input
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={(e) => handleDepartmentImageUpload(dept.id, e)}
                      disabled={uploadingDeptId === dept.id}
                    />
                  </label>
                </div>
              ))}
            </div>
          </div>

          <button className="btn btn-primary" type="submit" style={{ width: 'fit-content' }}>
            Save Layout &amp; Publish
          </button>
        </form>
      )}

      {/* SITE CMS TAB */}
      {tab === 'cms' && config && (
        <form className="glass-panel form-grid" onSubmit={handleSaveConfig}>
          <h2 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 22 }}>
            Global Hero & Storefront Control
          </h2>
          <div className="field">
            <label>Hero Eyebrow</label>
            <input
              value={config.heroEyebrow || ''}
              onChange={(e) => setConfig({ ...config, heroEyebrow: e.target.value })}
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <div className="field">
              <label>Hero Title</label>
              <input
                value={config.heroTitle || ''}
                onChange={(e) => setConfig({ ...config, heroTitle: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Hero Subtitle</label>
              <input
                value={config.heroSubtitle || ''}
                onChange={(e) => setConfig({ ...config, heroSubtitle: e.target.value })}
              />
            </div>
          </div>
          <div className="field">
            <label>Hero Description</label>
            <textarea
              rows={3}
              value={config.heroDescription || ''}
              onChange={(e) => setConfig({ ...config, heroDescription: e.target.value })}
            />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <div className="field">
              <label>Support Contact Email</label>
              <input
                value={config.contactEmail || ''}
                onChange={(e) => setConfig({ ...config, contactEmail: e.target.value })}
              />
            </div>
            <div className="field">
              <label>DMCA / Legal Email</label>
              <input
                value={config.dmcaEmail || ''}
                onChange={(e) => setConfig({ ...config, dmcaEmail: e.target.value })}
              />
            </div>
          </div>
          <button className="btn btn-primary" type="submit" style={{ width: 'fit-content' }}>
            Save Site Config
          </button>
        </form>
      )}

      {/* ORDER INSPECTOR MODAL */}
      {selectedOrder && orderDraft && (
        <div className="modal" onClick={() => setSelectedOrder(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <button className="icon-btn modal-close" onClick={() => setSelectedOrder(null)}>
              ×
            </button>
            <div className="section-label">ORDER RECEIVING & DISPATCH</div>
            <h2 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 28, marginBottom: 10 }}>
              {selectedOrder.orderNumber}
            </h2>
            <div
              style={{
                padding: 14,
                borderRadius: 14,
                border: '1px solid var(--line)',
                background: 'rgba(255,255,255,0.6)',
                fontSize: 12,
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                gap: 8,
                marginBottom: 18,
              }}
            >
              <div>
                <span style={{ color: 'var(--muted)' }}>Placed:</span>{' '}
                <strong>{new Date(selectedOrder.createdAt).toLocaleString()}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--muted)' }}>Order DB ID:</span>{' '}
                <code>{selectedOrder._id}</code>
              </div>
              <div>
                <span style={{ color: 'var(--muted)' }}>Gateway Order ID:</span>{' '}
                <code>{selectedOrder.gatewayOrderId || '—'}</code>
              </div>
              <div>
                <span style={{ color: 'var(--muted)' }}>Transaction / UTR ID:</span>{' '}
                <code>{selectedOrder.paymentId || 'Pending'}</code>
              </div>
              <div>
                <span style={{ color: 'var(--muted)' }}>Method:</span>{' '}
                <strong>
                  {selectedOrder.paymentMethod === 'famgateway'
                    ? 'UPI'
                    : selectedOrder.paymentMethod?.toUpperCase()}
                </strong>
              </div>
              <div>
                <span style={{ color: 'var(--muted)' }}>Profile ID:</span>{' '}
                <code>{selectedOrder.userId || 'Guest'}</code>
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                gap: 16,
                marginBottom: 20,
              }}
            >
              <div
                style={{
                  padding: 16,
                  borderRadius: 16,
                  border: '1px solid var(--line)',
                  background: 'rgba(255,255,255,0.02)',
                }}
              >
                <div style={{ fontSize: 10, color: 'var(--muted)', textTransform: 'uppercase' }}>
                  Customer & Profile Link
                </div>
                <div style={{ fontWeight: 700, marginTop: 6 }}>{selectedOrder.customerName}</div>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                  {selectedOrder.customerEmail}
                </div>
                <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                  {selectedOrder.customerPhone || 'No phone'}
                </div>
                <div style={{ fontSize: 11, color: 'var(--green)', marginTop: 6 }}>
                  Profile ID: {selectedOrder.userId || 'Guest'}
                </div>
              </div>

              <div
                style={{
                  padding: 16,
                  borderRadius: 16,
                  border: '1px solid var(--line)',
                  background: 'rgba(255,255,255,0.02)',
                }}
              >
                <div style={{ fontSize: 10, color: 'var(--muted)', textTransform: 'uppercase' }}>
                  Shipping Destination
                </div>
                <div style={{ fontSize: 13, marginTop: 6, lineHeight: 1.6 }}>
                  {selectedOrder.shippingAddress?.line1}
                  <br />
                  {selectedOrder.shippingAddress?.city}, {selectedOrder.shippingAddress?.state}{' '}
                  {selectedOrder.shippingAddress?.postalCode}
                  <br />
                  {selectedOrder.shippingAddress?.country}
                </div>
              </div>
            </div>

            <div
              style={{
                padding: 16,
                borderRadius: 16,
                border: '1px solid var(--line)',
                marginBottom: 20,
              }}
            >
              <div
                style={{
                  fontSize: 10,
                  color: 'var(--muted)',
                  textTransform: 'uppercase',
                  marginBottom: 10,
                }}
              >
                Order Items
              </div>
              {(selectedOrder.items || []).map((item, idx) => (
                <div
                  key={`${item.productId}-${idx}`}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '8px 0',
                    borderBottom: '1px solid rgba(255,255,255,0.06)',
                  }}
                >
                  <div>
                    <strong>{item.name}</strong>{' '}
                    <span style={{ color: 'var(--muted)', fontSize: 12 }}>
                      ({item.size}) × {item.quantity}
                    </span>
                  </div>
                  <strong>
                    Rs. {(Number(item.price) * Number(item.quantity)).toLocaleString('en-IN')}
                  </strong>
                </div>
              ))}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginTop: 12,
                  fontWeight: 800,
                  color: 'var(--green)',
                }}
              >
                <span>Total</span>
                <span>Rs. {Number(selectedOrder.total).toLocaleString('en-IN')}</span>
              </div>
            </div>

            <form onSubmit={handleSaveOrderInspector} className="form-grid">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
                <div className="field">
                  <label>Fulfillment Status</label>
                  <select
                    value={orderDraft.orderStatus}
                    onChange={(e) =>
                      setOrderDraft({ ...orderDraft, orderStatus: e.target.value })
                    }
                  >
                    {ORDER_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Payment Status</label>
                  <select
                    value={orderDraft.paymentStatus}
                    onChange={(e) =>
                      setOrderDraft({ ...orderDraft, paymentStatus: e.target.value })
                    }
                  >
                    {PAYMENT_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Tracking Code</label>
                  <input
                    value={orderDraft.trackingCode}
                    onChange={(e) =>
                      setOrderDraft({ ...orderDraft, trackingCode: e.target.value })
                    }
                    placeholder="AWB-994102..."
                  />
                </div>
              </div>

              <div className="field">
                <label>Internal Admin Notes</label>
                <textarea
                  rows={2}
                  value={orderDraft.adminNotes}
                  onChange={(e) => setOrderDraft({ ...orderDraft, adminNotes: e.target.value })}
                  placeholder="Courier partner, dispatch notes, verification details..."
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button className="btn btn-primary" type="submit" disabled={savingOrder}>
                    {savingOrder ? 'Saving...' : 'Save Order Changes'}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => window.print()}
                  >
                    <Printer size={15} /> Print Slip
                  </button>
                </div>
                <button
                  type="button"
                  className="btn"
                  style={{ borderColor: 'rgba(255,76,108,0.45)', color: '#ff8aa0' }}
                  onClick={() => handleDeleteOrder(selectedOrder._id)}
                >
                  Delete Order
                </button>
              </div>
            </form>

            {selectedOrder.paymentStatus !== 'refunded' && (
              <div
                style={{
                  marginTop: 18,
                  padding: 16,
                  borderRadius: 16,
                  border: '1px solid rgba(198, 40, 40, 0.25)',
                  background: 'rgba(198, 40, 40, 0.04)',
                  display: 'grid',
                  gap: 10,
                }}
              >
                <div style={{ fontWeight: 700, fontSize: 13, color: '#c62828' }}>
                  Issue Refund &amp; Restore Stock
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
                  <div className="field">
                    <label>Refund Amount (Rs.)</label>
                    <input
                      type="number"
                      value={refundForm.refundAmount}
                      onChange={(e) =>
                        setRefundForm((f) => ({ ...f, refundAmount: e.target.value }))
                      }
                    />
                  </div>
                  <div className="field">
                    <label>Refund UTR / Reference</label>
                    <input
                      value={refundForm.refundReference}
                      onChange={(e) =>
                        setRefundForm((f) => ({ ...f, refundReference: e.target.value }))
                      }
                      placeholder="UTR / Bank Ref"
                    />
                  </div>
                  <div className="field">
                    <label>Reason</label>
                    <input
                      value={refundForm.refundReason}
                      onChange={(e) =>
                        setRefundForm((f) => ({ ...f, refundReason: e.target.value }))
                      }
                    />
                  </div>
                </div>
                <button
                  type="button"
                  className="btn"
                  style={{ width: 'fit-content', borderColor: '#c62828', color: '#c62828' }}
                  disabled={refundingOrder}
                  onClick={() => handleIssueRefund(selectedOrder._id)}
                >
                  {refundingOrder ? 'Processing Refund...' : 'Confirm Refund & Sync Profile'}
                </button>
              </div>
            )}

            {selectedOrder.statusHistory?.length > 0 && (
              <div style={{ marginTop: 20, paddingTop: 14, borderTop: '1px solid var(--line)' }}>
                <div style={{ fontSize: 10, color: 'var(--muted)', textTransform: 'uppercase', marginBottom: 8 }}>
                  Status Timeline
                </div>
                {selectedOrder.statusHistory.map((h, i) => (
                  <div key={i} style={{ fontSize: 12, color: '#cfd7d5', marginBottom: 4 }}>
                    <strong style={{ color: 'var(--green)', textTransform: 'uppercase' }}>
                      {h.status}
                    </strong>{' '}
                    · {h.note} ·{' '}
                    <span style={{ color: 'var(--muted)' }}>
                      {new Date(h.updatedAt).toLocaleString()} ({h.updatedBy})
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* USER PROFILE INSPECTOR MODAL */}
      {selectedUserDetail && (
        <div className="modal" onClick={() => setSelectedUserDetail(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <button className="icon-btn modal-close" onClick={() => setSelectedUserDetail(null)}>
              ×
            </button>
            <div className="section-label">CONNECTED USER PROFILE</div>
            <h2 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 28, marginBottom: 4 }}>
              {selectedUserDetail.user.fullName || 'ALLIE Member'}
            </h2>
            <p style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 18 }}>
              {selectedUserDetail.user.email} · Role: {selectedUserDetail.user.role} · Provider:{' '}
              {selectedUserDetail.user.provider}
            </p>

            <div className="stat-grid" style={{ marginBottom: 18 }}>
              <div className="stat-card">
                <small>Orders</small>
                <strong>{selectedUserDetail.user.orderCount || 0}</strong>
              </div>
              <div className="stat-card">
                <small>Total Spent</small>
                <strong>
                  Rs. {Number(selectedUserDetail.user.totalSpent || 0).toLocaleString('en-IN')}
                </strong>
              </div>
              <div className="stat-card">
                <small>Preferred Size</small>
                <strong style={{ fontSize: 20 }}>
                  {selectedUserDetail.user.preferredSize || 'UK 8'}
                </strong>
              </div>
            </div>

            <div
              style={{
                padding: 16,
                borderRadius: 16,
                border: '1px solid var(--line)',
                marginBottom: 18,
                fontSize: 13,
                lineHeight: 1.7,
              }}
            >
              <div>
                <strong>Phone:</strong> {selectedUserDetail.user.phone || 'Not provided'}
              </div>
              <div>
                <strong>Saved Address:</strong>{' '}
                {selectedUserDetail.user.defaultAddress?.line1
                  ? `${selectedUserDetail.user.defaultAddress.line1}, ${selectedUserDetail.user.defaultAddress.city}, ${selectedUserDetail.user.defaultAddress.state} ${selectedUserDetail.user.defaultAddress.postalCode}, ${selectedUserDetail.user.defaultAddress.country}`
                  : 'No address saved'}
              </div>
            </div>

            <h3 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 18, marginBottom: 10 }}>
              Order History ({selectedUserDetail.orders?.length || 0})
            </h3>
            {selectedUserDetail.orders?.length ? (
              <div style={{ display: 'grid', gap: 10 }}>
                {selectedUserDetail.orders.map((o) => (
                  <div
                    key={o._id}
                    style={{
                      padding: 12,
                      borderRadius: 14,
                      border: '1px solid var(--line)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <div>
                      <strong>{o.orderNumber}</strong>
                      <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                        {new Date(o.createdAt).toLocaleString()}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ color: 'var(--green)', fontWeight: 700 }}>
                        Rs. {Number(o.total).toLocaleString('en-IN')}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--gold)', textTransform: 'uppercase' }}>
                        {o.orderStatus} · {o.paymentStatus}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ color: 'var(--muted)', fontSize: 13 }}>No orders placed by this user.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
