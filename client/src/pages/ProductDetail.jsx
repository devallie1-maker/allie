import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, Truck, RotateCcw } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useCart } from '../context/CartContext';
import SEO from '../components/SEO';

export default function ProductDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [allProducts, setAllProducts] = useState([]);
  const [selectedSize, setSelectedSize] = useState('UK 8');
  const [error, setError] = useState('');
  const { addToCart } = useCart();

  useEffect(() => {
    let isCurrent = true;
    setProduct(null);
    setError('');

    apiFetch(`/products/${slug}`)
      .then((data) => {
        if (!isCurrent) return;
        setProduct(data);
        setSelectedSize(
          data.sizes?.[1] ||
            data.sizes?.[0] ||
            (data.type === 'perfume' ? '100 ml' : data.type === 'apparel' ? 'S' : 'UK 8')
        );
      })
      .catch((err) => {
        if (isCurrent) setError(err.message);
      });

    apiFetch('/products')
      .then((data) => {
        if (isCurrent) setAllProducts(data);
      })
      .catch((err) => console.error('Unable to load related products:', err));

    return () => {
      isCurrent = false;
    };
  }, [slug]);

  if (error) {
    return (
      <div className="page-wrap">
        <div className="glass-panel" style={{ textAlign: 'center' }}>
          <h2>Object Not Found</h2>
          <p style={{ color: 'var(--muted)', margin: '12px 0 24px' }}>{error}</p>
          <Link to="/" className="btn btn-primary">
            Return to Archive
          </Link>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="page-wrap">
        <div className="glass-panel">Loading Sector 09 specifications...</div>
      </div>
    );
  }

  const fallbackOptions =
    product.type === 'perfume'
      ? ['100 ml']
      : product.type === 'apparel'
        ? ['S', 'M', 'L', 'XL']
        : ['UK 7', 'UK 8', 'UK 9', 'UK 10'];
  const options = product.sizes?.length ? product.sizes : fallbackOptions;
  const optionLabel = product.type === 'perfume' ? 'SELECT VOLUME' : 'SELECT SIZE';
  const relatedProducts = allProducts
    .filter((item) => item._id !== product._id)
    .sort((a, b) => Number(b.type === product.type) - Number(a.type === product.type))
    .slice(0, 4);

  return (
    <div className="page-wrap">
      <SEO
        title={product.seoTitle || `${product.name} | ALLIE`}
        description={product.seoDescription || product.description}
        canonicalPath={`/product/${product.slug}`}
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: product.name,
          image: product.image,
          description: product.description,
          brand: { '@type': 'Brand', name: 'ALLIE' },
          offers: {
            '@type': 'Offer',
            priceCurrency: 'INR',
            price: product.price,
            availability:
              product.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
          },
        }}
      />

      <Link to="/#shoes" className="btn" style={{ marginBottom: 24 }}>
        ← Back to Collection
      </Link>

      <div className="glass-panel">
        <div className="modal-content">
          <div className="modal-image">
            <img src={product.image} alt={product.name} style={{ height: 460 }} />
          </div>
          <div className="modal-info">
            <div className="product-category">{product.category}</div>
            <h1 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 42, margin: '10px 0' }}>
              {product.name}
            </h1>
            <p>{product.description}</p>
            {product.lore && <p style={{ color: 'var(--ink)', fontWeight: 500 }}>{product.lore}</p>}

            <div className="modal-price">
              ₹{Number(product.price).toLocaleString('en-IN')}
              <span style={{ fontSize: 12, color: 'var(--green)', marginLeft: 14 }}>
                {product.stock > 0 ? `${product.stock} units in vault` : 'Sold Out'}
              </span>
            </div>

            <div style={{ fontSize: 11, color: 'var(--muted)', letterSpacing: '0.14em', marginBottom: 8 }}>
              {optionLabel}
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
                disabled={product.stock <= 0}
                onClick={() => addToCart(product, selectedSize)}
              >
                Add to Bag +
              </button>
              <button
                className="btn btn-primary"
                disabled={product.stock <= 0}
                onClick={() => {
                  addToCart(product, selectedSize);
                  navigate('/checkout');
                }}
              >
                Buy Now →
              </button>
            </div>

            <div className="trust-strip">
              <span>
                <ShieldCheck size={14} color="var(--green)" /> 100% Authentic Studio Batch
              </span>
              <span>
                <Truck size={14} color="var(--green)" /> Free Pan-India Shipping
              </span>
              <span>
                <RotateCcw size={14} color="var(--green)" /> 7-Day Easy Returns
              </span>
            </div>
          </div>
        </div>
      </div>

      {relatedProducts.length > 0 && (
        <section className="related-products">
          <div className="section-head">
            <div>
              <div className="section-label">CONTINUE EXPLORING</div>
              <h2 className="section-title">YOU MAY <span>ALSO LIKE.</span></h2>
            </div>
          </div>
          <div className="related-products-grid">
            {relatedProducts.map((item) => (
              <Link
                className="related-product-card"
                key={item._id}
                to={`/product/${item.slug}`}
              >
                <img src={item.image} alt={item.name} loading="lazy" />
                <div className="product-category">{item.category}</div>
                <h3>{item.name}</h3>
                <strong>₹{Number(item.price).toLocaleString('en-IN')}</strong>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

