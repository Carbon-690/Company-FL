import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type MouseEvent } from 'react';
import { Link, useLocation, useRouteLoaderData } from 'react-router';
import type { loader } from '../root';
import { backendRequest } from '../lib/backend';
import type { PublicReview } from '../lib/community';
import { desktopMotionQuery } from './desktop-motion';
import { LoadingSkeleton } from './LoadingSkeleton';
import { PostageStamp } from './PostageStamp';
import { GiftDrawing, RatingStars } from './ReviewArtwork';
import { useReviewMarquee } from './useReviewMarquee';
import { Avatar } from './Avatar';
import styles from './UserReviews.module.css';

const portraitQuery = '(orientation: portrait)';
const rowQuery = `${desktopMotionQuery} and (min-width: 46rem) and (min-height: 570px)`;
const columns = 3;
function reviewLayout() {
  if (window.matchMedia(portraitQuery).matches) return 'postcard';
  return window.matchMedia(rowQuery).matches ? 'row' : 'list';
}
function subscribeLayout(update: () => void) {
  const queries = [portraitQuery, rowQuery].map(query => window.matchMedia(query));
  queries.forEach(query => query.addEventListener('change', update));
  return () => queries.forEach(query => query.removeEventListener('change', update));
}

type Review = PublicReview & { slug?: string };

// Restore the reader's place when coming Back from a gift. Keep only the last
// homepage entry, without persisting any review text or customer details.
let lastVisit: {
  key: string; selected?: string; count?: number; phases: [number, number];
  size?: { width: number; height: number };
} | undefined;

function Arrow() {
  return <svg viewBox="0 0 28 18" fill="none" stroke="currentColor" strokeLinecap="round"
    strokeLinejoin="round" strokeWidth="1.8" aria-hidden="true"><path d="M2 10Q14 8 26 9M17 2l9 7-10 7" /></svg>;
}

function GiftLink({ review }: { review: Review }) {
  return review.slug
    ? <Link className={styles.link} to={`/gifts/${review.slug}`}>{review.product_title}<Arrow /></Link>
    : <span className={styles.product}>{review.product_title}</span>;
}

function Quote({ body }: { body: string }) {
  const [open, setOpen] = useState(false);
  const long = body.length > 200;
  const preview = long && !open ? body.slice(0, 190).replace(/\s+\S*$/, '') + '…' : body;
  return <div className={styles.quote}>
    <blockquote>“{preview}”</blockquote>
    {long && <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
      {open ? 'Show less' : 'Read more'}
    </button>}
  </div>;
}

