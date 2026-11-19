import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useCatalog } from '../lib/useCatalog';
import { giftFromProduct, giftSlug, type Gift } from '../data/gifts';
import { GiftIcon, HeartIcon, PencilIcon, PhotoIcon, SearchIcon, WandIcon } from './icons';
import styles from './Storefront.module.css';
import { useCardDissolve } from './useCardDissolve';
import { useStorefrontMesh } from './useStorefrontMesh';
import { ProductLabel } from './ProductLabel';
import { LoadingSkeleton } from './LoadingSkeleton';

const filters = [ ['all', 'All'], ['love', 'Love'], ['birthday', 'Birthday'], ['anniversary', 'Anniversary'], ['party', 'Party'], ['sorry', 'Sorry'] ] as const;
const searchPrompts = ['Find a gift they’ll love...', 'Make their birthday special...', 'Turn memories into gifts...'];

function SearchPrompt() {
  const [prompt, setPrompt] = useState(0);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let fadeTimer: ReturnType<typeof setTimeout>;
    let nextTimer: ReturnType<typeof setTimeout>;
    function play() {
      clearTimeout(fadeTimer);
      clearTimeout(nextTimer);
      setFading(false);
      if (motion.matches) return;
      fadeTimer = setTimeout(() => setFading(true), searchPrompts[prompt].split(' ').length * 180 + 2400);
      nextTimer = setTimeout(() => { setPrompt(value => (value + 1) % searchPrompts.length); }, searchPrompts[prompt].split(' ').length * 180 + 2850);
    }
    play();
    motion.addEventListener('change', play);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(nextTimer);
      motion.removeEventListener('change', play);
    };
  }, [prompt]);

  return <span className={styles.searchPrompt} aria-hidden="true" data-fading={fading}>
    <span className={styles.mistWords} key={prompt}>{searchPrompts[prompt].split(' ').map((word, index) => <span className={styles.mistWord} style={{ animationDelay: `${index * 180}ms` }} key={index}>{word}{' '}</span>)}</span>
    <span className={styles.mistDot} />
  </span>;
}

function FilterIcon({ category }: { category: string }) {
  if (category === 'love') return <HeartIcon />;
  if (category === 'birthday') return <GiftIcon />;
  if (category === 'all') return <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="3" y="3" width="7.5" height="7.5" rx="1.5" /><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5" /><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5" /><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5" /></svg>;
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {category === 'anniversary' ? <><rect x="3.5" y="5" width="17" height="16" rx="2" /><path d="M7.5 3v5m9-5v5m-13 4h17M7.5 16h2" /></> : <path d={category === 'party' ? 'm3 21 5-14 9 9L3 21Zm3-8 5 5M12 3l1 3m5-2-2 4m5 2-4 1M6 3v1m14 12h1' : 'M3 6h18v14H3zM3 7l9 7 9-7'} />}
  </svg>;
}

function FeatureIcon({ feature }: { feature: string }) {
  if (feature === 'Love') return <HeartIcon />;
  if (feature === 'Gift') return <GiftIcon />;
  if (feature === 'Photos') return <PhotoIcon />;
  const paths: Record<string, string> = {
    Music: 'M9 18V5l10-2v13M9 8l10-2M9 18c0 3-5 3-5 1s5-3 5-1Zm10-2c0 3-5 3-5 1s5-3 5-1Z',
    Words: 'M5 3h14v18H5zM8 8h8M8 12h8M8 16h6',
    Reveal: 'M12 2l1.7 5.3L19 9l-5.3 1.7L12 16l-1.7-5.3L5 9l5.3-1.7L12 2ZM19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z',
    Timeline: 'M12 3v18M8 7h8M8 17h8M9 7c0 3 6 4 6 5s-6 2-6 5',
    Letter: 'M3 6h18v13H3zM3 7l9 7 9-7',
    Interactive: 'M8 12V5a2 2 0 0 1 4 0v7-2a2 2 0 0 1 4 0v2-1a2 2 0 0 1 4 0v4c0 4-2 6-6 6h-2c-3 0-4-2-6-5L4 13c-1-2 1-3 2-2l2 2',
    Playful: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM8 10h.01M16 10h.01M8 14c2 3 6 3 8 0',
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[feature]} /></svg>;
}

