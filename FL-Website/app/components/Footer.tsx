import { Link } from 'react-router';
import { GiftRibbon, InkArrow } from './StorefrontArtwork';
import styles from './Footer.module.css';

export function Footer() {
  return (
    <footer id="footer" className={styles.footer} data-paper-page data-aura-section="footer">
      <div className={styles.inner}>
        <GiftRibbon />
        <div className={styles.directory}>
          <div className={styles.brand}>
            <Link to="/" className={styles.logo}>Forever Link<span>.</span></Link>
            <p>For the moments you never want to forget.</p>
          </div>

          <nav className={styles.navigation} aria-label="Footer navigation">
            <div className={styles.group}>
              <h2>Explore</h2>
              <Link to="/gifts">All Gifts</Link>
              <Link to="/occasions/birthday">Birthday Gifts</Link>
              <Link to="/occasions/valentines-day">Valentine’s Day Gifts</Link>
              <Link to="/occasions/anniversary">Anniversary Gifts</Link>
              <Link to="/occasions/long-distance">Long-Distance Gifts</Link>
              <Link to="/custom">Custom Gifts</Link>
              <Link to="/#discover">How It Works</Link>
            </div>
            <div className={styles.group}>
              <h2>Your space</h2>
              <Link to="/account#account-settings">My Account</Link>
              <Link to="/account#orders">My Orders</Link>
            </div>
            <div className={styles.group}>
              <h2>Support</h2>
              <Link to="/help#contact-support">Contact Us</Link>
              <Link to="/help">Help &amp; Support</Link>
              <Link to="/help#faqs">FAQs</Link>
            </div>
            <div className={styles.group}>
              <h2>Coming soon</h2>
              <span>Creator Waitlist</span>
              <span>Developer Waitlist</span>
            </div>
          </nav>
        </div>

        <div className={styles.bottom}>
          <span>© {new Date().getFullYear()} Forever Link</span>
          <nav className={styles.policies} aria-label="Policies">
            <a href="/privacy-policy.html">Privacy Policy</a>
            <a href="/terms-and-conditions.html">Terms &amp; Conditions</a>
            <a href="/refund-policy.html">Refund Policy</a>
          </nav>
          <a className={styles.back} href="#top">Back to top <InkArrow /></a>
        </div>
      </div>
    </footer>
  );
}
