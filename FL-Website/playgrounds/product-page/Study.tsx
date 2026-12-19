import { useState, useRef, type KeyboardEvent } from 'react';
import { Link } from 'react-router';
import { giftFromProduct } from '../../app/data/gifts';
import type { BackendProduct, Catalog } from '../../app/lib/backend';
import { coverSources } from '../../app/lib/cover-sources';
import { productDescription } from '../../app/lib/seo';
import { GiftFeatureIcon } from '../../app/components/GiftFeatureIcon';
import { ProductLabel } from '../../app/components/ProductLabel';
import { ProductReviews } from '../../app/components/ProductReviews';
import { GiftDrawing } from '../../app/components/ReviewArtwork';
import { InkArrow, OccasionIcon } from '../../app/components/StorefrontArtwork';
import { PlayIcon, PhotoIcon } from '../../app/components/icons';
import { PostageStamp } from '../../app/components/PostageStamp';
import styles from './Study.module.css';

export type Design = 'current' | 'a' | 'b';
export type Product = BackendProduct & { reviews: { average: number | null; total: number } };

const detailPaths = {
  calendar: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM3 10h18M7 3v4m10-4v4M7 14h3m4 0h2m-9 3h3',
  time: 'M12 6v6l4 2M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0Z',
  link: 'M10 7 13 4a5 5 0 1 1 7 7l-3 3M7 10l-3 3a5 5 0 0 0 7 7l3-3M8.5 15.5l7-7',
  external: 'M6 18 18 6M6 6h12v12',
  arrow: 'm6 9 6 6 6-6',
};

function DetailIcon({ name }: { name: keyof typeof detailPaths }) {
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={detailPaths[name]} />
  </svg>;
}

function Title({ product }: { product: Product }) {
  const words = product.title.trim().split(/\s+/);
  const last = words.pop();
  return <h1 id="gift-title">{words.join(' ')}{' '}<em>{last}</em></h1>;
}

function Ratings({ reviews }: { reviews: Product['reviews'] }) {
  if (!reviews.total || reviews.average === null) return null;
  return <a className={styles.rating} href="#reviews">
    <span aria-hidden="true">★</span>
    <strong aria-label={reviews.average.toFixed(1) + ' out of 5'}>{reviews.average.toFixed(1)}</strong>
    <span>{reviews.total} {reviews.total === 1 ? 'review' : 'reviews'}</span>
  </a>;
}

function PreviewLink({ url }: { url: string }) {
  if (!url) return <span className={styles.noPreview}>Live preview coming soon</span>;
  return <a href={url} className={styles.demo} target="_blank" rel="noreferrer">
    <span className={styles.play}><PlayIcon /></span>
    <span>Open live preview</span>
    <DetailIcon name="external" />
    <span className="sr-only"> (opens in a new tab)</span>
  </a>;
}

function Artwork({ product }: { product: Product }) {
  const [failed, setFailed] = useState(false);
  const image = coverSources(product.image_url, product.cover_image, '(max-width: 760px) 90vw, min(40vw, 540px)');
  return <div className={styles.art}>
    {image && !failed
      ? <img {...image} alt={product.image_alt || product.title} width="960" height="960" fetchPriority="high" onError={() => setFailed(true)} />
      : <span className={styles.empty}><PhotoIcon />{failed ? 'Cover temporarily unavailable' : 'Artwork coming soon'}</span>}
    {product.catalog_label !== 'Free' && <ProductLabel label={product.catalog_label} />}
  </div>;
}

type Delivery = { duration: string; channel: string; paid: boolean; ready: string; enabled: boolean };

function deliveryFor(product: BackendProduct, capabilities: Catalog['capabilities']): Delivery {
  const paid = product.kind === 'paid';
  const months = product.hosting_months ?? 6;
  const duration = paid ? months + (months === 1 ? ' month' : ' months') : '24 hours';
  const { email, whatsapp } = capabilities.delivery_channels ?? {};
  const channel = [whatsapp && 'WhatsApp', email && 'email'].filter(Boolean).join(' or ');
  const enabled = capabilities.artifacts_enabled && Boolean(channel);
  const ready = paid ? 'Usually ready within 15 minutes of confirmed payment' : 'Sign in to confirm. A daily free-gift limit applies.';
  return { paid, duration, channel, enabled, ready };
}

