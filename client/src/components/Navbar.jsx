import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Menu,
  X,
  LogOut,
  LayoutGrid,
  Info,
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
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const displayName =
    user?.fullName?.split(' ')[0] || user?.email?.split('@')[0] || 'Profile';

  return (
    <>
      <header className="navbar">
        <Link to="/" className="brand">
          <img src="/allie-logo.png" alt="ALLIE Logo" className="brand-logo" />
          <div className="brand-name">
            ALLIE<span>.scent</span>
          </div>
        </Link>

        <div className="nav-center-tagline">ALLIE / STUDIO SCENTS</div>

        <div className="nav-right-group">
          <nav className="nav-links" aria-label="Primary Navigation">
            <a href="/#shoes">
              <LayoutGrid size={14} strokeWidth={1.75} />
              Collection
            </a>
            <Link to="/about" className={location.pathname === '/about' ? 'active' : ''}>
              <Info size={14} strokeWidth={1.75} />
              About
            </Link>
            {user ? (
              <>
                <Link to="/orders" className={location.pathname === '/orders' ? 'active' : ''}>
                  <Package size={14} strokeWidth={1.75} />
                  Orders
                </Link>
                <Link to="/profile" className={location.pathname === '/profile' ? 'active' : ''}>
                  <User size={14} strokeWidth={1.75} />
                  {displayName}
                </Link>
              </>
            ) : (
              <button
                type="button"
                className="nav-text-btn"
                onClick={() => setAuthModalOpen(true)}
              >
                <User size={14} strokeWidth={1.75} />
                Sign In
              </button>
            )}
          </nav>

          <div className="nav-actions">
            <button
              type="button"
              className="nav-bag-btn"
              onClick={() => setCartOpen(true)}
              aria-label="Open Bag"
            >
              <ShoppingBag size={15} strokeWidth={1.75} />
              BAG ({count})
            </button>

            {user && (
              <button
                type="button"
                className="icon-btn"
                onClick={signOut}
                title="Sign Out"
                aria-label="Sign Out"
              >
                <LogOut size={15} strokeWidth={1.75} />
              </button>
            )}

            <button
              type="button"
              className="icon-btn mobile-menu-btn"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            >
              {mobileOpen ? <X size={17} /> : <Menu size={17} />}
            </button>
          </div>
        </div>
      </header>

      {mobileOpen && (
        <nav className="mobile-nav-drawer" aria-label="Mobile Navigation">
          <a href="/#shoes" onClick={() => setMobileOpen(false)}>
            <LayoutGrid size={15} style={{ verticalAlign: 'middle', marginRight: 8 }} />
            Collection
          </a>
          <Link to="/about" className={location.pathname === '/about' ? 'active' : ''}>
            <Info size={15} style={{ verticalAlign: 'middle', marginRight: 8 }} />
            About
          </Link>
          <Link to="/contact" className={location.pathname === '/contact' ? 'active' : ''}>
            Contact
          </Link>
          {user ? (
            <>
              <Link to="/profile" className={location.pathname === '/profile' ? 'active' : ''}>
                <User size={15} style={{ verticalAlign: 'middle', marginRight: 8 }} />
                Profile ({displayName})
              </Link>
              <Link to="/orders" className={location.pathname === '/orders' ? 'active' : ''}>
                <Package size={15} style={{ verticalAlign: 'middle', marginRight: 8 }} />
                Orders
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
              <User size={15} /> Sign In →
            </button>
          )}
        </nav>
      )}
    </>
  );
}
