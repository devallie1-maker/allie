import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Search, User, ShoppingBag, Package, LogOut } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { count, setCartOpen } = useCart();
  const { user, setAuthModalOpen, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleSearchClick = () => {
    if (location.pathname !== '/') {
      navigate('/#shoes');
      setTimeout(() => document.getElementById('search')?.focus(), 200);
    } else {
      document.getElementById('shoes')?.scrollIntoView({ behavior: 'smooth' });
      setTimeout(() => document.getElementById('search')?.focus(), 350);
    }
  };

  return (
    <header className="navbar">
      <Link to="/" className="brand">
        <img
          src="/allie-logo.png"
          alt="ALLIE Logo"
          className="brand-logo"
        />
        <div className="brand-name">
          ALLIE<span>.</span>
        </div>
      </Link>

      <nav className="nav-links" aria-label="Primary Navigation">
        <a href="/#shoes">Shoes</a>
        <Link to="/about" className={location.pathname === '/about' ? 'active' : ''}>
          About
        </Link>
        <Link to="/contact" className={location.pathname === '/contact' ? 'active' : ''}>
          Contact
        </Link>
        {user && (
          <Link to="/profile" className={location.pathname === '/profile' ? 'active' : ''}>
            Profile
          </Link>
        )}
      </nav>

      <div className="nav-actions">
        <button className="icon-btn" onClick={handleSearchClick} aria-label="Search footwear">
          <Search size={17} strokeWidth={1.75} />
        </button>

        {user ? (
          <>
            <Link
              to="/profile"
              className="icon-btn"
              title={`${user.fullName || user.email} — Profile`}
              aria-label="My Profile"
              style={
                location.pathname === '/profile'
                  ? { borderColor: 'var(--green)', color: 'var(--green)' }
                  : undefined
              }
            >
              <User size={17} strokeWidth={1.75} />
            </Link>
            <Link
              to="/orders"
              className="icon-btn"
              title={`${user.email} — Orders`}
              aria-label="Orders"
              style={
                location.pathname === '/orders'
                  ? { borderColor: 'var(--green)', color: 'var(--green)' }
                  : undefined
              }
            >
              <Package size={17} strokeWidth={1.75} />
            </Link>
            <button className="icon-btn" onClick={signOut} title="Sign Out" aria-label="Sign Out">
              <LogOut size={17} strokeWidth={1.75} />
            </button>
          </>
        ) : (
          <button
            className="icon-btn"
            onClick={() => setAuthModalOpen(true)}
            title="Sign In"
            aria-label="Sign In"
          >
            <User size={17} strokeWidth={1.75} />
          </button>
        )}

        <button className="icon-btn" onClick={() => setCartOpen(true)} aria-label="Open Cart">
          <ShoppingBag size={17} strokeWidth={1.75} />
          <span className="cart-count">{count}</span>
        </button>
      </div>
    </header>
  );
}
