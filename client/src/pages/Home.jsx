import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useCart } from '../context/CartContext';
import ProductModal from '../components/ProductModal';
import SEO from '../components/SEO';

const FILTERS = [
  { key: 'perfume', label: 'Attar & Perfume (Available)' },
  { key: 'all', label: 'All Objects' },
  { key: 'shoes', label: 'Shoes (Coming Soon)' },
  { key: 'apparel', label: 'T-Shirts (Coming Soon)' },
];

const FALLBACK_HERO_PERFUMES = [
  {
    _id: 'prod-mystery-eau-de-parfum',
    name: 'MYSTERY / EAU DE PARFUM',
    slug: 'mystery-eau-de-parfum',
    category: 'ALLIE / FRAGRANCE',
    type: 'perfume',
    price: 3000,
    description:
      'A luminous composition inspired by endless skies and soft morning light. Delicate florals blend with airy musk and warm amber to create a fragrance that feels weightless, elegant, and unforgettable.',
    image: '/allie-mystery-perfume.jpeg',
    sizes: ['50 ml', '100 ml'],
  },
  {
    _id: 'prod-orbit-extrait',
    name: 'MYSTERY / ORBIT EDITION',
    slug: 'orbit-edition',
    category: 'ALLIE / FRAGRANCE',
    type: 'perfume',
    price: 3600,
    description:
      'Mineral aldehydes, white iris, and warm skin musk engineered for quiet projection and effortless elegance.',
    image: '/allie-mystery-perfume-orbit.jpeg',
    sizes: ['50 ml', '100 ml'],
  },
];

const LAUNCH_TARGET_MS = new Date('2027-01-01T00:00:00').getTime();

function getTimeRemaining() {
  const diff = Math.max(0, LAUNCH_TARGET_MS - Date.now());
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { diff, days, hours, minutes, seconds };
}

