import { Link } from 'react-router';
import { giftFromProduct } from '../data/gifts';
import type { Catalog } from '../lib/backend';
import { productDescription, productStructuredData, seoMeta } from '../lib/seo';
import { useCatalog } from '../lib/useCatalog';
import { GiftDetail } from '../components/GiftDetail';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import styles from '../styles/Pages.module.css';
import type { Route } from './+types/gift-detail';

export const meta: Route.MetaFunction = ({ params, matches, error }) => {
  const catalog = (matches.find(match => match?.id === 'root')?.data as { catalog?: Catalog } | undefined)?.catalog;
  const product = catalog?.products.find(item => item.published && item.slug === params.slug);
  if (!product || error) return [{ title: 'Gift unavailable | Forever Link' }, { name: 'robots', content: 'noindex, nofollow' }];
  const description = product.tagline?.trim() || productDescription(product);
  return seoMeta({ title: `${product.title} Personalized Digital Gift | Forever Link`, description, path: `/gifts/${product.slug}`, image: product.image_url, imageAlt: product.image_alt || product.title, structuredData: productStructuredData(product) });
};
export default function GiftDetailRoute({ params }: Route.ComponentProps) {
  const { catalog, loading, error } = useCatalog();
  const product = catalog?.products.find(item => item.slug === params.slug);
  const gift = product ? giftFromProduct(product) : null;
  if (loading) return <section className={styles.pageHero} data-aura-section="hero"><div className={styles.inner}><LoadingSkeleton variant="detail" label="Loading gift…" /></div></section>;
  if (gift) return <GiftDetail key={gift.id} gift={gift} />;
  return <section className={styles.pageHero} data-aura-section="hero"><div className={styles.inner}>
    <h1 className={styles.heading}>{error ? 'Gift unavailable.' : 'Gift not found.'}</h1>
    {error ? <p>The catalogue is temporarily unavailable. Please try again shortly.</p> : null}
    <Link className={styles.pill} to="/gifts">BACK TO GIFTS</Link>
  </div></section>;
}
