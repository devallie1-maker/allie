import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Package, MapPin, Save, CheckCircle2, Smartphone } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import SEO from '../components/SEO';

const ORDER_STEPS = ['pending', 'processing', 'shipped', 'delivered'];

export default function Profile() {
  const {
    user,
    userOrders,
    setAuthModalOpen,
    updateProfile,
    sendPhoneOtp,
    verifyPhoneOtp,
    refreshUser,
    signOut,
  } = useAuth();
  const { showToast } = useCart();

  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    preferredSize: 'UK 8',
    line1: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'India',
  });
  const [saving, setSaving] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [verifyingPhone, setVerifyingPhone] = useState(false);
  const [phoneMsg, setPhoneMsg] = useState('');

  useEffect(() => {
    if (user) {
      refreshUser();
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    setForm({
      fullName: user.fullName || '',
      phone: user.phone || '',
      preferredSize: user.preferredSize || 'UK 8',
      line1: user.defaultAddress?.line1 || '',
      city: user.defaultAddress?.city || '',
      state: user.defaultAddress?.state || '',
      postalCode: user.defaultAddress?.postalCode || '',
      country: user.defaultAddress?.country || 'India',
    });
  }, [user]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile({
        fullName: form.fullName,
        phone: form.phone,
        preferredSize: form.preferredSize,
        defaultAddress: {
          line1: form.line1,
          city: form.city,
          state: form.state,
          postalCode: form.postalCode,
          country: form.country,
        },
      });
      showToast('Profile & shipping coordinates synced.');
    } catch (err) {
      showToast(err.message || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleSendPhoneVerification = async () => {
    setPhoneMsg('');
    setVerifyingPhone(true);
    try {
      await sendPhoneOtp(form.phone);
      setOtpSent(true);
      setPhoneMsg(`SMS OTP dispatched to ${form.phone}.`);
    } catch (err) {
      setPhoneMsg(err.message || 'Could not send SMS OTP.');
    } finally {
      setVerifyingPhone(false);
    }
  };

  const handleVerifyPhoneCode = async () => {
    setPhoneMsg('');
    setVerifyingPhone(true);
    try {
      await verifyPhoneOtp(form.phone, otpCode, 'phone_change');
      setOtpSent(false);
      setOtpCode('');
      showToast('Mobile number verified!');
    } catch (err) {
      setPhoneMsg(err.message || 'Invalid OTP code.');
    } finally {
      setVerifyingPhone(false);
    }
  };

  if (!user) {
    return (
      <div className="page-wrap">
        <SEO title="Identity Profile | ALLIE Footwear" canonicalPath="/profile" />
        <div className="section-label">IDENTITY / PROFILE</div>
        <h1 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 38, marginBottom: 20 }}>
          Operative Profile
        </h1>
        <div className="glass-panel" style={{ maxWidth: 520 }}>
          <p style={{ color: 'var(--muted)', marginBottom: 18, lineHeight: 1.7 }}>
            Sign in with Google or Email to manage your saved shipping coordinates, sizing profile,
            and live order allocations.
          </p>
          <button className="btn btn-primary" onClick={() => setAuthModalOpen(true)}>
            Sign In →
          </button>
        </div>
      </div>
    );
  }

  const initials = (user.fullName || user.email || 'A')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="page-wrap">
      <SEO title="My Profile | ALLIE Footwear" canonicalPath="/profile" />

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          flexWrap: 'wrap',
          gap: 16,
          marginBottom: 28,
        }}
      >
        <div>
          <div className="section-label">IDENTITY / CONNECTED PROFILE</div>
          <h1 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 40 }}>
            {user.fullName || 'ALLIE Member'}
          </h1>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link to="/orders" className="btn">
            <Package size={16} /> All Orders
          </Link>
          <button className="btn" onClick={signOut}>
            Sign Out
          </button>
        </div>
      </div>

      {/* IDENTITY + TELEMETRY */}
      <div className="glass-panel" style={{ marginBottom: 24 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 18,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.fullName}
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: '50%',
                  objectFit: 'cover',
                  border: '2px solid var(--green)',
                }}
              />
            ) : (
              <div
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: '50%',
                  display: 'grid',
                  placeItems: 'center',
                  fontFamily: 'Space Grotesk, sans-serif',
                  fontWeight: 800,
                  fontSize: 22,
                  color: '#031208',
                  background: 'linear-gradient(120deg, var(--green), var(--gold))',
                }}
              >
                {initials}
              </div>
            )}
            <div>
              <div style={{ fontSize: 18, fontWeight: 700 }}>{user.fullName || 'Member'}</div>
              <div style={{ fontSize: 13, color: 'var(--muted)' }}>{user.email}</div>
              <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                <span className="size-chip active" style={{ textTransform: 'uppercase', fontSize: 10 }}>
                  Role: {user.role}
                </span>
                <span className="size-chip" style={{ textTransform: 'uppercase', fontSize: 10 }}>
                  Auth: {user.provider || 'oauth'}
                </span>
                <span
                  className={`size-chip ${user.phoneVerified ? 'active' : ''}`}
                  style={{ fontSize: 10 }}
                >
                  {user.phoneVerified ? '✓ Mobile Verified' : 'Mobile Unverified'}
                </span>
                {user.lastLoginAt && (
                  <span className="size-chip" style={{ fontSize: 10 }}>
                    Last Seen: {new Date(user.lastLoginAt).toLocaleDateString()}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <small>Total Orders</small>
          <strong>{user.orderCount ?? userOrders.length}</strong>
        </div>
        <div className="stat-card">
          <small>Total Spent</small>
          <strong>₹{Number(user.totalSpent || 0).toLocaleString('en-IN')}</strong>
        </div>
        <div className="stat-card">
          <small>Preferred Size</small>
          <strong style={{ fontSize: 22 }}>{user.preferredSize || 'UK 8'}</strong>
        </div>
        <div className="stat-card">
          <small>Saved Destination</small>
          <strong style={{ fontSize: 18, color: 'var(--gold)' }}>
            {user.defaultAddress?.city
              ? `${user.defaultAddress.city}, ${user.defaultAddress.country || 'India'}`
              : 'Not Set'}
          </strong>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: 24,
          alignItems: 'start',
        }}
      >
        {/* PROFILE & SHIPPING FORM */}
        <form className="glass-panel form-grid" onSubmit={handleSave}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <MapPin size={18} color="var(--green)" />
            <h2 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 22 }}>
              Profile & Saved Coordinates
            </h2>
          </div>
          <p style={{ fontSize: 12, color: 'var(--muted)', lineHeight: 1.6 }}>
            These details auto-fill at Checkout and stay synced with your orders.
          </p>

          <div className="field">
            <label>Full Name</label>
            <input
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              placeholder="Kai Vance"
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field">
              <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Phone Number</span>
                {user.phoneVerified ? (
                  <span style={{ color: 'var(--green)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <CheckCircle2 size={12} /> Verified
                  </span>
                ) : (
                  <span style={{ color: 'var(--gold)' }}>Unverified</span>
                )}
              </label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+919876543210"
              />
            </div>
            <div className="field">
              <label>Preferred Size</label>
              <select
                value={form.preferredSize}
                onChange={(e) => setForm({ ...form, preferredSize: e.target.value })}
              >
                {['UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10', 'UK 11', 'UK 12', 'S', 'M', 'L', 'XL'].map(
                  (sz) => (
                    <option key={sz} value={sz}>
                      {sz}
                    </option>
                  )
                )}
              </select>
            </div>
          </div>

          {!user.phoneVerified && (
            <div
              style={{
                padding: 14,
                borderRadius: 14,
                border: '1px solid var(--line)',
                background: 'rgba(255,255,255,0.02)',
                display: 'grid',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 12, color: 'var(--muted)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Smartphone size={14} color="var(--gold)" /> Verify your mobile via SMS OTP
                </span>
                {!otpSent && (
                  <button
                    type="button"
                    className="size-chip active"
                    disabled={verifyingPhone || !form.phone}
                    onClick={handleSendPhoneVerification}
                  >
                    {verifyingPhone ? 'Sending...' : 'Send OTP'}
                  </button>
                )}
              </div>
              {otpSent && (
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="Enter 6-digit OTP"
                    style={{
                      flex: 1,
                      padding: '10px 12px',
                      borderRadius: 10,
                      border: '1px solid var(--line)',
                      background: '#050607',
                      color: 'white',
                    }}
                  />
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ minHeight: 40, padding: '0 16px' }}
                    disabled={verifyingPhone || !otpCode}
                    onClick={handleVerifyPhoneCode}
                  >
                    Verify
                  </button>
                </div>
              )}
              {phoneMsg && <div style={{ fontSize: 11, color: 'var(--gold)' }}>{phoneMsg}</div>}
            </div>
          )}

          <div className="field">
            <label>Street Address</label>
            <input
              value={form.line1}
              onChange={(e) => setForm({ ...form, line1: e.target.value })}
              placeholder="42 Obsidian Tower, Sector 9"
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field">
              <label>City</label>
              <input
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                placeholder="Mumbai"
              />
            </div>
            <div className="field">
              <label>State</label>
              <input
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                placeholder="MH"
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="field">
              <label>Postal Code</label>
              <input
                value={form.postalCode}
                onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                placeholder="400001"
              />
            </div>
            <div className="field">
              <label>Country</label>
              <input
                value={form.country}
                onChange={(e) => setForm({ ...form, country: e.target.value })}
                placeholder="India"
              />
            </div>
          </div>

          <button className="btn btn-primary" type="submit" disabled={saving}>
            <Save size={16} /> {saving ? 'Syncing Profile...' : 'Save Profile'}
          </button>
        </form>

        {/* CONNECTED ORDER HISTORY */}
        <div className="glass-panel">
          <h2 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 22, marginBottom: 16 }}>
            Recent Allocations ({userOrders.length})
          </h2>

          {userOrders.length === 0 ? (
            <div style={{ color: 'var(--muted)', fontSize: 13, lineHeight: 1.7 }}>
              No orders linked to {user.email} yet.
              <div style={{ marginTop: 14 }}>
                <Link to="/" className="btn">
                  Explore Archive →
                </Link>
              </div>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 14 }}>
              {userOrders.map((o) => {
                const stepIdx = ORDER_STEPS.indexOf(o.orderStatus);
                return (
                  <div
                    key={o._id}
                    style={{
                      padding: 16,
                      borderRadius: 18,
                      border: '1px solid var(--line)',
                      background: 'rgba(255,255,255,0.025)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 10,
                        flexWrap: 'wrap',
                        marginBottom: 10,
                      }}
                    >
                      <div>
                        <strong>{o.orderNumber}</strong>
                        <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                          {new Date(o.createdAt).toLocaleString()} · {o.paymentMethod?.toUpperCase()}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontWeight: 800, color: 'var(--green)' }}>
                          ₹{Number(o.total).toLocaleString('en-IN')}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--gold)', textTransform: 'uppercase' }}>
                          {o.orderStatus} · {o.paymentStatus}
                        </div>
                      </div>
                    </div>

                    {o.items?.length > 0 && (
                      <div style={{ display: 'grid', gap: 6, marginBottom: 10 }}>
                        {o.items.map((item, i) => (
                          <div
                            key={`${item.productId}-${i}`}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              fontSize: 12,
                              color: '#cfd7d5',
                            }}
                          >
                            <span>
                              {item.name} ({item.size}) × {item.quantity}
                            </span>
                            <span>₹{(Number(item.price) * Number(item.quantity)).toLocaleString('en-IN')}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {o.orderStatus !== 'cancelled' && (
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(4, 1fr)',
                          gap: 6,
                          marginTop: 10,
                        }}
                      >
                        {ORDER_STEPS.map((st, idx) => (
                          <div key={st} style={{ textAlign: 'center' }}>
                            <div
                              style={{
                                height: 4,
                                borderRadius: 4,
                                background:
                                  idx <= stepIdx ? 'var(--green)' : 'rgba(255,255,255,0.12)',
                                marginBottom: 4,
                              }}
                            />
                            <span
                              style={{
                                fontSize: 9,
                                textTransform: 'uppercase',
                                color: idx <= stepIdx ? 'var(--green)' : 'var(--muted)',
                              }}
                            >
                              {st}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {o.trackingCode && (
                      <div style={{ marginTop: 10, fontSize: 12, color: 'var(--green)' }}>
                        Tracking ID: <strong>{o.trackingCode}</strong>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

