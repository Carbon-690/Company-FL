import { useState } from 'react';
import { Link } from 'react-router';
import { storeTicket } from '../data/store-tickets';
import type { BackendProduct } from '../lib/backend';
import { coverSources } from '../lib/cover-sources';
import { breadcrumbs, canonicalUrl, seoMeta } from '../lib/seo';
import { InkArrow, OccasionIcon } from './StorefrontArtwork';
import { PreviewLink } from './StorePreview';
import { PhotoIcon, PlayIcon } from './icons';
import styles from './Occasion.module.css';

export function occasionMeta({ products, name, listName, path, title, description, image, imageAlt }: {
  products: BackendProduct[];
  name: string;
  listName: string;
  path: string;
  title: string;
  description: string;
  image: string;
  imageAlt: string;
}) {
  return seoMeta({
    path, title, description, image, imageAlt,
    noindex: !products.length,
    structuredData: [
      breadcrumbs([{ name: 'Home', path: '/' }, { name: 'Gift Store', path: '/gifts' }, { name, path }]),
      {
        '@context': 'https://schema.org', '@type': 'ItemList', name: listName,
        itemListElement: products.map((item, i) => ({
          '@type': 'ListItem', position: i + 1, name: item.title, url: canonicalUrl('/gifts/' + item.slug),
        })),
      },
    ],
  });
}

export const occasionLinks = () => ['dm-serif-display/regular', 'caveat/medium-latin'].map(font => ({
  rel: 'preload', as: 'font', href: '/assets/fonts/' + font + '.woff2', type: 'font/woff2', crossOrigin: 'anonymous' as const,
}));

export function OccasionCard({ product, first, notes, icon, notice }: {
  product: BackendProduct;
  first: boolean;
  notes?: { photos: string; story: string };
  icon: 'birthday' | 'love' | 'anniversary';
  notice?: string;
}) {
  const gift = storeTicket(product);
  const details = '/gifts/' + gift.slug;
  const [failed, setFailed] = useState<string[]>([]);
  const ticket = gift.illustration;
  const image = ticket && !failed.includes(ticket.src) ? ticket : coverSources(gift.image, gift.cover, '(max-width: 600px) 89vw, (max-width: 1150px) 43vw, 320px');
  return <article id={'gift-' + gift.slug} className={styles.card}>
    <Link to={details} className={styles.cover} aria-label={'View ' + gift.title}>
      {image && !failed.includes(image.src)
        ? <img {...image} alt={'alt' in image ? image.alt : gift.imageAlt || gift.title} width="686" height="373"
            fetchPriority={first ? 'high' : undefined} loading={first ? 'eager' : 'lazy'}
            onError={() => setFailed(previous => [...previous, image.src])} />
        : <OccasionIcon name={icon} />}
    </Link>
    <div className={styles.body}>
      <div className={styles.name}><h2>{gift.title}</h2><strong>{gift.price}</strong></div>
      <p className={styles.photos}><PhotoIcon />{notes ? notes.photos : gift.photoRequirement || 'See gift details'}</p>
      <p className={styles.story}>{notes ? notes.story : gift.caption}</p>
      {notice && <p className={styles.terms}>{notice}</p>}
      <div className={styles.actions}>
        {/^https:\/\//i.test(gift.preview) && <PreviewLink gift={gift} label={'Preview ' + gift.title} className={styles.preview}>
          <PlayIcon />Preview
        </PreviewLink>}
        <Link to={details} className={styles.view} aria-label={'View gift details for ' + gift.title}>View gift <InkArrow /></Link>
      </div>
    </div>
  </article>;
}
