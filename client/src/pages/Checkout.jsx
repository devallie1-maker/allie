import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Lock, ShieldCheck, AlertTriangle, Truck, RotateCcw, CheckCircle2 } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import SEO from '../components/SEO';
import UpiAppLogos from '../components/UpiAppLogos';

export default function Checkout() {
  const { items, subtotal, clearCart, showToast } = useCart();
  const { user, refreshUser } = useAuth();
  const [searchParams] = useSearchParams();

  const [form, setForm] = useState({
    customerName: user?.fullName || '',
    customerEmail: user?.email || '',
    customerPhone: user?.phone || '',
    line1: user?.defaultAddress?.line1 || '',
    city: user?.defaultAddress?.city || '',
    state: user?.defaultAddress?.state || '',
    postalCode: user?.defaultAddress?.postalCode || '',
    country: user?.defaultAddress?.country || 'India',
    paymentMethod: 'famgateway',
    saveToProfile: true,
  });

  const [gateways, setGateways] = useState({ famgateway: true });
  const [loading, setLoading] = useState(false);
  const [verifyingReturn, setVerifyingReturn] = useState(false);
  const [pendingPayment, setPendingPayment] = useState(null);
  const [comingSoonNotice, setComingSoonNotice] = useState('');
  const [error, setError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  useEffect(() => {
    apiFetch('/health')
      .then((h) => {
        if (h?.gateways) setGateways(h.gateways);
      })
      .catch(() => {});
  }, []);

  // Verify FamGateway return URL (?order=...&gateway=famgateway) with automatic polling
  useEffect(() => {
    const orderNum = searchParams.get('order');
    const gatewayParam = searchParams.get('gateway');
    const cancelled = searchParams.get('cancelled');

    if (cancelled) {
      setError('Payment was cancelled. Your order has not been confirmed.');
      return undefined;
    }

    if (orderNum && gatewayParam === 'famgateway') {
      let stopped = false;
      setVerifyingReturn(true);

      const checkReturnPayment = async () => {
        try {
          const res = await apiFetch('/orders/verify-payment', {
            method: 'POST',
            body: JSON.stringify({ orderNumber: orderNum }),
          });
          if (!stopped && res.verified && res.order) {
            stopped = true;
            clearCart();
            setConfirmedOrder(res.order);
            setVerifyingReturn(false);
            refreshUser();
            showToast('UPI payment auto-confirmed! Order is now paid.');
          }
        } catch (err) {
          if (!stopped) setError(err.message || 'Gateway payment verification failed.');
        }
      };

      checkReturnPayment();
      const poll = window.setInterval(checkReturnPayment, 2000);
      return () => {
        stopped = true;
        window.clearInterval(poll);
      };
    }
    return undefined;
  }, [searchParams]);

  // Auto-poll every 2s and immediately on tab focus/visibility while waiting for UPI payment
  useEffect(() => {
    if (!pendingPayment || confirmedOrder) return undefined;
    let active = true;

    const checkPayment = async () => {
      if (!active) return;
      try {
        const res = await apiFetch('/orders/verify-payment', {
          method: 'POST',
          body: JSON.stringify({
            orderNumber: pendingPayment.order.orderNumber,
            gatewayOrderId: pendingPayment.gateway.gatewayOrderId,
          }),
        });
        if (active && res.verified && res.order) {
          active = false;
          setPendingPayment(null);
          clearCart();
          setConfirmedOrder(res.order);
          refreshUser();
          showToast('Thank you! Your payment is verified and order is confirmed.');
        }
      } catch {
        // Keep polling silently until paid
      }
    };

    const interval = window.setInterval(checkPayment, 2000);
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') checkPayment();
    };
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);

    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [pendingPayment, confirmedOrder]);

  useEffect(() => {
    if (!user) return;
    setForm((prev) => ({
      ...prev,
      customerName: prev.customerName || user.fullName || '',
      customerEmail: prev.customerEmail || user.email || '',
      customerPhone: prev.customerPhone || user.phone || '',
      line1: prev.line1 || user.defaultAddress?.line1 || '',
      city: prev.city || user.defaultAddress?.city || '',
      state: prev.state || user.defaultAddress?.state || '',
      postalCode: prev.postalCode || user.defaultAddress?.postalCode || '',
      country: prev.country || user.defaultAddress?.country || 'India',
    }));
  }, [user]);

  const shippingFee = 0;
  const total = subtotal;

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch('/orders', {
        method: 'POST',
        body: JSON.stringify({
          customerName: form.customerName,
          customerEmail: form.customerEmail,
          customerPhone: form.customerPhone,
          shippingAddress: {
            line1: form.line1,
            city: form.city,
            state: form.state,
            postalCode: form.postalCode,
            country: form.country,
          },
          items,
          paymentMethod: 'famgateway',
          saveToProfile: form.saveToProfile,
        }),
      });

      const { order, gateway } = res;
      if (gateway?.mode === 'famgateway') {
        setPendingPayment({ order, gateway });
        showToast('UPI QR ready — scan or open your UPI app to pay.');
        return;
      }

      throw new Error(
        'Payment gateway could not be initialized. Orders are only confirmed after gateway payment.'
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (verifyingReturn) {
    return (
      <div className="page-wrap">
        <SEO title="Verifying Payment | ALLIE Footwear" canonicalPath="/checkout" />
        <div className="glass-panel" style={{ maxWidth: 520, margin: 'auto', textAlign: 'center' }}>
          <div className="section-label">GATEWAY VERIFICATION</div>
          <h1 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 28, marginBottom: 10 }}>
            Confirming Payment...
          </h1>
          <p style={{ color: 'var(--muted)', fontSize: 13 }}>
            Verifying your transaction with the payment gateway. Please wait.
          </p>
        </div>
      </div>
    );
  }

  if (confirmedOrder) {
    return (
      <div className="page-wrap">
        <SEO title="Thank You — Order Confirmed | ALLIE" canonicalPath="/checkout" />
        <div className="glass-panel" style={{ maxWidth: 660, margin: 'auto', textAlign: 'center' }}>
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: '50%',
              background: 'rgba(13, 150, 104, 0.14)',
              color: 'var(--green)',
              display: 'grid',
              placeItems: 'center',
              margin: '0 auto 14px',
            }}
          >
            <CheckCircle2 size={34} />
          </div>
          <div className="section-label">PAYMENT RECEIVED · ORDER CONFIRMED</div>
          <h1 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 34, marginBottom: 8 }}>
            Thank You for Your Order!
          </h1>
          <p style={{ color: 'var(--muted)', lineHeight: 1.7, marginBottom: 20, fontSize: 14 }}>
            Your payment has been automatically verified and your ALLIE order is now queued for
            dispatch. A confirmation receipt is saved in your account.
          </p>

          <div
            style={{
              textAlign: 'left',
              padding: 18,
              borderRadius: 18,
              border: '1px solid var(--line)',
              background: 'rgba(255,255,255,0.75)',
              display: 'grid',
              gap: 10,
              fontSize: 13,
              marginBottom: 22,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <span style={{ color: 'var(--muted)' }}>Order Number</span>
              <strong>{confirmedOrder.orderNumber}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <span style={{ color: 'var(--muted)' }}>Payment Status</span>
              <strong style={{ color: 'var(--green)' }}>
                {confirmedOrder.paymentStatus?.toUpperCase()} · CONFIRMED
              </strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <span style={{ color: 'var(--muted)' }}>Transaction / UTR ID</span>
              <code>{confirmedOrder.paymentId}</code>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <span style={{ color: 'var(--muted)' }}>Total Paid</span>
              <strong>Rs. {Number(confirmedOrder.total).toLocaleString('en-IN')}</strong>
            </div>
            {confirmedOrder.shippingAddress?.line1 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <span style={{ color: 'var(--muted)' }}>Delivering To</span>
                <span style={{ textAlign: 'right' }}>
                  {confirmedOrder.shippingAddress.line1}, {confirmedOrder.shippingAddress.city}
                </span>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            {user && (
              <Link to="/orders" className="btn btn-primary">
                Track My Order →
              </Link>
            )}
            <Link to="/" className={user ? 'btn' : 'btn btn-primary'}>
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (pendingPayment) {
    const { order, gateway } = pendingPayment;
    const qrImage =
      gateway.qrUrl ||
      (gateway.upiIntent
        ? `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(gateway.upiIntent)}`
        : '');

    return (
      <div className="page-wrap">
        <SEO title="Complete UPI Payment | ALLIE" canonicalPath="/checkout" />
        <div className="glass-panel" style={{ maxWidth: 560, margin: 'auto', textAlign: 'center' }}>
          <div className="section-label">INSTANT UPI CHECKOUT</div>
          <h1 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 30, marginBottom: 6 }}>
            Pay Rs. {Number(gateway.payableAmount || order.total).toLocaleString('en-IN')}
          </h1>
          <p style={{ color: 'var(--muted)', fontSize: 13, marginBottom: 14 }}>
            Order <strong>{order.orderNumber}</strong> · Tap a UPI app or scan the QR below
          </p>

          <div style={{ marginBottom: 16 }}>
            <UpiAppLogos
              upiIntent={gateway.upiIntent}
              onDesktopHint={(appName) =>
                showToast(`Opening ${appName}... On desktop, scan the QR code with your phone.`)
              }
            />
          </div>

          {qrImage && (
            <div
              style={{
                background: '#ffffff',
                padding: 16,
                borderRadius: 18,
                width: 'fit-content',
                margin: '0 auto 16px',
                border: '1px solid var(--line)',
              }}
            >
              <img
                src={qrImage}
                alt="UPI Payment QR Code"
                style={{ width: 220, height: 220, display: 'block', objectFit: 'contain' }}
              />
            </div>
          )}

          {gateway.upiId && (
            <p style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 14 }}>
              UPI ID: <code>{gateway.upiId}</code>
            </p>
          )}

          {gateway.upiIntent && (
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 16 }}>
              <a href={gateway.upiIntent} className="btn btn-primary">
                Open Any UPI App →
              </a>
            </div>
          )}

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              fontSize: 12,
              color: 'var(--green)',
              fontWeight: 600,
              marginBottom: 14,
            }}
          >
            <CheckCircle2 size={15} /> Waiting for automatic UPI confirmation — no manual step needed
          </div>

          {error && <p style={{ color: '#ff8aa0', fontSize: 13, marginBottom: 10 }}>{error}</p>}

          <button
            type="button"
            className="btn"
            style={{ fontSize: 12 }}
            onClick={() => setPendingPayment(null)}
          >
            ← Back to Checkout Details
          </button>
        </div>
      </div>
    );
  }

  const noGatewayConfigured = !gateways.famgateway;

  return (
    <div className="page-wrap">
      <SEO title="Checkout | ALLIE Footwear" canonicalPath="/checkout" />

      <div className="section-label">SECURE CHECKOUT</div>
      <h1 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 38, marginBottom: 18 }}>
        Complete Your Order
      </h1>

      <div
        style={{
          display: 'flex',
          gap: 12,
          flexWrap: 'wrap',
          marginBottom: 26,
          fontSize: 12,
          color: 'var(--muted)',
        }}
      >
        <span className="size-chip active">1. Bag Reviewed</span>
        <span className="size-chip active">2. Delivery &amp; Payment</span>
        <span className="size-chip">3. Order Confirmed</span>
      </div>

      {noGatewayConfigured && (
        <div
          className="glass-panel"
          style={{
            marginBottom: 24,
            borderColor: 'rgba(255,212,0,0.45)',
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            padding: 20,
          }}
        >
          <AlertTriangle size={22} color="var(--gold)" />
          <div style={{ fontSize: 13, lineHeight: 1.6 }}>
            <strong style={{ color: 'var(--gold)' }}>UPI Gateway Not Configured:</strong> Orders
            can only be confirmed after a verified UPI gateway payment. Add your gateway API key
            in <code>server/.env</code> (and Vercel Environment Variables) to enable live UPI
            checkout.
          </div>
        </div>
      )}

      {items.length === 0 ? (
        <div className="glass-panel">
          <p style={{ color: 'var(--muted)', marginBottom: 20 }}>Your ALLIE collection is empty.</p>
          <Link to="/" className="btn btn-primary">
            Explore Footwear →
          </Link>
        </div>
      ) : (
        <div className="checkout-main-grid">
          <form className="glass-panel form-grid" onSubmit={handlePlaceOrder}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <h2 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 22 }}>
                Delivery &amp; Payment Details
              </h2>
              <span style={{ fontSize: 11, color: 'var(--green)', display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 600 }}>
                <Lock size={13} /> 256-Bit SSL Encrypted
              </span>
            </div>

            <div className="field">
              <label>Full Name</label>
              <input
                required
                value={form.customerName}
                onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                placeholder="Kai Vance"
              />
            </div>

            <div className="checkout-2col">
              <div className="field">
                <label>Email</label>
                <input
                  type="email"
                  required
                  value={form.customerEmail}
                  onChange={(e) => setForm({ ...form, customerEmail: e.target.value })}
                  placeholder="kai@ALLIE.store"
                />
              </div>
              <div className="field">
                <label>Phone</label>
                <input
                  required
                  value={form.customerPhone}
                  onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
                  placeholder="+91 98765 43210"
                />
              </div>
            </div>

            <div className="field">
              <label>Street Address</label>
              <input
                required
                value={form.line1}
                onChange={(e) => setForm({ ...form, line1: e.target.value })}
                placeholder="42 Obsidian Tower, Sector 9"
              />
            </div>

            <div className="checkout-3col">
              <div className="field">
                <label>City</label>
                <input
                  required
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="Mumbai"
                />
              </div>
              <div className="field">
                <label>State</label>
                <input
                  required
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                  placeholder="MH"
                />
              </div>
              <div className="field">
                <label>Postal Code</label>
                <input
                  required
                  value={form.postalCode}
                  onChange={(e) => setForm({ ...form, postalCode: e.target.value })}
                  placeholder="400001"
                />
              </div>
            </div>

            <div className="field">
              <label>Payment Method</label>
              <div style={{ display: 'grid', gap: 10 }}>
                {/* Active UPI Option */}
                <button
                  type="button"
                  onClick={() => {
                    setForm({ ...form, paymentMethod: 'famgateway' });
                    setComingSoonNotice('');
                  }}
                  style={{
                    textAlign: 'left',
                    padding: '14px 16px',
                    borderRadius: 16,
                    border: '2px solid var(--plum)',
                    background: 'rgba(255, 255, 255, 0.92)',
                    cursor: 'pointer',
                    display: 'grid',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontWeight: 700, fontSize: 14, color: '#231622' }}>
                      ● Instant UPI &amp; QR (Zero Fee)
                    </span>
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        padding: '3px 9px',
                        borderRadius: 999,
                        background: 'rgba(13, 150, 104, 0.12)',
                        color: '#0d9668',
                      }}
                    >
                      ACTIVE
                    </span>
                  </div>
                  <UpiAppLogos compact />
                </button>

                {/* Coming Soon Options */}
                {[
                  {
                    id: 'cards',
                    title: 'Credit / Debit Cards',
                    sub: 'Visa, Mastercard, RuPay, Amex',
                  },
                  {
                    id: 'netbanking',
                    title: 'NetBanking & Wallets',
                    sub: 'HDFC, ICICI, SBI, Axis & 40+ banks',
                  },
                  {
                    id: 'cod',
                    title: 'Cash on Delivery (COD)',
                    sub: 'Pay at doorstep on eligible pin codes',
                  },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      const msg = `${opt.title} is coming soon. Please use Instant UPI for now.`;
                      setComingSoonNotice(msg);
                      showToast(msg);
                    }}
                    style={{
                      textAlign: 'left',
                      padding: '12px 16px',
                      borderRadius: 14,
                      border: '1px solid var(--line)',
                      background: 'rgba(255, 255, 255, 0.55)',
                      cursor: 'pointer',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                      opacity: 0.85,
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 13, color: '#231622' }}>
                        {opt.title}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--muted)' }}>{opt.sub}</div>
                    </div>
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        padding: '3px 9px',
                        borderRadius: 999,
                        background: 'rgba(140, 122, 134, 0.14)',
                        color: 'var(--muted)',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      COMING SOON
                    </span>
                  </button>
                ))}
              </div>

              {comingSoonNotice && (
                <div
                  style={{
                    marginTop: 8,
                    padding: '10px 12px',
                    borderRadius: 12,
                    background: 'rgba(201, 151, 0, 0.1)',
                    border: '1px solid rgba(201, 151, 0, 0.35)',
                    fontSize: 12,
                    color: '#7a5a00',
                    fontWeight: 600,
                  }}
                >
                  {comingSoonNotice}
                </div>
              )}
            </div>

            {user && (
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  fontSize: 12,
                  color: 'var(--muted)',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={form.saveToProfile}
                  onChange={(e) => setForm({ ...form, saveToProfile: e.target.checked })}
                />
                Save phone & shipping coordinates to my profile
              </label>
            )}

            {error && <p style={{ color: '#ff8aa0', fontSize: 13 }}>{error}</p>}

            <button className="btn btn-primary" type="submit" disabled={loading}>
              <ShieldCheck size={16} />
              {loading ? 'Opening Secure Payment...' : `Pay Rs. ${total.toLocaleString('en-IN')} Securely →`}
            </button>

            <div className="trust-strip" style={{ marginTop: 4 }}>
              <span>
                <Lock size={13} color="var(--green)" /> 256-bit SSL Encrypted
              </span>
              <span>
                <ShieldCheck size={13} color="var(--green)" /> Instant UPI &amp; QR Verified
              </span>
            </div>
          </form>

          <div style={{ display: 'grid', gap: 18, height: 'fit-content' }}>
            <div className="glass-panel">
              <h2 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 22, marginBottom: 18 }}>
                Order Summary
              </h2>
              <div style={{ display: 'grid', gap: 14, marginBottom: 20 }}>
                {items.map((item) => (
                  <div
                    key={`${item.productId}-${item.size}`}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      paddingBottom: 12,
                      borderBottom: '1px solid var(--line)',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>{item.name}</div>
                      <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                        {item.size} × {item.quantity}
                      </div>
                    </div>
                    <strong>Rs. {(item.price * item.quantity).toLocaleString('en-IN')}</strong>
                  </div>
                ))}
              </div>
              <div style={{ display: 'grid', gap: 8, fontSize: 14, color: 'var(--muted)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Subtotal</span>
                  <span>Rs. {subtotal.toLocaleString('en-IN')}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Shipping</span>
                  <span style={{ color: 'var(--green)', fontWeight: 600 }}>FREE</span>
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    color: 'var(--ink)',
                    fontSize: 18,
                    fontWeight: 800,
                    marginTop: 8,
                    paddingTop: 12,
                    borderTop: '1px solid var(--line)',
                  }}
                >
                  <span>Total</span>
                  <span style={{ color: 'var(--green)' }}>Rs. {total.toLocaleString('en-IN')}</span>
                </div>
              </div>
            </div>

            <div className="glass-panel" style={{ display: 'grid', gap: 12, fontSize: 13 }}>
              <div style={{ fontWeight: 700, fontSize: 14 }}>ALLIE Buyer Protection</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--muted)' }}>
                <CheckCircle2 size={16} color="var(--green)" />
                <span>100% Authentic small-batch studio products</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--muted)' }}>
                <Truck size={16} color="var(--green)" />
                <span>Free pan-India delivery with live tracking</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--muted)' }}>
                <RotateCcw size={16} color="var(--green)" />
                <span>7-day hassle-free returns &amp; support (support.allie@gmail.com)</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
