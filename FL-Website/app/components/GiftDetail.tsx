import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { giftFromProduct } from '../data/gifts';
import { ArrowIcon, PhotoIcon, PlayIcon } from './icons';
import { GiftFeatureIcon } from './GiftFeatureIcon';
import type { BackendProduct } from '../lib/backend';
import { productDescription } from '../lib/seo';
import { coverSources } from '../lib/cover-sources';
import { ProductReviews } from './ProductReviews';
import { ProductLabel } from './ProductLabel';
import { useStorefrontMesh } from './useStorefrontMesh';
import mesh from './Storefront.module.css';
import styles from './GiftDetail.module.css';

const detailIconPaths = {
  Letter: 'M3 6h18v14H3zM3 7l9 7 9-7',
  Calendar: 'M7 3v4m10-4v4M3 10h18M3 5h18v16H3z',
  Clock: 'M12 8v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  External: 'M14 3h7v7m0-7L10 14M10 3H3v18h18v-7',
};

function DetailIcon({ kind }: { kind: keyof typeof detailIconPaths }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={detailIconPaths[kind]} /></svg>;
}

function DeliveryIcon({ route = false }: { route?: boolean }) {
  return <svg viewBox={route ? '0 0 80 64' : '0 0 80 44'} fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {route && <>
      <path d="M21 12c0 7-8 15-8 15S5 19 5 12a8 8 0 1 1 16 0Z" fill="#a84258" />
      <circle cx="13" cy="12" r="2.5" fill="#fff8ed" stroke="none" />
      <path d="M28 16c34-2 41 13 12 18S8 49 30 49" stroke="#a84258" strokeDasharray="2 4" />
    </>}
    <g transform={route ? 'translate(31 34) scale(.62)' : undefined}>
      <path d="M5 15h15M1 23h15M7 31h9M26 6h28a3 3 0 0 1 3 3v27H26a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3ZM57 16h10l10 11v9H57M61 19v9h15" fill="#fff8ed" />
      <path d="M40 16c-5-7-10 0-5 5l5 6 5-6c5-5 0-12-5-5Z" stroke="#ad4b54" />
      <circle cx="34" cy="36" r="5" fill="#fff8ed" /><circle cx="66" cy="36" r="5" fill="#fff8ed" />
    </g>
  </svg>;
}

