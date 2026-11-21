import { LoadingIndicator, LoadingSkeleton } from '../components/LoadingSkeleton';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { backendRequest, formatMoney, type BackendProduct, type Catalog, type OrderSummary, type PaymentSummary, type PersonalizationRecord, type PrivateUpload } from '../lib/backend';
import { convertImage } from '../lib/image-conversion';
import { prepareMusicFile } from '../lib/music-preparation';
import { payForOrder, refreshPayment, type PaymentMode, type PaymentResult } from '../lib/payments.client';
import { useCatalog } from '../lib/useCatalog';
import { GiftDeliveryStatus } from '../components/GiftDelivery';
import { SignInForm } from '../components/SignInForm';
import { PersonalisationStep } from '../components/personalisation/PersonalisationStep';
import { DeliveryStep, PaymentStep } from '../components/personalisation/JourneySteps';
import { ProductSummary } from '../components/personalisation/ProductSummary';
import { Icon } from '../components/personalisation/icons';
import { gifts, fromPersonalizationData, toPersonalizationData, validateDelivery, validatePersonalisation, type Draft } from '../components/personalisation/model';
import { loadJourneySession, newJourneySession, preserveJourneySession, saveJourneySession, type JourneySession } from '../components/personalisation/draft-store';
import '../components/personalisation/styles.css';

export const meta = () => [{ title: 'Make it personal — Forever Link' }, { name: 'robots', content: 'noindex, nofollow' }, { name: 'referrer', content: 'no-referrer' }];
type Step = JourneySession['step'];
type Resume = { order: OrderSummary; personalization: PersonalizationRecord['personalization'] | null; uploads: PrivateUpload[]; payment: PaymentSummary | null };
const stages: Step[] = ['personalisation', 'delivery', 'payment'];
const message = (failure: unknown) => failure instanceof Error ? failure.message : 'Something went wrong. Your draft is safe; please try again.';
const locked = (session: JourneySession) => Boolean(session.order?.personalization_locked_at || session.order?.fulfilment_status === 'submitted' || session.order?.released_at || session.order?.paid_at);
const paid = (session: JourneySession) => Boolean(session.order?.paid_at || session.payment?.status === 'captured');
const receiptDownloadKey = (orderId: string) => `foreverlink-receipt-auto-download-v1:${orderId}`;

export default function PersonalisePage() {
  const { slug } = useParams();
  const { catalog, error, loading } = useCatalog();
  const product = catalog?.products.find(item => item.slug === slug && item.published);
  if (loading) return <section className="personalisation-journey"><div className="landing-page"><LoadingSkeleton variant="detail" label="Finding your gift…" /></div></section>;
  if (!catalog || !product || product.template_version !== 2 || !gifts.some(gift => gift.key === product.template_key)) return <section className="personalisation-journey"><div className="landing-page"><div><h1>This gift is unavailable.</h1><p role={error ? 'alert' : 'status'}>{error || 'Please choose an available gift from our collection.'}</p><Link to="/gifts">Back to gifts</Link></div></div></section>;
  return <Journey key={product.id} product={product} capabilities={catalog.capabilities} />;
}

