import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { backendRequest } from '../lib/backend';
import type { PublicReview } from '../lib/community';
import { ArrowIcon } from './icons';
import { ReviewAuraBackdrop } from './AuraBackground';
import { LoadingSkeleton } from './LoadingSkeleton';
import { useReviewCarousel } from './useReviewCarousel';
import { useDesktopMotion } from './desktop-motion';
import styles from './UserReviews.module.css';

function ReviewCard({ review, index, count, visible }: { review: PublicReview; index: number; count: number; visible: boolean }) {
  const initials = review.attribution.split(/\s+/).filter(Boolean).slice(0, 2).map(word => word[0]).join('');
  const rating = review.rating !== undefined && Number.isFinite(review.rating) && review.rating >= 0 && review.rating <= 5 ? review.rating : undefined;
  return <li className={styles.card} data-review-card data-emphasis={index % 5 === 0 || index % 5 === 2}
    aria-roledescription="slide" aria-label={`Review ${index + 1} of ${count}`} aria-hidden={!visible} inert={!visible}>
    <span className={styles.quotation} aria-hidden="true">“</span>
    <blockquote className={styles.quote}><p>{review.body}</p></blockquote>
    <div className={styles.detail}>
      {rating !== undefined
        ? <span className={styles.rating} aria-label={`${rating} out of 5 stars`}><span aria-hidden="true">★</span><span>{rating.toFixed(1)} / 5</span></span>
        : <span>{review.product_title}</span>}
    </div>
    <div className={styles.attribution}>
      <span className={styles.avatar} aria-hidden="true">{initials}
      </span>
      <div className={styles.customer}><span className={styles.name}>{review.attribution}</span>
        <span className={styles.location}>{review.product_title}</span>
      </div>
      <span className={styles.brand} aria-hidden="true">fl<span>.</span></span>
    </div>
  </li>;
}

function AnimatedReviews({ reviews }: { reviews: readonly PublicReview[] }) {
  const viewport = useRef<HTMLDivElement>(null);
  const pointer = useRef<{ id: number; x: number; y: number; card: HTMLElement | null } | null>(null);
  const carousel = useReviewCarousel(reviews.length, viewport);
  const endDrag = () => {
    pointer.current?.card?.removeAttribute('data-held');
    viewport.current?.style.removeProperty('--review-drag');
    delete viewport.current?.dataset.dragging;
  };
  const copies = carousel.canMove ? [0, 1, 2] : [0];
  const arrow = (direction: 1 | -1) => <button type="button"
    className={`${styles.sideArrow} ${direction < 0 ? styles.sidePrevious : styles.sideNext}`}
    aria-label={`${direction < 0 ? 'Previous' : 'Next'} review, side control`}
    onClick={() => carousel.move(direction)} disabled={!carousel.canMove}>
    <ArrowIcon className={direction < 0 ? styles.back : undefined} />
  </button>;

  return <div className={styles.carousel}
    onFocusCapture={() => { if (!pointer.current) carousel.setFocused(true); }}
    onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) carousel.setFocused(false); }}>
    {arrow(-1)}
    <div ref={viewport} className={styles.viewport} data-overflow={carousel.canMove} tabIndex={carousel.canMove ? 0 : undefined} role="group" aria-label="Review cards; use left and right arrow keys"
      style={{ '--review-count': reviews.length } as CSSProperties}
      onKeyDown={event => {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.preventDefault(); carousel.move(event.key === 'ArrowRight' ? 1 : -1);
        }
      }}
      onClick={event => {
        if (event.detail > 0 && document.activeElement === event.currentTarget) event.currentTarget.blur();
      }}
      onPointerDown={event => {
        if (event.isPrimary && event.pointerType !== 'mouse') {
          const card = (event.target as HTMLElement).closest<HTMLElement>('[data-review-card]');
          pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY, card };
          card?.setAttribute('data-held', 'true');
          carousel.setDragging(true);
          event.currentTarget.setPointerCapture(event.pointerId);
        }
      }}
      onPointerMove={event => {
        const start = pointer.current;
        if (!start || start.id !== event.pointerId) return;
        const x = event.clientX - start.x, y = event.clientY - start.y;
        if (Math.hypot(x, y) > 12) start.card?.removeAttribute('data-held');
        if (!carousel.canMove) return;
        if (Math.abs(x) > 12 && Math.abs(x) > Math.abs(y) * 1.4) {
          event.currentTarget.dataset.dragging = 'true';
          event.currentTarget.style.setProperty('--review-drag', `${Math.max(-carousel.step, Math.min(carousel.step, x))}px`);
        }
      }}
      onPointerUp={event => {
        const start = pointer.current;
        endDrag();
        pointer.current = null;
        carousel.setDragging(false);
        if (document.activeElement === event.currentTarget) event.currentTarget.blur();
        if (!start || start.id !== event.pointerId) return;
        const x = event.clientX - start.x, y = event.clientY - start.y;
        if (Math.abs(x) > 40 && Math.abs(x) > Math.abs(y) * 1.4) carousel.move(x < 0 ? 1 : -1);
      }}
      onPointerCancel={() => { endDrag(); pointer.current = null; carousel.setDragging(false); }}
      onContextMenu={event => { if ((event.target as HTMLElement).closest('[data-review-card][data-held]')) event.preventDefault(); }}>
      <ol className={styles.track} style={{ transform: 'translate3d(calc(var(--review-offset, 0px) + var(--review-drag, 0px)),0,0)',
        transition: carousel.animate && !carousel.reduced ? undefined : 'none' }}
        onTransitionEnd={event => { if (event.target === event.currentTarget && event.propertyName === 'transform') carousel.finish(); }}>
        {copies.flatMap(copy => reviews.map((review, index) => {
          const physical = copy * reviews.length + index;
          const shown = !carousel.canMove || physical >= carousel.position && physical < carousel.position + carousel.visible;
          return <ReviewCard key={`${copy}-${review.id}`} review={review} index={index} count={reviews.length} visible={shown} />;
        }))}
      </ol>
    </div>
    {arrow(1)}
    <p className="sr-only" aria-live="polite" aria-atomic="true">{carousel.announcement}</p>
  </div>;
}

