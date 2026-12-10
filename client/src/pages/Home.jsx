import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useCart } from '../context/CartContext';
import ProductModal from '../components/ProductModal';
import SEO from '../components/SEO';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'shoes', label: 'Low & Architectural' },
  { key: 'runners', label: 'Runners' },
  { key: 'high-tops', label: 'High-Tops' },
  { key: 'boots', label: 'Monolith Boots' },
  { key: 'perfume', label: 'Perfume' },
  { key: 'apparel', label: 'T-Shirts' },
];

const HERO_SLIDE_COUNT = 5;

export default function Home() {
  const [products, setProducts] = useState([]);
  const [config, setConfig] = useState(null);
  const [activeFilter, setActiveFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [email, setEmail] = useState('');
  const [subMsg, setSubMsg] = useState('');
  const [activeHeroSlide, setActiveHeroSlide] = useState(0);
  const [isHeroPaused, setIsHeroPaused] = useState(false);
  const { addToCart, showToast } = useCart();

  useEffect(() => {
    apiFetch('/products').then(setProducts).catch(console.error);
    apiFetch('/config').then(setConfig).catch(console.error);
  }, []);

  useEffect(() => {
    if (isHeroPaused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      setActiveHeroSlide((current) => (current + 1) % HERO_SLIDE_COUNT);
    }, 5500);

    return () => window.clearInterval(timer);
  }, [isHeroPaused]);

  const filtered = products.filter((p) => {
    const matchesType = activeFilter === 'all' || p.type === activeFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q) ||
      (p.category || '').toLowerCase().includes(q);
    return matchesType && matchesSearch;
  });

  const heroProduct = products[0];
  const activeCollection = FILTERS.find((filter) => filter.key === activeFilter);
  const collectionTitle = activeFilter === 'all' ? 'OFF-WORLD' : activeCollection.label;
  const collectionDescription =
    activeFilter === 'perfume'
      ? 'Discover ALLIE fragrances, crafted to leave an unmistakable signal.'
      : activeFilter === 'apparel'
        ? 'Wear the ALLIE signal with apparel built around the brand.'
        : 'Extraterrestrial silhouettes. Bioluminescent contrast. ALLIE footwear is engineered for gravity-defying presence before you take the first step.';
  const heroSlides = [
    {
      type: 'footwear',
      image:
        heroProduct?.image ||
        'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1200&q=90',
      alt: heroProduct?.name || 'ALLIE footwear',
      category: heroProduct?.category || 'ALLIE / FOOTWEAR',
      title: heroProduct?.name || 'NOCTIS / 01',
      product: heroProduct,
    },
    {
      type: 'campaign-footwear',
      image: '/allie-shoes-verdant.jpeg',
      alt: 'ALLIE green and black high-top shoes',
      category: 'ALLIE / FOOTWEAR',
      title: 'VERDANT / HIGH-TOP',
    },
    {
      type: 'campaign-footwear',
      image: '/allie-shoes-cyan.jpeg',
      alt: 'ALLIE blue and white high-top shoes',
      category: 'ALLIE / FOOTWEAR',
      title: 'CYAN / HIGH-TOP',
    },
    {
      type: 'fragrance',
      image: '/allie-mystery-perfume.jpeg',
      alt: 'ALLIE Mystery Eau de Parfum',
      category: 'ALLIE / FRAGRANCE',
      title: 'MYSTERY / EAU DE PARFUM',
    },
    {
      type: 'fragrance',
      image: '/allie-mystery-perfume-orbit.jpeg',
      alt: 'ALLIE Mystery Eau de Parfum, orbit edition',
      category: 'ALLIE / FRAGRANCE',
      title: 'MYSTERY / ORBIT EDITION',
    },
  ];
  const currentHeroSlide = heroSlides[activeHeroSlide];

  const handleSubscribe = async (e) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/subscribe', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setSubMsg(res.message || 'Signal confirmed.');
      setEmail('');
      showToast('Welcome to the ALLIE Signal.');
    } catch (err) {
      setSubMsg(err.message);
    }
  };

  const marqueeItems = config?.marqueeItems || [
    'ALLIE ✦',
    'BEYOND ORDINARY',
    'EXTRATERRESTRIAL FOOTWEAR',
    'SECTOR 09 ARCHIVE',
    'LIMITED OBJECTS',
  ];

  return (
    <>
      <SEO
        title="ALLIE — Beyond Ordinary | Alien-Engineered Luxury Footwear"
        description="ALLIE — An extraterrestrial luxury footwear house. Sculpted silhouettes, zero-gravity soles, and dark architecture."
        canonicalPath="/"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'Organization',
          name: 'ALLIE Footwear',
          url: window.location.origin,
          description: 'Alien-engineered luxury footwear house.',
        }}
      />

      <main>
        {/* HERO */}
        <section className="hero">
          <div className="hero-left">
            <h1>
              {(config?.heroTitle || 'ALLIE').replace(/RORA/gi, 'ALLIE')}
              <small>{(config?.heroSubtitle || 'BEYOND ORDINARY').replace(/RORA/gi, 'ALLIE')}</small>
            </h1>

            <p className="hero-description">
              {config?.heroDescription ||
                "An alien-engineered footwear house built for people who don't need Earth's permission to stand apart. Discover sculpted silhouettes built around identity."}
            </p>

            <div className="hero-buttons">
              <a href="#shoes" className="btn btn-primary">
                Explore Collection →
              </a>
              <Link to="/about" className="btn">
                Enter The ALLIE World
              </Link>
            </div>
          </div>

          <div
            className="hero-card-wrap"
            onMouseEnter={() => setIsHeroPaused(true)}
            onMouseLeave={() => setIsHeroPaused(false)}
            onFocus={() => setIsHeroPaused(true)}
            onBlur={() => setIsHeroPaused(false)}
          >
            <div
              className="hero-card"
              style={{ cursor: currentHeroSlide.product ? 'pointer' : 'default' }}
              onClick={() =>
                currentHeroSlide.product && setSelectedProduct(currentHeroSlide.product)
              }
            >
              <img
                key={currentHeroSlide.image}
                className={`hero-slide-image ${
                  currentHeroSlide.type === 'footwear'
                    ? 'hero-shoe'
                    : currentHeroSlide.type === 'campaign-footwear'
                      ? 'hero-campaign-shoe'
                      : 'hero-perfume'
                }`}
                src={currentHeroSlide.image}
                alt={currentHeroSlide.alt}
              />

              <div className="hero-carousel-controls" aria-label="Featured product controls">
                <span className="hero-carousel-count">
                  {String(activeHeroSlide + 1).padStart(2, '0')} /{' '}
                  {String(heroSlides.length).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  className="hero-carousel-arrow"
                  aria-label="Previous featured product"
                  onClick={(event) => {
                    event.stopPropagation();
                    setActiveHeroSlide((activeHeroSlide + heroSlides.length - 1) % heroSlides.length);
                  }}
                >
                  <ChevronLeft size={18} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="hero-carousel-arrow"
                  aria-label="Next featured product"
                  onClick={(event) => {
                    event.stopPropagation();
                    setActiveHeroSlide((activeHeroSlide + 1) % heroSlides.length);
                  }}
                >
                  <ChevronRight size={18} aria-hidden="true" />
                </button>
              </div>

              <div className="hero-carousel-dots" role="group" aria-label="Choose a featured product">
                {heroSlides.map((slide, index) => (
                  <button
                    key={slide.image}
                    type="button"
                    className={index === activeHeroSlide ? 'active' : ''}
                    aria-label={`Show ${slide.title}`}
                    aria-pressed={index === activeHeroSlide}
                    onClick={(event) => {
                      event.stopPropagation();
                      setActiveHeroSlide(index);
                    }}
                  />
                ))}
              </div>

              <div className="hero-card-info">
                <div>
                  <small>{currentHeroSlide.category}</small>
                  <h3>{currentHeroSlide.title}</h3>
                </div>
                {currentHeroSlide.product && (
                  <div className="price">
                    ₹{Number(currentHeroSlide.product.price).toLocaleString('en-IN')}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* MARQUEE */}
        <div className="marquee">
          <div className="marquee-track">
            {[...marqueeItems, ...marqueeItems].map((item, i) => (
              <span key={i}>
                {item} {i % 3 === 0 && <b>✦</b>}
              </span>
            ))}
          </div>
        </div>

        {/* FOOTWEAR COLLECTION */}
        <section className="section" id="shoes">
          <div className="section-head">
            <div>
              <div className="section-label">
                {activeFilter === 'all' ? '01 / XENO-FOOTWEAR' : `ALLIE / ${activeCollection.label}`}
              </div>
              <h2 className="section-title">
                {collectionTitle} <span>/ 01</span>
              </h2>
            </div>
            <p className="section-description">{collectionDescription}</p>
          </div>

          <div className="filters">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                className={`filter ${activeFilter === f.key ? 'active' : ''}`}
                onClick={() => setActiveFilter(f.key)}
              >
                {f.label}
              </button>
            ))}
          </div>

          <input
            id="search"
            type="search"
            className="search-input"
            placeholder="Search ALLIE objects..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <div className="products">
            {filtered.map((product) => (
              <article
                className="product"
                key={product._id}
                onClick={() => setSelectedProduct(product)}
              >
                <div className="product-image">
                  {product.badge && (
                    <div className={`product-badge ${product.badgeColor || 'green'}`}>
                      {product.badge}
                    </div>
                  )}
                  <button
                    className="quick"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedProduct(product);
                    }}
                    aria-label={`Quick view ${product.name}`}
                  >
                    ↗
                  </button>
                  <img src={product.image} alt={product.name} loading="lazy" />
                </div>

                <div className="product-info">
                  <div className="product-category">{product.category}</div>
                  <h3 className="product-name">{product.name}</h3>
                  <p className="product-desc">{product.description}</p>
                  <div className="product-bottom">
                    <span className="product-price">
                      ₹{Number(product.price).toLocaleString('en-IN')}
                    </span>
                    <button
                      className="add-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        addToCart(
                          product,
                          product.sizes?.[1] ||
                            product.sizes?.[0] ||
                            (product.type === 'perfume'
                              ? '100 ml'
                              : product.type === 'apparel'
                                ? 'M'
                                : 'UK 8')
                        );
                      }}
                      aria-label={`Add ${product.name} to cart`}
                    >
                      +
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
          {filtered.length === 0 && (
            <p className="collection-empty">No products in this collection yet.</p>
          )}
        </section>

        {/* FEATURED STORY */}
        <section className="section" id="story">
          <div className="featured">
            <div className="featured-content">
              <div className="section-label">THE ALLIE CODE</div>
              <h2>
                NOT MADE
                <br />
                <span>TO BLEND.</span>
              </h2>
              <p>
                ALLIE exists somewhere between fashion, extraterrestrial architecture, and mystery.
                Every footwear object is engineered to create a reaction before it creates an
                explanation.
              </p>
              <Link to="/about" className="btn btn-primary">
                Discover ALLIE →
              </Link>
            </div>

            <div className="featured-visual">
              <div className="floating-ring" />
              <img src="/allie-logo.png" alt="ALLIE Alien Emblem" className="floating-alien-core" />
            </div>
          </div>
        </section>

        {/* VALUES */}
        <section className="section">
          <div className="section-head">
            <div>
              <div className="section-label">WHY ALLIE</div>
              <h2 className="section-title">
                THE <span>CODE.</span>
              </h2>
            </div>
          </div>

          <div className="values">
            <div className="value">
              <div className="value-icon">◇</div>
              <h3>Designed Rare</h3>
              <p>
                Footwear presented like collectible extraterrestrial artifacts rather than ordinary
                sneakers.
              </p>
            </div>
            <div className="value">
              <div className="value-icon">◌</div>
              <h3>Glass Identity</h3>
              <p>
                A transparent visual language inspired by orbital technology and modern dark
                architecture.
              </p>
            </div>
            <div className="value">
              <div className="value-icon">∞</div>
              <h3>No Ordinary</h3>
              <p>
                Minimal forms, mysterious codenames, and unexpected proportions create the ALLIE
                identity.
              </p>
            </div>
            <div className="value">
              <div className="value-icon">✦</div>
              <h3>Limited Energy</h3>
              <p>
                Numbered drops and archival editions make every release feel intentional and
                unrepeatable.
              </p>
            </div>
          </div>
        </section>

        {/* NEWSLETTER */}
        <section className="newsletter">
          <div className="newsletter-box">
            <div className="section-label">ALLIE SIGNAL</div>
            <h2>ENTER THE UNKNOWN.</h2>
            <p>
              Join the private ALLIE signal for upcoming Sector 09 drops, hidden releases, and
              objects that never stay available for long.
            </p>
            <form className="newsletter-form" onSubmit={handleSubscribe}>
              <input
                type="email"
                required
                placeholder="your@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <button type="submit">JOIN ALLIE</button>
            </form>
            {subMsg && (
              <p style={{ color: 'var(--green)', marginTop: 14, fontSize: 13 }}>{subMsg}</p>
            )}
          </div>
        </section>
      </main>

      <ProductModal product={selectedProduct} onClose={() => setSelectedProduct(null)} />
    </>
  );
}

