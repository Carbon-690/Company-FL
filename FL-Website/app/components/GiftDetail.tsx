import { useEffect, useRef, useState } from 'react';
import { Link, useLinkClickHandler, useLocation } from 'react-router';
import { storeTicket } from '../data/store-tickets';
import type { BackendProduct, Catalog } from '../lib/backend';
import { coverSources } from '../lib/cover-sources';
import { productDescription } from '../lib/seo';
import { GiftFeatureIcon } from './GiftFeatureIcon';
import { ProductLabel } from './ProductLabel';
import { ProductReviews, type ReviewSummary } from './ProductReviews';
import { StorePreview } from './StorePreview';
import { InkArrow, OccasionIcon } from './StorefrontArtwork';
import { PlayIcon, PhotoIcon } from './icons';
import { PostageStamp } from './PostageStamp';
import styles from './GiftDetail.module.css';

const detailPaths = {
  calendar: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM3 10h18M7 3v4m10-4v4M7 14h3m4 0h2m-9 3h3',
  time: 'M12 6v6l4 2M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0Z',
  link: 'M10 7 13 4a5 5 0 1 1 7 7l-3 3M7 10l-3 3a5 5 0 0 0 7 7l3-3M8.5 15.5l7-7',
  arrow: 'm6 9 6 6 6-6',
};

function DetailIcon({ name }: { name: keyof typeof detailPaths }) {
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={detailPaths[name]} />
  </svg>;
}

