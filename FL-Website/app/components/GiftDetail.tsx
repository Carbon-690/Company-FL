import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { giftFromProduct, type Gift } from '../data/gifts';
import { giftDetails } from '../data/gift-details';
import { ArrowIcon, HeartIcon, PhotoIcon, PlayIcon } from './icons';
import { formatMoney } from '../lib/backend';
import { productDescription } from '../lib/seo';
import { useCatalog } from '../lib/useCatalog';
import { ProductReviews } from './ProductReviews';
import { ProductLabel } from './ProductLabel';
import { LoadingIndicator, LoadingSkeleton } from './LoadingSkeleton';
import { useStorefrontMesh } from './useStorefrontMesh';
import mesh from './Storefront.module.css';
import styles from './GiftDetail.module.css';

function DetailIcon({ kind }: { kind: string }) {
  if (kind === 'Love') return <HeartIcon />;
  if (kind === 'Photos') return <PhotoIcon />;
  const paths: Record<string, string> = {
    Music: 'M9 18V5l10-2v13M9 8l10-2M9 18c0 3-5 3-5 1s5-3 5-1Zm10-2c0 3-5 3-5 1s5-3 5-1Z',
    Words: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h4',
    Letter: 'M3 6h18v14H3zM3 7l9 7 9-7',
    Timeline: 'M12 3v18M7 7h10M7 17h10M8 7c0 3 8 4 8 5s-8 2-8 5',
    Interactive: 'M8 12V5a2 2 0 0 1 4 0v7-2a2 2 0 0 1 4 0v2-1a2 2 0 0 1 4 0v4c0 4-2 6-6 6h-2c-3 0-4-2-6-5L4 13c-1-2 1-3 2-2l2 2',
    Playful: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM8 10h.01M16 10h.01M8 14c2 3 6 3 8 0',
    Reveal: 'm12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5L12 2Z',
    Calendar: 'M7 3v4m10-4v4M3 10h18M3 5h18v16H3z',
    Clock: 'M12 8v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
    External: 'M14 3h7v7m0-7L10 14M10 3H3v18h18v-7',
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[kind] || paths.Reveal} /></svg>;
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

export function GiftDetail({ gift: initialGift }: { gift: Gift }) {
  const { catalog, loading, error } = useCatalog();
  const product = catalog?.products.find(item => item.id === initialGift.id);
  const gift = product ? giftFromProduct(product) : initialGift;
  const coverImage = product?.image_url || '';
  const coverPlaceholder = error ? 'Cover temporarily unavailable' : 'Artwork coming soon';
  // Keyed by the route wrapper so drafts reset between gifts.
  const fallback = giftDetails[gift.id];
  const detail = product ? {
    introduction: productDescription(product), personal: product.personalization_description || '',
    steps: (product.detail_steps || []).map(step => [step.title, step.description]),
  } : fallback || { introduction: gift.description, personal: '', steps: [] };
  const sectionRef = useRef<HTMLElement>(null);
  const [selectedPreview, setSelectedPreview] = useState('artwork');
  const navigate = useNavigate();
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const paid = product ? product.price_minor !== 0 : gift.price !== 'Free';
  const titleParts = gift.title.split(' ');
  const lastWord = titleParts.pop();
  const descriptionCharacters = Array.from(detail.introduction);
  const hasLongDescription = descriptionCharacters.length > 80;
  const features = (gift.featureBadges || gift.features.map(label => ({ label, icon: label }))).slice(0, 4);
  const hostingMonths = product?.hosting_months ?? 6;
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
            <div className={styles.coverPanel} id={`${gift.id}-preview-panel`} role="tabpanel" aria-labelledby={`${gift.id}-preview-${selectedPreview}`} aria-busy={selectedPreview === 'artwork' && loading} tabIndex={0}>
              {selectedPreview === 'artwork' ? (coverImage ? <img className={styles.artwork} src={coverImage} alt={gift.imageAlt || gift.title} width="736" height="736" fetchPriority="high" /> : loading ? <LoadingSkeleton variant="section" label="Loading cover…" /> : <div className={mesh.artPlaceholder}><PhotoIcon /><span>{coverPlaceholder}</span></div>) : selectedPreview === 'experience' ? <div className={styles.experiencePreview}>
                <span className={styles.experienceIcon}><PlayIcon /></span>
                <h2>A little world<br /><em>made for them.</em></h2>
                <p>Try the experience before you make it yours.</p>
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
                  <li><span className={`${styles.processIllustration} ${styles.processHosting}`} aria-hidden="true" /><span>{paid ? `${hostingMonths} months of` : '24 hours of'}<br />hosting included</span></li>
                  <li><span className={`${styles.processIllustration} ${styles.processContact}`} aria-hidden="true" /><span>Choose a<br />delivery contact</span></li>
                  <li><span className={`${styles.processIllustration} ${styles.processReceive}`} aria-hidden="true" /><span>Receive your<br />gift link</span></li>
                </ol>
                <p className={styles.processNote}>{paid ? 'After review and checkout, ' : 'After final review, '}we prepare and send your link. Follow delivery in your account.</p>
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
              <span className={styles.artworkThumbnail}>{coverImage ? <img src={gift.cover?.thumbnail?.url || coverImage} alt="" width="44" height="54" loading="lazy" /> : <PhotoIcon />}</span>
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
          <ul className={styles.features} aria-label="Gift features">{features.map(feature => <li key={feature.label}><DetailIcon kind={feature.icon} /><span>{feature.label}</span></li>)}</ul>
          <div className={styles.price}><span>{product?.kind === 'paid' ? formatMoney(product.price_minor, product.currency) : gift.price}</span><small>{paid ? 'One-time gift price' : 'A little gift, on us'}</small></div>
          <ul className={styles.facts}>
            <li><DetailIcon kind="Calendar" />{paid ? `${hostingMonths} months of hosting included` : '24 hours of hosting included'}</li>
            <li><DetailIcon kind="Clock" />{catalog?.capabilities.artifacts_enabled ? (paid ? 'Preparation begins after payment' : 'Subject to the daily free-gift allowance') : 'Gift creation is not available yet'}</li>
          </ul>
          <button type="button" className={styles.primary} disabled={!product || loading || Boolean(error)} onClick={() => navigate(`/personalise/${product!.slug}`)}>{loading ? <LoadingIndicator>Loading gift…</LoadingIndicator> : !product ? 'Currently unavailable' : 'Personalize this gift'} <ArrowIcon /></button>
          <a className={styles.previewButton} href={gift.preview} target="_blank" rel="noreferrer"><PlayIcon /> Open live preview <DetailIcon kind="External" /><span className="sr-only"> (opens in a new tab)</span></a>
          <p className={styles.previewNote}>Try the experience before you make it yours.</p>
        </section>
      </div>
      <section className={styles.story} aria-labelledby="gift-story-title">
        <div><h2 id="gift-story-title">A small link.<br /><em>A big feeling.</em></h2><p>Made from the things only you could say.</p></div>
        <ol className={styles.steps}>{detail.steps.map(([title, description], index) => <li key={title}><span className={styles.stepNumber}>0{index + 1}</span><DetailIcon kind={features[index]?.icon || 'Reveal'} /><div><h3>{title}</h3><p>{description}</p></div></li>)}</ol>
      </section>
      <ProductReviews productId={gift.id} />
      <section className={styles.faq} aria-labelledby="gift-faq-title">
        <h2 id="gift-faq-title">Before you <br />make it <em>yours.</em></h2>
        <div className={styles.questions}>
          <details open><summary>What can I personalize?<span aria-hidden="true" /></summary><p>{detail.personal}</p></details>
          <details><summary>How will I receive my gift?<span aria-hidden="true" /></summary><p>Gift creation and delivery are not available yet. When those services launch, your released gift link will be available in your account, with delivery through your selected supported channel. You will share the surprise with your recipient.</p></details>
          <details><summary>How long does the gift stay available?<span aria-hidden="true" /></summary><p>{paid ? `Paid gifts include ${hostingMonths} calendar months of hosting, starting when the completed gift is released. Sharing or opening the gift later does not restart the hosting period.` : 'Free gifts include exactly 24 hours of hosting, starting when the completed gift is released. Free gifts cannot be extended.'}</p></details>
          <details><summary>Can I change my message later?<span aria-hidden="true" /></summary><p>You can revise your words before final review. Standard gift content is locked after final review and checkout, so take a moment to make sure everything feels right.</p></details>
        </div>
      </section>
    </div>
    <aside className={styles.customInvitation}><p>Some feelings deserve<br className={styles.mobileBreak} /> their own little world.</p><Link to="/custom">Explore custom gifts <ArrowIcon /></Link></aside>
  </article>;
}
