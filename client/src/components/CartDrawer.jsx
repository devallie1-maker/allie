import { useNavigate } from 'react-router-dom';
import { Trash2, ShoppingBag, ShieldCheck, Truck } from 'lucide-react';
import { useCart } from '../context/CartContext';

export default function CartDrawer() {
  const { items, count, subtotal, cartOpen, setCartOpen, updateQty, removeItem } = useCart();
  const navigate = useNavigate();

  const handleCheckout = () => {
    setCartOpen(false);
    navigate('/checkout');
  };

  const handleExplore = () => {
    setCartOpen(false);
    navigate('/#shoes');
    setTimeout(() => document.getElementById('shoes')?.scrollIntoView({ behavior: 'smooth' }), 150);
  };

  return (
    <>
      <div
        className={`overlay ${cartOpen ? 'open' : ''}`}
        onClick={() => setCartOpen(false)}
      />
      <aside className={`cart ${cartOpen ? 'open' : ''}`} aria-label="Shopping Cart">
        <div className="cart-head">
          <div>
            <h2>Your Bag</h2>
            <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 2 }}>
              {count} {count === 1 ? 'item' : 'items'} selected
            </div>
          </div>
          <button className="close" onClick={() => setCartOpen(false)} aria-label="Close Cart">
            ×
          </button>
        </div>

        <div className="cart-items">
          {items.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                padding: '60px 20px',
                color: 'var(--muted)',
                display: 'grid',
                gap: 14,
                justifyItems: 'center',
              }}
            >
              <ShoppingBag size={32} style={{ opacity: 0.45 }} />
              <div style={{ fontSize: 13 }}>Your bag is currently empty.</div>
              <button type="button" className="btn" onClick={handleExplore}>
                Browse Collection →
              </button>
            </div>
          ) : (
            items.map((item) => (
              <div className="cart-item" key={`${item.productId}-${item.size}`}>
                <img src={item.image} alt={item.name} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>{item.name}</div>
                    <button
                      type="button"
                      onClick={() => removeItem(item.productId, item.size)}
                      aria-label={`Remove ${item.name}`}
                      title="Remove item"
                      style={{
                        background: 'transparent',
                        border: 0,
                        color: 'var(--muted)',
                        cursor: 'pointer',
                        padding: 2,
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 2 }}>
                    Option: {item.size} · Rs. {Number(item.price).toLocaleString('en-IN')}
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginTop: 10,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <button
                        className="size-chip"
                        style={{ padding: '4px 10px' }}
                        onClick={() => updateQty(item.productId, item.size, -1)}
                        aria-label="Decrease quantity"
                      >
                        −
                      </button>
                      <span style={{ fontSize: 12, fontWeight: 700, minWidth: 16, textAlign: 'center' }}>
                        {item.quantity}
                      </span>
                      <button
                        className="size-chip"
                        style={{ padding: '4px 10px' }}
                        onClick={() => updateQty(item.productId, item.size, 1)}
                        aria-label="Increase quantity"
                      >
                        +
                      </button>
                    </div>
                    <strong style={{ fontSize: 13, color: 'var(--green)' }}>
                      Rs. {(Number(item.price) * Number(item.quantity)).toLocaleString('en-IN')}
                    </strong>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="cart-bottom">
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--muted)', marginBottom: 8 }}>
            <span>Shipping</span>
            <span style={{ color: 'var(--green)', fontWeight: 600 }}>FREE</span>
          </div>
          <div className="total">
            <span>Total</span>
            <strong style={{ color: 'var(--green)' }}>Rs. {subtotal.toLocaleString('en-IN')}</strong>
          </div>
          <button
            className="btn btn-primary"
            style={{ width: '100%' }}
            disabled={items.length === 0}
            onClick={handleCheckout}
          >
            Proceed to Checkout →
          </button>
          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              gap: 14,
              marginTop: 12,
              fontSize: 11,
              color: 'var(--muted)',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <ShieldCheck size={13} color="var(--green)" /> Secure Checkout
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Truck size={13} color="var(--green)" /> 7-Day Returns
            </span>
          </div>
        </div>
      </aside>
    </>
  );
}
