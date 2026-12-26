import SEO from '../components/SEO';

export function DMCAPage() {
  return (
    <div className="page-wrap">
      <SEO
        title="DMCA Policy | ALLIE Footwear"
        description="Digital Millennium Copyright Act (DMCA) notice and takedown policy for ALLIE Footwear."
        canonicalPath="/dmca"
      />
      <div className="glass-panel legal-body">
        <div className="section-label">LEGAL / DMCA</div>
        <h1 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 40, marginBottom: 16 }}>
          DMCA Copyright Policy
        </h1>
        <p>
          ALLIE Footwear respects the intellectual property rights of creators, designers, and
          copyright holders worldwide, in accordance with the Digital Millennium Copyright Act (17
          U.S.C. § 512).
        </p>

        <h2>Filing a DMCA Takedown Notice</h2>
        <p>
          If you believe any content, product imagery, or digital asset hosted on ALLIE infringes
          your copyright, please send a written notice to our Designated Copyright Agent at{' '}
          <strong>legal@ALLIE.store</strong> containing:
        </p>
        <ul>
          <li>A physical or electronic signature of the copyright owner or authorized agent.</li>
          <li>Identification of the copyrighted work claimed to have been infringed.</li>
          <li>The exact URL or product identifier where the allegedly infringing material resides.</li>
          <li>Your full name, mailing address, telephone number, and email address.</li>
          <li>
            A statement of good-faith belief that the disputed use is not authorized by the
            copyright owner, its agent, or the law.
          </li>
          <li>
            A statement under penalty of perjury that the information in your notice is accurate.
          </li>
        </ul>

        <h2>Counter-Notification</h2>
        <p>
          If you believe material was removed in error, you may submit a counter-notification to{' '}
          <strong>legal@ALLIE.store</strong> with your contact details, identification of the
          removed content, and consent to jurisdiction.
        </p>
      </div>
    </div>
  );
}

export function PrivacyPolicyPage() {
  return (
    <div className="page-wrap">
      <SEO
        title="Privacy Policy | ALLIE Footwear"
        description="How ALLIE Footwear collects, protects, and processes your personal data, OAuth identity, and payment information."
        canonicalPath="/privacy-policy"
      />
      <div className="glass-panel legal-body">
        <div className="section-label">LEGAL / PRIVACY</div>
        <h1 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 40, marginBottom: 16 }}>
          Privacy Policy
        </h1>
        <p>Effective Date: December 2026</p>

        <h2>1. Information We Collect</h2>
        <p>
          When you sign in via Supabase (Google OAuth or Email), place an order, or join
          the ALLIE Signal newsletter, we collect your name, email address, shipping coordinates, and
          order history. Payment transactions are processed directly via verified UPI payment
          gateways and are never stored on ALLIE servers.
        </p>

        <h2>2. How We Use Your Data</h2>
        <ul>
          <li>Fulfilling and shipping your footwear orders.</li>
          <li>Authenticating your account securely via Supabase Auth.</li>
          <li>Sending drop notifications if you subscribed to ALLIE Signal.</li>
          <li>Preventing fraud and securing Super Admin operations.</li>
        </ul>

        <h2>3. Your Rights & Data Deletion</h2>
        <p>
          You may request access to, correction of, or deletion of your personal data at any time
          by contacting <strong><a href="mailto:support.allie@gmail.com">support.allie@gmail.com</a></strong>.
        </p>
      </div>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="page-wrap">
      <SEO
        title="Terms & Conditions | ALLIE Footwear"
        description="Terms and conditions governing purchases, limited drops, shipping, and intellectual property at ALLIE Footwear."
        canonicalPath="/terms"
      />
      <div className="glass-panel legal-body">
        <div className="section-label">LEGAL / TERMS</div>
        <h1 style={{ fontFamily: 'Space Grotesk, sans-serif', fontSize: 40, marginBottom: 16 }}>
          Terms & Conditions
        </h1>
        <p>
          By accessing ALLIE and purchasing from our Sector 09 footwear archive, you agree to the
          following terms.
        </p>

        <h2>1. Limited Releases & Pricing</h2>
        <p>
          All ALLIE footwear drops are produced in limited quantities. Prices are listed in INR (Rs. )
          unless otherwise stated and are subject to change prior to order confirmation.
        </p>

        <h2>2. Orders & Payment</h2>
        <p>
          Orders are confirmed only upon successful payment verification via our verified UPI
          payment gateway. We
          reserve the right to cancel suspected fraudulent or duplicate bot orders.
        </p>

        <h2>3. Shipping & Returns</h2>
        <p>
          Unworn footwear in original packaging with intact tags may be returned or exchanged
          within 7 days of delivery. Contact <strong><a href="mailto:support.allie@gmail.com">support.allie@gmail.com</a></strong> with your order
          number to initiate a return.
        </p>

        <h2>4. Intellectual Property</h2>
        <p>
          All ALLIE trademarks, 3D silhouettes, codenames, and visual assets are the exclusive
          property of ALLIE Footwear.
        </p>
      </div>
    </div>
  );
}