function Journey({ product, capabilities }: { product: BackendProduct; capabilities: Catalog['capabilities'] }) {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate(), location = useLocation();
  const [session, setSession] = useState<JourneySession | null>(null);
  const latest = useRef<JourneySession | null>(null), inFlight = useRef(false), alive = useRef(true);
  const writes = useRef<Promise<void>>(Promise.resolve());
  const storageKey = useRef(product.slug);
  const [saveState, setSaveState] = useState('saving'), [error, setError] = useState(''), [busy, setBusy] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [mediaUrls, setMediaUrls] = useState<Record<string, string>>({});
  const [loginOpen, setLoginOpen] = useState(false), [helpOpen, setHelpOpen] = useState(false), [giftUrl, setGiftUrl] = useState(''), [managementUrl, setManagementUrl] = useState('');
  const [receiptBusy, setReceiptBusy] = useState(false);
  const receiptInFlight = useRef(false), automaticReceiptAttempts = useRef(new Set<string>());
  const availability = { email: capabilities.delivery_channels?.email === true, whatsapp: capabilities.delivery_channels?.whatsapp === true };

  const change = useCallback((value: JourneySession | ((current: JourneySession) => JourneySession)) => {
    const updated = typeof value === 'function' ? value(latest.current!) : value;
    const next = user ? { ...updated, ownerUserId: updated.ownerUserId || user.id } : updated;
    latest.current = next; if (alive.current) setSession(next); return next;
  }, [user?.id]);
  const persist = useCallback(async (value = latest.current!) => {
    if (alive.current) setSaveState('saving');
    const key = storageKey.current;
    const writing = writes.current.catch(() => {}).then(() => saveJourneySession(key, value));
    writes.current = writing;
    try { await writing; if (alive.current && latest.current === value) setSaveState('saved'); }
    catch (failure) { if (alive.current) setSaveState('error'); throw failure; }
  }, [product.slug]);
  const request = useCallback(<T,>(action: string, payload: Record<string, unknown>, current = latest.current!) => backendRequest<T>(action, payload, { guestToken: current.guestToken }), []);

  async function resume(current: JourneySession, useServerDraft = false) {
    const result = await request<Resume>('checkout.resume', { order_id: current.order!.id }, current);
    if (result.order.product_id !== product.id) throw new Error('That private access link belongs to a different gift.');
    const isLocked = Boolean(result.personalization?.locked_at);
    return { ...current, order: { ...result.order, personalization_locked_at: result.personalization?.locked_at || null }, payment: result.payment,
      draft: isLocked || useServerDraft ? fromPersonalizationData(current.draft.giftKey, current.draft.kind, result.personalization?.data || {}, result.uploads, result.order.delivery) : current.draft,
      paymentNeedsCheck: result.payment?.status === 'captured' ? false : current.paymentNeedsCheck || result.payment?.status === 'authorized' || ['creating', 'unknown'].includes(result.payment?.setup_state || '') || Boolean(useServerDraft && result.payment && !['failed', 'cancelled'].includes(result.payment.status)),
    };
  }

  useEffect(() => {
    if (authLoading) return;
    alive.current = true;
    let active = true;
    void (async () => {
      let current: JourneySession;
      const params = new URLSearchParams(window.location.search);
      const requestedDraft = params.get('draft');
      if (requestedDraft && requestedDraft !== product.slug && !requestedDraft.startsWith(`${product.slug}:`)) { if (active) setError('This saved draft belongs to a different gift.'); return; }
      storageKey.current = requestedDraft || product.slug;
      try {
        const saved = await loadJourneySession(storageKey.current);
        if (requestedDraft && !saved) { if (active) setError('This saved draft is no longer available on this device.'); return; }
        current = saved || newJourneySession(product);
      }
      catch (failure) { if (active) { setError(message(failure)); setSaveState('error'); } return; }
      if (current.ownerUserId && current.ownerUserId !== user?.id) {
        if (requestedDraft) { if (active) setError('Sign in to the account that saved this draft.'); return; }
        try { await preserveJourneySession(storageKey.current, current); } catch (failure) { if (active) setError(message(failure)); return; }
        current = newJourneySession(product);
      }
      const fragment = new URLSearchParams(window.location.hash.slice(1));
      const orderId = fragment.get('manage'), key = fragment.get('key');
      const accountOrderId = params.get('order');
      const useServerDraft = Boolean(orderId || accountOrderId && current.order?.id !== accountOrderId);
      if (accountOrderId) {
        if (!user || !/^[a-f0-9-]{36}$/i.test(accountOrderId)) { if (active) setError('Sign in to open this saved order.'); return; }
        if (current.order?.id !== accountOrderId) {
          try { await preserveJourneySession(storageKey.current, current); } catch (failure) { if (active) setError(message(failure)); return; }
          storageKey.current = product.slug;
          current = { ...newJourneySession(product), ownerUserId: user.id, order: { id: accountOrderId } as OrderSummary };
        }
      }
      if (orderId && /^[a-f0-9-]{36}$/.test(orderId) && key && /^[a-f0-9]{64}$/.test(key)) {
        if (current.order?.id !== orderId) {
          try { await preserveJourneySession(storageKey.current, current); } catch (failure) { if (active) setError(message(failure)); return; }
          storageKey.current = product.slug;
        }
        current = { ...newJourneySession(product), guestToken: key, order: { id: orderId } as OrderSummary };
        // Private access keys stay out of subsequent navigation and referrers.
        window.history.replaceState(window.history.state, '', window.location.pathname);
      }
      if (current.order) {
        try {
          current = await resume(current, useServerDraft);
          if (current.order?.product_id !== product.id) throw new Error('That private access link belongs to a different gift.');
          if (paid(current) || (current.order.kind === 'free' && current.order.released_at)) current.step = current.step === 'tracking' ? 'tracking' : 'success';
          else if (locked(current)) current.step = 'payment';
        } catch (failure) { if (active) setError(message(failure)); if (orderId || accountOrderId) return; }
      }
      const hash = window.location.hash.slice(1) as Step;
      if (!paid(current) && !locked(current) && stages.includes(hash)) current.step = hash;
      if (!locked(current) && current.step !== 'drafts') {
        if (Object.keys(validatePersonalisation(current.draft)).length) current.step = 'personalisation';
        else if (current.step === 'payment' && Object.keys(validateDelivery(current.draft, availability)).length) current.step = 'delivery';
      }
      if (active) { change(current); setSaveState('saved'); }
    })();
    return () => { active = false; alive.current = false; };
  }, [product.id, authLoading, user?.id]);

  useEffect(() => {
    if (!session) return;
    setSaveState('saving');
    const timeout = window.setTimeout(() => { void persist(session).catch(failure => setError(message(failure))); }, 400);
    return () => window.clearTimeout(timeout);
  }, [session, persist]);
  useEffect(() => {
    // Browser shutdown cannot wait for an IndexedDB transaction. Warn only
    // while the active edits have not finished saving.
    const warn = (event: BeforeUnloadEvent) => {
      if (latest.current && saveState !== 'saved') { event.preventDefault(); event.returnValue = ''; }
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [saveState]);
  useEffect(() => {
    if (!session) return;
    const urls: Record<string, string> = {};
    for (const [id, file] of Object.entries(session.files)) urls[id] = URL.createObjectURL(file);
    let active = true;
    setMediaUrls(urls);
    const ids = [...session.draft.photos, ...session.draft.musicIds].filter(id => id && !session.files[id]);
    if (session.order && session.step === 'personalisation') void Promise.allSettled(ids.map(async id => {
      const result = await request<{ signed_url: string }>('uploads.read', { upload_id: id }, session);
      if (active) setMediaUrls(previous => ({ ...previous, [id]: result.signed_url }));
    }));
    return () => { active = false; Object.values(urls).forEach(url => URL.revokeObjectURL(url)); };
  }, [session?.files, session?.step, session?.order?.id]);
  useEffect(() => {
    const current = latest.current;
    if (!current || inFlight.current) return;
    const step = location.hash.slice(1) as Step;
    if (!stages.includes(step) || step === current.step || paid(current) || ['success', 'tracking'].includes(current.step)) return;
    if (step !== 'personalisation' && Object.keys(validatePersonalisation(current.draft)).length) return;
    if (step === 'payment' && Object.keys(validateDelivery(current.draft, availability)).length) return;
    change({ ...current, step });
  }, [location.hash, change]);
  useEffect(() => {
    if (!session) return;
    window.scrollTo({ top: 0 });
    document.getElementById('screen-heading')?.focus({ preventScroll: true });
  }, [session?.step]);
  // Poll only an actually completed order. Server delivery states stay authoritative.
  useEffect(() => {
    if (!session?.order || !['success', 'tracking'].includes(session.step)) return;
    let cancelled = false;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible' || inFlight.current) return;
      void resume(latest.current!).then(next => { if (!cancelled) change(next); }).catch(() => {});
    }, 15000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [session?.step, session?.order?.id]);
  useEffect(() => { if (user) setLoginOpen(false); }, [user?.id]);

  async function go(step: Step) {
    if (inFlight.current) return;
    try { const next = change(current => ({ ...current, step })); await persist(next); setErrors({}); navigate({ search: location.search, hash: `#${step}` }); }
    catch (failure) { setError(message(failure)); }
  }
  function patchDraft(draft: Draft) {
    if (inFlight.current || locked(latest.current!)) return;
    const selected = new Set([...draft.photos, ...draft.musicIds]);
    change(current => {
      const entries = Object.entries(current.files).filter(([id]) => selected.has(id));
      return { ...current, draft, files: entries.length === Object.keys(current.files).length ? current.files : Object.fromEntries(entries) };
    });
    setErrors({});
  }
  async function chooseFile(file: File, index: number, music: boolean) {
    if (inFlight.current || locked(latest.current!)) return;
    inFlight.current = true; setBusy(music ? 'Preparing your song…' : 'Preparing your file…');
    try {
      if (!music && !file.size) throw new Error('Choose a file that contains a photo.');
      const prepared = music
        ? await prepareMusicFile(file)
        : (await convertImage(file, 'photo')).primary.file;
      const id = `local-${crypto.randomUUID()}`;
      const current = latest.current!, draft = { ...current.draft };
      if (music) { draft.musicIds = [...draft.musicIds]; draft.musicNames = [...draft.musicNames]; draft.musicIds[index] = id; draft.musicNames[index] = prepared.name; }
      else if (draft.giftKey === 'night-sky-love') {
        draft.photos = [...draft.photos.filter((photo, slot) => photo && slot !== index), id];
      } else { draft.photos = Array.from({ length: gifts.find(gift => gift.key === draft.giftKey)!.photoCount }, (_, slot) => slot === index ? id : draft.photos[slot] || ''); }
      const selected = new Set([...draft.photos, ...draft.musicIds]);
      const next = { ...current, draft, files: Object.fromEntries(Object.entries({ ...current.files, [id]: prepared }).filter(([key]) => selected.has(key))) };
      // Commit only once the actual bytes have been saved on this device.
      await persist(next); change(next); setErrors({});
    } finally { inFlight.current = false; setBusy(''); }
  }
  function nextStep() {
    if (busy || !session) return;
    const found = session.step === 'personalisation' ? validatePersonalisation(session.draft) : validateDelivery(session.draft, availability);
    if (Object.keys(found).length) { setErrors(found); requestAnimationFrame(() => (document.querySelector<HTMLElement>('.personalisation-journey [aria-invalid=true]') || document.getElementById('validation-summary'))?.focus()); return; }
    void go(session.step === 'personalisation' ? 'delivery' : 'payment');
  }
  const contacts = (draft: Draft) => ({ ...(availability.email && draft.delivery.emailEnabled ? { email: draft.delivery.email.trim() } : {}), ...(availability.whatsapp && draft.delivery.whatsappEnabled ? { whatsapp: draft.delivery.whatsapp.replace(/[\s()-]/g, '') } : {}) });
  async function finalise() {
    let current = latest.current!;
    if (inFlight.current || !current || ['success', 'tracking'].includes(current.step)) return;
    if (!locked(current)) {
      const personalErrors = validatePersonalisation(current.draft), deliveryErrors = validateDelivery(current.draft, availability);
      if (Object.keys(personalErrors).length || Object.keys(deliveryErrors).length) { await go(Object.keys(personalErrors).length ? 'personalisation' : 'delivery'); setErrors({ ...personalErrors, ...deliveryErrors }); return; }
    }
    if (current.draft.kind === 'free' && !user) { setLoginOpen(true); return; }
    if (current.draft.kind === 'free' && capabilities.free_claims_enabled !== true) { setError('Free gifts are temporarily unavailable. Please check back soon.'); return; }
    if (current.draft.kind === 'paid' && capabilities.payments_enabled !== true) { setError('Payments are temporarily unavailable. Your draft is saved.'); return; }
    if (!user && capabilities.guest_checkout_enabled !== true) { setError('Guest checkout is temporarily unavailable. Sign in to continue.'); setLoginOpen(true); return; }
    inFlight.current = true; setError(''); setBusy('Saving your gift…');
    try {
      await persist(current);
      if (current.order) {
        current = await resume(current); change(current);
        if (paid(current)) { const next = change({ ...current, step: 'success', paymentNeedsCheck: false }); await persist(next); if (alive.current) navigate({ search: location.search, hash: '#success' }); return; }
      }
      if (!alive.current) return;
      if (current.paymentNeedsCheck) {
        const result = await refreshPayment(current.order!.id, (current.payment?.provider_mode || current.order!.payment_mode || 'live') as PaymentMode, { guestToken: current.guestToken });
        await applyPayment(result, current); return;
      }
      if (!current.order) {
        const result = await request<{ order: OrderSummary }>(user ? 'orders.draft' : 'checkout.create', { product_id: product.id, request_key: current.requestKey, delivery: contacts(current.draft) }, current);
        current = change({ ...current, order: result.order }); await persist(current);
      }
      if (!alive.current) return;
      if (!locked(current)) {
        const replaced: Record<string, string> = {};
        for (const id of [...current.draft.photos, ...current.draft.musicIds].filter(Boolean)) {
          if (!alive.current) return;
          const file = current.files[id]; if (!file || replaced[id]) continue;
          setBusy('Uploading your private memories…');
          const result = await request<{ upload: PrivateUpload & { signed_url: string } }>('uploads.prepare', { order_id: current.order!.id, filename: file.name, content_type: file.type, size_bytes: file.size }, current);
          const response = await fetch(result.upload.signed_url, { method: 'PUT', headers: { 'content-type': file.type, 'x-upsert': 'false' }, body: file, signal: AbortSignal.timeout(60000), credentials: 'omit', referrerPolicy: 'no-referrer' });
          if (!response.ok) throw new Error('Your file could not be uploaded. Your local copy is saved; please try again.');
          await request('uploads.complete', { order_id: current.order!.id, upload_id: result.upload.id }, current);
          replaced[id] = result.upload.id;
          // Persist each completed file so interrupted uploads can resume.
          current = change({ ...current, draft: { ...current.draft, photos: current.draft.photos.map(value => value === id ? result.upload.id : value), musicIds: current.draft.musicIds.map(value => value === id ? result.upload.id : value) }, files: Object.fromEntries(Object.entries(current.files).filter(([key]) => key !== id)) });
          await persist(current);
        }
        if (!alive.current) return;
        setBusy('Finalising your gift…');
        await request('checkout.delivery', { order_id: current.order!.id, delivery: contacts(current.draft) }, current);
        await request('personalizations.update', { order_id: current.order!.id, schema_version: 2, data: toPersonalizationData(current.draft), ...(current.draft.giftKey !== 'night-sky-love' && current.draft.pin ? { pin: current.draft.pin } : {}) }, current);
        await request('personalizations.lock', { order_id: current.order!.id }, current);
        current = change({ ...current, order: { ...current.order!, personalization_locked_at: new Date().toISOString(), fulfilment_status: 'submitted' }, draft: { ...current.draft, pin: '' } });
        await persist(current);
      }
      if (!alive.current) return;
      if (current.draft.kind === 'free') {
        setBusy('Creating your gift…');
        await request('gifts.prepare', { order_id: current.order!.id }, current);
        current = await resume(current); current = change({ ...current, step: 'success' }); await persist(current); if (alive.current) navigate({ search: location.search, hash: '#success' });
      } else {
        current = change({ ...current, paymentNeedsCheck: true }); await persist(current);
        const mode = (current.payment?.provider_mode || current.order!.payment_mode === 'test' && 'test' || capabilities.payments_mode || 'live') as PaymentMode;
        const result = await payForOrder(current.order!.id, mode, product.title, contacts(current.draft).email,
          stage => { if (alive.current) setBusy(stage === 'opening' ? 'Opening secure payment…' : 'Confirming payment…'); },
          () => { if (!alive.current) throw new Error('Return to your saved gift to continue payment.'); },
          { guestToken: current.guestToken });
        await applyPayment(result, current);
      }
    } catch (failure) { if (alive.current) setError(message(failure)); }
    finally { inFlight.current = false; if (alive.current) setBusy(''); }
  }
  async function applyPayment(result: PaymentResult, current: JourneySession) {
    const captured = result.payment?.status === 'captured';
    const pending = Boolean(result.pending || result.payment?.status === 'authorized' || ['creating', 'unknown'].includes(result.payment?.setup_state || ''));
    current = { ...current, payment: result.payment, paymentNeedsCheck: pending, step: captured ? 'success' : 'payment' };
    current = change(current); await persist(current); if (alive.current) navigate({ search: location.search, hash: `#${current.step}` });
    if (captured && alive.current) { try { const refreshed = await resume(current); change({ ...refreshed, step: 'success' }); } catch { /* Captured response remains verified even if a status refresh fails. */ } }
  }
  async function refreshOrder() {
    if (inFlight.current || !latest.current?.order) return;
    inFlight.current = true; setBusy('Checking your gift…'); setError('');
    try { const next = await resume(latest.current); change(next); await persist(next); }
    catch (failure) { setError(message(failure)); }
    finally { inFlight.current = false; setBusy(''); }
  }
  async function openGift() {
    if (inFlight.current || !session?.order) return;
    inFlight.current = true; setBusy('Finding your gift…'); setError('');
    try { const result = await request<{ url: string }>('gifts.link', { order_id: session.order.id }); setGiftUrl(result.url); }
    catch (failure) { setError(message(failure)); }
    finally { inFlight.current = false; setBusy(''); }
  }
  async function linkAccount() {
    if (!user) { setLoginOpen(true); return; }
    if (inFlight.current || !session?.order) return;
    inFlight.current = true; setBusy('Linking your order…'); setError('');
    try { const result = await request<{ order: OrderSummary }>('checkout.claim', { order_id: session.order.id }); const next = change(current => ({ ...current, order: result.order })); await persist(next); navigate('/account#orders'); }
    catch (failure) { setError(message(failure)); }
    finally { inFlight.current = false; setBusy(''); }
  }
  async function leave() {
    if (inFlight.current) return;
    try { await persist(); navigate(`/gifts/${product.slug}`); } catch (failure) { setError(message(failure)); }
  }
  async function startAnother() {
    if (inFlight.current) return;
    try {
      // Preserve access to the completed order before starting another draft.
      if (session?.order) await saveJourneySession(`order:${session.order.id}`, session);
      if (storageKey.current !== product.slug) {
        const otherDraft = await loadJourneySession(product.slug);
        if (otherDraft) await preserveJourneySession(product.slug, otherDraft);
        storageKey.current = product.slug;
      }
      const next = newJourneySession(product); await persist(next); change(next); setGiftUrl(''); setManagementUrl(''); setError(''); navigate({ search: '', hash: '#personalisation' });
    } catch (failure) { setError(message(failure)); }
  }
  const downloadReceipt = useCallback(async () => {
    const current = latest.current;
    if (receiptInFlight.current || current?.order?.kind !== 'paid' || current.payment?.status !== 'captured') return;
    receiptInFlight.current = true;
    setReceiptBusy(true); setError('');
    try {
      const { createOrderReceipt } = await import('../lib/order-receipt.client');
      const { blob, filename } = await createOrderReceipt(current.order, current.payment);
      if (!alive.current) return;
      const url = URL.createObjectURL(blob), anchor = document.createElement('a');
      anchor.href = url; anchor.download = filename; document.body.append(anchor); anchor.click(); anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      try { window.localStorage.setItem(receiptDownloadKey(current.order.id), '1'); } catch { /* Manual download still works when storage is unavailable. */ }
    } catch (failure) { if (alive.current) setError(message(failure)); }
    finally { receiptInFlight.current = false; if (alive.current) setReceiptBusy(false); }
  }, []);

  useEffect(() => {
    const current = latest.current;
    if (current?.step !== 'success' || current.order?.kind !== 'paid' || current.payment?.status !== 'captured' || current.payment.order_id !== current.order.id) return;
    const orderId = current.order.id;
    if (automaticReceiptAttempts.current.has(orderId)) return;
    try { if (window.localStorage.getItem(receiptDownloadKey(orderId)) === '1') return; } catch { /* Still allow one automatic attempt in this page. */ }
    // Reserve the attempt before generating the PDF so rerenders cannot duplicate it.
    // Failed attempts remain retryable through the manual download button.
    automaticReceiptAttempts.current.add(orderId);
    void downloadReceipt();
  }, [session?.step, session?.order?.id, session?.order?.kind, session?.payment?.id, session?.payment?.status, downloadReceipt]);

  if (!session) return <section className="personalisation-journey"><div className="landing-page"><div>{error ? <><h1>Your saved draft could not be opened.</h1><p role="alert">{error}</p><button type="button" className="primary-button" onClick={() => window.location.reload()}>Try opening my draft again</button></> : <LoadingSkeleton variant="form" label="Opening your little details…" />}</div></div></section>;
  const d = session.draft, step = session.step, isJourney = stages.includes(step), isLocked = locked(session);
  const stepIndex = ['success', 'tracking'].includes(step) ? 3 : stages.indexOf(step);
  const pending = session.paymentNeedsCheck || session.payment?.status === 'authorized';
  const lastLabel = d.kind === 'free' ? 'Confirm gift' : 'Payment';
  const buttonLabel = busy || (step === 'personalisation' ? 'Continue to delivery' : step === 'delivery' ? `Continue to ${d.kind === 'free' ? 'confirmation' : 'payment'}` : pending ? 'Check payment status' : d.kind === 'free' ? 'Create my free gift' : `Pay ${formatMoney(session.order?.amount_minor ?? product.price_minor, product.currency)} securely`);
  const heading = step === 'personalisation' ? 'Make it personal.' : step === 'delivery' ? 'Add delivery address' : 'One last little look.';
  const guest = session.order?.role === 'guest' || session.order?.role === undefined && d.kind === 'paid' && !user;
  return <div className="personalisation-journey">
    <header className="brand-header"><Link className="brand" to="/">Forever Link<span>.</span></Link><span className="header-gift">{product.title}</span><div className="header-actions"><button type="button" className="help-button" aria-label="Help with your gift" onClick={() => setHelpOpen(!helpOpen)}><Icon name="help" size={19} /></button>{isJourney && <button type="button" className="text-button" disabled={Boolean(busy)} onClick={() => void go('drafts')}>Save & exit</button>}</div></header>
    {helpOpen && <aside className="help-panel"><strong>A little help</strong><p>Your draft is saved in this browser, including your selected files. Use your own delivery contacts; you’ll share the surprise when it’s ready.</p><p>Paid gifts support guest checkout. Free gifts need a verified account to check your allowance.</p><Link to="/help">Get help with your gift</Link><button type="button" className="text-button" onClick={() => setHelpOpen(false)}>Got it<Icon name="check" size={15} /></button></aside>}
    {(isJourney || ['success', 'tracking'].includes(step)) && <nav className="stepper" aria-label="Your gift journey"><ol>{['Personalisation', 'Delivery', lastLabel].map((label, index) => <li key={label} className={`${stepIndex === index ? 'active' : ''} ${stepIndex > index ? 'done' : ''}`}><button type="button" disabled={Boolean(busy) || ['success', 'tracking'].includes(step) || index > 0 && Object.keys(validatePersonalisation(d)).length > 0 || index > 1 && Object.keys(validateDelivery(d, availability)).length > 0} aria-current={stepIndex === index ? 'step' : undefined} onClick={() => void go(stages[index])}><span className="step-circle">{stepIndex > index ? <Icon name="check" size={17} /> : index + 1}</span><span>{label}</span></button>{index < 2 && <span className="step-line" />}</li>)}</ol></nav>}
    {error && <div className="journey-feedback notice error-notice" role="alert"><Icon name="help" /><p>{error}</p><button className="icon-button" type="button" aria-label="Dismiss error" onClick={() => setError('')}><Icon name="close" /></button></div>}
    {isJourney ? <>
      <div className={`journey-layout stage-${step}`}><div className="journey-main" key={step}><button type="button" className="back-link" disabled={Boolean(busy)} onClick={() => step === 'personalisation' ? void leave() : void go(step === 'delivery' ? 'personalisation' : 'delivery')}><Icon name="back" size={17} />{step === 'personalisation' ? 'Back to gift' : step === 'delivery' ? 'Back to personalisation' : 'Back to delivery'}</button><h1 id="screen-heading" tabIndex={-1}>{heading}</h1>{step !== 'delivery' && <p className="screen-description">{step === 'personalisation' ? 'Your words, your memories. Something only you could give.' : 'Check the details, then we’ll take it from here.'}</p>}
      {Object.keys(errors).length > 0 && <p id="validation-summary" tabIndex={-1} className="validation-summary" role="alert">A few little details need your attention. Check the fields below.</p>}
      {d.kind === 'free' && capabilities.free_claims_enabled === false && <p className="notice" role="status">Free gifts are temporarily unavailable. Your draft can still be saved.</p>}
      <form id="journey-form" noValidate onSubmit={event => { event.preventDefault(); if (step !== 'payment') nextStep(); }}>
        {step === 'personalisation' ? <PersonalisationStep draft={d} onChange={patchDraft} errors={errors} locked={isLocked} onPhoto={(file, index) => chooseFile(file, index, false)} onMusic={(file, index) => chooseFile(file, index, true)} photoUrls={mediaUrls} musicUrls={mediaUrls} busyMedia={Boolean(busy)} /> : step === 'delivery' ? <DeliveryStep draft={d} onChange={patchDraft} errors={errors} locked={isLocked || Boolean(busy)} availability={availability} /> : <PaymentStep draft={d} product={{ ...product, price_minor: session.order?.amount_minor ?? product.price_minor }} locked={isLocked} paymentState={pending ? 'pending' : session.payment?.status === 'failed' ? 'failed' : 'idle'} edit={go} />}
      </form>
      {loginOpen && !user && <section className="journey-login"><h2>{d.kind === 'free' ? 'Sign in to confirm your free gift' : 'Sign in to continue'}</h2><p>{d.kind === 'free' ? 'Your details are saved. We’ll check your free-gift allowance after verification.' : 'Your draft stays here while you sign in.'}</p><SignInForm /></section>}
      </div><aside className="product-column"><ProductSummary product={product} /></aside></div>
      <footer className="action-footer"><div className="action-footer-inner"><div className={`save-status ${saveState}`} role="status"><span className="saved-icon">{saveState !== 'saving' && <Icon name={saveState === 'error' ? 'help' : 'check'} size={15} />}</span><span>{saveState === 'saving' ? <LoadingIndicator>Saving your little details…</LoadingIndicator> : saveState === 'error' ? 'Couldn’t save on this device' : 'Draft saved on this device'}<small>{isLocked ? 'Your personalisation is finalised.' : 'You can edit it before placing your order.'}</small></span></div><button type={step === 'payment' ? 'button' : 'submit'} form="journey-form" className="primary-button" aria-busy={Boolean(busy)} disabled={Boolean(busy) || authLoading} onClick={step === 'payment' ? () => void finalise() : undefined}>{busy || authLoading ? <LoadingIndicator>{busy || 'Checking your account…'}</LoadingIndicator> : buttonLabel}<Icon name={step === 'payment' && d.kind === 'paid' ? 'lock' : 'arrow'} size={18} /></button></div></footer>
    </> : step === 'drafts' ? <div className="landing-page"><div className="landing-copy"><h1 id="screen-heading" tabIndex={-1}>Good things<br /><em>take a little time.</em></h1><p>Your draft is saved on this device. Come back when the words feel right.</p><button type="button" className="primary-button" onClick={() => void go(isLocked ? 'payment' : 'personalisation')}>Continue my gift<Icon name="arrow" /></button><Link className="back-link" to={`/gifts/${product.slug}`}>Back to gift</Link></div><ProductSummary product={product} /></div> : <div className="success-page"><div className="success-mark"><svg className="success-outline" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="49" pathLength="283" fill="none" stroke="#b78d9c" strokeWidth="1.3" /></svg><Icon name="check" size={34} /><span aria-hidden="true" /></div><h1 id="screen-heading" tabIndex={-1}>{step === 'tracking' ? <>A little closer to ready.<br /><em>Made with your love.</em></> : <>Your gift is on its way.<br /><em>A little magic is in motion.</em></>}</h1><p className="success-description">{session.order?.payment_mode === 'test' ? 'Test payment confirmed. No real money was charged and your gift has not been released.' : d.kind === 'paid' ? 'Payment confirmed. We’ll take care of the finishing touches.' : 'Your gift is being prepared, ready for you to share.'}</p><p className="order-reference"><span>{session.order?.reference}</span> · {product.title}</p>
      <div className="success-status"><Icon name={session.order?.released_at ? 'gift' : 'clock'} size={24} /><div><strong>{session.order?.content_deleted_at ? 'Gift content has been removed' : session.order?.expires_at && Date.parse(session.order.expires_at) < Date.now() ? 'Gift hosting has ended' : session.order?.released_at ? 'Your gift is ready' : 'Your gift is being prepared'}</strong><GiftDeliveryStatus order={session.order!} /></div></div>
      {busy && <p><LoadingIndicator>{busy}</LoadingIndicator></p>}
      <div className="success-contacts">{d.delivery.emailEnabled && <span><Icon name="mail" size={17} />{d.delivery.email}</span>}{d.delivery.whatsappEnabled && <span><Icon name="whatsapp" size={17} />{d.delivery.whatsapp}</span>}</div>
      {step === 'tracking' && <div className="progress-timeline">{['Payment confirmed', 'Preparing your gift', 'Ready to share'].map((label, index) => <div key={label} className={index < 2 || session.order?.artifact_available ? 'complete' : ''}><span>{index === 0 || session.order?.artifact_available ? <Icon name="check" size={14} /> : index === 1 ? <span className="status-dot" /> : null}</span><p>{label}</p></div>)}</div>}
      <div className="success-actions">{d.kind === 'paid' && <button type="button" className="primary-button" disabled={Boolean(busy)} onClick={() => void go(step === 'tracking' ? 'success' : 'tracking')}>{step === 'tracking' ? 'Back to confirmation' : 'Track your gift'}<Icon name="arrow" /></button>}<button type="button" className="secondary-button" disabled={Boolean(busy)} onClick={() => void refreshOrder()}>Refresh order status</button>{session.order?.artifact_available && <button type="button" className="primary-button" disabled={Boolean(busy)} onClick={() => void openGift()}>Get your gift link<Icon name="gift" /></button>}{giftUrl && <a className="primary-button" href={giftUrl} target="_blank" rel="noreferrer">Open your gift<Icon name="external" /></a>}</div>
      {session.payment?.status === 'captured' && <details className="receipt"><summary><Icon name="download" size={18} /><span>View & download receipt</span><Icon name="chevron" size={17} /></summary><div className="receipt-inner"><div><span>Order reference</span><strong>{session.order?.reference}</strong></div><div><span>Gift</span><strong>{session.order?.product_title || product.title}</strong></div><div><span>Amount paid</span><strong>{formatMoney(session.payment.amount_minor, session.payment.currency)}</strong></div><div><span>Payment</span><strong>{session.payment.provider_mode === 'test' ? 'Test payment' : 'Confirmed'}</strong></div><button type="button" className="text-button" onClick={downloadReceipt} disabled={receiptBusy} aria-busy={receiptBusy}><Icon name="download" size={16} />{receiptBusy ? <LoadingIndicator>Preparing your receipt…</LoadingIndicator> : 'Download PDF receipt'}</button></div></details>}
      {d.kind === 'paid' && guest && <details className="receipt"><summary><Icon name="lock" size={18} /><span>Keep private order access</span><Icon name="chevron" size={17} /></summary><div className="receipt-inner"><p>This browser can track your gift without an account. Keep a private access link to return from another device. Anyone with it can manage this order.</p><button type="button" className="text-button" onClick={() => setManagementUrl(`${window.location.origin}/personalise/${product.slug}#manage=${session.order!.id}&key=${session.guestToken}`)}>Show private access link</button>{managementUrl && <label>Private order access<input readOnly value={managementUrl} onFocus={event => event.currentTarget.select()} /></label>}</div></details>}
      <div className="account-invitation"><Icon name="heart" size={24} /><h2>Keep the lovely things close.</h2>{guest ? <><p>An account gives your gift a place to come back to. It’s completely optional.</p><button type="button" className="text-button" disabled={Boolean(busy)} onClick={() => void linkAccount()}>{user ? 'Link this order to my account' : 'Log in to view your order'}<Icon name="arrow" size={16} /></button>{loginOpen && !user && <div className="journey-login"><SignInForm /></div>}</> : <Link className="text-button" to="/account#orders">View your order in your account<Icon name="arrow" size={16} /></Link>}</div>
      <div className="success-actions"><button type="button" className="text-button" disabled={Boolean(busy)} onClick={() => void startAnother()}>Create another gift<Icon name="plus" size={16} /></button><Link className="back-link" to="/gifts">Explore more gifts<Icon name="arrow" size={16} /></Link></div>
    </div>}
  </div>;
}