function NativeReviews({ reviews }: { reviews: readonly PublicReview[] }) {
  const viewport = useRef<HTMLDivElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  useEffect(() => {
    const scroller = viewport.current;
    const track = scroller?.firstElementChild;
    const first = track?.firstElementChild, last = track?.lastElementChild;
    if (!scroller || !first || !last || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.target === first) setAtStart(entry.intersectionRatio >= .98);
        if (entry.target === last) setAtEnd(entry.intersectionRatio >= .98);
      }
    }, { root: scroller, threshold: .98 });
    observer.observe(first);
    observer.observe(last);
    return () => observer.disconnect();
  }, [reviews]);

  function move(direction: 1 | -1) {
    const scroller = viewport.current;
    const first = scroller?.firstElementChild?.firstElementChild as HTMLElement | null;
    const second = first?.nextElementSibling as HTMLElement | null;
    if (first && second) scroller?.scrollBy({ left: direction * (second.offsetLeft - first.offsetLeft) });
  }

  return <div>
    <div ref={viewport} className={`${styles.viewport} ${styles.nativeViewport}`} role="group" aria-label="Review cards; use left and right arrow keys"
      tabIndex={reviews.length > 1 ? 0 : undefined} style={{ '--review-count': reviews.length } as CSSProperties} onKeyDown={event => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        move(event.key === 'ArrowRight' ? 1 : -1);
      }}>
      <ol className={styles.track}>{reviews.map((review, index) => <ReviewCard key={review.id} review={review} index={index} count={reviews.length} visible />)}</ol>
    </div>
    {reviews.length > 1 && <div className={styles.nativeArrows}>
      <button type="button" aria-label="Previous review" aria-disabled={atStart} onClick={() => { if (!atStart) move(-1); }}><ArrowIcon className={styles.back} /></button>
      <button type="button" aria-label="Next review" aria-disabled={atEnd} onClick={() => { if (!atEnd) move(1); }}><ArrowIcon /></button>
    </div>}
  </div>;
}

export function UserReviews() {
  const [reviews, setReviews] = useState<readonly PublicReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const desktopMotion = useDesktopMotion();
  useEffect(() => {
    let active = true;
    void backendRequest<{ reviews: PublicReview[] }>('reviews.featured', { limit: 24 }).then(result => {
      if (active) { setReviews(result.reviews); setLoading(false); }
    }).catch(() => { if (active) { setUnavailable(true); setLoading(false); } });
    return () => { active = false; };
  }, []);

  return <section id="reviews" className={styles.section} aria-labelledby="reviews-title" aria-roledescription="carousel" data-reviews data-aura-section="reviews">
    <ReviewAuraBackdrop />
    <img className={styles.thread} src="/assets/reviews/review-thread.webp" alt="" aria-hidden="true" width="1536" height="1024" loading="lazy" />
    <div className={styles.inner}>
      <div className={styles.topline} aria-hidden="true" />
      <div className={styles.headingRow}>
        <h2 id="reviews-title" className={styles.heading}>Some words<br />{' '}<em>stay with us.</em></h2>
        <div className={styles.introduction}>
          <p>Real stories. Real feelings.<br /><span>Words shared by people who made their moments special.</span></p>
        </div>
      </div>
      {loading ? <LoadingSkeleton variant="cards" count={3} label="Loading customer stories…" /> : reviews.length ? (
        desktopMotion ? <AnimatedReviews reviews={reviews} /> : <NativeReviews reviews={reviews} />
      ) : <div className={styles.empty}><p>Words are on their way.</p><span>{unavailable ? 'Customer stories are temporarily unavailable.' : 'Featured customer reviews will appear here when customers share their experiences.'}</span></div>}
    </div>
  </section>;
}
