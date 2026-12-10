import { useEffect } from 'react';

export default function SEO({
  title = 'ALLIE — Beyond Ordinary | Alien-Engineered Luxury Footwear',
  description = 'ALLIE — An extraterrestrial luxury footwear house. Sculpted silhouettes, zero-gravity soles, and dark architecture.',
  canonicalPath = '/',
  jsonLd = null,
}) {
  useEffect(() => {
    document.title = title;

    const setMeta = (attr, key, content) => {
      let el = document.querySelector(`meta[${attr}="${key}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    setMeta('name', 'description', description);
    setMeta('property', 'og:title', title);
    setMeta('property', 'og:description', description);
    setMeta('name', 'twitter:title', title);
    setMeta('name', 'twitter:description', description);

    const baseUrl = import.meta.env.VITE_SITE_URL || window.location.origin;
    let link = document.querySelector('link[rel="canonical"]');
    if (!link) {
      link = document.createElement('link');
      link.setAttribute('rel', 'canonical');
      document.head.appendChild(link);
    }
    link.setAttribute('href', `${baseUrl}${canonicalPath}`);

    const existingScript = document.getElementById('ALLIE-jsonld');
    if (existingScript) existingScript.remove();

    if (jsonLd) {
      const script = document.createElement('script');
      script.id = 'ALLIE-jsonld';
      script.type = 'application/ld+json';
      script.text = JSON.stringify(jsonLd);
      document.head.appendChild(script);
    }
  }, [title, description, canonicalPath, jsonLd]);

  return null;
}

