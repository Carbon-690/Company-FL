import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useCatalog } from '../lib/useCatalog';
import type { Catalog } from '../lib/backend';
import { coverSources } from '../lib/cover-sources';
import { collectionLinks } from '../data/occasion-collections';
import { storeTicket } from '../data/store-tickets';
import { ArrowIcon, CloseIcon, PhotoIcon, SearchIcon } from './icons';
import { GiftFeatureIcon } from './GiftFeatureIcon';
import { StorePreview } from './StorePreview';
import { GiftRibbon, InkArrow, OccasionIcon, StorePortrait, StoreTitle } from './StorefrontArtwork';
import styles from './Storefront.module.css';
import { useCardDissolve } from './useCardDissolve';
import { useDesktopMotion } from './desktop-motion';
import { ProductLabel } from './ProductLabel';
import { LoadingSkeleton } from './LoadingSkeleton';

const filters = [ ['all', 'All'], ['free', 'Free'], ['love', 'Love'], ['birthday', 'Birthday'], ['anniversary', 'Anniversary'], ['party', 'Party'], ['sorry', 'Sorry'] ] as const;

function searchText(text: string) {
  return text.normalize('NFKC').toLowerCase().replace(/['’‘ʼ]/g, '').replace(/[–—-]/g, ' ');
}

// Restore the last selection only when returning to the same history entry.
// Gift searches stay in this tab's memory, out of links and persistent storage.
let lastVisit: { key: string; category: string; query: string } | undefined;

// New catalogue covers sit inside the ticket's 3% paper margin.
const cardImageSizes = '(max-width: 767px) 41vw, (max-width: 1023px) 27vw, min(20vw, 295px)';

// On /gifts, prioritise the first two phone rows and let the browser prepare
// one more. Native lazy loading alone can fetch most of a long catalogue.
const priorityCards = 4;
const initialCards = priorityCards + 2;

function giftPositions(catalog: Catalog | null) {
  return new Map(catalog?.products.map((gift, index) => [gift.id, index]));
}

function GiftCard({ gift, primary, position }: { gift: ReturnType<typeof storeTicket>; primary: boolean; position: number }) {
  const navigate = useNavigate();
  const location = useLocation();
  const Heading = primary ? 'h2' : 'h3';
  const artRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const [nearby, setNearby] = useState(false);
  const priority = primary && position < priorityCards;
  const deferred = primary && position >= initialCards && !nearby;
  const [failedImages, setFailedImages] = useState<string[]>([]);
  const illustration = gift.illustration && !failedImages.includes(gift.illustration.src) ? gift.illustration : null;
  const artwork = illustration ?? coverSources(gift.image, gift.cover, cardImageSizes);
  const src = deferred ? undefined : artwork?.src;
  const priceId = useId();
  const features = gift.featureBadges?.slice(0, 4);
  const priceIsLabel = gift.catalogLabel === 'Free' && gift.price === 'Free';
  const details = `/gifts/${gift.slug}`;
  const preview = /^https:\/\//i.test(gift.preview);

  useEffect(() => {
    const frame = artRef.current;
    if (!deferred || !frame) return;
    if (typeof IntersectionObserver === 'undefined') {
      setNearby(true);
      return;
    }
    // The frame reserves the full image size, even before the image mounts.
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect();
        setNearby(true);
      }
    }, { rootMargin: '360px 0px' });
    observer.observe(frame);
    return () => observer.disconnect();
  }, [deferred]);

  // A prerendered image can fail before React attaches its error listener.
  useEffect(() => {
    const image = imageRef.current;
    if (src && image?.complete && !image.naturalWidth) {
      setFailedImages(previous => previous.includes(src) ? previous : [...previous, src]);
    }
  }, [src]);

  const image = artwork && !failedImages.includes(artwork.src) ? <img ref={imageRef} crossOrigin="anonymous" {...artwork}
    alt={illustration?.alt || gift.imageAlt || gift.title} width={686} height={373}
    decoding="async" loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : undefined}
    onError={() => setFailedImages(previous => [...previous, artwork.src])} />
    : <span className={styles.artPlaceholder}><PhotoIcon />Artwork coming soon</span>;

  return <article className={styles.card} data-gift={gift.id}>
    <div className={styles.ticket}>
      <Link className={styles.gift} to={details} aria-label={`View ${gift.title}`} aria-describedby={priceId}>
        <div className={styles.media}>
          <div className={styles.art} ref={artRef}>
            {deferred ? <noscript>{image}</noscript> : image}
          </div>
          {!priceIsLabel && <ProductLabel label={gift.catalogLabel} />}
        </div>
        <div className={styles.caption}>
          <div className={styles.identity}>
            <Heading>{gift.title}</Heading>
            <span className={styles.price} id={priceId} data-product-label={priceIsLabel ? 'Free' : undefined}>{gift.price}</span>
          </div>
          {gift.caption && <p className={styles.description}>{gift.caption}</p>}
          {features && features.length > 0 && <div className={styles.features}>
            {features.map(feature => <span key={feature.label} role="img" aria-label={feature.label}>
              <GiftFeatureIcon icon={feature.icon} />
            </span>)}
          </div>}
        </div>
      </Link>
      <div className={styles.actions}>
        {preview && <button type="button" className={styles.preview} aria-haspopup="dialog"
          aria-label={`Preview ${gift.title}`} title={`Preview ${gift.title}`}
          onClick={() => navigate({ search: location.search, hash: '#gift-preview' }, {
            state: { storePreview: gift.id }, preventScrollReset: true,
          })}>
          <svg width="14" height="16" viewBox="0 0 14 16" fill="none" stroke="currentColor" strokeWidth="1.55" aria-hidden="true">
            <path d="M2 2q0-.8 1-.3l9 5.6q1 .7 0 1.4l-9 5.6q-1 .5-1-.3Z" />
          </svg>
          <span>Preview</span>
        </button>}
        {gift.personalizable
          ? <Link className={styles.personalize} to={details} aria-label={`View gift details for ${gift.title}`} aria-describedby={priceId}>View gift <ArrowIcon /></Link>
          : <Link className={styles.personalize} to={details} aria-label={`Details for ${gift.title}`}>Details <ArrowIcon /></Link>}
      </div>
    </div>
  </article>;
}

