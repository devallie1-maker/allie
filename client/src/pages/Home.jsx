import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useCart } from '../context/CartContext';
import ProductModal from '../components/ProductModal';
import SEO from '../components/SEO';

const FILTERS = [
  { key: 'perfume', label: 'Perfume' },
  { key: 'all', label: 'All Objects' },
  { key: 'shoes', label: 'Low & Architectural' },
  { key: 'runners', label: 'Runners' },
  { key: 'high-tops', label: 'High-Tops' },
  { key: 'boots', label: 'Monolith Boots' },
  { key: 'apparel', label: 'T-Shirts' },
];

const FALLBACK_PERFUMES = [
  {
    _id: 'prod-mystery-eau-de-parfum',
    name: 'Mystery Eau de Parfum',
    slug: 'mystery-eau-de-parfum',
    category: 'OBSIDIAN AMBER',
    type: 'perfume',
    price: 3000,
    description: 'Smoked bergamot, obsidian amber, and cold cedarwood in a weighted 100 ml flacon.',
    lore: 'Top: Smoked Bergamot · Heart: Black Iris & Vetiver · Base: Obsidian Amber & Cedar.',
    image: '/allie-mystery-perfume.jpeg',
    gallery: ['/allie-mystery-perfume.jpeg', '/allie-mystery-perfume-orbit.jpeg'],
    sizes: ['50 ml', '100 ml'],
  },
  {
    _id: 'prod-orbit-extrait',
    name: 'Orbit Edition',
    slug: 'orbit-edition',
    category: 'SOLAR MUSK',
    type: 'perfume',
    price: 3600,
    description: 'Mineral aldehydes, white iris, and warm skin musk engineered for quiet projection.',
    lore: 'Top: Mineral Aldehydes · Heart: White Iris · Base: Solar Musk & Ambroxan.',
    image: '/allie-mystery-perfume-orbit.jpeg',
    gallery: ['/allie-mystery-perfume-orbit.jpeg', '/allie-mystery-perfume.jpeg'],
    sizes: ['50 ml', '100 ml'],
  },
  {
    _id: 'prod-nocturne-oud',
    name: 'Nocturne Extrait',
    slug: 'nocturne-extrait',
    category: 'DARK VETIVER',
    type: 'perfume',
    price: 4200,
    description: 'Black cardamom, charred vetiver, and dry saffron distilled at 28% concentration.',
    lore: 'Top: Black Cardamom · Heart: Saffron & Incense · Base: Charred Vetiver & Oud.',
    image:
      'https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&w=1000&q=90',
    gallery: [
      'https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&w=1000&q=90',
    ],
    sizes: ['50 ml', '100 ml'],
  },
  {
    _id: 'prod-solaris-elixir',
    name: 'Studio Reserve 04',
    slug: 'studio-reserve-04',
    category: 'WARM SANDALWOOD',
    type: 'perfume',
    price: 3800,
    description: 'Crushed fig leaf, white tea, and creamy Mysore sandalwood for effortless daily wear.',
    lore: 'Top: Fig Leaf & Mandarin · Heart: White Tea · Base: Creamy Sandalwood & Cashmeran.',
    image:
      'https://images.unsplash.com/photo-1541643600914-78b084683601?auto=format&fit=crop&w=1000&q=90',
    gallery: [
      'https://images.unsplash.com/photo-1541643600914-78b084683601?auto=format&fit=crop&w=1000&q=90',
    ],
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

  // Studio Rail & Focus Inspection state
  const railRef = useRef(null);
  const [focusedPerfume, setFocusedPerfume] = useState(null);
  const [focusView, setFocusView] = useState('notes'); // 'notes' | 'story'
  const [focusEdition, setFocusEdition] = useState('100 ml');

  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [subMsg, setSubMsg] = useState('');
  const [countdown, setCountdown] = useState(getTimeRemaining);
  const { addToCart, showToast } = useCart();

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

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') setFocusedPerfume(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const perfumeList = products.filter((p) => p.type === 'perfume');
  const studioPerfumes = perfumeList.length >= 4 ? perfumeList : FALLBACK_PERFUMES;

  const scrollRailBy = (dir) => {
    const el = railRef.current;
    if (!el) return;
    const step = Math.max(260, el.clientWidth * 0.72);
    el.scrollBy({ left: dir * step, behavior: 'smooth' });
  };

  const countdownEnabled = configLoaded && config?.countdownEnabled !== false;
  const isPreLaunch = countdownEnabled && countdown.diff > 0;

  const handleSuspenseClick = () => {
    showToast('Revealing Jan 01 New Year — Subscribe for early access.');
    document.getElementById('newsletter-signup')?.scrollIntoView({ behavior: 'smooth' });
  };

  const openFocus = (item) => {
    if (isPreLaunch) {
      handleSuspenseClick();
      return;
    }
    setFocusedPerfume(item);
    setFocusView('notes');
    setFocusEdition(item.sizes?.[1] || item.sizes?.[0] || '100 ml');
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
  const collectionTitle = activeFilter === 'all' ? 'ALL OBJECTS' : activeCollection.label.toUpperCase();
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

  const marqueeItems = config?.marqueeItems || [
    'ALLIE.SCENT',
    'STUDIO FRAGRANCE',
    'CAPSULE 001',
    'OBSIDIAN AMBER',
    'SOLAR MUSK',
    'DARK VETIVER',
  ];

  const backdropPerfumes = focusedPerfume
    ? studioPerfumes.filter((p) => p._id !== focusedPerfume._id).slice(0, 3)
    : [];

  return (
    <>
      <SEO
        title="ALLIE. — Studio Fragrances & Footwear"
        description="Crafted for aura. Explore ALLIE Capsule 001 studio fragrances and architectural footwear."
        canonicalPath="/"
      />

      <main className={isPreLaunch ? 'prelaunch-locked' : ''}>
        {/* PRIMARY HERO: ALLIE / EAU DE PARFUM (EXACT REFERENCE IMAGE) */}
        <section className="parfum-hero" aria-label="ALLIE Eau de Parfum Hero">
          <div className="parfum-showcase parfum-hero-inner">
            <div className="parfum-showcase-left">
              <div className="parfum-eyebrow">ALLIE / EAU DE PARFUM</div>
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
                src="/allie-mystery-perfume.jpeg"
                alt="ALLIE Mystery Eau de Parfum"
              />
            </div>
          </div>
        </section>

        {/* STUDIO PERFUME STAGE (REFERENCE VIDEO UI) */}
        <section className="studio-stage" aria-label="Perfume Capsule Studio">
          <div className={`studio-header ${focusedPerfume ? 'dimmed' : ''}`}>
            <h2 className="studio-title">
              Crafted by
              <br />
              allie<span>.</span>
            </h2>

            <div className="studio-meta">
              <div className="studio-eyebrow">CAPSULE 001 / ALLIE SCENT</div>
              <p>
                Signature scents.
                <br />A quiet state of mind.
              </p>
              <small>
                {String(studioPerfumes.length).padStart(2, '0')} OBJECTS • 01 OLFACTIVE STUDIO
              </small>
            </div>
          </div>

          {countdownEnabled && (
            <div className={`launch-banner ${focusedPerfume ? 'dimmed' : ''}`} aria-label="Brand Launch Countdown">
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
                    ? 'The ALLIE Studio Collection is now unlocked.'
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
                    style={{ minHeight: 54, padding: '0 20px', fontSize: 12, whiteSpace: 'nowrap' }}
                  >
                    Notify Us →
                  </a>
                </div>
              )}
            </div>
          )}

          {!focusedPerfume ? (
            <div className="studio-rail-wrap">
              <div className="studio-rail-line" />

              <button
                type="button"
                className="studio-rail-arrow left"
                aria-label="Scroll fragrances left"
                onClick={() => scrollRailBy(-1)}
              >
                <ChevronLeft size={18} />
              </button>

              <button
                type="button"
                className="studio-rail-arrow right"
                aria-label="Scroll fragrances right"
                onClick={() => scrollRailBy(1)}
              >
                <ChevronRight size={18} />
              </button>

              <div className="studio-rail-grid" ref={railRef}>
                {studioPerfumes.map((item, idx) => (
                  <article
                    key={item._id}
                    className="studio-card"
                    onClick={() => openFocus(item)}
                  >
                    <div className="studio-hook" />
                    <div className="studio-bottle-frame">
                      <img src={item.image} alt={item.name} />
                      {isPreLaunch && (
                        <div className="suspense-veil">
                          <span className="suspense-pill">Revealing Jan 01</span>
                        </div>
                      )}
                    </div>
                    <div className="studio-card-meta">
                      <div className="studio-card-index">
                        {String(idx + 1).padStart(2, '0')}
                      </div>
                      <h2 className="studio-card-title">{item.name}</h2>
                      <div className="studio-card-sub">
                        <span>{item.category}</span>
                        <span>₹{Number(item.price).toLocaleString('en-IN')}</span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          ) : (
            <div className="studio-focus-stage">
              <div style={{ position: 'absolute', top: 0, right: 0, zIndex: 20 }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setFocusedPerfume(null)}
                  style={{ minHeight: 38, padding: '0 14px', fontSize: 11, letterSpacing: '0.12em' }}
                >
                  CLOSE <X size={14} />
                </button>
              </div>

              <div className="studio-focus-backdrop" aria-hidden="true">
                {backdropPerfumes.map((p) => (
                  <img key={p._id} src={p.image} alt="" />
                ))}
              </div>

              <div className="studio-focus-center">
                <div style={{ position: 'relative' }}>
                  <div className="studio-focus-bottle">
                    <img
                      src={
                        focusView === 'story' && focusedPerfume.gallery?.[1]
                          ? focusedPerfume.gallery[1]
                          : focusedPerfume.image
                      }
                      alt={focusedPerfume.name}
                    />
                  </div>

                  {/* Hanging Tag Cards (matching reference.mp4 00:05-00:09) */}
                  <div className="studio-tags">
                    {(focusedPerfume.sizes?.length ? focusedPerfume.sizes.slice(0, 2) : ['50 ml', '100 ml']).map(
                      (sz, i) => (
                        <button
                          key={sz}
                          type="button"
                          className="studio-tag-wrap"
                          onClick={() => setFocusEdition(sz)}
                        >
                          <div className="studio-tag-string" />
                          <div
                            className={`studio-tag-card ${i === 0 ? 'dark' : ''} ${focusEdition === sz ? 'active' : ''
                              }`}
                          >
                            <span
                              className="studio-tag-dot"
                              style={{ background: i === 0 ? '#141414' : '#e6e1d5' }}
                            />
                            <span className="studio-tag-label">{sz}</span>
                          </div>
                        </button>
                      )
                    )}
                  </div>
                </div>

                <h2 className="studio-focus-title">{focusedPerfume.name}</h2>
                <p className="studio-focus-sub">
                  {focusView === 'notes'
                    ? focusedPerfume.lore || focusedPerfume.description
                    : focusedPerfume.description}
                </p>

                <div className="studio-seg-toggle">
                  <button
                    type="button"
                    className={`studio-seg-btn ${focusView === 'notes' ? 'active' : ''}`}
                    onClick={() => setFocusView('notes')}
                  >
                    Notes
                  </button>
                  <button
                    type="button"
                    className={`studio-seg-btn ${focusView === 'story' ? 'active' : ''}`}
                    onClick={() => setFocusView('story')}
                  >
                    Edition
                  </button>
                </div>

                <div className="studio-focus-actions">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setSelectedProduct(focusedPerfume)}
                  >
                    Explore this scent
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => addToCart(focusedPerfume, focusEdition)}
                  >
                    Add to Bag · ₹{Number(focusedPerfume.price).toLocaleString('en-IN')}
                  </button>
                </div>
              </div>
            </div>
          )}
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

        {/* FULL COLLECTION */}
        <section className="section" id="shoes">
          <div className="section-head">
            <div>
              <div className="section-label">01 / STUDIO ARCHIVE</div>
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
              {filtered.map((product) => (
                <article
                  className="product"
                  key={product._id}
                  onClick={() => (isPreLaunch ? handleSuspenseClick() : setSelectedProduct(product))}
                >
                  <div className="product-image">
                    {isPreLaunch && (
                      <div className="suspense-veil">
                        <span className="suspense-pill">Classified · Jan 01</span>
                      </div>
                    )}
                    {product.badge && !isPreLaunch && (
                      <div className={`product-badge ${product.badgeColor || 'green'}`}>
                        {product.badge}
                      </div>
                    )}
                    {!isPreLaunch && (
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
                    )}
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
                          if (isPreLaunch) {
                            handleSuspenseClick();
                            return;
                          }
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
                        aria-label={`Add ${product.name} to bag`}
                      >
                        +
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* CATEGORY SHOWCASE: ATTAR, SCENT, SHOE, T-SHIRT */}
        <section className="section" aria-label="ALLIE Categories">
          <div className="section-head">
            <div>
              <div className="section-label">02 / ALLIE DEPARTMENTS</div>
              <h2 className="section-title">
                ATTAR · SCENT · SHOE · T-SHIRT
              </h2>
            </div>
            <p className="section-description">
              Four signature divisions launching January 1st. Tap any division to get notified
              first.
            </p>
          </div>

          <div className="category-showcase-grid">
            {[
              {
                id: 'attar',
                tag: '01 / ATTAR',
                title: 'ALLIE Attar',
                desc: 'Alcohol-free pure concentrated attar oils aged in dark glass with oud, amber, and saffron.',
                image:
                  'https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&w=1000&q=90',
                filterKey: 'perfume',
              },
              {
                id: 'scent',
                tag: '02 / SCENT',
                title: 'ALLIE Scent',
                desc: 'Signature Eau de Parfum & Extrait sprays crafted for clean projection and lasting aura.',
                image: '/allie-mystery-perfume.jpeg',
                filterKey: 'perfume',
              },
              {
                id: 'shoe',
                tag: '03 / SHOE',
                title: 'ALLIE Shoe',
                desc: 'Sculpted high-tops, monolithic boots, and zero-gravity runners in obsidian and emerald.',
                image: '/allie-shoes-verdant.jpeg',
                filterKey: 'shoes',
              },
              {
                id: 'tshirt',
                tag: '04 / T-SHIRT',
                title: 'ALLIE T-Shirt',
                desc: '420 GSM studio-washed heavyweight tees and minimal architectural everyday wear.',
                image:
                  'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=1000&q=90',
                filterKey: 'apparel',
              },
            ].map((dept) => (
              <article
                key={dept.id}
                id={dept.id}
                className="category-showcase-card"
                onClick={() => {
                  if (isPreLaunch) {
                    handleSuspenseClick();
                  } else {
                    setActiveFilter(dept.filterKey);
                    document.getElementById('shoes')?.scrollIntoView({ behavior: 'smooth' });
                  }
                }}
              >
                <div className="category-showcase-copy">
                  <div>
                    <span className="coming-soon-pill">{dept.tag}</span>
                    <h3
                      className="category-showcase-blur"
                      style={{
                        fontFamily: 'Space Grotesk, sans-serif',
                        fontSize: 28,
                        marginTop: 14,
                        marginBottom: 8,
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
                    {isPreLaunch ? 'Revealing Jan 01 · Notify Me →' : `Explore ${dept.title} →`}
                  </span>
                </div>
                <div className="category-showcase-media">
                  {isPreLaunch && (
                    <div className="suspense-veil">
                      <span className="suspense-pill">Revealing Jan 01</span>
                    </div>
                  )}
                  <img src={dept.image} alt={dept.title} loading="lazy" />
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* VALUES */}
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
            <form
              className="newsletter-form"
              onSubmit={handleSubscribe}
              style={{ maxWidth: 640 }}
            >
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
