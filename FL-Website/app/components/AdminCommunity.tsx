import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { backendRequest } from '../lib/backend';
import styles from '../styles/backend.module.css';

type Member = { user_id: string; email: string; username: string | null; created_at?: string };
export function AdminMembers() {
  const [members, setMembers] = useState<Member[]>([]), [email, setEmail] = useState(''), [candidate, setCandidate] = useState<Member | null>(null), [pending, setPending] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  useEffect(() => { let active = true; backendRequest<{ members: Member[] }>('admin.members.list').then(result => { if (active) setMembers(result.members); }).catch(failure => { if (active) setError(failure instanceof Error ? failure.message : 'Admin membership could not be loaded.'); }); return () => { active = false; }; }, []);
  async function lookup(event: FormEvent) {
    event.preventDefault(); if (pending) return; setPending(true); setError(''); setCandidate(null); setNotice('');
    try { const result = await backendRequest<{ member?: Member; user?: Member; candidate?: Member }>('admin.members.lookup', { email: email.trim() }); setCandidate(result.member || result.user || result.candidate || null); if (!result.member && !result.user && !result.candidate) setNotice('No verified account found for that email.'); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'This verified account could not be found.'); }
    finally { setPending(false); }
  }
  async function appoint() {
    if (pending || !candidate) return; setPending(true); setError(''); setNotice('');
    try { await backendRequest('admin.members.add', { user_id: candidate.user_id }); const result = await backendRequest<{ members: Member[] }>('admin.members.list'); setMembers(result.members); setCandidate(null); setEmail(''); setNotice('Administrator appointed. The action has been recorded.'); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'This administrator could not be appointed.'); }
    finally { setPending(false); }
  }
  return <><p className={styles.notice}>Administrators can appoint other verified accounts. Admin access cannot be removed or disabled by another administrator.</p><div className={styles.grid}>{members.map(member => <article key={member.user_id} className={styles.record}><h3>{member.username || member.email}</h3><p className={styles.muted}>{member.email}</p><span className={styles.reference}>{member.user_id}</span></article>)}</div><form className={styles.form} onSubmit={lookup}><label>Verified account email<input type="email" required maxLength={254} value={email} onChange={event => { setEmail(event.target.value); setCandidate(null); }} disabled={pending} /></label><button className={styles.secondary} disabled={pending}>Find verified account</button></form>{candidate && <article className={styles.record}><h3>Appoint this administrator?</h3><p>{candidate.email}</p><span className={styles.reference}>{candidate.user_id}</span><p className={styles.muted}>This account will have the same admin powers as you, including appointing more administrators.</p><button type="button" className={styles.button} disabled={pending} onClick={() => void appoint()}>Appoint administrator</button></article>}{error && <p className={styles.error} role="alert">{error}</p>}{notice && <p className={styles.success} role="status">{notice}</p>}</>;
}
type Review = { id: string; product_title: string; attribution: string; rating: number; body: string; created_at: string; is_featured: boolean };
export function AdminReviews() {
  const [reviews, setReviews] = useState<Review[]>([]), [pending, setPending] = useState(''), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const load = useCallback(async () => { const result = await backendRequest<{ reviews: Review[] }>('admin.reviews.list'); setReviews(result.reviews); }, []);
  useEffect(() => { let active = true; backendRequest<{ reviews: Review[] }>('admin.reviews.list').then(result => { if (active) setReviews(result.reviews); }).catch(failure => { if (active) setError(failure instanceof Error ? failure.message : 'Reviews could not be loaded.'); }); return () => { active = false; }; }, []);
  async function feature(review: Review) {
    if (pending) return; setPending(review.id); setError(''); setNotice('');
    try { await backendRequest('admin.reviews.feature', { review_id: review.id, is_featured: !review.is_featured }); await load(); setNotice(review.is_featured ? 'Review removed from the homepage selection.' : 'Review added to the homepage selection.'); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'The homepage selection could not be saved.'); }
    finally { setPending(''); }
  }
  return <><p className={styles.muted}>Product reviews appear on their gift page. Featured reviews, including custom-order reviews, appear on the homepage. Customer reviews are published immediately.</p>{reviews.length ? <div className={styles.grid}>{reviews.map(review => <article key={review.id} className={styles.record}><h3>{review.product_title || 'Custom order'}</h3><p className={styles.muted}>{review.attribution} · {review.rating}/5 · {new Date(review.created_at).toLocaleDateString()}</p><p>{review.body}</p><button type="button" className={styles.secondary} disabled={Boolean(pending)} onClick={() => void feature(review)}>{review.is_featured ? 'Unfeature from homepage' : 'Feature on homepage'}</button></article>)}</div> : <p className={styles.muted}>No customer reviews have been published.</p>}{error && <p className={styles.error} role="alert">{error}</p>}{notice && <p className={styles.success} role="status">{notice}</p>}</>;
}