export function Storefront({ standalone = false, entrance = false, children }: { standalone?: boolean; entrance?: boolean; children?: ReactNode }) {
  const { catalog, loading, error } = useCatalog();
  const ResultHeading = entrance ? 'h2' : 'h3';
  // Pages may have rendered /gifts before an Admin reorder. Keep only the
  // positions the shopper saw, never a stale copy of prices or availability.
  const [positions, setPositions] = useState(() => entrance ? giftPositions(catalog) : null);
  const availableGifts = catalog?.products.map(storeTicket) || [];
  const collections = entrance && catalog ? collectionLinks(catalog.products) : [];
  if (positions) {
    // New listings follow the existing cards in their published order.
    availableGifts.sort((a, b) => (positions.get(a.id) ?? positions.size) - (positions.get(b.id) ?? positions.size));
  }
  const { key, hash, state } = useLocation();
  const preview = hash === '#gift-preview' && availableGifts.find(gift => gift.id === state?.storePreview && /^https:\/\//i.test(gift.preview));
  const searchRef = useRef<HTMLInputElement>(null);
  const filtersRef = useRef<HTMLDivElement>(null);
  const introRef = useRef<HTMLElement>(null);
  const controlsRef = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const cardLineRef = useRef<HTMLSpanElement>(null);
  const customDialogRef = useRef<HTMLDialogElement>(null);
  const customDialogId = useId();
  const [query, setQuery] = useState(() => lastVisit?.key === key ? lastVisit.query : '');
  const [category, setCategory] = useState(() => lastVisit?.key === key ? lastVisit.category : 'all');
  const desktopMotion = useDesktopMotion();

  useEffect(() => { lastVisit = { key, query, category }; }, [key, query, category]);

  useEffect(() => {
    // Keep the current occasion visible at narrow widths, including after Back or reset.
    const strip = filtersRef.current;
    const selected = strip?.querySelector('button[aria-pressed="true"]');
    if (!strip || !selected) return;
    const observer = new ResizeObserver(() => {
      const frame = strip.getBoundingClientRect();
      const item = selected.getBoundingClientRect();
      if (item.left < frame.left) strip.scrollLeft += item.left - frame.left;
      else if (item.right > frame.right) strip.scrollLeft += item.right - frame.right;
    });
    observer.observe(strip);
    observer.observe(selected);
    return () => observer.disconnect();
  }, [category]);

  useEffect(() => {
    if (!desktopMotion) return;
    const intro = introRef.current;
    const navigation = document.querySelector<HTMLElement>('[data-forever-header] header');
    const section = intro?.closest<HTMLElement>('#store');
    if (!intro || !navigation || !section) return;
    const rows = [...intro.children] as HTMLElement[];
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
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
      if (sectionRect.bottom <= navBottom || introTop > navBottom + 20) { clear(); return; }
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
  }, [desktopMotion]);
  const words = searchText(query).trim().split(/\s+/).filter(Boolean);
  const visible = availableGifts.filter(gift => {
    if (category === 'free' ? gift.price !== 'Free' : category !== 'all' && !gift.categories.includes(category)) return false;
    if (!words.length) return true;
    const searchable = searchText([gift.title, gift.caption, gift.description, gift.search, gift.price, ...gift.features, ...gift.categories].join(' '));
    // In a phrase, match short words like “I’m” on their own, not inside “time”.
    const terms = searchable.split(/[^\p{L}\p{N}]+/u);
    return words.every(word => words.length > 1 && word.length <= 2 ? terms.includes(word) : searchable.includes(word));
  });
  useCardDissolve(controlsRef, cardLineRef, visible.map(gift => gift.id).join(','));

  const revealResults = () => {
    // A deliberate search or filter starts a new view in the current Admin order.
    if (entrance) setPositions(giftPositions(catalog));
    const controls = controlsRef.current;
    const results = resultsRef.current;
    if (controls && results) {
      // Bring the results into view before a shorter list can push the viewport into the footer.
      const dockedBottom = parseFloat(getComputedStyle(controls).top) + controls.offsetHeight;
      const offset = results.getBoundingClientRect().top - dockedBottom;
      if (offset < -1) window.scrollBy({ top: offset, behavior: 'instant' });
    }
  };

  const reset = () => {
    revealResults();
    setQuery('');
    setCategory('all');
    filtersRef.current?.querySelector('button')?.focus({ preventScroll: true });
  };

  return <section id="store" data-gift-store className={`${styles.section}${standalone ? '' : ` ${styles.withHeader}`}${entrance ? ` ${styles.opening}` : ''}`}
    aria-labelledby="store-heading" data-aura-section="storefront">
    {!entrance && <GiftRibbon />}
    <div className={styles.inner}>
      <header className={styles.header} ref={introRef}>
        <StorePortrait side="sender" eager={entrance} />
        <StoreTitle primary={entrance} />
        <StorePortrait side="recipient" eager={entrance} />
      </header>
      <div className={styles.controls} ref={controlsRef}>
        <form className={styles.search} role="search" onSubmit={event => {
          event.preventDefault();
          revealResults();
          searchRef.current?.focus({ preventScroll: true });
        }}>
          <label className="sr-only" htmlFor="store-search">Search gifts</label>
          <button type="submit" aria-label="Search gifts"><SearchIcon /></button>
          <input id="store-search" type="search" ref={searchRef} value={query} placeholder="Search gifts"
            onChange={event => { revealResults(); setQuery(event.target.value); }} />
          {query && <button className={styles.clearSearch} type="button" aria-label="Clear search" onClick={() => {
            revealResults();
            setQuery('');
            searchRef.current?.focus({ preventScroll: true });
          }}>
            <CloseIcon />
          </button>}
        </form>
        <div className={styles.filters} ref={filtersRef} role="group" aria-label="Gift categories">
          {filters.map(([value, label]) => <button key={value} type="button" aria-pressed={category === value}
            onClick={() => { revealResults(); setCategory(value); }}>
            <OccasionIcon name={value} /><span>{label}</span>
          </button>)}
        </div>
        <Link className={styles.custom} to="/custom" aria-haspopup="dialog" onClick={event => {
          if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !customDialogRef.current) return;
          event.preventDefault();
          customDialogRef.current.showModal();
        }}><OccasionIcon name="custom" />Custom order</Link>
        <span className={styles.cardColorLine} ref={cardLineRef} aria-hidden="true" />
      </div>
      <p className="sr-only" aria-live="polite">{!loading && `${visible.length} ${visible.length === 1 ? 'gift' : 'gifts'} shown.`}</p>
      <div className={styles.results} ref={resultsRef}>
        {collections.length > 0 && <nav className={styles.collections} aria-label="Gift guides by occasion">
          <span>Gift guides</span>
          {collections.map(({ path, label }) => <Link key={path} to={path}>{label} <InkArrow /></Link>)}
        </nav>}
        {loading ? <LoadingSkeleton variant="cards" count={4} label="Loading gifts…" /> : visible.length ?
          <div className={styles.grid}>
            {visible.map((gift, position) => <GiftCard gift={gift} primary={entrance} position={position} key={gift.id} />)}
            {children}
          </div> :
          <div className={styles.empty} data-store-empty>
            <OccasionIcon name="sorry" />
            {error && !availableGifts.length ? <>
              <ResultHeading>The gift store is temporarily unavailable.</ResultHeading>
              <p>We couldn’t load the gifts. Please try again.</p>
              <button type="button" onClick={() => window.location.reload()}>Try again</button>
            </> : <>
              <ResultHeading>Couldn’t find the right gift?</ResultHeading>
              <p>{words.length ? 'Try another search or browse the full collection.' : 'There are no gifts in this collection yet.'}</p>
              <button type="button" onClick={reset}>Show all gifts</button>
            </>}
            <Link className={styles.emptyCustom} to="/custom">Create a custom gift <InkArrow /></Link>
          </div>}
      </div>
    </div>
    {preview && <StorePreview key={preview.id} gift={preview} />}
    <dialog ref={customDialogRef} className={styles.customDialog} aria-labelledby={`${customDialogId}-title`}
      aria-describedby={`${customDialogId}-description`} onClick={event => {
        if (event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) {
          event.currentTarget.close();
        }
      }}>
      <OccasionIcon name="custom" />
      <p className={styles.customDialogEyebrow}>MADE FOR YOUR MOMENT</p>
      <h2 id={`${customDialogId}-title`}>Create something <em>personal?</em></h2>
      <p id={`${customDialogId}-description`} className={styles.customDialogDescription}>Tell us your idea and we’ll design a gift around it. Custom gifts start at ₹199.</p>
      <div className={styles.customDialogActions}>
        <button type="button" onClick={() => customDialogRef.current?.close()}>Keep browsing</button>
        <Link to="/custom">Continue to custom orders <InkArrow /></Link>
      </div>
    </dialog>
  </section>;
}