export default function Home() {
  const [products, setProducts] = useState([]);
  const [config, setConfig] = useState(null);
  const [configLoaded, setConfigLoaded] = useState(false);
  const [activeFilter, setActiveFilter] = useState('perfume');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('featured');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [heroIdx, setHeroIdx] = useState(0);

  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [subMsg, setSubMsg] = useState('');
  const [countdown, setCountdown] = useState(getTimeRemaining);
  const { addToCart, showToast } = useCart();
  const navigate = useNavigate();

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCountdown(getTimeRemaining());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const loadStorefront = () => {
      apiFetch('/products').then(setProducts).catch(console.error);
      apiFetch('/config')
        .then(setConfig)
        .catch(console.error)
        .finally(() => setConfigLoaded(true));
    };

    loadStorefront();
    const onFocus = () => loadStorefront();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);

  const perfumeList = products.filter((p) => p.type === 'perfume');
  const heroPerfumes = perfumeList.length ? perfumeList : FALLBACK_HERO_PERFUMES;
  const activeHero = heroPerfumes[heroIdx % heroPerfumes.length];

  const countdownEnabled = configLoaded && config?.countdownEnabled !== false;
  const isPreLaunch = countdownEnabled && countdown.diff > 0;

  const handleSuspenseClick = () => {
    showToast('Revealing Jan 01 New Year — Subscribe for early access.');
    document.getElementById('newsletter-signup')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleComingSoonClick = () => {
    showToast('Coming Soon — Only Attar & Perfume are available right now.');
    document.getElementById('newsletter-signup')?.scrollIntoView({ behavior: 'smooth' });
  };

  const filtered = products
    .filter((p) => {
      const matchesType = activeFilter === 'all' || p.type === activeFilter;
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q);
      return matchesType && matchesSearch;
    })
    .sort((a, b) => {
      if (sortBy === 'price-asc') return Number(a.price) - Number(b.price);
      if (sortBy === 'price-desc') return Number(b.price) - Number(a.price);
      return 0;
    });

  const activeCollection = FILTERS.find((filter) => filter.key === activeFilter) || FILTERS[0];
  const collectionTitle =
    activeFilter === 'all' ? 'EXPLORE THE COLLECTION.' : `${activeCollection.label.toUpperCase()}.`;
  const collectionDescription =
    activeFilter === 'perfume'
      ? 'Signature ALLIE fragrances distilled for quiet presence and lasting projection.'
      : activeFilter === 'apparel'
        ? 'Wear the ALLIE signal with architectural everyday garments.'
        : 'Sculpted silhouettes, zero-gravity soles, and quiet luxury objects.';

  const handleSubscribe = async (e) => {
    e.preventDefault();
    setSubMsg('');
    if (!email.trim() && !whatsapp.trim()) {
      setSubMsg('Please enter your email or WhatsApp number.');
      return;
    }
    try {
      const res = await apiFetch('/subscribe', {
        method: 'POST',
        body: JSON.stringify({ email, whatsapp }),
      });
      setSubMsg(res.message || 'You will be notified on launch!');
      setEmail('');
      setWhatsapp('');
      showToast('Added to ALLIE launch notify list.');
    } catch (err) {
      setSubMsg(err.message);
    }
  };

  return (
    <>
      <SEO
        title="ALLIE. — Luminous Fragrances & Footwear"
        description="Feel the light. Explore ALLIE Eau de Parfum, Attar, Shoes, and T-Shirts."
        canonicalPath="/"
      />

      <main className={isPreLaunch ? 'prelaunch-locked' : ''}>
        {/* PRIMARY HERO (MATCHING UPDATED REFERENCE.MP4) */}
        <section className="parfum-hero" aria-label="ALLIE Eau de Parfum Hero">
          <div className="parfum-hero-inner">
            <div className="parfum-showcase-left">
              <h1 className="parfum-title">ALLIE</h1>
              <div className="parfum-subtitle">FEEL THE LIGHT</div>
              <p className="parfum-copy">
                A luminous composition inspired by endless skies and soft morning light. Delicate
                florals blend with airy musk and warm amber to create a fragrance that feels
                weightless, elegant, and unforgettable.
              </p>

              <div className="parfum-notes-card">
                <div className="parfum-notes-title">THE NOTES</div>
                <ul className="parfum-notes-grid">
                  <li>White peony</li>
                  <li>Cashmere musk</li>
                  <li>Bergamot</li>
                  <li>White amber</li>
                </ul>
                <div className="parfum-notes-footer">
                  <span>EAU DE PARFUM</span>
                  <strong>100 ML</strong>
                </div>
              </div>
            </div>

            <div className="parfum-showcase-right">
              <div className="parfum-watermark" aria-hidden="true">
                ALLIE
              </div>
              {isPreLaunch && (
                <div className="suspense-veil" style={{ zIndex: 4 }}>
                  <span className="suspense-pill">Revealing Jan 01</span>
                </div>
              )}
              <img
                className="parfum-bottle-cutout"
                src={activeHero.image}
                alt={activeHero.name}
                style={{ cursor: 'pointer' }}
                onClick={() => (isPreLaunch ? handleSuspenseClick() : setSelectedProduct(activeHero))}
              />

              <div className="hero-bottle-meta">
                <div>
                  <div className="hero-bottle-eyebrow">{activeHero.category || 'ALLIE / FRAGRANCE'}</div>
                  <div className="hero-bottle-name">{activeHero.name}</div>
                  <div className="hero-bottle-price">
                    Rs. {Number(activeHero.price).toLocaleString('en-IN')}
                  </div>
                </div>

                <div className="hero-slider-controls">
                  <span className="hero-slider-count">
                    {String((heroIdx % heroPerfumes.length) + 1).padStart(2, '0')} /{' '}
                    {String(heroPerfumes.length).padStart(2, '0')}
                  </span>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label="Previous fragrance"
                    onClick={() =>
                      setHeroIdx((prev) => (prev - 1 + heroPerfumes.length) % heroPerfumes.length)
                    }
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label="Next fragrance"
                    onClick={() => setHeroIdx((prev) => (prev + 1) % heroPerfumes.length)}
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* LAUNCH COUNTDOWN BANNER (TOGGLED FROM /malak45) */}
        {countdownEnabled && (
          <section style={{ padding: '0 clamp(16px, 4vw, 56px)' }}>
            <div className="launch-banner" aria-label="Brand Launch Countdown">
              <div className="launch-label">
                <div className="launch-label-top">
                  <span className="launch-dot" />
                  <span>
                    {countdown.diff === 0
                      ? 'ALLIE OFFICIAL LAUNCH — LIVE NOW'
                      : 'OFFICIAL BRAND LAUNCH · JAN 01, 2027'}
                  </span>
                </div>
                <div className="launch-sub">
                  {countdown.diff === 0
                    ? 'The ALLIE Collection is now unlocked.'
                    : 'New Year Drop Unlocking Soon'}
                </div>
              </div>

              {countdown.diff > 0 && (
                <div className="launch-timer">
                  <div className="launch-unit">
                    <strong>{String(countdown.days).padStart(2, '0')}</strong>
                    <span>Days</span>
                  </div>
                  <div className="launch-unit">
                    <strong>{String(countdown.hours).padStart(2, '0')}</strong>
                    <span>Hours</span>
                  </div>
                  <div className="launch-unit">
                    <strong>{String(countdown.minutes).padStart(2, '0')}</strong>
                    <span>Mins</span>
                  </div>
                  <div className="launch-unit">
                    <strong>{String(countdown.seconds).padStart(2, '0')}</strong>
                    <span>Secs</span>
                  </div>
                  <a
                    href="#newsletter-signup"
                    className="btn btn-primary"
                    style={{ minHeight: 50, padding: '0 22px', whiteSpace: 'nowrap' }}
                  >
                    Notify Us →
                  </a>
                </div>
              )}
            </div>
          </section>
        )}

        {/* COLLECTION GRID */}
        <section className="section" id="shoes">
          <div className="section-head">
            <div>
              <div className="section-label">MORE FROM ALLIE</div>
              <h2 className="section-title">{collectionTitle}</h2>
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

          <div className="shop-toolbar">
            <input
              id="search"
              type="search"
              className="search-input"
              placeholder="Search ALLIE scents, footwear, or apparel..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className="sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort products"
            >
              <option value="featured">Sort: Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
            <span style={{ fontSize: 12, color: 'var(--muted)', whiteSpace: 'nowrap' }}>
              {filtered.length} {filtered.length === 1 ? 'object' : 'objects'}
            </span>
          </div>

          {filtered.length === 0 ? (
            <div className="glass-panel" style={{ textAlign: 'center', padding: '48px 24px' }}>
              <p style={{ color: 'var(--muted)', marginBottom: 16 }}>
                No ALLIE items matched your current search or category filter.
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setActiveFilter('perfume');
                  setSearch('');
                  setSortBy('featured');
                }}
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="products">
              {filtered.map((product) => {
                const isPermanentComingSoon = product.type !== 'perfume';
                const isLocked = isPreLaunch || isPermanentComingSoon;
                return (
                  <article
                    className={`product ${isPermanentComingSoon ? 'permanent-coming-soon' : ''}`}
                    key={product._id}
                    onClick={() => {
                      if (isPreLaunch) return handleSuspenseClick();
                      if (isPermanentComingSoon) return handleComingSoonClick();
                      setSelectedProduct(product);
                    }}
                  >
                    <div className="product-image">
                      {isLocked && (
                        <div className="suspense-veil">
                          <span className="suspense-pill">
                            {isPermanentComingSoon ? 'Coming Soon' : 'Revealing Jan 01'}
                          </span>
                        </div>
                      )}
                      {product.badge && !isLocked && (
                        <div className="product-badge">{product.badge}</div>
                      )}
                      {!isLocked && (
                        <button
                          className="quick"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedProduct(product);
                          }}
                          aria-label={`Quick view ${product.name}`}
                        >
                          →
                        </button>
                      )}
                      <img src={product.image} alt={product.name} loading="lazy" />
                    </div>

                    <div className="product-info">
                      <div className="product-category">{product.category}</div>
                      <h3 className="product-name">{product.name}</h3>
                      <p className="product-desc">{product.description}</p>
                      <div className="product-bottom">
                        <span className="product-price">
                          Rs. {Number(product.price).toLocaleString('en-IN')}
                        </span>
                        <button
                          className="add-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (isPreLaunch) return handleSuspenseClick();
                            if (isPermanentComingSoon) return handleComingSoonClick();
                            addToCart(
                              product,
                              product.sizes?.[1] || product.sizes?.[0] || '100 ml'
                            );
                          }}
                          aria-label={`Add ${product.name} to bag`}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* CATEGORY SHOWCASE: ATTAR, SCENT, SHOE, T-SHIRT */}
        <section className="section" aria-label="ALLIE Departments">
          <div className="section-head">
            <div>
              <div className="section-label">ALLIE DEPARTMENTS</div>
              <h2 className="section-title">ATTAR · SCENT · SHOE · T-SHIRT</h2>
            </div>
            <p className="section-description">
              Four signature divisions crafted under one luminous studio aesthetic.
            </p>
          </div>

          <div className="category-showcase-grid">
            {[
              {
                id: 'attar',
                tag: '01 / ATTAR · AVAILABLE',
                title: 'ALLIE Attar',
                desc: 'Alcohol-free pure concentrated attar oils aged in dark glass with oud, amber, and saffron.',
                image:
                  'https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&w=1000&q=90',
                filterKey: 'perfume',
                comingSoon: false,
              },
              {
                id: 'scent',
                tag: '02 / SCENT · AVAILABLE',
                title: 'ALLIE Scent',
                desc: 'Signature Eau de Parfum & Extrait sprays crafted for clean projection and lasting aura.',
                image: '/allie-mystery-perfume.jpeg',
                filterKey: 'perfume',
                comingSoon: false,
              },
              {
                id: 'shoe',
                tag: '03 / SHOE · COMING SOON',
                title: 'ALLIE Shoe',
                desc: 'Sculpted high-tops, monolithic boots, and zero-gravity runners in obsidian and emerald.',
                image: '/allie-shoes-verdant.jpeg',
                filterKey: 'shoes',
                route: '/shoe',
                comingSoon: true,
              },
              {
                id: 'tshirt',
                tag: '04 / T-SHIRT · COMING SOON',
                title: 'ALLIE T-Shirt',
                desc: '420 GSM studio-washed heavyweight tees and minimal architectural everyday wear.',
                image:
                  'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=1000&q=90',
                filterKey: 'apparel',
                route: '/t-shirt',
                comingSoon: true,
              },
            ].map((dept) => {
              const deptLocked = isPreLaunch || dept.comingSoon;
              return (
                <article
                  key={dept.id}
                  id={dept.id}
                  className={`category-showcase-card ${dept.comingSoon ? 'permanent-coming-soon' : ''}`}
                  onClick={() => {
                    if (dept.route) {
                      navigate(dept.route);
                      return;
                    }
                    if (isPreLaunch) return handleSuspenseClick();
                    setActiveFilter(dept.filterKey);
                    document.getElementById('shoes')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                >
                  <div className="category-showcase-copy">
                    <div>
                      <span className="coming-soon-pill">{dept.tag}</span>
                      <h3
                        className="category-showcase-blur"
                        style={{
                          fontFamily: 'Playfair Display, Georgia, serif',
                          fontSize: 28,
                          marginTop: 14,
                          marginBottom: 8,
                          color: '#361228',
                        }}
                      >
                        {dept.title}
                      </h3>
                      <p
                        className="category-showcase-blur"
                        style={{ color: 'var(--muted)', fontSize: 13, lineHeight: 1.65 }}
                      >
                        {dept.desc}
                      </p>
                    </div>
                    <span className="btn" style={{ width: 'fit-content' }}>
                      {dept.comingSoon
                        ? 'Coming Soon · Notify Me →'
                        : isPreLaunch
                          ? 'Revealing Jan 01 · Notify Me →'
                          : `Explore ${dept.title} →`}
                    </span>
                  </div>
                  <div className="category-showcase-media">
                    {deptLocked && (
                      <div className="suspense-veil">
                        <span className="suspense-pill">
                          {dept.comingSoon ? 'Coming Soon' : 'Revealing Jan 01'}
                        </span>
                      </div>
                    )}
                    <img src={dept.image} alt={dept.title} loading="lazy" />
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* TRUST VALUES */}
        <section className="section">
          <div className="values">
            <div className="value-card">
              <small>01 / AUTHENTIC</small>
              <h3>100% Original</h3>
              <p>Small-batch studio formulations and numbered releases crafted in-house.</p>
            </div>
            <div className="value-card">
              <small>02 / SECURED</small>
              <h3>Razorpay Verified</h3>
              <p>256-bit SSL encrypted checkout supporting UPI, Cards, and NetBanking.</p>
            </div>
            <div className="value-card">
              <small>03 / DELIVERY</small>
              <h3>Free Shipping</h3>
              <p>Complimentary pan-India shipping with live order tracking on every order.</p>
            </div>
            <div className="value-card">
              <small>04 / SUPPORT</small>
              <h3>7-Day Returns</h3>
              <p>Easy 7-day returns and direct support at support.allie@gmail.com.</p>
            </div>
          </div>
        </section>

        {/* NOTIFY US */}
        <section className="section" id="newsletter-signup">
          <div className="newsletter-box">
            <div className="section-label">NOTIFY US · JAN 01 LAUNCH</div>
            <h2>Get Notified First.</h2>
            <p>
              Enter your Email or WhatsApp number and we will notify you the moment ALLIE goes
              live.
            </p>
            <form className="newsletter-form" onSubmit={handleSubscribe}>
              <input
                type="email"
                placeholder="Email address (e.g. you@gmail.com)"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <input
                type="tel"
                placeholder="WhatsApp number (e.g. +91 98765 43210)"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
              />
              <button className="btn btn-primary" type="submit">
                Notify Me →
              </button>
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
