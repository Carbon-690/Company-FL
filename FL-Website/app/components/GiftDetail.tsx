import { useRef, useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router';
import { giftFromProduct, type Gift } from '../data/gifts';
import { giftDetails } from '../data/gift-details';
import { ArrowIcon, HeartIcon, PhotoIcon, PlayIcon } from './icons';
import { GiftPersonalizer } from './GiftPersonalizer';
import { formatMoney } from '../lib/backend';
import { useCatalog } from '../lib/useCatalog';
import { ProductReviews } from './ProductReviews';
import { useStorefrontMesh } from './useStorefrontMesh';
import mesh from './Storefront.module.css';
import styles from './GiftDetail.module.css';

const views = ['Artwork', 'The experience', 'Your message'];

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

export function GiftDetail({ gift: initialGift }: { gift: Gift }) {
  const { catalog, loading, error } = useCatalog();
  const product = catalog?.products.find(item => item.id === initialGift.id);
  const gift = product ? giftFromProduct(product) : initialGift;
  // Keyed by the route wrapper so drafts and gallery state reset between gifts.
  const fallback = giftDetails[gift.id];
  const detail = product ? {
    tagline: product.head_description || '', introduction: product.sub_description || '', personal: product.personalization_description || '',
    steps: (product.detail_steps || []).map(step => [step.title, step.description]),
  } : fallback;
  const sectionRef = useRef<HTMLElement>(null);
  const [view, setView] = useState(0);
  const [saved, setSaved] = useState(false);
  const [personalizing, setPersonalizing] = useState(false);
  const paid = product ? product.price_minor !== 0 : gift.price !== 'Free';
  const titleParts = gift.title.split(' ');
  const lastWord = titleParts.pop();
  const artwork = product?.image_url || (fallback ? `/assets/store/playground/${fallback.artwork}` : gift.image);
  const features = (gift.featureBadges || gift.features.map(label => ({ label, icon: label }))).slice(0, 4);
  const hostingMonths = product?.hosting_months ?? 6;
  useStorefrontMesh(sectionRef);

  function moveTab(event: KeyboardEvent<HTMLDivElement>) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? 2 : (view + (event.key === 'ArrowRight' ? 1 : -1) + 3) % 3;
    setView(next);
    event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
  }

  return <article ref={sectionRef} className={styles.page} data-aura-section="hero">
    <div className={`${mesh.mesh} ${styles.mesh}`} data-storefront-mesh aria-hidden="true">
      <div className={`${mesh.meshOrb} ${mesh.meshGold}`} /><div className={`${mesh.meshOrb} ${mesh.meshRose}`} /><div className={`${mesh.meshOrb} ${mesh.meshPeach}`} /><div className={`${mesh.meshOrb} ${mesh.meshGlow}`} />
    </div>
    <div className={styles.inner}>
      <nav className={styles.breadcrumb} aria-label="Breadcrumb"><Link to="/gifts">Gift Store</Link><span aria-hidden="true">/</span><span aria-current="page">{gift.title}</span></nav>
      <div className={styles.hero}>
        <section className={styles.gallery} aria-label={`${gift.title} preview`}>
          <div className={styles.artFrame}>
            <div id="gift-gallery-panel" className={styles.galleryPanel} role="tabpanel" aria-labelledby={`gift-view-${view}`} tabIndex={0}>
              {view === 0 ? <img className={styles.artwork} src={artwork} alt={`${gift.title} illustrated cover`} width="736" height="736" fetchPriority="high" /> : view === 1 ? <div className={styles.experience}>
                <img src={artwork} width="220" height="220" alt="" />
                <p>{gift.title}</p><h2>{gift.id === 'xxx2' ? 'Some songs feel like you.' : 'A little world, just for them.'}</h2>
                <div className={styles.soundwave} aria-hidden="true">{Array.from({ length: 19 }, (_, index) => <i key={index} style={{ height: `${12 + ((index * 17) % 39)}px` }} />)}</div>
                <a className={styles.experienceLink} href={gift.preview} target="_blank" rel="noreferrer"><PlayIcon /> Explore the live demo <DetailIcon kind="External" /></a>
                <span className={styles.sampleLabel}>A glimpse of the mood · open the demo for the full gift</span>
              </div> : <div className={styles.letterScene}><div className={styles.sampleLetter}><HeartIcon /><span>To my favourite person,</span><h2>Of all the little things,<br /><em>you are my favourite.</em></h2><p>Here’s to the songs, the stories, and all the moments still waiting for us.</p><span>Always, me</span></div><p className={styles.sampleLabel}>Sample words. Yours will make it personal.</p></div>}
            </div>
            <button className={styles.save} type="button" aria-label={`Save ${gift.title}`} aria-pressed={saved} onClick={() => setSaved(value => !value)}><HeartIcon /></button>
          </div>
          <div className={styles.thumbnails} role="tablist" aria-label="Gift preview views" onKeyDown={moveTab}>
            {views.map((label, index) => <button key={label} id={`gift-view-${index}`} type="button" role="tab" aria-selected={view === index} aria-controls="gift-gallery-panel" tabIndex={view === index ? 0 : -1} onClick={() => setView(index)}>
              <span className={`${styles.thumbnailArt} ${index === 1 ? styles.thumbnailMusic : index === 2 ? styles.thumbnailLetter : ''}`} aria-hidden="true">{index === 0 ? <img src={artwork} alt="" width="60" height="60" /> : index === 1 ? <PlayIcon /> : <DetailIcon kind="Letter" />}</span><span>{label}</span>
            </button>)}
          </div>
          <p className={styles.galleryCaption}>A little glimpse of their next favourite feeling.</p>
          <span className="sr-only" role="status">{saved ? 'Saved for this visit.' : ''}</span>
        </section>
        <section className={styles.summary} aria-labelledby="gift-title">
          <h1 id="gift-title">{titleParts.join(' ')} <em>{lastWord}</em></h1>
          <p className={styles.tagline}>{detail.tagline}</p>
          <p className={styles.introduction}>{detail.introduction}</p>
          <ul className={styles.features} aria-label="Gift features">{features.map(feature => <li key={feature.label}><DetailIcon kind={feature.icon} /><span>{feature.label}</span></li>)}</ul>
          <div className={styles.price}><span>{product?.kind === 'paid' ? formatMoney(product.price_minor, product.currency) : gift.price}</span><small>{paid ? 'One-time gift price' : 'A little gift, on us'}</small></div>
          <ul className={styles.facts}>
            <li><DetailIcon kind="Calendar" />{paid ? `${hostingMonths} months of hosting included` : '24 hours of hosting included'}</li>
            <li><DetailIcon kind="Clock" />{catalog?.capabilities.artifacts_enabled ? (paid ? 'Preparation begins after payment' : 'Subject to the daily free-gift allowance') : 'Gift creation is not available yet'}</li>
          </ul>
          <button type="button" className={styles.primary} disabled={!product || loading || Boolean(error)} onClick={() => setPersonalizing(true)}>{loading ? 'Loading gift…' : !product ? 'Currently unavailable' : 'Personalize this gift'} <ArrowIcon /></button>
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
    {personalizing ? <GiftPersonalizer title={gift.title} giftId={gift.id} onClose={() => setPersonalizing(false)} /> : null}
  </article>;
}