// Match the two-column mobile layout and four-column desktop layout of the catalogue.
const cardImageSizes = '(max-width: 599px) calc(50vw - 37px), (max-width: 767px) calc(50vw - 56px), (max-width: 1023px) min(calc(45.6vw - 46px), 404px), min(calc(22.8vw - 52px), 333px)';

function GiftCard({ gift, primary = false, position = 0 }: { gift: Gift; primary?: boolean; position?: number }) {
  const Heading = primary ? 'h2' : 'h3';
  const features = gift.featureBadges || gift.features.map(label => ({ label, icon: label }));
  const description = gift.description;
  const productUrl = `/gifts/${giftSlug(gift)}`;
  const thumb = gift.cover?.thumbnail;
  const srcSet = thumb && gift.cover?.width ? `${thumb.url} ${thumb.width}w, ${gift.image} ${gift.cover.width}w` : undefined;
  return <article className={styles.card} data-gift={gift.id}>
    <div className={styles.media}>
      <Link className={styles.art} to={productUrl} aria-label={`View ${gift.title}`}>
        {gift.image ? <img crossOrigin="anonymous" src={thumb?.url || gift.image} srcSet={srcSet} sizes={srcSet ? cardImageSizes : undefined} alt={gift.imageAlt || gift.title} width={736} height={736} loading={primary && position < 2 ? 'eager' : 'lazy'} fetchPriority={primary && position === 0 ? 'high' : undefined} /> : <span className={styles.artPlaceholder}><PhotoIcon /><span>Artwork coming soon</span></span>}
      </Link>
      <ProductLabel label={gift.catalogLabel} />
    </div>
    <div className={styles.cardBody}>
      <Heading><Link to={productUrl}>{gift.title}</Link></Heading>
      <p className={styles.description}>{description}</p>
      <ul className={styles.features} aria-label={`${gift.title} features`}>{features.map(feature => <li key={feature.label} title={feature.label}><FeatureIcon feature={feature.icon} /><span className="sr-only">{feature.label}</span></li>)}</ul>
      <Link className={styles.personalize} to={productUrl} aria-label={`Personalize ${gift.title} — ${gift.price}`}>
        <span className={styles.tagContent} aria-hidden="true">
          <span className={`${styles.tagFace} ${styles.price}`}>{gift.price}</span>
          <span className={`${styles.tagFace} ${styles.actionLabel}`}>Personalize <WandIcon /></span>
        </span>
      </Link>
    </div>
  </article>;
}

