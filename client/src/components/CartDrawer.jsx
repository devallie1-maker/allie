import { useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';

export default function CartDrawer() {
  const { items, subtotal, cartOpen, setCartOpen, updateQty } = useCart();
  const navigate = useNavigate();

  const handleCheckout = () => {
    setCartOpen(false);
    navigate('/checkout');
  };

  return (
    <>
      <div
        className={`overlay ${cartOpen ? 'open' : ''}`}
        onClick={() => setCartOpen(false)}
      />
      <aside className={`cart ${cartOpen ? 'open' : ''}`} aria-label="Shopping Cart">
        <div className="cart-head">
          <h2>Your ALLIE</h2>
          <button className="close" onClick={() => setCartOpen(false)} aria-label="Close Cart">
            ×
          </button>
        </div>

        <div className="cart-items">
          {items.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '60px 20px', color: '#68716e', fontSize: 12 }}>
              Your collection is empty.
            </div>
          ) : (
            items.map((item) => (
              <div className="cart-item" key={`${item.productId}-${item.size}`}>
                <img src={item.image} alt={item.name} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>{item.name}</div>
                  <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 2 }}>
                    Option: {item.size} · ₹{Number(item.price).toLocaleString('en-IN')}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 8 }}>
                    <button
                      className="size-chip"
                      style={{ padding: '3px 10px' }}
                      onClick={() => updateQty(item.productId, item.size, -1)}
                    >
                      -
                    </button>
                    <span style={{ fontSize: 12, fontWeight: 700 }}>{item.quantity}</span>
                    <button
                      className="size-chip"
                      style={{ padding: '3px 10px' }}
                      onClick={() => updateQty(item.productId, item.size, 1)}
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="cart-bottom">
          <div className="total">
            <span>TOTAL</span>
            <strong>₹{subtotal.toLocaleString('en-IN')}</strong>
          </div>
          <button
            className="btn btn-primary"
            style={{ width: '100%' }}
            disabled={items.length === 0}
            onClick={handleCheckout}
          >
            Proceed to Checkout →
          </button>
        </div>
      </aside>
    </>
  );
}

