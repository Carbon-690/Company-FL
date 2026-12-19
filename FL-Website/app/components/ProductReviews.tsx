import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { backendRequest } from '../lib/backend';
import type { PublicReview } from '../lib/community';
import { ArrowIcon, CloseIcon } from './icons';
import { LoadingIndicator, LoadingSkeleton } from './LoadingSkeleton';
import { Avatar } from './Avatar';
import styles from './ProductReviews.module.css';

const reviewDate = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
type ReviewRecords = { reviews: PublicReview[]; total: number; average: number | null };
export type ReviewSummary = Pick<ReviewRecords, 'total' | 'average'>;
type ReviewProps = { productId: string; onSummary?: (summary: ReviewSummary | null) => void };
type VoteState = { pending?: boolean; error?: string };
type ReviewActions = { votes: Record<string, VoteState>; canVote: boolean; authLoading: boolean; onHelpful: (review: PublicReview) => Promise<void> };

function CheckIcon() {
  return <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="7" fill="currentColor" /><path d="m4.5 8 2.2 2.2 4.8-4.6" fill="none" stroke="#fffaf4" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function Stars({ rating }: { rating: number }) {
  return <span className={styles.stars} role="img" aria-label={`${rating.toFixed(1)} out of 5 stars`}>
    {Array.from({ length: 5 }, (_, index) => <svg key={index} viewBox="0 0 24 24" fill={index < Math.round(rating) ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" aria-hidden="true"><path d="m12 2 3.1 6.3 7 .9-5.1 5 1.2 7L12 18l-6.2 3.2 1.2-7-5.1-5 7-.9L12 2Z" /></svg>)}
  </span>;
}

function RatingSummary({ average, total }: { average: number | null; total: number }) {
  if (average === null || !total) return null;
  return <div className={styles.ratingSummary}><strong>{average.toFixed(1)}</strong><Stars rating={average} /><span className={styles.summaryLabel}>Based on {total} customer {total === 1 ? 'review' : 'reviews'}</span></div>;
}

function ReviewEntry({ review, full = false, votes, canVote, authLoading, onHelpful }: { review: PublicReview; full?: boolean } & ReviewActions) {
  const vote = votes[review.id];
  const voted = review.viewer_has_voted === true;
  const count = review.helpful_count ?? 0;
  return <article className={styles.review} data-full={full} aria-label={`Review by ${review.attribution}`}>
    <div className={styles.reviewTop}><Stars rating={review.rating} /><time dateTime={review.created_at}>{reviewDate.format(new Date(review.created_at))}</time></div>
    <div className={styles.attribution}>
      <Avatar id={review.avatar_id} />
      <div className={styles.author}>
        <span className={styles.name}>{review.attribution}</span>
        {review.verified_purchase === true ? <span className={styles.verified} title="Purchase confirmed for this gift"><CheckIcon />Verified purchaser</span> : null}
      </div>
    </div>
    <blockquote><p>“{review.body}”</p></blockquote>
    <button type="button" className={styles.helpful} aria-pressed={voted} aria-busy={vote?.pending || false} aria-label={`${voted ? 'Thanks for your feedback' : 'Helpful'} (${count})`} disabled={voted || vote?.pending || authLoading} onClick={() => void onHelpful(review)}>
      {voted ? <><CheckIcon />Thanks for your feedback</> : vote?.pending ? <LoadingIndicator>Saving…</LoadingIndicator> : 'Helpful'}<span className={styles.helpfulCount}>({count})</span>
    </button>
    {vote?.error ? <p role="status" className={styles.voteMessage}>{vote.error}{!canVote ? <> <Link to="/account">Sign in</Link></> : null}</p> : null}
  </article>;
}

function ReviewsPanel({ reviews, total, average, trigger, onClose, actions, loadingMore, loadError, onLoadMore }: { reviews: readonly PublicReview[]; total: number; average: number | null; trigger: HTMLButtonElement | null; onClose: () => void; actions: ReviewActions; loadingMore: boolean; loadError: string; onLoadMore: () => void }) {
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
    onKeyDown={event => {
      if (event.key !== 'Tab') return;
      const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], [tabindex="0"]')).filter(element => element.getClientRects().length > 0);
      const first = controls[0], last = controls.at(-1);
      if (event.shiftKey && document.activeElement === first && last) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last && first) { event.preventDefault(); first.focus(); }
    }}
    onCancel={event => { event.preventDefault(); requestClose(); }}
    onClick={event => {
      if (event.target !== event.currentTarget) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) requestClose();
    }}>
    <div className={styles.panelLayout}>
      <header className={styles.panelHeader}>
        <div><h2 id={`${id}-title`}>Community <em>stories.</em><span className={styles.count}>{total}</span></h2><RatingSummary average={average} total={total} /><p id={`${id}-description`}>{reviews.length < total ? `Showing ${reviews.length} of ${total} customer reviews.` : 'Words from people who experienced this gift.'}</p></div>
        <button ref={close} type="button" className={styles.close} aria-label="Close reviews" onClick={requestClose}><CloseIcon /></button>
      </header>
      <div className={styles.panelContent} tabIndex={0} aria-label="All reviews">
        {reviews.map(review => <ReviewEntry key={review.id} review={review} full {...actions} />)}
        {loadError ? <p role="status" className={styles.voteMessage}>{loadError}</p> : null}
        {loadingMore ? <LoadingSkeleton variant="list" count={2} label="Loading more reviews…" /> : null}
        {reviews.length < total ? <div className={styles.readMoreArea}><button className={styles.readMore} type="button" disabled={loadingMore} onClick={onLoadMore}>{loadingMore ? <LoadingIndicator>Loading…</LoadingIndicator> : 'Load more reviews'}</button></div> : null}
        <p className={styles.endNote}>A little thought can leave a lasting feeling.</p>
      </div>
    </div>
  </dialog>;
}

export function ProductReviews({ productId, onSummary }: ReviewProps) {
  const { user, loading } = useAuth();
  // A different account must never inherit another viewer's vote or pending state.
  return <ReviewsForViewer key={`${productId}:${user?.id ?? 'public'}`} productId={productId} onSummary={onSummary} canVote={Boolean(user)} authLoading={loading} />;
}

function ReviewsForViewer({ productId, onSummary, canVote, authLoading }: ReviewProps & { canVote: boolean; authLoading: boolean }) {
  const [open, setOpen] = useState(false);
  const [records, setRecords] = useState<ReviewRecords>({ reviews: [], total: 0, average: null });
  const [votes, setVotes] = useState<Record<string, VoteState>>({});
  const pendingVotes = useRef(new Set<string>());
  const active = useRef(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const morePending = useRef(false);
  const [loadError, setLoadError] = useState('');
  const [retry, setRetry] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    let current = true;
    active.current = true;
    setLoading(true); setError('');
    void backendRequest<ReviewRecords>('reviews.list', { product_id: productId, limit: 100 }).then(result => {
      if (current) { setRecords(result); setLoading(false); }
    }).catch(failure => { if (current) { setError(failure instanceof Error ? failure.message : 'Reviews are temporarily unavailable.'); setLoading(false); } });
    return () => { current = false; active.current = false; };
  }, [productId, retry]);

  // The heading and review list use the same response, including after a retry or pagination.
  const { average, total } = records;
  useEffect(() => {
    onSummary?.(!loading && !error && total > 0 && average != null ? { average, total } : null);
  }, [onSummary, loading, error, average, total]);

  async function helpful(review: PublicReview) {
    if (review.viewer_has_voted || pendingVotes.current.has(review.id)) return;
    if (!canVote) { setVotes(previous => ({ ...previous, [review.id]: { error: 'Sign in with a verified account to mark a review helpful.' } })); return; }
    pendingVotes.current.add(review.id);
    setVotes(previous => ({ ...previous, [review.id]: { pending: true } }));
    try {
      const result = await backendRequest<{ review_id: string; helpful_count: number; viewer_has_voted: boolean }>('reviews.helpful', { review_id: review.id });
      if (active.current) {
        setRecords(previous => ({ ...previous, reviews: previous.reviews.map(item => item.id === result.review_id ? { ...item, helpful_count: result.helpful_count, viewer_has_voted: result.viewer_has_voted } : item) }));
        setVotes(previous => ({ ...previous, [review.id]: {} }));
      }
    } catch (failure) {
      if (active.current) setVotes(previous => ({ ...previous, [review.id]: { error: failure instanceof Error ? failure.message : 'Your feedback could not be saved. Please try again.' } }));
    } finally { pendingVotes.current.delete(review.id); }
  }

  async function loadMore() {
    if (morePending.current) return;
    morePending.current = true; setLoadingMore(true); setLoadError('');
    try {
      const result = await backendRequest<ReviewRecords>('reviews.list', { product_id: productId, limit: 100, offset: records.reviews.length });
      if (active.current) setRecords(previous => {
        const existing = new Set(previous.reviews.map(review => review.id));
        return { ...result, reviews: [...previous.reviews, ...result.reviews.filter(review => !existing.has(review.id))] };
      });
    } catch (failure) {
      if (active.current) setLoadError(failure instanceof Error ? failure.message : 'More reviews could not be loaded. Please try again.');
    } finally { morePending.current = false; if (active.current) setLoadingMore(false); }
  }
  const actions: ReviewActions = { votes, canVote, authLoading, onHelpful: helpful };
  return <section className={styles.section} aria-label="Community reviews">
    <h2 className={styles.heading}>Reviews</h2>
    {!loading && !error ? <RatingSummary average={records.average} total={records.total} /> : null}
    {loading && !records.reviews.length ? <LoadingSkeleton variant="list" count={4} label="Loading reviews…" /> : error ? <><p role="status">Reviews are temporarily unavailable.</p><button type="button" className={styles.helpful} onClick={() => setRetry(value => value + 1)}>Try again</button></> : records.reviews.length ? <>
      {loading ? <LoadingIndicator>Updating reviews…</LoadingIndicator> : null}
      <div className={styles.previewGrid}>{records.reviews.slice(0, 4).map(review => <ReviewEntry key={review.id} review={review} {...actions} />)}</div>
      {records.total > 4 ? <div className={styles.readMoreArea}><button ref={trigger} className={styles.readMore} type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>Read more <ArrowIcon /></button></div> : null}
    </> : <p>No reviews yet. Purchasers can share their experience from their account after release.</p>}
    {open ? <ReviewsPanel reviews={records.reviews} total={records.total} average={records.average} trigger={trigger.current} onClose={() => setOpen(false)} actions={actions} loadingMore={loadingMore} loadError={loadError} onLoadMore={() => void loadMore()} /> : null}
  </section>;
}