export function Storefront({ standalone = false, entrance = false }: { standalone?: boolean; entrance?: boolean }) {
  const { catalog, loading, error } = useCatalog();
  const availableGifts = catalog?.products.map(giftFromProduct) || [];
  const sectionRef = useRef<HTMLElement>(null);
  const introRef = useRef<HTMLElement>(null);
  const controlsRef = useRef<HTMLDivElement>(null);
  const cardLineRef = useRef<HTMLSpanElement>(null);
  const customDialogRef = useRef<HTMLDialogElement>(null);
  const customDialogId = useId();
  const [query, setQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [category, setCategory] = useState<string>('all');
  useStorefrontMesh(sectionRef);
  useEffect(() => {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const intro = introRef.current;
    const navigation = document.querySelector<HTMLElement>('header[role="banner"]');
    const section = intro?.closest<HTMLElement>('#store');
    if (!intro || !navigation || !section) return;
    const rows = [...intro.children] as HTMLElement[];
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sequence = section.closest<HTMLElement>('[data-spatial-sequence]');
    const spacer = sequence?.querySelector<HTMLElement>('[data-spatial-spacer]');
    const progress = rows.map(() => 0);
    let frame = 0;
    let previousTime = 0;

    const clamp = (value: number) => Math.max(0, Math.min(1, value));
    const ease = (value: number) => value * value * (3 - 2 * value);

    const clear = () => {
      rows.forEach(row => { row.style.removeProperty('transform'); row.style.removeProperty('filter'); row.style.removeProperty('opacity'); });
      intro.style.removeProperty('--intro-absorb-edge');
      navigation.style.removeProperty('--store-line-opacity');
      navigation.style.removeProperty('--store-line-scale');
      progress.fill(0);
      previousTime = 0;
    };
    const update = (time: number) => {
      frame = 0;
      if (motion.matches) { clear(); return; }
      const navBottom = navigation.getBoundingClientRect().bottom;
      const introTop = intro.getBoundingClientRect().top;
      const sectionRect = section.getBoundingClientRect();
      // The preceding spatial arrival transforms the storefront. Wait until
      // it finishes before applying the separate scroll-away effect.
      const arrivalComplete = !sequence || !spacer || window.scrollY >= sequence.getBoundingClientRect().top + window.scrollY + spacer.offsetHeight - 1;
      if (!arrivalComplete || sectionRect.bottom <= navBottom || sectionRect.top > navBottom + window.innerHeight) { clear(); return; }
      // Read the untransformed geometry together, before writing animation styles.
      const targets = rows.map(row => {
        const top = introTop + row.offsetTop;
        return ease(clamp((navBottom + 20 - top) / Math.max(row.offsetHeight + 26, 52)));
      });
      const delta = previousTime ? Math.min(time - previousTime, 64) : 16;
      const follow = 1 - Math.exp(-delta / 75);
      previousTime = time;
      let settling = false;
      let lineProgress = 0;
      rows.forEach((row, index) => {
        const difference = targets[index] - progress[index];
        progress[index] = Math.abs(difference) < .001 ? targets[index] : progress[index] + difference * follow;
        settling ||= Math.abs(difference) >= .001;
        const amount = progress[index];
        lineProgress += amount / rows.length;
        row.style.transform = `translate3d(0, ${-10 * amount}px, 0) scale(${1 - amount * .035})`;
        row.style.filter = `blur(${amount * amount * 1.3}px)`;
        row.style.opacity = String(1 - ease(amount));
      });
      // The soft mask meets the actual navigation edge, even during a fast scroll.
      intro.style.setProperty('--intro-absorb-edge', `${navBottom - introTop - 12}px`);
      const exit = ease(clamp((sectionRect.bottom - navBottom) / 120));
      navigation.style.setProperty('--store-line-opacity', String(ease(lineProgress) * exit * .8));
      navigation.style.setProperty('--store-line-scale', String(.45 + .55 * ease(lineProgress)));
      if (settling) frame = requestAnimationFrame(update);
      else previousTime = 0;
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    motion.addEventListener('change', schedule);
    schedule();
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      motion.removeEventListener('change', schedule);
      cancelAnimationFrame(frame);
      clear();
    };
  }, []);
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = availableGifts.filter(gift => (category === 'all' || gift.categories.includes(category)) && words.every(word => `${gift.title} ${gift.description} ${gift.search} ${gift.categories.join(' ')}`.toLowerCase().includes(word)));
  const visible = matches;
  useCardDissolve(controlsRef, cardLineRef, visible.map(gift => gift.id).join(','));
  return <section id="store" ref={sectionRef} className={`${styles.section}${standalone ? '' : ` ${styles.withHeader}`}${entrance ? ` ${styles.opening}` : ''}`} aria-labelledby="store-heading" data-aura-section="storefront">
    <div className={styles.mesh} data-storefront-mesh aria-hidden="true">
      <span className={`${styles.meshOrb} ${styles.meshGold}`} />
      <span className={`${styles.meshOrb} ${styles.meshRose}`} />
      <span className={`${styles.meshOrb} ${styles.meshPeach}`} />
      <span className={`${styles.meshOrb} ${styles.meshGlow}`} />
    </div>
    <div className={styles.inner}>
      <header className={styles.header} ref={introRef}>
        <p className={styles.eyebrow}>The store</p>
        {entrance ? <h1 id="store-heading">Gifts for every <em>feeling.</em></h1> : <h2 id="store-heading">Gifts for every <em>feeling.</em></h2>}
        <p className={styles.lead}>Discover digital gifts that turn your moments into something unforgettable.</p>
      </header>
      <div className={styles.controls} ref={controlsRef} data-store-controls>
        <form className={styles.search} role="search" onSubmit={event => { event.preventDefault(); event.currentTarget.querySelector('input')?.focus(); }}>
          <div className={styles.searchInterior}>
            <div className={styles.searchField}>
              <span className={styles.searchSparkle} aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2 14.2 9.8 22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2L12 2Z" /></svg></span>
              <label className="sr-only" htmlFor="store-search">Search gifts</label>
              <input id="store-search" type="search" value={query} onChange={event => setQuery(event.target.value)} onFocus={() => setSearchFocused(true)} onBlur={() => setSearchFocused(false)} placeholder="Search for a gift they’ll remember..." />
              {!query && !searchFocused && <SearchPrompt />}
              {query && <button className={styles.clearSearch} type="button" aria-label="Clear search" onClick={() => setQuery('')}><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm3.5 12.1-1.4 1.4-2.1-2.1-2.1 2.1-1.4-1.4 2.1-2.1-2.1-2.1 1.4-1.4 2.1 2.1 2.1-2.1 1.4 1.4-2.1 2.1 2.1 2.1Z" /></svg></button>}
            </div>
            <button className={styles.searchSubmit} type="submit" aria-label="Search gifts"><SearchIcon /></button>
          </div>
        </form>
        <div className={styles.filterScroll}><div className={styles.filters} aria-label="Gift categories">
          {filters.map(([value, label], index) => <span key={value} className={styles.filterItem}><button type="button" aria-pressed={category === value} className={category === value ? styles.active : undefined} onClick={() => setCategory(value)}><FilterIcon category={value} /><span>{label}</span></button>{index === 0 && <Link to="/custom" aria-haspopup="dialog" onClick={event => { if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) { event.preventDefault(); customDialogRef.current?.showModal(); } }}><PencilIcon /><span>Custom order</span></Link>}</span>)}
        </div></div>
        <span className={styles.cardColorLine} ref={cardLineRef} aria-hidden="true" />
      </div>
      <p className="sr-only" aria-live="polite">{!loading && `${visible.length} ${visible.length === 1 ? 'gift' : 'gifts'} shown.`}</p>
      <div className={styles.results}>
        {loading ? <LoadingSkeleton variant="cards" count={4} label="Loading gifts…" /> : visible.length ? <div className={styles.grid}>{visible.map((gift, position) => <GiftCard gift={gift} primary={entrance} position={position} key={gift.id} />)}</div> : <div className={styles.empty} data-store-empty>
          <img className={styles.emptyIcon} src="/assets/storefront-custom-gift.webp" alt="" aria-hidden="true" width="112" height="112" />
          <h3>{error ? 'The gift store is temporarily unavailable.' : 'Couldn’t find the right gift?'}</h3>
          <p>If you have something more personal in mind, we can create it for you through a custom order.</p>
          <Link className={styles.emptyCustom} to="/custom">Create a custom gift</Link>
          <button type="button" onClick={() => { setQuery(''); setCategory('all'); }}>Show all gifts</button>
        </div>}
      </div>
    </div>
    <dialog ref={customDialogRef} className={styles.customDialog} aria-labelledby={`${customDialogId}-title`} aria-describedby={`${customDialogId}-description`} onClick={event => { if (event.target === event.currentTarget) { const bounds = event.currentTarget.getBoundingClientRect(); if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) event.currentTarget.close(); } }}>
      <div className={styles.customDialogIcon} aria-hidden="true"><PencilIcon /></div>
      <p className={styles.customDialogEyebrow}>MADE FOR YOUR MOMENT</p>
      <h2 id={`${customDialogId}-title`}>Create something <em>personal?</em></h2>
      <p id={`${customDialogId}-description`} className={styles.customDialogDescription}>Have an idea in mind? Explore custom orders and let’s bring it to life together.</p>
      <div className={styles.customDialogActions}>
        <button type="button" onClick={() => customDialogRef.current?.close()}>Keep browsing</button>
        <Link to="/custom">Continue to custom orders <span aria-hidden="true">→</span></Link>
      </div>
    </dialog>
  </section>;
}
