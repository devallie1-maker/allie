import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Menu,
  X,
  LogOut,
  Droplets,
  Sparkles,
  Footprints,
  Shirt,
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
            ALLIE<span>.</span>
          </div>
        </Link>

        <nav className="nav-links" aria-label="Category Navigation">
          <a href="/#attar">
            <Droplets size={14} strokeWidth={1.75} />
            Attar
          </a>
          <a href="/#scent">
            <Sparkles size={14} strokeWidth={1.75} />
            Scent
          </a>
          <a href="/#shoe">
            <Footprints size={14} strokeWidth={1.75} />
            Shoe
          </a>
          <a href="/#tshirt">
            <Shirt size={14} strokeWidth={1.75} />
            T-Shirt
          </a>
        </nav>

        <div className="nav-right-group">
          <nav className="nav-links" aria-label="Account Navigation">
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
          <a href="/#attar" onClick={() => setMobileOpen(false)}>
            <Droplets size={15} style={{ verticalAlign: 'middle', marginRight: 8 }} />
            Attar
          </a>
          <a href="/#scent" onClick={() => setMobileOpen(false)}>
            <Sparkles size={15} style={{ verticalAlign: 'middle', marginRight: 8 }} />
            Scent
          </a>
          <a href="/#shoe" onClick={() => setMobileOpen(false)}>
            <Footprints size={15} style={{ verticalAlign: 'middle', marginRight: 8 }} />
            Shoe
          </a>
          <a href="/#tshirt" onClick={() => setMobileOpen(false)}>
            <Shirt size={15} style={{ verticalAlign: 'middle', marginRight: 8 }} />
            T-Shirt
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