function Postcard({ reviews, selected, select }: {
  reviews: Review[]; selected?: string; select: (id: string) => void;
}) {
  const index = Math.max(0, reviews.findIndex(r => r.id === selected));
  const review = reviews[index];
  const multiple = reviews.length > 1;
  const card = useRef<HTMLElement>(null);
  const swipe = useRef<{ id: number; x: number; y: number } | null>(null);
  const dragged = useRef(false);

  function move(step: number, swiped = false) {
    if (!multiple) return;
    select(reviews[(index + step + reviews.length) % reviews.length].id);
    if (!swiped) {
      // On very short screens the arrows can be in view while the beginning
      // of the next quote is hidden under the fixed header.
      const quote = card.current?.querySelector('blockquote');
      if (quote && quote.getBoundingClientRect().top < 76) {
        quote.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
    }
    if (window.matchMedia('(prefers-reduced-motion: no-preference)').matches) {
      card.current?.animate?.([
        { transform: `translateX(${step * 14}px) rotate(${step * .6}deg)`, opacity: .72 },
        { transform: 'none', opacity: 1 },
      ], { easing: 'ease-out', duration: 220 });
    }
  }

  return <div className={styles.postcards} role="group" aria-label="Customer postcards" onKeyDown={event => {
    if (!multiple || event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      move(event.key === 'ArrowRight' ? 1 : -1);
    }
  }}>
    <div className={styles.stack}>
      <article className={styles.card} ref={card} data-review-card data-postcard tabIndex={multiple ? 0 : undefined}
        aria-live="polite" aria-atomic="true"
        onClick={event => {
          if (dragged.current || (event.target as Element).closest('a, button')) return;
          if (window.getSelection()?.isCollapsed === false) return;
          move(1);
        }}
        onPointerDown={event => {
          dragged.current = false;
          if (event.isPrimary && event.pointerType !== 'mouse' && !(event.target as Element).closest('a, button')) {
            swipe.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
          }
        }}
        onPointerCancel={() => { swipe.current = null; }}
        onPointerUp={event => {
          const start = swipe.current;
          swipe.current = null;
          if (!start || start.id !== event.pointerId) return;
          const dx = event.clientX - start.x;
          const dy = event.clientY - start.y;
          // A browser may dispatch a click after a swipe.
          dragged.current = Math.hypot(dx, dy) > 12;
          if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) move(dx < 0 ? 1 : -1, true);
        }}>
        <div className={styles.message}>
          <div className={styles.rating}><RatingStars rating={review.rating} /></div>
          <div className={styles.letter}>
            <Quote key={review.id} body={review.body} />
            {/* Size to the short messages so the arrows stay still between swipes. */}
            {reviews.map(item => item.id !== review.id && item.body.length <= 200 &&
              <span key={item.id} aria-hidden="true">“{item.body}”</span>)}
          </div>
          <div className={styles.byline}><Avatar id={review.avatar_id} />{review.attribution}</div>
        </div>
        <div className={styles.dispatch}>
          <PostageStamp><GiftDrawing slug={review.slug} /></PostageStamp>
          <div className={styles.detail}><span>The gift</span><GiftLink review={review} /></div>
        </div>
      </article>
    </div>
    {multiple && <div className={styles.controls}>
      <button type="button" aria-label="Previous review" onClick={() => move(-1)}><Arrow /></button>
      <button type="button" aria-label="Next review" onClick={() => move(1)}><Arrow /></button>
    </div>}
  </div>;
}

function Note({ review }: { review: Review }) {
  return <article className={styles.entry} data-review-card tabIndex={-1}>
    <div className={styles.notePaper}>
      <GiftDrawing slug={review.slug} />
      <Quote body={review.body} />
      <div className={styles.attribution}>
        <b><Avatar id={review.avatar_id} size={30} />{review.attribution}</b><RatingStars rating={review.rating} />
      </div>
      <GiftLink review={review} />
    </div>
  </article>;
}

function ScrollDown({ onClick, toStore = false }: { onClick: (event: MouseEvent<HTMLButtonElement>) => void; toStore?: boolean }) {
  return <button type="button" className={`${styles.link} ${styles.more}`} onClick={onClick}
    aria-controls={toStore ? 'store' : 'review-notes'}>{toStore ? 'Browse gifts' : 'Scroll down'}<Arrow /></button>;
}

function MarqueeRow({ reviews, rowIndex, phases, paused }: {
  reviews: Review[]; rowIndex: 0 | 1; phases: [number, number]; paused: boolean;
}) {
  const row = useRef<HTMLDivElement>(null);
  useReviewMarquee(row, rowIndex, phases, paused);
  const visibleColumns = Math.max(2, Math.min(columns, reviews.length - 1));
  return <div className={styles.marquee} ref={row} data-review-row={rowIndex} data-review-paused={paused || undefined}
    style={{ '--review-columns': visibleColumns } as CSSProperties}>
    {reviews.map(review => <Note key={review.id} review={review} />)}
  </div>;
}

