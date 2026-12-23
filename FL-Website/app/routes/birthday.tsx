import { Link } from 'react-router';
import { OccasionCard, occasionLinks, occasionMeta } from '../components/OccasionCard';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { InkArrow, OccasionIcon } from '../components/StorefrontArtwork';
import { birthdayPath as path, birthdayProducts } from '../data/occasion-collections';
import type { BackendProduct, Catalog } from '../lib/backend';
import { deliveryFor } from '../lib/gift-delivery-info';
import { useCatalog } from '../lib/useCatalog';
import type { Route } from './+types/birthday';
import styles from '../components/Occasion.module.css';

const guide = new Map([
  ['birthday-picnic', {
    photos: 'Photos optional',
    story: 'They untie a ribbon and find your letter on a picnic blanket. Add a voice message or up to eight photos.',
  }],
  ['birthday-airmail', {
    photos: '1–8 captioned photos',
    story: 'They pop balloons and scratch a ticket. You’ll need their age, short notes and three birthday plans.',
  }],
  ['make-some-wishes', {
    photos: '3–5 photos',
    story: 'They blow out the candles, look through your photos and read your letter before the fireworks.',
  }],
  ['birthday-book', {
    photos: '8 photos',
    story: 'They turn the pages and open six notes you’ve written. Add captions and a letter. Keep the music or add your own.',
  }],
]);

const positions = new Map([...guide.keys()].map((key, index) => [key, index]));

function birthdayGifts(catalog?: Catalog | null) {
  // Compare by preparation effort. A new birthday listing still gets a card.
  const rank = (item: BackendProduct) => positions.get(item.template_key) ?? positions.size;
  return birthdayProducts(catalog?.products ?? []).sort((a, b) => rank(a) - rank(b));
}

export const meta: Route.MetaFunction = ({ matches }) => {
  const root = matches.find(match => match?.id === 'root')?.data as { catalog?: Catalog } | undefined;
  const products = birthdayGifts(root?.catalog);
  return occasionMeta({
    path, title: 'Personalised Digital Birthday Gifts to Send by Link | Forever Link',
    description: 'Compare digital birthday gifts, from a surprise picnic to a photo book. Preview each gift, add your own words and share a birthday link on WhatsApp.',
    image: '/assets/store/social/birthday-book.png',
    imageAlt: 'Three candles glow on a cherry cake in a book beneath the stars',
    name: 'Birthday gifts', listName: 'Digital birthday gifts', products,
  });
};

export const links = occasionLinks;

function Garland() {
  return <svg className={styles.garland} viewBox="0 0 360 154" fill="none" aria-hidden="true">
    <g stroke="#795043" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M-8 2Q165 132 347-12" />
      <path fill="#dc7477" d="M12 16l39 21-41 39Z" />
      <path stroke="#ffe2bd" strokeWidth="3" d="M18 30l19 10M17 43l10 5" />
      <path fill="#eeb756" d="M71 45l45 12-36 47Z" />
      <path fill="#85aa98" d="M138 61l47 1-22 54Z" />
      <path stroke="#ffeecc" strokeWidth="5" strokeDasharray=".1 13" d="M150 72h26M155 84h14M162 96h1" />
      <path fill="#e693a1" d="M207 59l43-11-6 58Z" />
      <path stroke="#fff2dc" strokeWidth="3" d="M219 66l23-6m-15 16 14-4" />
      <path fill="#90a8c1" d="M272 39l39-21 4 60Z" />
    </g>
    <path fill="#c66c42" d="m47 88 5 11 11 5-11 4-4 12-5-12-11-4 11-5Zm232-20 3 7 8 3-7 3-3 8-4-8-7-3 7-3Z" />
    <path stroke="#b15461" strokeWidth="4" d="m113 110 6 11m155-9-7 11M338 39l6-10" />
    <path stroke="#7b9674" strokeWidth="5" d="m62 139 10-4m136-28-4 11m121-22 9 4" />
  </svg>;
}

function Questions({ gifts, capabilities }: { gifts: BackendProduct[]; capabilities: Catalog['capabilities'] }) {
  const picnic = gifts.find(item => item.template_key === 'birthday-picnic');
  const offers = gifts.map(item => deliveryFor(item, capabilities));
  const [first] = offers;
  const duration = offers.every(offer => offer.period === first.period) ? first.period : null;
  return <section className={styles.questions} aria-labelledby="birthday-faq">
    <h2 id="birthday-faq">Before you <em>send it</em></h2>
    <div>
      {picnic && <details>
        <summary>Can I make a gift without photos?</summary>
        <p>Yes. For <Link to={'/gifts/' + picnic.slug}>{picnic.title}</Link>, you only need both names, the age they’re turning and a letter. You can also record a voice message.</p>
      </details>}
      <details>
        <summary>How do I send the birthday surprise?</summary>
        <p>{offers.every(offer => offer.paid && offer.enabled)
          ? <>We send you the link and QR code by {first.channel}, usually within 15 minutes of confirmed payment. Forward the link when you want them to open it.</>
          : 'Check the gift page for delivery options and availability. Once you receive the link, forward it to the birthday person.'}</p>
      </details>
      <details>
        <summary>How long does the link work?</summary>
        <p>{duration ? `The link stays active for ${duration} from the day we release your gift.` : 'Each gift page lists how long the link stays active after release.'}</p>
      </details>
    </div>
  </section>;
}

export default function Birthday() {
  const { catalog, loading, error } = useCatalog();
  const gifts = birthdayGifts(catalog);
  return <div className={styles.page} data-paper-page>
    <header className={styles.heading}>
      <Garland /><Garland />
      <OccasionIcon name="birthday" />
      <h1>Digital <em>birthday</em> gifts</h1>
      <p>{gifts.length > 1 ? `Compare ${gifts.length} gifts, preview a favourite and send it by link.` : 'Make a birthday surprise and send it by link.'}</p>
    </header>
    {error && <p className={styles.notice} role="status">We couldn’t refresh prices and availability. <a href={path}>Try again</a></p>}
    {loading ? <LoadingSkeleton variant="cards" count={4} label="Loading birthday gifts…" /> : gifts.length && catalog ? <>
      <section aria-label="Compare birthday gifts" className={styles.grid}>
        {gifts.map((product, index) => <OccasionCard product={product} key={product.id} first={index === 0}
          icon="birthday" notes={product.template_version === 2 ? guide.get(product.template_key) : undefined} />)}
      </section>
      <Questions gifts={gifts} capabilities={catalog.capabilities} />
    </> : !error && <p className={styles.notice}>There are no birthday gifts available right now.</p>}
    <Link className={styles.more} to="/gifts">Browse all gifts <InkArrow /></Link>
  </div>;
}
