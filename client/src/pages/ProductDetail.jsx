import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Package, CheckCircle2, HeartHandshake } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useCart } from '../context/CartContext';
import SEO from '../components/SEO';

export default function ProductDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [allProducts, setAllProducts] = useState([]);
  const [activeImage, setActiveImage] = useState('');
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
        setActiveImage(data.image);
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
            Return to Collection
          </Link>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="page-wrap">
        <div className="glass-panel">Loading specifications...</div>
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
  const optionLabel = product.type === 'perfume' ? 'CHOOSE YOUR VOLUME' : 'SELECT SIZE';
  const galleryImages = Array.from(new Set([product.image, ...(product.gallery || [])].filter(Boolean)));
  const isComingSoonProduct = product.type !== 'perfume';
  const relatedProducts = allProducts
    .filter((item) => item._id !== product._id && item.type === 'perfume')
    .slice(0, 3);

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

      {/* Breadcrumb matching reference video */}
      <nav className="breadcrumb-bar" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <span>/</span>
        <Link to="/#shoes">Shop</Link>
        <span>/</span>
        <span style={{ color: '#361228', fontWeight: 600 }}>{product.name}</span>
      </nav>

      <div className="pdp-grid">
        {/* LEFT STAGE */}
        <div className={isComingSoonProduct ? 'permanent-coming-soon' : ''}>
          <div className="pdp-stage-card">
            <div className="parfum-watermark" aria-hidden="true">
              ALLIE
            </div>
            {isComingSoonProduct && (
              <div className="suspense-veil" style={{ zIndex: 4 }}>
                <span className="suspense-pill">Coming Soon</span>
              </div>
            )}
            <img src={activeImage || product.image} alt={product.name} />
            <span className="pdp-collection-badge">✦ THE ALLIE COLLECTION</span>
          </div>

          {galleryImages.length > 1 && (
            <div className="pdp-thumbs">
              {galleryImages.map((imgUrl) => (
                <button
                  key={imgUrl}
                  type="button"
                  className={`pdp-thumb ${activeImage === imgUrl ? 'active' : ''}`}
                  onClick={() => setActiveImage(imgUrl)}
                >
                  <img src={imgUrl} alt={product.name} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* RIGHT DETAILS */}
        <div>
          <Link
            to="/#shoes"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12,
              color: 'var(--muted)',
              textDecoration: 'none',
              marginBottom: 16,
            }}
          >
            ← Back to the collection
          </Link>

          <div className="product-category">{product.category}</div>
          <h1
            style={{
              fontFamily: 'Playfair Display, Georgia, serif',
              fontSize: 'clamp(34px, 4.5vw, 48px)',
              fontWeight: 600,
              color: '#361228',
              margin: '6px 0 12px',
            }}
          >
            {product.name}
          </h1>
          <p style={{ color: 'var(--muted)', fontSize: 15, lineHeight: 1.7, marginBottom: 16 }}>
            {product.description}
          </p>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 12,
              marginBottom: 18,
            }}
          >
            <div className="modal-price" style={{ marginBottom: 0 }}>
              Rs. {Number(product.price).toLocaleString('en-IN')}
              {product.compareAtPrice && (
                <span
                  style={{
                    fontSize: 15,
                    color: 'var(--muted)',
                    textDecoration: 'line-through',
                    marginLeft: 12,
                    fontWeight: 400,
                  }}
                >
                  Rs. {Number(product.compareAtPrice).toLocaleString('en-IN')}
                </span>
              )}
            </div>
            <span style={{ fontSize: 12, color: 'var(--green)', fontWeight: 600 }}>
              ● {product.stock > 0 ? 'Available to order' : 'Out of stock'}
            </span>
          </div>

          {product.type === 'perfume' && (
            <div className="pdp-spec-card">
              <div className="pdp-spec-row">
                <span className="pdp-spec-label">THE SCENT</span>
                <span>Floral · Cashmere musk · Amber</span>
              </div>
              <div className="pdp-spec-row">
                <span className="pdp-spec-label">FRAGRANCE NOTES</span>
                <span>{product.lore || 'White peony · Bergamot · White amber'}</span>
              </div>
              <div className="pdp-spec-row">
                <span className="pdp-spec-label">CONCENTRATION</span>
                <span>Eau de parfum</span>
              </div>
            </div>
          )}

          <div
            style={{
              fontSize: 10,
              fontWeight: 700,
              color: 'var(--muted)',
              letterSpacing: '0.16em',
              marginBottom: 10,
            }}
          >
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

          {isComingSoonProduct ? (
            <div className="product-purchase-actions">
              <Link to="/#newsletter-signup" className="btn btn-primary">
                Coming Soon · Notify Me →
              </Link>
              <Link to="/" className="btn">
                Browse Attar &amp; Perfume
              </Link>
            </div>
          ) : (
            <div className="product-purchase-actions">
              <button
                className="btn btn-primary"
                disabled={product.stock <= 0}
                onClick={() => addToCart(product, selectedSize)}
              >
                Add to bag →
              </button>
              <button
                className="btn"
                disabled={product.stock <= 0}
                onClick={() => {
                  addToCart(product, selectedSize);
                  navigate('/checkout');
                }}
              >
                Buy now
              </button>
            </div>
          )}

          <div className="pdp-assurance-list">
            <div className="pdp-assurance-item">
              <Package size={17} color="var(--plum)" />
              <div>
                <strong>Thoughtful delivery</strong>
                <small>Shipping details are shown at checkout.</small>
              </div>
            </div>
            <div className="pdp-assurance-item">
              <CheckCircle2 size={17} color="var(--plum)" />
              <div>
                <strong>Free shipping on all orders</strong>
                <small>Complimentary pan-India shipping with live tracking.</small>
              </div>
            </div>
            <div className="pdp-assurance-item">
              <HeartHandshake size={17} color="var(--plum)" />
              <div>
                <strong>Need a hand?</strong>
                <small>
                  <Link to="/contact" style={{ color: 'var(--plum)' }}>
                    Our team is here to help.
                  </Link>
                </small>
              </div>
            </div>
          </div>
        </div>
      </div>

      {relatedProducts.length > 0 && (
        <section className="related-products">
          <div className="section-head">
            <div>
              <div className="section-label">MORE FROM ALLIE</div>
              <h2 className="section-title">
                EXPLORE THE <span>COLLECTION.</span>
              </h2>
            </div>
          </div>
          <div className="related-products-grid">
            {relatedProducts.map((item) => (
              <Link className="related-product-card" key={item._id} to={`/product/${item.slug}`}>
                <img src={item.image} alt={item.name} loading="lazy" />
                <div className="product-category">{item.category}</div>
                <h3>{item.name}</h3>
                <strong>Rs. {Number(item.price).toLocaleString('en-IN')}</strong>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