function ScrollingNotes({ reviews, phases }: { reviews: Review[]; phases: [number, number] }) {
  const lowerRow = useRef<HTMLDivElement>(null);
  const focusNext = useRef(false);
  const [revealed, setRevealed] = useState(false);
  const [paused, setPaused] = useState(false);
  const split = Math.ceil(reviews.length / 2);

  useLayoutEffect(() => {
    const lower = lowerRow.current!;
    const section = lower.closest<HTMLElement>('[data-reviews]')!;
    const panel = lower.closest<HTMLElement>('[data-review-panel]')!;
    let last = false;
    function measure() {
      panel.style.setProperty('--review-center-shift', `${lower.offsetHeight / 2}px`);
    }
    function update() {
      const next = section.getBoundingClientRect().top <= -28;
      if (last === next) return;
      last = next;
      setRevealed(next);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(lower);
    measure();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
    return () => {
      observer.disconnect();
      panel.style.removeProperty('--review-center-shift');
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update);
    };
  }, []);

  useLayoutEffect(() => {
    if (revealed && focusNext.current) {
      focusNext.current = false;
      lowerRow.current?.querySelector<HTMLElement>('[data-review-card]')?.focus({ preventScroll: true });
    }
  }, [revealed]);

  function advance(event: MouseEvent<HTMLButtonElement>) {
    if (revealed) {
      if (event.detail === 0) document.getElementById('store-heading')?.focus({ preventScroll: true });
      document.getElementById('store')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    } else {
      const section = lowerRow.current?.closest<HTMLElement>('[data-reviews]');
      if (!section) return;
      const travel = section.querySelector<HTMLElement>('[data-review-reveal-space]')?.offsetHeight ?? 0;
      focusNext.current = event.detail === 0;
      window.scrollBy({ top: section.getBoundingClientRect().top + travel, behavior: 'smooth' });
    }
  }

  const pauseLabel = paused ? 'Play reviews' : 'Pause reviews';
  return <>
    <div className={styles.marquees}>
      <MarqueeRow reviews={reviews.slice(0, split)} rowIndex={0} phases={phases} paused={paused} />
      <div className={styles.reveal} id="review-notes" ref={lowerRow} data-reviews-revealed={revealed}
        inert={!revealed} aria-hidden={!revealed || undefined}>
        <MarqueeRow reviews={reviews.slice(split)} rowIndex={1} phases={phases} paused={paused || !revealed} />
      </div>
    </div>
    <div className={styles.marqueeActions}>
      <ScrollDown onClick={advance} toStore={revealed} />
      <button type="button" className={styles.pause} aria-label={pauseLabel} title={pauseLabel} onClick={() => setPaused(!paused)}>
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.7"
          strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d={paused ? 'm6 4 8 5-8 5Z' : 'M6 4v10M12 4v10'} />
        </svg>
      </button>
    </div>
  </>;
}

function OpenNotes({ reviews }: { reviews: Review[] }) {
  const rest = useRef<HTMLDivElement>(null);
  function continueReading() {
    const next = rest.current?.querySelector('article');
    next?.focus({ preventScroll: true });
    next?.scrollIntoView({ block: 'start' });
  }
  return <>
    <div className={styles.notes}>
      {reviews.slice(0, columns).map(review => <Note key={review.id} review={review} />)}
    </div>
    {reviews.length > columns && <>
      <ScrollDown onClick={continueReading} />
      <div className={styles.notes} id="review-notes" ref={rest}>
        {reviews.slice(columns).map(review => <Note key={review.id} review={review} />)}
      </div>
    </>}
  </>;
}

// The little plane above his phone in the last scene carries into Reviews.
function PaperPlane() {
  return <svg className={styles.flight} data-review-flight aria-hidden="true" viewBox="0 0 256 54"
    fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path className={styles.trail} stroke="#b54d65" strokeWidth="1.8" strokeDasharray="4 5"
      d="M9 33C45 7 75 36 107 36C142 36 143 7 126 9C109 11 121 48 162 37Q182 32 202 27" />
    <g className={styles.plane}>
      <path d="M199 19 246 7 228 44 217 32 205 39 208 26Z" fill="#fff8e9" stroke="#573934" strokeWidth="1.8" />
      <path d="M208 26 246 7 217 32 205 39Z" fill="#f7c3a5" stroke="#573934" strokeWidth="1.5" />
      <path d="M205 39 213 29 217 32Z" fill="#ab736b" stroke="#573934" strokeWidth="1.4" />
      <path d="M229 32Q219 28 224 25Q226 24 228 26Q229 21 232 23Q235 25 229 32Z" stroke="#9b354b" fill="#dc7987" />
    </g>
  </svg>;
}

