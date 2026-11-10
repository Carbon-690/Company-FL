import { Link } from 'react-router';
import styles from './Footer.module.css';

export function Footer({ studio = false }: { studio?: boolean }) {
  if (studio) return <footer className={styles.studioFooter}>
    <div className={styles.studioInner}>
      <Link to="/" className={styles.studioLogo}>Forever&nbsp; Link<span aria-hidden="true" /></Link>
      <nav aria-label="Footer navigation">
        <Link to="/gifts">Storefront</Link>
        <Link to="/custom">Custom Artefact</Link>
        <Link to="/how-it-works">How it works</Link>
        <Link to="/about">About Us</Link>
        <Link to="/help">Help &amp; Support</Link>
      </nav>
    </div>
  </footer>;

  return (
    <footer className={styles.footer} data-aura-section="footer">
      <div className={styles.inner}>
        <div className={styles.brand}>
          <Link to="/" className={styles.logo}>ForeverLink<span>.</span></Link>
          <p>For the moments you never want to forget.</p>
        </div>

        <nav className={styles.navigation} aria-label="Footer navigation">
          <div className={styles.column}>
            <div className={styles.group}>
              <h2>Explore</h2>
              <Link to="/gifts">All Gifts</Link>
              <Link to="/custom">Custom Gifts</Link>
              <Link to="/how-it-works">How It Works</Link>
            </div>
            <div className={styles.group}>
              <h2>Join Us</h2>
              <span>Creator Waitlist</span>
              <span>Developer Waitlist</span>
            </div>
          </div>
          <div className={styles.column}>
            <div className={styles.group}>
              <h2>Your Space</h2>
              <Link to="/account">My Account</Link>
              <span>My Orders</span>
              <Link reloadDocument to="/help#faq-tracking">Track an Order</Link>
            </div>
            <div className={styles.group}>
              <h2>Support</h2>
              <Link to="/help#contact-support">Contact Us</Link>
              <Link to="/help">Help &amp; Support</Link>
              <Link to="/help#faqs">FAQs</Link>
              <a href="/privacy-policy.html">Privacy Policy</a>
              <a href="/terms-and-conditions.html">Terms &amp; Conditions</a>
              <a href="/refund-policy.html">Refund Policy</a>
            </div>
          </div>
        </nav>

        <div className={styles.bottom}>
          <span>© {new Date().getFullYear()} ForeverLink</span>
          <div className={styles.icons} aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/></svg>
            <svg className={styles.heart} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20.8 4.9a5.5 5.5 0 0 0-7.8 0L12 6l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.3a5.5 5.5 0 0 0 0-7.8Z"/></svg>
          </div>
        </div>
      </div>
    </footer>
  );
}