function PreviewLink({ gift }: { gift: ReturnType<typeof storeTicket> }) {
  const { search, hash, state } = useLocation();
  // Keep the demo URL usable before hydration. The dialog closes by going Back.
  const openPreview = useLinkClickHandler({ search, hash: '#gift-preview' }, {
    state: { storePreview: gift.id }, preventScrollReset: true, replace: false,
  });
  if (!/^https:\/\//i.test(gift.preview)) return <span className={styles.noPreview}>Live preview coming soon</span>;
  return <>
    <a href={gift.directPreview} className={styles.demo} rel="noreferrer" aria-haspopup="dialog" onClick={openPreview}>
      <span className={styles.play}><PlayIcon /></span>
      <span>Open live preview</span>
    </a>
    {hash === '#gift-preview' && state?.storePreview === gift.id && <StorePreview gift={gift} />}
  </>;
}

function deliveryFor(product: BackendProduct, capabilities: Catalog['capabilities']) {
  const paid = product.kind === 'paid';
  const months = product.hosting_months ?? 6;
  const unit = months === 1 ? 'month' : 'months';
  const duration = paid ? `${months} ${unit}` : '24 hours';
  const period = paid ? `${months} calendar ${unit}` : duration;
  const email = capabilities.delivery_channels?.email;
  const whatsapp = paid && capabilities.delivery_channels?.whatsapp;
  const channel = [whatsapp && 'WhatsApp', email && 'email'].filter(Boolean).join(' or ');
  const contact = whatsapp && email ? 'Choose WhatsApp or email for delivery'
    : whatsapp ? 'Enter your WhatsApp number' : 'Enter your email address';
  const enabled = capabilities.artifacts_enabled === true && Boolean(channel);
  const ready = paid ? 'Usually ready within 15 minutes of confirmed payment' : 'Sign in to confirm. A daily free-gift limit applies.';
  return { paid, duration, period, channel, contact, enabled, ready };
}

type Delivery = ReturnType<typeof deliveryFor>;

function DeliverySteps({ info }: { info: Delivery }) {
  const items = [
    'Personalise your gift',
    info.contact,
    info.paid ? 'Get your link and QR code after payment' : 'Get your link after confirmation',
    'Share your link. It stays active for ' + info.duration + '.',
  ];
  return <ol className={styles.deliverySteps}>
    {items.map(item => <li key={item}><span aria-hidden="true" />{item}</li>)}
  </ol>;
}

const descriptionLimit = 100;

function Description({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const characters = Array.from(text);
  if (characters.length <= descriptionLimit) return <p className={styles.description}>{text}</p>;

  // Leave room for the ellipsis and keep whole words when possible.
  const prefix = characters.slice(0, descriptionLimit - 1).join('');
  const opener = /\s/.test(characters[descriptionLimit - 1])
    ? prefix.trimEnd()
    : prefix.replace(/\s+\S*$/, '') || prefix;
  return <p className={styles.description}>
    <span className={expanded ? undefined : styles.short}>{opener}</span><span id="description-tail" className={expanded ? undefined : styles.rest}>{text.slice(opener.length)}</span>{' '}
    <button type="button" aria-expanded={expanded} aria-controls="description-tail" onClick={() => setExpanded(!expanded)}>
      {expanded ? 'Read less' : 'Read more'}
    </button>
  </p>;
}

function InfoRows({ product, info }: { product: BackendProduct; info: Delivery }) {
  const personal = product.personalization_description?.trim();
  if (!personal && !info.enabled) return null;
  return <div className={styles.rows}>
    {personal && <details>
      <summary><OccasionIcon name="custom" />What you can add<DetailIcon name="arrow" /></summary>
      <p>{personal}</p>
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
          {info.paid ? 'We’ll send your gift link and QR code' : 'We’ll send your gift link'} by {info.channel} to the {info.paid ? 'contact you choose' : 'address you enter'} at checkout.
          {' '}You can then share the gift link with your recipient whenever you’re ready.
        </> : 'Gift delivery is currently unavailable.'}</p>
      </details>
      <details>
        <summary>How long does the gift stay available?<span aria-hidden="true" /></summary>
        <p>Your gift stays available for {info.period} from the time we release it.</p>
      </details>
      <details>
        <summary>Can I edit my gift after ordering?<span aria-hidden="true" /></summary>
        <p>You can edit your gift while it’s a draft. Your personalisation is finalised when you {info.paid ? 'submit your order for payment' : 'confirm your free gift'}.</p>
      </details>
    </div>
  </section>;
}

type GiftDetailProps = {
  product: BackendProduct;
  error: string;
  capabilities: Catalog['capabilities'];
};

export function GiftDetail({ product, error, capabilities }: GiftDetailProps) {
  const gift = storeTicket(product);
  const info = deliveryFor(product, capabilities);
  const features = gift.featureBadges?.slice(0, 4) ?? [];
  const words = gift.title.trim().split(/\s+/);
  const last = words.pop();
  const [reviews, setReviews] = useState<ReviewSummary | null>(null);
  const artwork = coverSources(gift.image, gift.cover, '(max-width: 600px) 89vw, (max-width: 760px) 504px, min(41vw, 538px)');
  const imageRef = useRef<HTMLImageElement>(null);
  const [cover, setCover] = useState<{ src: string; failed: boolean }>();
  const ready = !artwork || cover?.src === artwork.src;
  const failed = artwork && ready && cover?.failed;

  // A prerendered cover can finish loading before React attaches the image handlers.
  const src = artwork?.src;
  useEffect(() => {
    const image = imageRef.current;
    if (image?.complete && src) setCover({ src, failed: image.naturalWidth === 0 });
  }, [src]);

  return <article className={styles.page} data-paper-page>
    <div className={styles.inner}>
      <nav className={styles.breadcrumb} aria-label="Breadcrumb">
        <Link to="/gifts"><InkArrow />Gift Store</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{gift.title}</span>
      </nav>
      <div className={styles.hero}>
        <section aria-label={gift.title + ' preview'} className={styles.cover}>
          <div className={styles.art}>
            {artwork && !failed ? (
              <img {...artwork} ref={imageRef} alt={product.image_alt || gift.cover?.alt || gift.title}
                width="960" height="960" fetchPriority="high"
                onLoad={() => setCover({ src: artwork.src, failed: false })}
                onError={() => setCover({ src: artwork.src, failed: true })} />
            ) : (
              <span className={styles.empty}><PhotoIcon />{failed || error ? 'Cover temporarily unavailable' : 'Artwork coming soon'}</span>
            )}
            {!(gift.catalogLabel === 'Free' && gift.price === 'Free') && <ProductLabel label={gift.catalogLabel} />}
          </div>
        </section>
        <section className={styles.summary} aria-labelledby="gift-title">
          <div className={styles.identity}>
            <h1 id="gift-title">{words.length > 0 && words.join(' ') + ' '}<em>{last}</em></h1>
            {reviews && reviews.average != null && <a className={styles.rating} href="#reviews">
              <span aria-hidden="true">★</span>
              <strong>{reviews.average.toFixed(1)}<span className="sr-only"> out of 5</span></strong>
              <span>{reviews.total} {reviews.total === 1 ? 'review' : 'reviews'}</span>
            </a>}
          </div>
          <div className={styles.price}>
            <strong>{gift.price}</strong>
            {info.paid && <span>One-time payment</span>}
          </div>
          <div className={styles.actions}>
            {error ? <button type="button" className={styles.primary} disabled>Personalise this gift <InkArrow /></button>
              : <Link className={styles.primary} aria-describedby={gift.photoRequirement ? 'gift-requirement' : undefined} to={`/personalise/${product.slug}`} prefetch={ready ? 'viewport' : 'intent'}>Personalise this gift <InkArrow /></Link>}
            <PreviewLink gift={gift} />
            {gift.photoRequirement && <p className={styles.requirement} id="gift-requirement">{product.template_key === 'melody-secret' ? <OccasionIcon name="custom" /> : <PhotoIcon />}{gift.photoRequirement}</p>}
          </div>
          {error && <p className={styles.error} role="status">We couldn’t refresh this gift. Reload the page to try again.</p>}
          <Description text={productDescription(product)} />
          {features.length > 0 && <ul className={styles.features} data-evening={gift.photoRequirement ? true : undefined} aria-label="Gift features">
            {features.map(feature => <li key={feature.label}><GiftFeatureIcon icon={feature.icon} />{feature.label}</li>)}
          </ul>}
          <ul className={styles.facts}>
            <li><DetailIcon name="calendar" />{info.duration} of hosting included</li>
            <li><DetailIcon name="time" />{info.enabled ? info.ready : 'Gift delivery is temporarily unavailable.'}</li>
            {info.enabled && <li><DetailIcon name="link" />{info.paid ? 'Gift link and QR code' : 'Gift link'} via {info.channel}</li>}
          </ul>
          <InfoRows product={product} info={info} />
        </section>
      </div>
      <div id="reviews" tabIndex={-1}>
        <ProductReviews productId={gift.id} onSummary={setReviews} />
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