function DeliverySteps({ info }: { info: Delivery }) {
  const items = [
    'Personalize your gift',
    'Choose ' + info.channel + ' for delivery',
    info.paid ? 'Get your link and QR code after payment' : 'Get your link after confirmation',
    'Share your link. It stays active for ' + info.duration + '.',
  ];
  return <ol className={styles.steps}>
    {items.map(item => <li key={item}><span aria-hidden="true" />{item}</li>)}
  </ol>;
}

const coverTabs = [
  { key: 'artwork', name: 'Cover', icon: 'all' },
  { key: 'personal', name: 'What you add', icon: 'custom' },
  { key: 'delivery', name: 'Delivery', icon: 'sorry' },
] as const;

function Gallery({ product, info }: { product: Product; info: Delivery }) {
  const [selected, setSelected] = useState(0);
  const tabs = useRef<HTMLDivElement>(null);
  const options = coverTabs.filter(tab => tab.key !== 'personal' || product.personalization_description?.trim());
  const active = options[selected] || options[0];
  function move(event: KeyboardEvent) {
    const last = options.length - 1;
    const destinations: Record<string, number> = {
      ArrowLeft: (selected + last) % options.length,
      ArrowRight: (selected + 1) % options.length,
      Home: 0, End: last,
    };
    const next = destinations[event.key];
    if (next === undefined) return;
    event.preventDefault();
    tabs.current?.querySelectorAll('button')[next].focus();
    setSelected(next);
  }

  return <>
    <div className={styles.tabs} ref={tabs} role="tablist" aria-label="Gift previews" onKeyDown={move}>
      {options.map((tab, index) => <button type="button" key={tab.key} id={tab.key + '-tab'} role="tab"
        aria-controls="gift-panel" aria-selected={active === tab} tabIndex={active === tab ? 0 : -1}
        onClick={() => setSelected(index)}>
        <OccasionIcon name={tab.icon} />{tab.name}
      </button>)}
    </div>
    <div className={styles.frame}>
      <div className={styles.panel} role="tabpanel" id="gift-panel" aria-labelledby={active.key + '-tab'} tabIndex={0}>
        <div hidden={active.key !== 'artwork'}><Artwork product={product} /></div>
        {active.key === 'personal' && <div className={styles.note}>
          <GiftDrawing slug={product.slug} />
          <h2>What you can <em>add</em></h2>
          <p>{product.personalization_description}</p>
        </div>}
        {active.key === 'delivery' && <div className={styles.delivery}>
          <h2>How it <em>arrives</em></h2>
          {info.enabled ? <DeliverySteps info={info} /> : <p>Gift delivery is temporarily unavailable.</p>}
        </div>}
      </div>
    </div>
  </>;
}

