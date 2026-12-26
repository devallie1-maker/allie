import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Lock, ShieldCheck, AlertTriangle, Truck, RotateCcw, CheckCircle2 } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';
import SEO from '../components/SEO';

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
    paymentMethod: 'razorpay',
    saveToProfile: true,
  });

  const [gateways, setGateways] = useState({ razorpay: true, stripe: true });
  const [loading, setLoading] = useState(false);
  const [verifyingStripe, setVerifyingStripe] = useState(false);
  const [error, setError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  useEffect(() => {
    apiFetch('/health')
      .then((h) => {
        if (h?.gateways) setGateways(h.gateways);
      })
      .catch(() => {});
  }, []);

  // Verify Stripe Checkout return strictly via backend session retrieval
  useEffect(() => {
    const orderNum = searchParams.get('order');
    const sessionId = searchParams.get('session_id');
    const cancelled = searchParams.get('cancelled');

    if (cancelled) {
      setError('Payment was cancelled. Your order has not been confirmed.');
      return;
    }

    if (orderNum && sessionId) {
      setVerifyingStripe(true);
      apiFetch('/orders/verify-payment', {
        method: 'POST',
        body: JSON.stringify({ orderNumber: orderNum, stripe_session_id: sessionId }),
      })
        .then((res) => {
          clearCart();
          setConfirmedOrder(res.order);
          refreshUser();
          showToast('Gateway payment verified. Order confirmed!');
        })
        .catch((err) => {
          setError(err.message || 'Gateway payment verification failed.');
        })
        .finally(() => setVerifyingStripe(false));
    }
  }, [searchParams]);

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

  const loadRazorpayScript = () =>
    new Promise((resolve) => {
      if (window.Razorpay) return resolve(true);
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });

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
          paymentMethod: form.paymentMethod,
          saveToProfile: form.saveToProfile,
        }),
      });

      const { order, gateway } = res;

      if (gateway.mode === 'stripe' && gateway.stripeUrl) {
        window.location.href = gateway.stripeUrl;
        return;
      }

      const rzpKey = gateway.razorpayKeyId || import.meta.env.VITE_RAZORPAY_KEY_ID;
      if (gateway.mode === 'razorpay' && rzpKey && !rzpKey.includes('xxxx')) {
        const loaded = await loadRazorpayScript();
        if (!loaded || !window.Razorpay) {
          throw new Error('Failed to load Razorpay Checkout SDK.');
        }
        const rzp = new window.Razorpay({
          key: rzpKey,
          amount: Math.round(order.total * 100),
          currency: 'INR',
          name: 'ALLIE Footwear',
          description: `Order ${order.orderNumber}`,
          order_id: gateway.gatewayOrderId,
          handler: async (response) => {
            try {
              const verified = await apiFetch('/orders/verify-payment', {
                method: 'POST',
                body: JSON.stringify({
                  orderNumber: order.orderNumber,
                  ...response,
                }),
              });
              clearCart();
              setConfirmedOrder(verified.order);
              refreshUser();
              showToast('Payment verified. Order confirmed.');
            } catch (verifyErr) {
              setError(verifyErr.message || 'Payment verification failed.');
            }
          },
          modal: {
            ondismiss: () => {
              setError(
                `Payment window closed. Order ${order.orderNumber} is not confirmed until gateway payment is completed.`
              );
            },
          },
          prefill: {
            name: form.customerName,
            email: form.customerEmail,
            contact: form.customerPhone,
          },
          theme: { color: '#18ff6d' },
        });
        rzp.on('payment.failed', (resp) => {
          const reason =
            resp?.error?.description || resp?.error?.reason || 'Payment failed at gateway.';
          setError(`Payment failed: ${reason}`);
          showToast('Payment failed.');
        });
        rzp.open();
        setLoading(false);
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

  if (verifyingStripe) {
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
        <SEO title="Order Confirmed | ALLIE Footwear" canonicalPath="/checkout" />
        <div className="glass-panel" style={{ maxWidth: 640, margin: 'auto', textAlign: 'center' }}>
          <div className="section-label">GATEWAY PAYMENT VERIFIED</div>
          <h1 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 36, marginBottom: 12 }}>
            Order {confirmedOrder.orderNumber}
          </h1>
          <p style={{ color: 'var(--muted)', lineHeight: 1.7, marginBottom: 18 }}>
            Your ALLIE footwear allocation is confirmed and queued for Sector 09 dispatch.
            <br />
            Payment Status:{' '}
            <strong style={{ color: 'var(--green)' }}>
              {confirmedOrder.paymentStatus.toUpperCase()}
            </strong>{' '}
            · Reference: <code>{confirmedOrder.paymentId}</code>
          </p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/" className="btn btn-primary">
              Return to Archive
            </Link>
            {user && (
              <Link to="/orders" className="btn">
                View My Orders
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  const noGatewayConfigured = !gateways.razorpay && !gateways.stripe;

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
            <strong style={{ color: 'var(--gold)' }}>Payment Gateway Not Configured:</strong> Orders
            can only be confirmed after a verified Razorpay or Stripe gateway payment. Add your
            Razorpay/Stripe keys in <code>server/.env</code> and <code>client/.env</code> to enable
            live checkout.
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
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
            gap: 28,
          }}
        >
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

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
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

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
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
              <select
                value={form.paymentMethod}
                onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
              >
                <option value="razorpay">
                  Razorpay — UPI, Cards, NetBanking &amp; Wallets
                </option>
                {gateways.stripe && (
                  <option value="stripe">
                    Stripe International — Cards &amp; Apple Pay
                  </option>
                )}
              </select>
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
                <ShieldCheck size={13} color="var(--green)" /> UPI / Cards / NetBanking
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
