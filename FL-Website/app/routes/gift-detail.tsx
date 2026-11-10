import { Link } from 'react-router';
import { gifts, giftSlug, giftFromProduct } from '../data/gifts';
import { useCatalog } from '../lib/useCatalog';
import { GiftDetail } from '../components/GiftDetail';
import styles from '../styles/Pages.module.css';
import type { Route } from './+types/gift-detail';

export function loader({ params }: Route.LoaderArgs) {
  return { slug: params.slug, fallback: gifts.find(item => giftSlug(item) === params.slug) || null };
}
export const meta: Route.MetaFunction = ({ data }) => [
  { title: data?.fallback ? `${data.fallback.title} — Forever Link` : 'Gift — Forever Link' },
  ...(data?.fallback ? [{ name: 'description', content: data.fallback.description }] : []),
];
export default function GiftDetailRoute({ loaderData }: Route.ComponentProps) {
  const { catalog, loading, error } = useCatalog();
  const product = catalog?.products.find(item => item.slug === loaderData.slug);
  const gift = product ? giftFromProduct(product) : !catalog ? loaderData.fallback : null;
  if (gift) return <GiftDetail key={gift.id} gift={gift} />;
  return <section className={styles.pageHero} data-aura-section="hero"><div className={styles.inner}>
    <h1 className={styles.heading}>{loading ? 'Loading gift…' : error ? 'Gift unavailable.' : 'Gift not found.'}</h1>
    {error ? <p>The catalogue is temporarily unavailable. Please try again shortly.</p> : null}
    <Link className={styles.pill} to="/gifts">BACK TO GIFTS</Link>
  </div></section>;
}
