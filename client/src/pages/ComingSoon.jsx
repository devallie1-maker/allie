import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Bell, Sparkles } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useCart } from '../context/CartContext';
import SEO from '../components/SEO';

const SECTION_META = {
  shoe: {
    eyebrow: 'ALLIE / FOOTWEAR DIVISION',
    title: 'ALLIE Shoe',
    subtitle: 'Architectural silhouettes, zero-gravity soles, and sculpted obsidian forms.',
    description:
      'Our footwear line is currently in final studio production. Sign up below to receive private early access when the first numbered pairs release.',
    image: '/allie-shoes-verdant.jpeg',
    canonicalPath: '/shoe',
  },
  tshirt: {
    eyebrow: 'ALLIE / APPAREL DIVISION',
    title: 'ALLIE T-Shirt',
    subtitle: '420 GSM studio-washed heavyweight tees and minimal everyday garments.',
    description:
      'Our apparel capsule is being tailored in small batches. Leave your email or WhatsApp number to be notified the moment it drops.',
    image:
      'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=1000&q=90',
    canonicalPath: '/t-shirt',
  },
};

export default function ComingSoon({ category = 'shoe' }) {
  const meta = SECTION_META[category] || SECTION_META.shoe;
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [msg, setMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const { showToast } = useCart();

  const handleNotify = async (e) => {
    e.preventDefault();
    setMsg('');
    if (!email.trim() && !whatsapp.trim()) {
      setMsg('Please enter an email address or WhatsApp number.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch('/subscribe', {
        method: 'POST',
        body: JSON.stringify({ email, whatsapp, source: `coming_soon_${category}` }),
      });
      setMsg(res.message || 'You are on the early-access list!');
      setEmail('');
      setWhatsapp('');
      showToast(`Added to ${meta.title} notify list.`);
    } catch (err) {
      setMsg(err.message || 'Unable to save notification request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-wrap">
      <SEO
        title={`${meta.title} — Coming Soon | ALLIE`}
        description={meta.subtitle}
        canonicalPath={meta.canonicalPath}
      />

      <Link to="/" className="btn" style={{ marginBottom: 24 }}>
        <ArrowLeft size={15} /> Back to Home
      </Link>

      <div className="pdp-grid" style={{ alignItems: 'center' }}>
        <div className="permanent-coming-soon">
          <div className="pdp-stage-card">
            <div className="parfum-watermark" aria-hidden="true">
              ALLIE
            </div>
            <div className="suspense-veil" style={{ zIndex: 4 }}>
              <span className="suspense-pill">Coming Soon</span>
            </div>
            <img src={meta.image} alt={meta.title} />
            <span className="pdp-collection-badge">✦ COMING SOON</span>
          </div>
        </div>

        <div className="glass-panel">
          <span className="coming-soon-pill" style={{ marginBottom: 14 }}>
            <Sparkles size={12} /> {meta.eyebrow}
          </span>
          <h1
            style={{
              fontFamily: 'Playfair Display, Georgia, serif',
              fontSize: 'clamp(36px, 5vw, 54px)',
              fontWeight: 600,
              color: '#361228',
              lineHeight: 1.02,
              marginBottom: 12,
            }}
          >
            {meta.title}
            <span style={{ color: 'var(--muted)', display: 'block', fontSize: 22, marginTop: 8 }}>
              Coming Soon.
            </span>
          </h1>

          <p style={{ color: 'var(--ink)', fontSize: 15, lineHeight: 1.65, marginBottom: 10 }}>
            {meta.subtitle}
          </p>
          <p style={{ color: 'var(--muted)', fontSize: 13, lineHeight: 1.7, marginBottom: 24 }}>
            {meta.description}
          </p>

          <form onSubmit={handleNotify} className="form-grid">
            <div className="field">
              <label htmlFor="cs-email">Email Address</label>
              <input
                id="cs-email"
                type="email"
                placeholder="you@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="cs-whatsapp">WhatsApp Number</label>
              <input
                id="cs-whatsapp"
                type="tel"
                placeholder="+91 98765 43210"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button className="btn btn-primary" type="submit" disabled={submitting} style={{ flex: 1 }}>
                <Bell size={15} /> {submitting ? 'Saving...' : 'Notify Me on Drop →'}
              </button>
              <Link to="/" className="btn">
                Shop Attar &amp; Perfume
              </Link>
            </div>
          </form>

          {msg && (
            <p style={{ color: 'var(--green)', fontSize: 13, marginTop: 14, fontWeight: 600 }}>
              {msg}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

