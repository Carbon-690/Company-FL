import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { BackendProduct } from '../lib/backend';
import { deliveryFor } from '../lib/gift-delivery-info';
import { useCatalog } from '../lib/useCatalog';
import { LoadingSkeleton } from './LoadingSkeleton';
import { OccasionCard } from './OccasionCard';
import { InkArrow, OccasionIcon } from './StorefrontArtwork';
import styles from './Occasion.module.css';

export type OccasionChoice = {
  product: BackendProduct;
  slug: string;
  photos: string;
  story: string;
  shortcut?: string;
  freeShortcut?: boolean;
};

export function CuratedOccasion({ name, path, icon, decoration, subtitle, select, children }: {
  name: string;
  path: string;
  icon: 'love' | 'anniversary';
  decoration: ReactNode;
  subtitle: string;
  select: (products: BackendProduct[]) => OccasionChoice[];
  children: (choices: OccasionChoice[]) => ReactNode;
}) {
  const { catalog, loading, error } = useCatalog();
  const choices = catalog ? select(catalog.products) : [];
  const cards = catalog ? choices.map(choice => {
    const { product } = choice;
    const delivery = deliveryFor(product, catalog.capabilities);
    const notice = !delivery.canOrder ? 'Temporarily unavailable' : delivery.paid ? undefined
      : 'Sign in to claim. The link lasts ' + delivery.duration + ' from release.';
    const free = choice.freeShortcut && !delivery.paid && product.price_minor === 0;
    const shortcut = delivery.canOrder && (free ? 'Free with ' + choice.photos : choice.shortcut);
    return { choice, notice, shortcut };
  }) : [];
  return <div className={styles.page} data-paper-page>
    <header className={styles.heading}>
      {decoration}
      <OccasionIcon name={icon} />
      <h1><em>{name}</em> gifts</h1>
      <p>{subtitle}</p>
      {cards.some(card => card.shortcut) && <nav className={styles.shortcuts} aria-label="Jump to a gift">
        {cards.map(({ choice, shortcut }) => shortcut && <a key={choice.slug} href={'#gift-' + choice.slug}
          aria-label={shortcut + ' – ' + choice.product.title}>{shortcut}</a>)}
      </nav>}
    </header>
    {error && <p className={styles.notice} role="status">We couldn’t refresh prices and availability. <a href={path}>Try again</a></p>}
    {loading ? <LoadingSkeleton variant="cards" count={4} label={'Loading ' + name + ' gifts…'} /> : cards.length ? <>
      <section aria-label={'Compare ' + name + ' gifts'} className={styles.grid}>
        {cards.map(({ choice, notice }, index) => <OccasionCard product={choice.product} key={choice.product.id}
          first={index === 0} notes={choice} icon={icon} notice={notice} />)}
      </section>
      {children(choices)}
    </> : !error && <p className={styles.notice}>There are no {name} gifts available right now.</p>}
    <Link className={styles.more} to="/gifts">Browse all gifts <InkArrow /></Link>
  </div>;
}
