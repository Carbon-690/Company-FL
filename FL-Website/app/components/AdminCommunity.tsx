import { LoadingSkeleton, LoadingIndicator } from './LoadingSkeleton';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { backendRequest } from '../lib/backend';
import styles from './AdminPanels.module.css';

type Member = { user_id: string; email: string; username: string | null; created_at?: string };

function dateLabel(value: string) {
  return new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

export function AdminMembers() {
  const [members, setMembers] = useState<Member[] | null>(null);
  const [email, setEmail] = useState('');
  const [candidate, setCandidate] = useState<Member | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState('');
  const [listError, setListError] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const result = await backendRequest<{ members: Member[] }>('admin.members.list');
    setMembers(result.members);
  }, []);

  useEffect(() => {
    let active = true;
    backendRequest<{ members: Member[] }>('admin.members.list').then(result => {
      if (active) setMembers(result.members);
    }).catch(failure => {
      if (active) setListError(failure instanceof Error ? failure.message : 'Admin membership could not be loaded.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function refresh() {
    if (loading || pending) return;
    setLoading(true);
    setListError('');
    try { await load(); }
    catch (failure) { setListError(failure instanceof Error ? failure.message : 'Admin membership could not be refreshed.'); }
    finally { setLoading(false); }
  }

  async function lookup(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    setPending('lookup');
    setError('');
    setCandidate(null);
    setNotice('');
    try {
      const result = await backendRequest<{ member?: Member; user?: Member; candidate?: Member }>('admin.members.lookup', { email: email.trim() });
      setCandidate(result.member || result.user || result.candidate || null);
      if (!result.member && !result.user && !result.candidate) setNotice('No verified account found for that email.');
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'This verified account could not be found.'); }
    finally { setPending(''); }
  }

  async function appoint() {
    if (pending || !candidate) return;
    setPending('appoint');
    setError('');
    setNotice('');
    try {
      await backendRequest('admin.members.add', { user_id: candidate.user_id });
      setCandidate(null);
      setEmail('');
      setNotice('Administrator appointed. The action has been recorded.');
      try { await load(); setListError(''); }
      catch { setListError('The administrator was appointed, but the member list could not be refreshed. Refresh members to see the latest list.'); }
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'This administrator could not be appointed.'); }
    finally { setPending(''); }
  }

  return <div className={styles.panel}>
    <div className={styles.toolbar}>
      <p className={styles.intro}>Manage the people who can administer Forever Link.</p>
      <button type="button" className={styles.secondary} disabled={loading || Boolean(pending)} onClick={() => void refresh()}>{loading ? <LoadingIndicator>Refreshing…</LoadingIndicator> : 'Refresh members'}</button>
    </div>
    <div className={styles.membersLayout}>
      <section className={styles.memberDirectory} aria-labelledby="members-heading" aria-busy={loading}>
        <div className={styles.sectionHeading}><h2 id="members-heading">Administrators {members && <span className={styles.count}>{members.length}</span>}</h2></div>
        {listError && <p className={styles.error} role="alert">{listError}</p>}
        {loading && !members && <LoadingSkeleton variant="list" label="Loading administrators…" />}
        {!loading && !members && <div className={styles.empty}><h3>Member list is unavailable</h3><p>Use Refresh members to try again.</p></div>}
        {members && (members.length ? <ul className={styles.recordList}>{members.map(member => <li key={member.user_id} className={styles.memberRecord}>
          <span className={styles.avatar} aria-hidden="true">{(member.username || member.email).slice(0, 1).toUpperCase()}</span>
          <div className={styles.memberDetails}><div className={styles.recordHeading}><h3>{member.username || member.email}</h3><span className={styles.badge}>Administrator</span></div>{member.username && <p className={styles.meta}>{member.email}</p>}{member.created_at && <p className={styles.meta}>Appointed <time dateTime={member.created_at}>{dateLabel(member.created_at)}</time></p>}<p className={styles.reference}>{member.user_id}</p></div>
        </li>)}</ul> : <div className={styles.empty}><h3>No administrators returned</h3><p>Refresh members to check the current membership.</p></div>)}
      </section>

      <section className={styles.lookupPanel} aria-labelledby="lookup-heading">
        <p className={styles.eyebrow}>Team access</p>
        <h2 id="lookup-heading">Appoint an administrator</h2>
        <p className={styles.sectionDescription}>Find an existing account with a verified email, then confirm the appointment.</p>
        <form className={styles.lookupForm} onSubmit={lookup}>
          <label htmlFor="admin-member-email">Verified account email</label>
          <input id="admin-member-email" type="email" required maxLength={254} autoComplete="off" placeholder="name@example.com" value={email} onChange={event => { setEmail(event.target.value); setCandidate(null); }} disabled={Boolean(pending)} />
          <button className={styles.secondary} disabled={Boolean(pending)}>{pending === 'lookup' ? <LoadingIndicator>Finding account…</LoadingIndicator> : 'Find verified account'}</button>
        </form>
        {candidate && <div className={styles.confirmation}>
          <span className={styles.badge} data-tone="success">Verified account found</span>
          <h3>Appoint this administrator?</h3>
          {candidate.username && <p className={styles.candidateName}>{candidate.username}</p>}
          <p className={styles.candidateEmail}>{candidate.email}</p>
          <p className={styles.reference}>{candidate.user_id}</p>
          <p className={styles.sectionDescription}>This account will have the same admin powers as you, including appointing more administrators.</p>
          <div className={styles.confirmationActions}><button type="button" className={styles.button} disabled={Boolean(pending)} onClick={() => void appoint()}>{pending === 'appoint' ? <LoadingIndicator>Appointing…</LoadingIndicator> : 'Appoint administrator'}</button><button type="button" className={styles.textButton} disabled={Boolean(pending)} onClick={() => setCandidate(null)}>Cancel</button></div>
        </div>}
        {error && <p className={styles.error} role="alert">{error}</p>}
        {notice && <p className={styles.success} role="status">{notice}</p>}
        <p className={styles.accessNote}>Administrators can appoint other verified accounts. Another administrator cannot remove or disable admin access.</p>
      </section>
    </div>
  </div>;
}

type Review = { id: string; product_title: string; attribution: string; rating: number; body: string; created_at: string; is_featured: boolean };

export function AdminReviews() {
  const [reviews, setReviews] = useState<Review[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    const result = await backendRequest<{ reviews: Review[] }>('admin.reviews.list');
    setReviews(result.reviews);
  }, []);

  useEffect(() => {
    let active = true;
    backendRequest<{ reviews: Review[] }>('admin.reviews.list').then(result => {
      if (active) setReviews(result.reviews);
    }).catch(failure => {
      if (active) setError(failure instanceof Error ? failure.message : 'Reviews could not be loaded.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function refresh() {
    if (loading || pending) return;
    setLoading(true);
    setError('');
    try { await load(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Reviews could not be refreshed.'); }
    finally { setLoading(false); }
  }

  async function feature(review: Review) {
    if (pending || loading) return;
    setPending(review.id);
    setError('');
    setNotice('');
    try {
      await backendRequest('admin.reviews.feature', { review_id: review.id, is_featured: !review.is_featured });
      setReviews(current => current?.map(item => item.id === review.id ? { ...item, is_featured: !review.is_featured } : item) || null);
      setNotice(review.is_featured ? 'Review removed from the homepage selection.' : 'Review added to the homepage selection.');
      try { await load(); }
      catch { setError('The homepage selection was saved, but reviews could not be refreshed. Refresh to see the latest list.'); }
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'The homepage selection could not be saved.'); }
    finally { setPending(''); }
  }

  return <div className={styles.panel}>
    <div className={styles.toolbar}>
      <p className={styles.intro}>Choose customer reviews to feature on the homepage.</p>
      <button type="button" className={styles.secondary} disabled={loading || Boolean(pending)} onClick={() => void refresh()}>{loading ? <LoadingIndicator>Refreshing…</LoadingIndicator> : 'Refresh reviews'}</button>
    </div>
    <p className={styles.contextNote}>Reviews are published immediately on their gift page. Featured reviews, including custom-order reviews, also appear on the homepage.</p>
    {error && <p className={styles.error} role="alert">{error}</p>}
    {notice && <p className={styles.success} role="status">{notice}</p>}
    <section className={styles.reviewSection} aria-label="Customer reviews" aria-busy={loading}>
      {reviews && <div className={styles.listSummary}><span>{reviews.length} {reviews.length === 1 ? 'review' : 'reviews'} loaded</span><span>{reviews.filter(review => review.is_featured).length} featured</span></div>}
      {loading && !reviews && <LoadingSkeleton variant="list" label="Loading reviews…" />}
      {!loading && !reviews && <div className={styles.empty}><h2>Reviews are unavailable</h2><p>Use Refresh reviews to try loading them again.</p></div>}
      {reviews && (reviews.length ? <ul className={styles.recordList}>{reviews.map(review => <li key={review.id} className={styles.reviewRecord}>
        <div className={styles.reviewContent}>
          <div className={styles.recordHeading}><h2>{review.product_title || 'Custom order'}</h2><span className={styles.badge} data-tone={review.is_featured ? 'featured' : 'neutral'}>{review.is_featured ? 'Featured on homepage' : 'Not featured'}</span></div>
          <div className={styles.reviewMeta}><span className={styles.reviewAttribution}>{review.attribution}</span><span className={styles.rating}><span aria-hidden="true">★</span> {review.rating}<span className={styles.ratingTotal}> / 5</span></span><time dateTime={review.created_at}>{dateLabel(review.created_at)}</time></div>
          <p className={styles.reviewBody}>{review.body}</p>
          <button type="button" className={review.is_featured ? styles.secondary : styles.button} disabled={loading || Boolean(pending)} onClick={() => void feature(review)}>{pending === review.id ? <LoadingIndicator>Saving selection…</LoadingIndicator> : review.is_featured ? 'Unfeature from homepage' : 'Feature on homepage'}</button>
        </div>
      </li>)}</ul> : <div className={styles.empty}><h2>No reviews yet</h2><p>Published customer reviews will appear here, ready for homepage selection.</p></div>)}
    </section>
  </div>;
}
