import { useState } from 'react';
import { useAuth } from '../context/AuthContext';

export default function AuthModal() {
  const { authModalOpen, setAuthModalOpen, signInWithOAuth, signInWithEmail, signInWithPassword } =
    useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!authModalOpen) return null;

  const handleOAuth = async (provider) => {
    setError('');
    setStatus('');
    try {
      await signInWithOAuth(provider);
    } catch (err) {
      setError(err.message || 'OAuth sign-in failed.');
    }
  };

  const handleEmailSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setStatus('');
    setBusy(true);
    try {
      if (password) {
        await signInWithPassword(email, password);
        return;
      }
      const res = await signInWithEmail(email);
      if (res.magicLinkSent) {
        setStatus('Access link dispatched. Check your inbox.');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal" onClick={() => setAuthModalOpen(false)}>
      <div className="modal-box" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
        <button className="icon-btn modal-close" onClick={() => setAuthModalOpen(false)}>
          ×
        </button>

        <div className="section-label">ALLIE / IDENTITY</div>
        <h2 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 28, marginBottom: 8 }}>
          Sign In to ALLIE
        </h2>
        <p style={{ color: '#7d8583', fontSize: 12, lineHeight: 1.7, marginBottom: 20 }}>
          Use Google OAuth or Email to manage your profile and track orders.
        </p>

        <div style={{ display: 'grid', gap: 10, marginBottom: 18 }}>
          <button className="btn btn-primary" onClick={() => handleOAuth('google')}>
            Continue with Google
          </button>
        </div>

        <form onSubmit={handleEmailSubmit} className="form-grid">
          <div className="field">
            <label htmlFor="auth-email">Or Email</label>
            <input
              id="auth-email"
              type="email"
              required
              placeholder="your@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="auth-password">Password (Optional)</label>
            <input
              id="auth-password"
              type="password"
              placeholder="Leave blank for magic link"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button className="btn" type="submit" disabled={busy}>
            {busy ? 'Authenticating...' : password ? 'Sign In with Password →' : 'Send Access Link →'}
          </button>
        </form>

        {status && <p style={{ color: 'var(--green)', fontSize: 12, marginTop: 12 }}>{status}</p>}
        {error && <p style={{ color: '#ff8aa0', fontSize: 12, marginTop: 12 }}>{error}</p>}
      </div>
    </div>
  );
}