export function UserReviews() {
  const { key } = useLocation();
  const catalog = useRouteLoaderData<typeof loader>('root')?.catalog;
  const layout = useSyncExternalStore(subscribeLayout, reviewLayout, () => 'list' as const);
  const [previous] = useState(() => lastVisit?.key === key ? lastVisit : undefined);
  const phases = useRef<[number, number]>(previous?.phases ?? [0, 0]).current;
  const [selected, select] = useState(previous?.selected);
  const [items, setItems] = useState<PublicReview[] | null>();
  const [attempt, setAttempt] = useState(0);
  const section = useRef<HTMLElement>(null);
  const loadingHeight = useRef(0);

  useEffect(() => { lastVisit = { key, selected, count: items?.length, phases }; }, [key, selected, items, phases]);
  useLayoutEffect(() => {
    const paper = section.current;
    if (!paper || layout === 'row') return;
    // On Back the router restores scroll before the reviews finish loading.
    // Reserve the space above the store so native anchoring won't move it twice.
    return () => {
      if (lastVisit?.key === key) {
        const { width, height } = paper.getBoundingClientRect();
        lastVisit.size = { width, height };
      }
    };
  }, [key, layout]);
  useLayoutEffect(() => {
    const paper = section.current;
    if (layout !== 'row' || !paper) return;
    if (items === undefined) {
      loadingHeight.current = paper.offsetHeight;
      return;
    }
    // Desktop scroll anchoring is disabled during the story. If the review
    // count changes while a reader is below it, keep their content in place.
    const before = loadingHeight.current;
    loadingHeight.current = 0;
    if (before && paper.offsetHeight !== before && paper.getBoundingClientRect().top + before <= 1) {
      window.scrollBy({ top: paper.offsetHeight - before, behavior: 'instant' });
    }
  }, [items, layout]);
  useEffect(() => {
    let active = true;
    void backendRequest<{ reviews: PublicReview[] }>('reviews.featured', { limit: 24 })
      .then(result => { if (active) setItems(result.reviews); })
      .catch(() => { if (active) setItems(null); });
    return () => { active = false; };
  }, [attempt]);

  const reviews = items?.map(item => ({
    ...item, slug: catalog?.products.find(product => product.published && product.id === item.product_id)?.slug,
  }));
  // Reserve the reading space during loading and when returning from a gift.
  const count = items === undefined ? previous?.count : reviews?.length ?? 0;
  const scrolling = layout === 'row' && (count === undefined || count > columns);
  return <section ref={section} id="reviews" className={styles.section} aria-labelledby="reviews-title" data-reviews
    style={items === undefined && previous?.size && previous.size.width === window.innerWidth
      ? { height: previous.size.height } : undefined}
    data-aura-section="reviews" data-scroll-notes={scrolling || undefined}>
    <PaperPlane />
    <div className={styles.inner} data-review-panel>
      <p className={styles.label}>
        <span className={styles.labelHearts} aria-hidden="true"><span /><span /><span /><span /></span>
        Customer reviews
      </p>
      {/* CSS selects the title before hydration, while the reviews load. */}
      <h2 id="reviews-title" className={styles.heading}>
        <span className={styles.portrait}>Your side</span><span className={styles.landscape}>Some words</span>{' '}
        <em>
          <span className={styles.portrait}>of the story.</span><span className={styles.landscape}>stay with us.</span>
          <svg aria-hidden="true" viewBox="0 0 220 15" preserveAspectRatio="none">
            <path d="M2 14Q82 -6 218 8Q130 3 2 14M34 13Q125 1 201 11Q106 6 34 13" />
          </svg>
        </em>
      </h2>
      {items === undefined ? <LoadingSkeleton className={styles.loading} label="Loading customer stories…" /> :
        reviews?.length ? (layout === 'postcard'
          ? <Postcard reviews={reviews} selected={selected} select={select} />
          : scrolling ? <ScrollingNotes reviews={reviews} phases={phases} /> : <OpenNotes reviews={reviews} />
        ) : <div className={styles.empty} role="status">
          <p>Words are on their way.</p>
          <span>{items === null ? 'Customer stories are temporarily unavailable.' : 'Featured customer reviews will appear here when customers share their experiences.'}</span>
          {items === null && <button type="button" className={styles.link} onClick={() => {
            setItems(undefined);
            setAttempt(attempt + 1);
          }}>Try again<Arrow /></button>}
        </div>}
    </div>
    {scrolling && <div className={styles.revealSpace} data-review-reveal-space aria-hidden="true" />}
  </section>;
}
