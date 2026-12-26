import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, Truck, RotateCcw } from 'lucide-react';
import { useCart } from '../context/CartContext';

export default function ProductModal({ product, onClose }) {
  const { addToCart } = useCart();
  const navigate = useNavigate();
  const defaultOptions =
    product?.type === 'perfume'
      ? ['100 ml']
      : product?.type === 'apparel'
        ? ['S', 'M', 'L', 'XL']
        : ['UK 7', 'UK 8', 'UK 9', 'UK 10'];
  const options = product?.sizes?.length ? product.sizes : defaultOptions;
  const defaultOption = options[1] || options[0];
  const [selectedSize, setSelectedSize] = useState(defaultOption);

  useEffect(() => {
    setSelectedSize(defaultOption);
  }, [product?._id, defaultOption]);

  if (!product) return null;

  return (
    <div className="modal" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <button className="icon-btn modal-close" onClick={onClose} aria-label="Close modal">
          ×
        </button>
        <div className="modal-content">
          <div className="modal-image">
            <img src={product.image} alt={product.name} />
          </div>
          <div className="modal-info">
            <div className="product-category">{product.category}</div>
            <h2>{product.name}</h2>
            <p>{product.lore || product.description}</p>
            <div className="modal-price">
              Rs. {Number(product.price).toLocaleString('en-IN')}
              {product.compareAtPrice && (
                <span
                  style={{
                    fontSize: 15,
                    color: 'var(--muted)',
                    textDecoration: 'line-through',
                    marginLeft: 12,
                  }}
                >
                  Rs. {Number(product.compareAtPrice).toLocaleString('en-IN')}
                </span>
              )}
            </div>

            <div
              style={{
                fontSize: 11,
                color: 'var(--muted)',
                letterSpacing: '0.14em',
                marginBottom: 8,
              }}
            >
              {product.type === 'perfume' ? 'SELECT VOLUME' : 'SELECT SIZE'}
            </div>
            <div className="size-grid">
              {options.map((s) => (
                <button
                  key={s}
                  className={`size-chip ${selectedSize === s ? 'active' : ''}`}
                  onClick={() => setSelectedSize(s)}
                >
                  {s}
                </button>
              ))}
            </div>

            <div className="product-purchase-actions">
              <button
                className="btn"
                onClick={() => {
                  addToCart(product, selectedSize);
                  onClose();
                }}
              >
                Add to Bag +
              </button>
              <button
                className="btn btn-primary"
                onClick={() => {
                  addToCart(product, selectedSize);
                  onClose();
                  navigate('/checkout');
                }}
              >
                Buy Now →
              </button>
            </div>

            <div className="trust-strip">
              <span>
                <ShieldCheck size={14} color="var(--green)" /> Instant UPI Verified
              </span>
              <span>
                <Truck size={14} color="var(--green)" /> Free Shipping
              </span>
              <span>
                <RotateCcw size={14} color="var(--green)" /> 7-Day Returns
              </span>
            </div>

            <div style={{ marginTop: 12 }}>
              <Link
                to={`/product/${product.slug}`}
                onClick={onClose}
                style={{ fontSize: 12, color: 'var(--accent)', fontWeight: 600 }}
              >
                View Full Specifications →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
