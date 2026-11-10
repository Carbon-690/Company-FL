import { useEffect, useId, useRef, useState } from 'react';
import { backendRequest } from '../lib/backend';
import type { PublicReview } from '../lib/community';
import { ArrowIcon, CloseIcon } from './icons';
import styles from './ProductReviews.module.css';

const reviewDate = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

function Stars({ rating }: { rating: number }) {
  return <span className={styles.stars} role="img" aria-label={`${rating.toFixed(1)} out of 5 stars`}>
    {Array.from({ length: 5 }, (_, index) => <svg key={index} viewBox="0 0 24 24" fill={index < Math.round(rating) ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" aria-hidden="true"><path d="m12 2 3.1 6.3 7 .9-5.1 5 1.2 7L12 18l-6.2 3.2 1.2-7-5.1-5 7-.9L12 2Z" /></svg>)}
  </span>;
}

function RatingSummary({ average, total }: { average: number | null; total: number }) {
  if (average === null || !total) return null;
  return <div className={styles.ratingSummary} title={`Average of ${total} purchaser reviews`}><strong>{average.toFixed(1)}</strong><Stars rating={average} /><span>({total})</span></div>;
}

function ReviewEntry({ review, full = false }: { review: PublicReview; full?: boolean }) {
  return <article className={styles.review} data-full={full} aria-label={`Review by ${review.attribution}`}>
    <div className={styles.reviewTop}><Stars rating={review.rating} /><time dateTime={review.created_at}>{reviewDate.format(new Date(review.created_at))}</time></div>
    <div className={styles.attribution}>
      <span className={styles.name}>{review.attribution}</span>
      <span className={styles.verified} title="Purchased this gift"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="currentColor" /><path d="m4.5 8 2.2 2.2 4.8-4.6" fill="none" stroke="#fffaf4" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>Verified purchaser</span>
    </div>
    <blockquote><p>“{review.body}”</p></blockquote>
  </article>;
}

function ReviewsPanel({ reviews, total, average, trigger, onClose }: { reviews: readonly PublicReview[]; total: number; average: number | null; trigger: HTMLButtonElement | null; onClose: () => void }) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const exit = useRef<Animation | null>(null);

  useEffect(() => {
    const element = dialog.current!;
    const previousOverflow = document.body.style.overflow;
    element.showModal();
    document.body.style.overflow = 'hidden';
    close.current?.focus({ preventScroll: true });
    return () => {
      exit.current?.cancel();
      element.close();
      document.body.style.overflow = previousOverflow;
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [trigger]);

  function requestClose() {
    if (exit.current) return;
    const element = dialog.current;
    if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { onClose(); return; }
    element.dataset.closing = 'true';
    exit.current = element.animate([
      { transform: 'translateX(0)' },
      { transform: 'translateX(100%)' },
    ], { duration: 220, easing: 'cubic-bezier(.4, 0, 1, 1)', fill: 'forwards' });
    exit.current.onfinish = onClose;
  }

  return <dialog ref={dialog} className={styles.panel} aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`}
    onCancel={event => { event.preventDefault(); requestClose(); }}
    onClick={event => {
      if (event.target !== event.currentTarget) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) requestClose();
    }}>
    <div className={styles.panelLayout}>
      <header className={styles.panelHeader}>
        <div><h2 id={`${id}-title`}>Community <em>stories.</em><span className={styles.count}>{reviews.length}</span></h2><RatingSummary average={average} total={total} /><p id={`${id}-description`}>{reviews.length < total ? `The latest ${reviews.length} of ${total} purchaser reviews.` : 'Words from people who purchased this gift.'}</p></div>
        <button ref={close} type="button" className={styles.close} aria-label="Close reviews" onClick={requestClose}><CloseIcon /></button>
      </header>
      <div className={styles.panelContent} tabIndex={0} aria-label="All reviews">
        {reviews.map(review => <ReviewEntry key={review.id} review={review} full />)}
        <p className={styles.endNote}>A little thought can leave a lasting feeling.</p>
      </div>
    </div>
  </dialog>;
}

export function ProductReviews({ productId }: { productId: string }) {
  const [open, setOpen] = useState(false);
  const [records, setRecords] = useState<{ reviews: PublicReview[]; total: number; average: number | null }>({ reviews: [], total: 0, average: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    let active = true;
    setLoading(true); setError('');
    void backendRequest<typeof records>('reviews.list', { product_id: productId, limit: 100 }).then(result => {
      if (active) { setRecords(result); setLoading(false); }
    }).catch(failure => { if (active) { setError(failure instanceof Error ? failure.message : 'Reviews are temporarily unavailable.'); setLoading(false); } });
    return () => { active = false; };
  }, [productId]);
  return <section className={styles.section} aria-label="Community reviews">
    <h2 className={styles.heading}>Reviews</h2>
    <RatingSummary average={records.average} total={records.total} />
    {loading ? <p role="status">Loading reviews…</p> : error ? <p role="status">Reviews are temporarily unavailable.</p> : records.reviews.length ? <>
      <div className={styles.previewGrid}>{records.reviews.slice(0, 4).map(review => <ReviewEntry key={review.id} review={review} />)}</div>
      {records.total > 4 ? <div className={styles.readMoreArea}><button ref={trigger} className={styles.readMore} type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>Read more <ArrowIcon /></button></div> : null}
    </> : <p>No reviews yet. Purchasers can share their experience from their account after release.</p>}
    {open ? <ReviewsPanel reviews={records.reviews} total={records.total} average={records.average} trigger={trigger.current} onClose={() => setOpen(false)} /> : null}
  </section>;
}
