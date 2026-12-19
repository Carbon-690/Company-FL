import { PageError } from '../components/PageError';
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
  const description = productDescription(product);
  const evening = product.slug === 'our-evening' && product.template_key === 'our-evening' && product.template_version === 2;
  return seoMeta({
    title: `${product.title} Personalized Digital Gift | Forever Link`, description, path: `/gifts/${product.slug}`,
    image: evening ? '/assets/store/social/our-evening.png' : product.image_url,
    imageAlt: evening ? 'A couple watching the crescent moon together' : product.image_alt || product.title,
    structuredData: productStructuredData(product),
  });
};
export default function GiftDetailRoute({ params }: Route.ComponentProps) {
  const { catalog, loading, error } = useCatalog();
  const product = catalog?.products.find(item => item.slug === params.slug);
  if (loading) return <section className={styles.pageHero} data-aura-section="hero"><div className={styles.inner}><LoadingSkeleton variant="detail" label="Loading gift…" /></div></section>;
  if (catalog && product) return <GiftDetail key={product.id} product={product} error={error} capabilities={catalog.capabilities} />;
  return <PageError kind={error ? 'catalogue' : 'gift'} embedded />;
}