export function GiftDetail({ product, error, artifactsEnabled }: { product: BackendProduct; error: string; artifactsEnabled: boolean }) {
  const gift = giftFromProduct(product);
  const artwork = coverSources(product.image_url, product.cover_image, '(max-width: 360px) calc(100vw - 54px), (max-width: 760px) calc(100vw - 66px), min(42vw, 560px)');
  const coverPlaceholder = error ? 'Cover temporarily unavailable' : 'Artwork coming soon';
  const detail = {
    introduction: productDescription(product), personal: product.personalization_description || '',
    steps: (product.detail_steps || []).map(step => [step.title, step.description]),
  };
  const sectionRef = useRef<HTMLElement>(null);
  const [selectedPreview, setSelectedPreview] = useState('artwork');
  const [artworkReady, setArtworkReady] = useState(false);
  const artworkRef = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (artworkRef.current?.complete) setArtworkReady(true);
  }, []);
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const paid = product.kind === 'paid';
  const titleParts = gift.title.split(' ');
  const lastWord = titleParts.pop();
  const descriptionCharacters = Array.from(detail.introduction);
  const hasLongDescription = descriptionCharacters.length > 80;
  const features = (gift.featureBadges || gift.features.map(label => ({ label, icon: label }))).slice(0, 4);
  const hostingMonths = product.hosting_months ?? 6;
  const monthUnit = hostingMonths === 1 ? 'month' : 'months';
  const hostingDuration = paid ? `${hostingMonths} ${monthUnit}` : '24 hours';
  useStorefrontMesh(sectionRef);

  return <article ref={sectionRef} className={styles.page} data-aura-section="hero">
    <div className={`${mesh.mesh} ${styles.mesh}`} data-storefront-mesh aria-hidden="true">
      <div className={`${mesh.meshOrb} ${mesh.meshGold}`} /><div className={`${mesh.meshOrb} ${mesh.meshRose}`} /><div className={`${mesh.meshOrb} ${mesh.meshPeach}`} /><div className={`${mesh.meshOrb} ${mesh.meshGlow}`} />
    </div>
    <div className={styles.inner}>
      <nav className={styles.breadcrumb} aria-label="Breadcrumb"><Link to="/gifts">Gift Store</Link><span aria-hidden="true">/</span><span aria-current="page">{gift.title}</span></nav>
      <div className={styles.hero}>
        <section className={styles.cover} aria-label={`${gift.title} preview`}>
          <div className={styles.artFrame}>
            <div className={styles.coverPanel} id={`${gift.id}-preview-panel`} role="tabpanel" aria-labelledby={`${gift.id}-preview-${selectedPreview}`} tabIndex={0}>
              {selectedPreview === 'artwork' ? (artwork ? <img ref={artworkRef} className={styles.artwork} {...artwork} alt={gift.imageAlt || gift.title} width="736" height="736" fetchPriority="high" onLoad={() => setArtworkReady(true)} onError={() => setArtworkReady(true)} /> : <div className={mesh.artPlaceholder}><PhotoIcon /><span>{coverPlaceholder}</span></div>) : selectedPreview === 'experience' ? <div className={styles.experiencePreview}>
                <span className={styles.experienceIcon}><PlayIcon /></span>
                <h2>A little world<br /><em>made for them.</em></h2>
                <p>{artifactsEnabled ? 'Preview the experience, then share the gift link when it arrives.' : 'Try the experience before you make it yours.'}</p>
                {gift.preview ? <a href={gift.preview} target="_blank" rel="noreferrer">Open live preview <DetailIcon kind="External" /><span className="sr-only"> (opens in a new tab)</span></a> : <p>Live preview coming soon.</p>}
              </div> : selectedPreview === 'message' ? <div className={styles.messagePreview}>
                <DetailIcon kind="Letter" />
                <h2>Made from the things<br /><em>only you could say.</em></h2>
                <p>{detail.personal}</p>
                <small>Add your own words when you personalize this gift.</small>
              </div> : <div className={styles.processPreview}>
                <header className={styles.processHeading}>
                  <DeliveryIcon />
                  <h2>A simple <em>gifting process</em></h2>
                  <p>Ready in just a few easy steps.</p>
                </header>
                <ol className={styles.processSteps}>
                  <li><span className={`${styles.processIllustration} ${styles.processPersonalize}`} aria-hidden="true" /><span>Personalize<br />your gift</span></li>
                  <li><span className={`${styles.processIllustration} ${styles.processHosting}`} aria-hidden="true" /><span>{hostingDuration} of<br />hosting included</span></li>
                  <li><span className={`${styles.processIllustration} ${styles.processContact}`} aria-hidden="true" /><span>Choose a<br />delivery contact</span></li>
                  <li><span className={`${styles.processIllustration} ${styles.processReceive}`} aria-hidden="true" /><span>{paid ? <>Receive your gift<br />link and QR code</> : <>Receive your<br />gift link</>}</span></li>
                </ol>
                <p className={styles.processNote}>
                  {paid
                    ? 'After the successful purchase, the digital gift link and QR code will be delivered via WhatsApp or email.'
                    : 'The digital gift link will be delivered via WhatsApp or email.'}
                </p>
              </div>}
            </div>
            {selectedPreview === 'artwork' && <ProductLabel label={gift.catalogLabel} />}
          </div>
          <div className={styles.previewTabs} role="tablist" aria-label="Gift previews" onKeyDown={event => {
            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
            event.preventDefault();
            const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
            const index = tabs.findIndex(tab => tab.id === `${gift.id}-preview-${selectedPreview}`);
            const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
            tabs[next]?.focus();
            tabs[next]?.click();
          }}>
            <button id={`${gift.id}-preview-artwork`} type="button" role="tab" aria-label="Artwork" aria-selected={selectedPreview === 'artwork'} aria-controls={`${gift.id}-preview-panel`} tabIndex={selectedPreview === 'artwork' ? 0 : -1} onClick={() => setSelectedPreview('artwork')}>
              <span className={styles.artworkThumbnail}>{artwork ? <img src={artwork.src} alt="" width="44" height="54" loading="lazy" /> : <PhotoIcon />}</span>
            </button>
            <button id={`${gift.id}-preview-experience`} type="button" role="tab" aria-label="The experience" aria-selected={selectedPreview === 'experience'} aria-controls={`${gift.id}-preview-panel`} tabIndex={selectedPreview === 'experience' ? 0 : -1} onClick={() => setSelectedPreview('experience')}>
              <span className={styles.playThumbnail}><PlayIcon /></span>
            </button>
            <button id={`${gift.id}-preview-message`} type="button" role="tab" aria-label="Your message" aria-selected={selectedPreview === 'message'} aria-controls={`${gift.id}-preview-panel`} tabIndex={selectedPreview === 'message' ? 0 : -1} onClick={() => setSelectedPreview('message')}>
              <span className={styles.messageThumbnail}><DetailIcon kind="Letter" /></span>
            </button>
            <button id={`${gift.id}-preview-process`} type="button" role="tab" aria-label="Gifting process" aria-selected={selectedPreview === 'process'} aria-controls={`${gift.id}-preview-panel`} tabIndex={selectedPreview === 'process' ? 0 : -1} onClick={() => setSelectedPreview('process')}>
              <span className={styles.processThumbnail}><DeliveryIcon route /></span>
            </button>
          </div>
          <p className={styles.coverCaption}>A little glimpse of their next favourite feeling.</p>
        </section>
        <section className={styles.summary} aria-labelledby="gift-title">
          <h1 id="gift-title">{titleParts.join(' ')} <em>{lastWord}</em></h1>
          <p className={styles.introduction}>
            <span className={!descriptionExpanded && hasLongDescription ? styles.descriptionCollapsed : undefined}>{detail.introduction}</span>
            {hasLongDescription && <> <button type="button" className={styles.readMore} aria-expanded={descriptionExpanded} onClick={() => setDescriptionExpanded(expanded => !expanded)}>{descriptionExpanded ? 'Read less' : 'Read more'}</button></>}
          </p>
          <ul className={styles.features} aria-label="Gift features">{features.map(feature => <li key={feature.label}><GiftFeatureIcon icon={feature.icon} /><span>{feature.label}</span></li>)}</ul>
          {detail.personal.trim() && <p className={styles.introduction}>{detail.personal}</p>}
          <div className={styles.price}><span>{gift.price}</span><small>{paid ? 'One-time gift price' : 'A little gift, on us'}</small></div>
          <ul className={styles.facts}>
            <li><DetailIcon kind="Calendar" />{hostingDuration} of hosting included</li>
            <li><DetailIcon kind="Clock" />{artifactsEnabled ? (paid ? 'Usually ready within 15 minutes of confirmed payment' : 'Subject to the daily free-gift allowance') : 'Gift creation is not available yet'}</li>
          </ul>
          {error ? <button type="button" className={styles.primary} disabled>Personalize this gift <ArrowIcon /></button>
            : <Link className={styles.primary} to={`/personalise/${product.slug}`} prefetch={!artwork || artworkReady ? 'viewport' : 'intent'}>Personalize this gift <ArrowIcon /></Link>}
          <a className={styles.previewButton} href={gift.preview} target="_blank" rel="noreferrer"><PlayIcon /> Open live preview <DetailIcon kind="External" /><span className="sr-only"> (opens in a new tab)</span></a>
          <p className={styles.previewNote}>{artifactsEnabled ? 'Preview the experience, then share the gift link when it arrives.' : 'Try the experience before you make it yours.'}</p>
        </section>
      </div>
      <section className={styles.story} aria-labelledby="gift-story-title">
        <div><h2 id="gift-story-title">A small link.<br /><em>A big feeling.</em></h2><p>Made from the things only you could say.</p></div>
        <ol className={styles.steps}>{detail.steps.map(([title, description], index) => <li key={title}><span className={styles.stepNumber}>0{index + 1}</span><GiftFeatureIcon icon={features[index]?.icon || 'Reveal'} /><div><h3>{title}</h3><p>{description}</p></div></li>)}</ol>
      </section>
      <ProductReviews productId={gift.id} />
      <section className={styles.faq} aria-labelledby="gift-faq-title">
        <h2 id="gift-faq-title">Before you <br />make it <em>yours.</em></h2>
        <div className={styles.questions}>
          <details open>
            <summary>How will I receive my gift?<span aria-hidden="true" /></summary>
            <p>{artifactsEnabled ? <>
              {paid && 'Paid gifts are usually ready within 15 minutes of confirmed payment. '}
              We send the gift link to the delivery contact you choose at checkout. You can share it with your recipient once it arrives.
            </> : 'Gift delivery is currently unavailable.'}</p>
          </details>
          <details>
            <summary>How long does the gift stay available?<span aria-hidden="true" /></summary>
            <p>Your gift stays available for {paid ? `${hostingMonths} calendar ${monthUnit}` : '24 hours'} from the time we release it.</p>
          </details>
          <details>
            <summary>Can I edit my gift after ordering?<span aria-hidden="true" /></summary>
            <p>You can edit your gift while it’s a draft. Your personalization is finalized when you {paid ? 'submit your order for payment' : 'confirm your free gift'}.</p>
          </details>
        </div>
      </section>
    </div>
    <aside className={styles.customInvitation}><p>Some feelings deserve<br className={styles.mobileBreak} /> their own little world.</p><Link to="/custom">Explore custom gifts <ArrowIcon /></Link></aside>
  </article>;
}
