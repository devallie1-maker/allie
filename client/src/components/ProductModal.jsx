import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';

export default function ProductModal({ product, onClose }) {
  const { addToCart } = useCart();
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
        <button className="modal-close" onClick={onClose} aria-label="Close modal">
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
              ₹{Number(product.price).toLocaleString('en-IN')}
              {product.compareAtPrice && (
                <span
                  style={{
                    fontSize: 15,
                    color: 'var(--muted)',
                    textDecoration: 'line-through',
                    marginLeft: 12,
                  }}
                >
                  ₹{Number(product.compareAtPrice).toLocaleString('en-IN')}
                </span>
              )}
            </div>

            <div style={{ fontSize: 11, color: 'var(--muted)', letterSpacing: '0.14em', marginBottom: 8 }}>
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

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                className="btn btn-primary"
                style={{ flex: 1 }}
                onClick={() => {
                  addToCart(product, selectedSize);
                  onClose();
                }}
              >
                Add to Collection +
              </button>
              <Link to={`/product/${product.slug}`} className="btn" onClick={onClose}>
                Full Specs
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

