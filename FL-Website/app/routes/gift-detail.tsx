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
  const story = product.template_version === 2 && product.slug === product.template_key &&
    [
      { key: 'missing-you-oclock', alt: 'A bear holds a jar of glowing fireflies beneath the moon' },
      { key: 'make-some-wishes', alt: 'A golden star hangs from a cord as the lights come on' },
      { key: 'birthday-airmail', alt: 'A heart-sealed envelope swings close beneath a little pink plane at sunset' },
      { key: 'birthday-picnic', alt: 'Four striped candles light a strawberry cake on a picnic blanket at dusk' },
      { key: 'a-year-together', alt: 'A little star peeks out from behind the satin bow of a pink parcel with a gold heart charm' },
      { key: 'girlfriend-board-exam', alt: 'Two kittens exchange a sly glance over a heart-sealed exam envelope' },
      { key: 'boyfriend-board-exam', alt: 'Two felt kittens hold a blue envelope sealed with a red heart on a sunlit notebook' },
      { key: 'all-our-sundays', alt: 'A curling album page reveals a laughing couple’s selfie beside two snapshots from their café date' },
      { key: 'for-those-days', alt: 'A bundle of letters tied with a red bow rests by a window overlooking a sunlit sea and Mount Fuji' },
      { key: 'the-rose-i-kept', alt: 'A sunlit page lifts to reveal a crimson rose pressed inside a gold-edged book' },
      { key: 'im-sorry-for-her', alt: 'The kitten holds out a cream envelope sealed with a red heart' },
      { key: 'im-sorry-for-him', alt: 'A ginger kitten offers a heart-sealed letter between a posy and a striped pencil' },
      { key: 'birthday-book', alt: 'Three candles glow on a cherry cake in a book beneath the stars' },
    ].find(item => item.key === product.template_key);
  const miles = product.slug === 'miles-apart' && product.template_key === 'miles-apart' && product.template_version === 2;
  const evening = product.slug === 'our-evening' && product.template_key === 'our-evening' && product.template_version === 2;
  return seoMeta({
    title: `${product.title} Personalized Digital Gift | Forever Link`, description, path: `/gifts/${product.slug}`,
    image: story ? '/assets/store/social/' + story.key + '.png' : miles ? '/assets/store/social/miles-apart.png' : evening ? '/assets/store/social/our-evening.png' : product.image_url,
    imageAlt: story ? story.alt : miles ? 'A couple holding hands on a night drive' : evening ? 'A couple watching the crescent moon together' : product.image_alt || product.title,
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
