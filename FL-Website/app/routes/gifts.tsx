import { Link } from 'react-router';
import { breadcrumbs, seoMeta } from '../lib/seo';
import { PostageStamp } from '../components/PostageStamp';
import { Storefront } from '../components/Storefront';
import { InkArrow } from '../components/StorefrontArtwork';
import styles from './gifts.module.css';

export const meta = () => seoMeta({
  title: 'Personalized Digital Gift Store | Forever Link',
  description: 'Browse free and paid personalized digital gifts. Preview a music reveal, photo surprise or love letter, then choose a gift to send by link.',
  path: '/gifts',
  structuredData: [breadcrumbs([{ name: 'Home', path: '/' }, { name: 'Digital Gifts', path: '/gifts' }])],
});

export default function Gifts() {
  return <Storefront entrance>
    <section className={styles.customOrder} aria-labelledby="store-custom-order-heading">
      <div className={styles.postcard}>
        <PostageStamp portrait />
        <h2 id="store-custom-order-heading">Something else <em>in mind?</em></h2>
        <p>Tell us your idea and we’ll create a gift just for them. <strong>Starting at ₹199.</strong></p>
        <Link to="/custom">Request custom order <InkArrow /></Link>
      </div>
    </section>
  </Storefront>;
}
