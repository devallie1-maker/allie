import { Link } from 'react-router-dom';
import { Instagram, Mail, Phone } from 'lucide-react';

export default function Footer() {
  return (
    <footer>
      <div>
        <div className="footer-brand" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <img
            src="/allie-logo.png"
            alt="ALLIE"
            style={{
              height: 44,
              width: 'auto',
              objectFit: 'contain',
              filter: 'drop-shadow(0 0 12px rgba(24, 255, 109, 0.3))',
            }}
          />
          ALLIE<span style={{ color: 'var(--gold)' }}>.</span>
        </div>
        <div style={{ marginTop: 8 }}>
          A luminous world of ALLIE © {new Date().getFullYear()}
        </div>
      </div>

      <div className="footer-right">
        <div className="footer-social-links" aria-label="Social and contact links">
          <a
            className="footer-social-link"
            href="https://www.instagram.com/allie.branding?hvrq=ajR3YWkycXlkc3E1"
            target="_blank"
            rel="noreferrer"
            aria-label="Visit ALLIE on Instagram"
            title="Instagram"
          >
            <Instagram size={18} strokeWidth={1.75} aria-hidden="true" />
          </a>
          <a
            className="footer-social-link"
            href="https://wa.me/918080386918"
            target="_blank"
            rel="noreferrer"
            aria-label="Chat with ALLIE on WhatsApp"
            title="WhatsApp"
          >
            <Phone size={18} strokeWidth={1.75} aria-hidden="true" />
          </a>
          <a
            className="footer-social-link"
            href="mailto:support.allie@gmail.com"
            aria-label="Email ALLIE support"
            title="Email"
          >
            <Mail size={18} strokeWidth={1.75} aria-hidden="true" />
          </a>
        </div>
        <nav className="footer-links" aria-label="Footer Navigation">
          <a href="/#shoes">Shop</a>
          <Link to="/about">About Us</Link>
          <Link to="/contact">Contact Us</Link>
          <Link to="/dmca">DMCA</Link>
          <Link to="/privacy-policy">Privacy Policy</Link>
          <Link to="/terms">Terms & Conditions</Link>
        </nav>
      </div>
    </footer>
  );
}
