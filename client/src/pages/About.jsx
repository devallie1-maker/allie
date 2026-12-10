import { Link } from 'react-router-dom';
import SEO from '../components/SEO';

export default function About() {
  return (
    <div className="page-wrap">
      <SEO
        title="About Us | ALLIE — Alien-Engineered Footwear House"
        description="Discover the origin of ALLIE: an extraterrestrial luxury footwear brand sculpting zero-gravity silhouettes and obsidian architecture."
        canonicalPath="/about"
      />

      <div className="glass-panel legal-body">
        <div className="section-label">01 / ABOUT ALLIE</div>
        <h1 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 44, marginBottom: 18 }}>
          Not Made to Blend.
        </h1>
        <p>
          ALLIE was founded on a single transmission: terrestrial footwear had become predictable.
          We exist in the space between alien industrial architecture, nocturnal luxury, and
          zero-gravity ergonomics.
        </p>

        <h2>Extraterrestrial Design Language</h2>
        <p>
          Every silhouette in the Sector 09 archive—from the <strong>NOCTIS / 01</strong> to the{' '}
          <strong>ORBIT / MONOLITH</strong>—is sculpted using layered obsidian polymers, translucent
          glass-composite stabilizers, and responsive lunar-foam midsoles.
        </p>

        <h2>Limited Objects, Never Mass Noise</h2>
        <p>
          ALLIE releases footwear in numbered drops. Each pair is engineered as a collectible
          artifact with verifiable batch codes, built to outlast seasonal trends.
        </p>

        <div style={{ marginTop: 32, display: 'flex', gap: 14, flexWrap: 'wrap' }}>
          <Link to="/#shoes" className="btn btn-primary">
            Explore Collection →
          </Link>
          <Link to="/contact" className="btn">
            Contact Sector 09
          </Link>
        </div>
      </div>
    </div>
  );
}

