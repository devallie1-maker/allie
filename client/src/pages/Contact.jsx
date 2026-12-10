import { useState } from 'react';
import { apiFetch } from '../lib/api';
import { useCart } from '../context/CartContext';
import SEO from '../components/SEO';

export default function Contact() {
  const { showToast } = useCart();
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/contact', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setSent(true);
      setForm({ name: '', email: '', subject: '', message: '' });
      showToast('Signal transmitted to ALLIE Command.');
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="page-wrap">
      <SEO
        title="Contact Us | ALLIE Footwear"
        description="Reach ALLIE Sector 09 support, press, collaborations, or order inquiries."
        canonicalPath="/contact"
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 28 }}>
        <div className="glass-panel">
          <div className="section-label">02 / CONTACT US</div>
          <h1 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 40, marginBottom: 14 }}>
            Transmit a Signal
          </h1>
          <p style={{ color: 'var(--muted)', lineHeight: 1.75, marginBottom: 24 }}>
            Questions about sizing, limited drops, order tracking, or private collaborations?
            Our team responds within 24 hours.
          </p>
          <div style={{ display: 'grid', gap: 14, fontSize: 13, color: '#cfd7d5' }}>
            <div>
              <span style={{ color: 'var(--muted)', display: 'block', fontSize: 11 }}>GENERAL & ORDERS</span>
              <a href="mailto:support.allie@gmail.com">support.allie@gmail.com</a>
            </div>
            <div>
              <span style={{ color: 'var(--muted)', display: 'block', fontSize: 11 }}>DMCA & LEGAL</span>
              legal@ALLIE.store
            </div>
            <div>
              <span style={{ color: 'var(--muted)', display: 'block', fontSize: 11 }}>INSTAGRAM</span>
              <a
                href="https://www.instagram.com/allie.branding/?utm_source=ig_web_button_share_sheet"
                target="_blank"
                rel="noreferrer"
              >
                @allie.branding
              </a>
            </div>
            <div>
              <span style={{ color: 'var(--muted)', display: 'block', fontSize: 11 }}>SECTOR HQ</span>
              Sector 09 Design Lab, Mumbai, India
            </div>
          </div>
        </div>

        <form className="glass-panel form-grid" onSubmit={handleSubmit}>
          <div className="field">
            <label>Your Name</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Nova Sterling"
            />
          </div>
          <div className="field">
            <label>Email Address</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="nova@domain.com"
            />
          </div>
          <div className="field">
            <label>Subject</label>
            <input
              required
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              placeholder="Order inquiry / Press / Sizing"
            />
          </div>
          <div className="field">
            <label>Message</label>
            <textarea
              rows={4}
              required
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              placeholder="Write your transmission..."
            />
          </div>
          {error && <p style={{ color: '#ff8aa0', fontSize: 13 }}>{error}</p>}
          {sent && (
            <p style={{ color: 'var(--green)', fontSize: 13 }}>
              Message received. We will respond shortly.
            </p>
          )}
          <button className="btn btn-primary" type="submit">
            Send Transmission →
          </button>
        </form>
      </div>
    </div>
  );
}

