import { Link } from 'react-router';
import { gifts, giftSlug, giftFromProduct } from '../data/gifts';
import { useCatalog } from '../lib/useCatalog';
import { GiftDetail } from '../components/GiftDetail';
import styles from '../styles/Pages.module.css';
import type { Route } from './+types/gift-detail';

export const meta: Route.MetaFunction = ({ params }) => {
  const fallback = gifts.find(item => giftSlug(item) === params.slug);
  return [
    { title: fallback ? `${fallback.title} — Forever Link` : 'Gift — Forever Link' },
    ...(fallback ? [{ name: 'description', content: fallback.description }] : []),
  ];
};
export default function GiftDetailRoute({ params }: Route.ComponentProps) {
  const { catalog, loading, error } = useCatalog();
  // Route params and static metadata need no server loader. New catalogue slugs
  // can therefore open directly on the static Pages host as well as during SSR.
  const product = catalog?.products.find(item => item.slug === params.slug);
  const fallback = gifts.find(item => giftSlug(item) === params.slug);
  const gift = product ? giftFromProduct(product) : !catalog ? fallback : null;
  if (gift) return <GiftDetail key={gift.id} gift={gift} />;
  return <section className={styles.pageHero} data-aura-section="hero"><div className={styles.inner}>
    <h1 className={styles.heading}>{loading ? 'Loading gift…' : error ? 'Gift unavailable.' : 'Gift not found.'}</h1>
    {error ? <p>The catalogue is temporarily unavailable. Please try again shortly.</p> : null}
    <Link className={styles.pill} to="/gifts">BACK TO GIFTS</Link>
  </div></section>;
}