function Description({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  // Short catalogue descriptions fit comfortably on desktop. On phones the opening
  // sentence is a natural stopping point, without truncating mid-word.
  const opener = text.match(/^.{20,100}?[.!?](?=\s)/u)?.[0];
  if (!opener || text.length < 130) return <p className={styles.description}>{text}</p>;
  return <p className={styles.description}>
    {opener}<span id="description-tail" className={expanded ? undefined : styles.rest}>{text.slice(opener.length)}</span>{' '}
    <button type="button" aria-expanded={expanded} aria-controls="description-tail" onClick={() => setExpanded(!expanded)}>
      {expanded ? 'Read less' : 'Read more'}
    </button>
  </p>;
}

function InfoRows({ product, info }: { product: Product; info: Delivery }) {
  return <div className={styles.rows}>
    {product.personalization_description?.trim() && <details>
      <summary><OccasionIcon name="custom" />What you can add<DetailIcon name="arrow" /></summary>
      <p>{product.personalization_description}</p>
    </details>}
    {info.enabled && <details>
      <summary><OccasionIcon name="sorry" />How delivery works<DetailIcon name="arrow" /></summary>
      <DeliverySteps info={info} />
    </details>}
  </div>;
}

function Questions({ info }: { info: Delivery }) {
  return <section className={styles.faq} aria-labelledby="gift-faq-title">
    <h2 id="gift-faq-title">Before you<br /> make it <em>yours.</em></h2>
    <div className={styles.questions}>
      <details open>
        <summary>How will I receive my gift?<span aria-hidden="true" /></summary>
        <p>{info.enabled ? <>
          {info.paid ? 'We’ll send your gift link and QR code' : 'We’ll send your gift link'} by {info.channel} using the contact you choose at checkout.
          {' '}You can then share the gift with your recipient whenever you’re ready.
        </> : 'Gift delivery is currently unavailable.'}</p>
      </details>
      <details>
        <summary>How long does the gift stay available?<span aria-hidden="true" /></summary>
        <p>Your gift stays available for {info.duration} from the time we release it.</p>
      </details>
      <details>
        <summary>Can I edit my gift after ordering?<span aria-hidden="true" /></summary>
        <p>You can edit your gift while it’s a draft. Your personalization is finalized when you {info.paid ? 'submit your order for payment' : 'confirm your free gift'}.</p>
      </details>
    </div>
  </section>;
}

export function Study({ product, design, capabilities }: { product: Product; design: 'a' | 'b'; capabilities: Catalog['capabilities'] }) {
  const gift = giftFromProduct(product);
  const info = deliveryFor(product, capabilities);
  const gallery = design === 'a';
  const features = (gift.featureBadges ?? gift.features.map(label => ({ label, icon: label }))).slice(0, 4);
  const actions = <div className={styles.actions}>
    <Link className={styles.primary} to={'/personalise/' + product.slug}>Personalize this gift <InkArrow /></Link>
    {!gallery && <PreviewLink url={gift.preview} />}
  </div>;
  return <article className={styles.page} data-paper-page data-design={design}>
    <div className={styles.inner}>
      <nav className={styles.breadcrumb} aria-label="Breadcrumb">
        <Link to="/gifts"><InkArrow />Gift Store</Link><span aria-hidden="true">/</span><span aria-current="page">{gift.title}</span>
      </nav>
      <div className={styles.hero}>
        <section aria-label={gift.title + ' preview'} className={styles.cover}>
          {gallery ? <Gallery product={product} info={info} /> : <div className={styles.frame}><Artwork product={product} /></div>}
          {gallery && <PreviewLink url={gift.preview} />}
        </section>
        <section className={styles.summary} aria-labelledby="gift-title">
          <div className={styles.identity}>
            <Title product={product} />
            <Ratings reviews={product.reviews} />
          </div>
          {!gallery && actions}
          <Description text={productDescription(product)} />
          {!!features.length && <ul className={styles.features} aria-label="Gift features">
            {features.map(feature => <li key={feature.label}><GiftFeatureIcon icon={feature.icon} />{feature.label}</li>)}
          </ul>}
          <div className={styles.price}><strong>{gift.price}</strong>{info.paid && <span>One-time payment</span>}</div>
          <ul className={styles.facts}>
            <li><DetailIcon name="calendar" />{info.duration} of hosting included</li>
            <li><DetailIcon name="time" />{info.enabled ? info.ready : 'Gift delivery is temporarily unavailable.'}</li>
            {info.enabled && <li><DetailIcon name="link" />{info.paid ? 'Gift link and QR code' : 'Gift link'} via {info.channel}</li>}
          </ul>
          {gallery && actions}
          {!gallery && <InfoRows product={product} info={info} />}
        </section>
      </div>
      <div id="reviews" tabIndex={-1} className={styles.reviews}>
        <ProductReviews productId={gift.id} />
      </div>
      <Questions info={info} />
      <aside className={styles.custom}>
        <PostageStamp portrait />
        <p>Some feelings deserve their own <em>little world.</em></p>
        <Link to="/custom">Explore custom gifts <InkArrow /></Link>
      </aside>
    </div>
  </article>;
}
