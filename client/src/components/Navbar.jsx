import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Menu,
  X,
  LogOut,
  Search,
  Package,
  User,
  ShoppingBag,
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { count, setCartOpen } = useCart();
  const { user, setAuthModalOpen, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activePill, setActivePill] = useState('scent');

  useEffect(() => {
    if (location.pathname === '/shoe') setActivePill('shoe');
    else if (location.pathname === '/t-shirt') setActivePill('tshirt');
    setMobileOpen(false);
  }, [location.pathname]);

  const handleSearchClick = () => {
    setMobileOpen(false);
    if (location.pathname !== '/') {
      navigate('/#shoes');
      setTimeout(() => document.getElementById('search')?.focus(), 200);
    } else {
      document.getElementById('shoes')?.scrollIntoView({ behavior: 'smooth' });
      setTimeout(() => document.getElementById('search')?.focus(), 350);
    }
  };

  const handleCategoryJump = (key, target) => {
    setActivePill(key);
    setMobileOpen(false);
    if (target.startsWith('/')) {
      navigate(target);
      return;
    }
    if (location.pathname !== '/') {
      navigate(`/${target}`);
    } else {
      const id = target.replace('#', '');
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const displayName =
    user?.fullName?.split(' ')[0] || user?.email?.split('@')[0] || 'Profile';

  return (
    <div className="nav-shell">
      <header className="navbar">
        <Link to="/" className="brand">
          <img src="/allie-logo.png" alt="ALLIE Logo" className="brand-logo" />
          <div className="brand-name">
            ALLIE<span>.</span>
          </div>
        </Link>

        <nav className="nav-links" aria-label="Primary Navigation">
          <a href="/#shoes">Shop</a>
          <Link to="/about" className={location.pathname === '/about' ? 'active' : ''}>
            Our story
          </Link>
          <Link to="/contact" className={location.pathname === '/contact' ? 'active' : ''}>
            Contact
          </Link>
        </nav>

        <div className="nav-right-group">
          <button
            type="button"
            className="icon-btn"
            onClick={handleSearchClick}
            aria-label="Search collection"
            title="Search"
          >
            <Search size={16} strokeWidth={1.75} />
          </button>

          {user ? (
            <>
              <Link
                to="/profile"
                className="nav-signin-pill"
                title={`${user.fullName || user.email} — Profile`}
              >
                <User size={15} strokeWidth={1.75} />
                <span>{displayName}</span>
              </Link>
              <Link
                to="/orders"
                className="icon-btn"
                title="My Orders"
                aria-label="My Orders"
              >
                <Package size={16} strokeWidth={1.75} />
              </Link>
              <button
                type="button"
                className="icon-btn"
                onClick={signOut}
                title="Sign Out"
                aria-label="Sign Out"
              >
                <LogOut size={15} strokeWidth={1.75} />
              </button>
            </>
          ) : (
            <button
              type="button"
              className="nav-signin-pill"
              onClick={() => setAuthModalOpen(true)}
            >
              <User size={15} strokeWidth={1.75} />
              <span>Sign in</span>
            </button>
          )}

          <button
            type="button"
            className="icon-btn"
            onClick={() => setCartOpen(true)}
            aria-label="Open Bag"
            title="Bag"
          >
            <ShoppingBag size={16} strokeWidth={1.75} />
            <span className="cart-count">{count}</span>
          </button>

          <button
            type="button"
            className="icon-btn mobile-menu-btn"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          >
            {mobileOpen ? <X size={17} /> : <Menu size={17} />}
          </button>
        </div>
      </header>

      {/* Floating Category Pill */}
      <div className="category-pill-wrap">
        <div className="category-pill-bar" role="navigation" aria-label="Departments">
          {[
            ['attar', 'Attar', '#attar'],
            ['scent', 'Scent', '#scent'],
            ['shoe', 'Shoe', '/shoe'],
            ['tshirt', 'T-Shirt', '/t-shirt'],
          ].map(([key, label, hash]) => (
            <button
              key={key}
              type="button"
              className={`category-pill-item ${activePill === key ? 'active' : ''}`}
              onClick={() => handleCategoryJump(key, hash)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {mobileOpen && (
        <nav className="mobile-nav-drawer" aria-label="Mobile Navigation">
          <a href="/#shoes" onClick={() => setMobileOpen(false)}>
            Shop Collection
          </a>
          <Link to="/about" className={location.pathname === '/about' ? 'active' : ''}>
            Our story
          </Link>
          <Link to="/contact" className={location.pathname === '/contact' ? 'active' : ''}>
            Contact
          </Link>
          {user ? (
            <>
              <Link to="/profile" className={location.pathname === '/profile' ? 'active' : ''}>
                Profile ({displayName})
              </Link>
              <Link to="/orders" className={location.pathname === '/orders' ? 'active' : ''}>
                My Orders
              </Link>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              style={{ marginTop: 6 }}
              onClick={() => {
                setMobileOpen(false);
                setAuthModalOpen(true);
              }}
            >
              <User size={15} /> Sign in →
            </button>
          )}
        </nav>
      )}
    </div>
  );
}
