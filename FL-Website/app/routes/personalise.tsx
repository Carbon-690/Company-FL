import { hasGiftEditor } from '../lib/personalization';
import { PageError } from '../components/PageError';
import { BloomLoader } from '../components/BloomLoader';
import { LoadingIndicator } from '../components/LoadingSkeleton';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { orderIdPattern } from '../auth/sign-in-return';
import { backendRequest, formatMoney, type BackendProduct, type Catalog, type OrderSummary, type PaymentSummary, type PersonalizationRecord, type PrivateUpload } from '../lib/backend';
import { convertImage } from '../lib/image-conversion';
import { prepareMusicFile } from '../lib/music-preparation';
import { payForOrder, refreshPayment, type PaymentMode, type PaymentResult } from '../lib/payments.client';
import { useCatalog } from '../lib/useCatalog';
import { normalizeWhatsAppNumber } from '../lib/whatsapp-number';
import { AccountDialog } from '../components/AccountDialog';
import { SignInForm } from '../components/SignInForm';
import { CouponControls, couponCheckoutBlocksPayment, couponSubmitLabel, useCouponCheckout } from '../components/CouponCheckout';
import { CheckoutConfirmation, CompletedCheckoutSteps } from '../components/personalisation/CheckoutConfirmation';
import { FormSectionNavigation, PersonalisationStep } from '../components/personalisation/PersonalisationStep';
import { DeliveryStep, PaymentStep } from '../components/personalisation/JourneySteps';
import { localGiftCheckoutEnabled, LocalGiftCheckout } from '../components/LocalGiftCheckout';
import { OurEveningEditor } from '../components/personalisation/OurEveningEditor';
import { DraftPreview } from '../components/personalisation/DraftPreview';
import { ProductSummary } from '../components/personalisation/ProductSummary';
import { Icon } from '../components/personalisation/icons';
import { gifts, fromPersonalizationData, toPersonalizationData, usesExistingSongs, validateDelivery, validatePersonalisation, type Draft } from '../components/personalisation/model';
import { archivedOrderKey, loadJourneySession, newJourneySession, preserveJourneySession, saveJourneySession, type JourneySession } from '../components/personalisation/draft-store';
import '../components/personalisation/styles.css';
import '../components/personalisation/payment-checkout.css';
import '../components/personalisation/draft-preview.css';

export const meta = () => [{ title: 'Make it personal — Forever Link' }, { name: 'robots', content: 'noindex, nofollow' }, { name: 'referrer', content: 'no-referrer' }];
type Step = JourneySession['step'];
type Resume = { order: OrderSummary; personalization: PersonalizationRecord['personalization'] | null; uploads: PrivateUpload[]; payment: PaymentSummary | null };
const stages: Step[] = ['personalisation', 'delivery', 'payment'];
const message = (failure: unknown) => failure instanceof Error ? failure.message : 'Something went wrong. Your draft is safe; please try again.';
const embeddedEditor = (draft: { giftKey: string }) => hasGiftEditor(draft.giftKey);
const locked = (session: JourneySession) => Boolean(session.order?.personalization_locked_at || session.order?.fulfilment_status === 'submitted' || session.order?.released_at || session.order?.paid_at || session.order?.coupon_confirmed_at);
const paid = (session: JourneySession) => Boolean(session.order?.paid_at || session.payment?.status === 'captured');
const confirmed = (session: JourneySession) => paid(session) || Boolean(session.order?.coupon_confirmed_at) || session.order?.kind === 'free' && Boolean(session.order.released_at || locked(session) && ['success', 'tracking'].includes(session.step));
const receiptDownloadKey = (orderId: string) => `foreverlink-receipt-auto-download-v1:${orderId}`;
const confirmationKey = (slug: string) => `foreverlink-confirmation:${slug}`;

async function archiveOrder(session: JourneySession) {
  if (session.order) await saveJourneySession(archivedOrderKey(session.order.id), session);
}

export default function PersonalisePage() {
  const { slug } = useParams();
  const { catalog, error, loading } = useCatalog();
  const product = catalog?.products.find(item => item.slug === slug && item.published && item.template_version === 2 && gifts.some(gift => gift.key === item.template_key));
  if (loading) return <BloomLoader label="Finding your gift…" />;
  if (!catalog || !product) return <PageError kind={error ? 'catalogue' : 'unavailable'} />;
  return <Journey key={product.id} product={product} capabilities={catalog.capabilities} />;
}

function Journey({ product, capabilities }: { product: BackendProduct; capabilities: Catalog['capabilities'] }) {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate(), location = useLocation();
  const [session, setSession] = useState<JourneySession | null>(null);
  const latest = useRef<JourneySession | null>(null), inFlight = useRef(false), alive = useRef(true);
  const activeUserId = useRef(user?.id);
  activeUserId.current = user?.id;
  const writes = useRef<Promise<void>>(Promise.resolve());
  const storageKey = useRef(product.slug);
  const [saveState, setSaveState] = useState('saving'), [error, setError] = useState(''), [busy, setBusy] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [mediaUrls, setMediaUrls] = useState<Record<string, string>>({});
  const [previewIndex, setPreviewIndex] = useState(0);
  const [loginOpen, setLoginOpen] = useState(false), [helpOpen, setHelpOpen] = useState(false);
  const [couponLoginOpen, setCouponLoginOpen] = useState(false);
  const paymentActionRef = useRef<HTMLButtonElement>(null);
  const [trackedOrder, setTrackedOrder] = useState<{ orderId: string; userId: string } | null>(null);
  const [lastStatusCheck, setLastStatusCheck] = useState<string>();
  const [receiptBusy, setReceiptBusy] = useState(false);
  const [receiptOrderId, setReceiptOrderId] = useState<string>();
  const [receiptError, setReceiptError] = useState('');
  const receiptInFlight = useRef(false), automaticReceiptAttempts = useRef(new Set<string>());
  const availability = { email: capabilities.delivery_channels?.email === true, whatsapp: product.kind !== 'free' && capabilities.delivery_channels?.whatsapp === true };
  const order = session?.order;
  // Only the isolated DEV service has this synthetic product. Stop before
  // payment and use the existing authenticated simulator for local testing.
  const localSimulation = localGiftCheckoutEnabled && hasGiftEditor(product.template_key) && product.id === 'local-' + product.template_key;
  const search = new URLSearchParams(location.search);
  const requestedAccountOrder = search.get('order'), requestedDraftKey = search.get('draft');
  const pending = session?.paymentNeedsCheck || session?.payment?.status === 'authorized';
  const couponAvailable = product.kind === 'paid' && product.currency === 'INR' && (product.price_minor || 0) > 0
    && capabilities.coupons_enabled === true && capabilities.payments_enabled === true
    && (!order || order.source === 'standard' && ['guest', 'purchaser', 'purchaser_owner'].includes(order.role || '')
      && !order.paid_at && !order.coupon_confirmed_at && !order.released_at && !order.content_deleted_at
      && !/cancel|refund|fail/i.test(`${order.status} ${order.fulfilment_status || ''}`))
    && !(order?.payment_mode === 'test' && capabilities.payments_mode === 'live') && !session?.payment && !pending;
  const coupon = useCouponCheckout({ userId: user?.id, productId: product.id, contextKey: session?.requestKey, order, enabled: couponAvailable && !authLoading,
    guestPreview: true, savedCode: session?.couponCode, onEdit: clearSavedCoupon, testMode: capabilities.payments_mode === 'test', paused: Boolean(busy || session?.step !== 'payment'), onConfirmed: refreshConfirmedCoupon });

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
      files: isLocked && Object.keys(current.files).length ? {} : current.files,
      paymentNeedsCheck: result.payment?.status === 'captured' ? false : current.paymentNeedsCheck || result.payment?.status === 'authorized' || ['creating', 'unknown'].includes(result.payment?.setup_state || '') || Boolean(useServerDraft && result.payment && !['failed', 'cancelled'].includes(result.payment.status)),
    };
  }

  async function readTrackedOrder(current: JourneySession, userId: string, claimGuest = false) {
    const orderId = current.order!.id;
    let claimFailure: unknown;
    if (claimGuest && current.order?.role === 'guest') {
      try {
        await backendRequest('checkout.claim', { order_id: orderId }, { expectedUserId: userId, guestToken: current.guestToken });
      } catch (failure) {
        // The claim may have committed before its response was interrupted.
        claimFailure = failure;
      }
    }
    const { order, payments } = await backendRequest<{ order: OrderSummary; payments: PaymentSummary[] }>('orders.get', { order_id: orderId }, { expectedUserId: userId })
      .catch(failure => { throw claimFailure ?? failure; });
    if (order.id !== orderId || order.product_id !== product.id || !['purchaser_owner', 'purchaser'].includes(order.role || '')) {
      throw new Error('Order not found or access denied.');
    }
    return { ...current, order: { ...order, personalization_locked_at: order.personalization_locked_at ?? current.order?.personalization_locked_at },
      payment: payments.find(payment => payment.order_id === orderId && payment.purpose === 'purchase') ?? null };
  }

  useEffect(() => {
    if (authLoading) return;
    alive.current = true;
    let active = true;
    setTrackedOrder(null);
    setLastStatusCheck(undefined);
    setSession(null);
    latest.current = null;
    void (async () => {
      let current: JourneySession;
      let replacedSession: { key: string; session: JourneySession } | undefined;
      const params = new URLSearchParams(window.location.search);
      const requestedDraft = params.get('draft');
      const accountOrderId = params.get('order');
      if (accountOrderId && !orderIdPattern.test(accountOrderId)) { if (active) setError('Order not found or access denied.'); return; }
      if (accountOrderId && !user) {
        if (active && window.location.hash !== '#tracking') setError('Sign in to open this saved order.');
        return;
      }
      if (active) setError('');
      if (requestedDraft && requestedDraft !== product.slug && !requestedDraft.startsWith(`${product.slug}:`)) { if (active) setError('This saved draft belongs to a different gift.'); return; }
      storageKey.current = requestedDraft || product.slug;
      try {
        let saved = await loadJourneySession(storageKey.current);
        // Reloading a confirmation in its original tab should still work even
        // after the product's draft slot has been reused for another purchase.
        if (!accountOrderId && !requestedDraft && ['#success', '#tracking'].includes(window.location.hash)) {
          let previousId: string | null = null;
          try { previousId = window.sessionStorage.getItem(confirmationKey(product.slug)); } catch { /* Use the current session. */ }
          if (previousId && previousId !== saved?.order?.id && orderIdPattern.test(previousId)) {
            const archive = archivedOrderKey(previousId);
            const previous = await loadJourneySession(archive);
            if (!active) return;
            if (previous?.order?.id === previousId && previous.order.product_id === product.id && (!previous.ownerUserId || previous.ownerUserId === user?.id)) {
              storageKey.current = archive;
              saved = previous;
            }
          }
        }
        if (requestedDraft && !saved) { if (active) setError('This saved draft is no longer available on this device.'); return; }
        current = saved || newJourneySession(product);
      }
      catch (failure) { if (active) { setError(message(failure)); setSaveState('error'); } return; }
      if (!active) return;
      if (current.ownerUserId && current.ownerUserId !== user?.id) {
        if (requestedDraft) { if (active) setError('Sign in to the account that saved this draft.'); return; }
        try { await preserveJourneySession(storageKey.current, current); } catch (failure) { if (active) setError(message(failure)); return; }
        current = newJourneySession(product);
      }
      const fragment = new URLSearchParams(window.location.hash.slice(1));
      const orderId = fragment.get('manage'), key = fragment.get('key');
      const useServerDraft = Boolean(orderId || accountOrderId && current.order?.id !== accountOrderId);
      if (accountOrderId && user) {
        if (current.order?.id !== accountOrderId) {
          replacedSession = { key: storageKey.current, session: current };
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
      const hash = window.location.hash.slice(1) as Step;
      // Store and product links open the editor. Explicit order, draft and payment
      // links still restore their checkout, including interrupted payments.
      const openingGift = !accountOrderId && !requestedDraft && !orderId && (!hash || hash === 'personalisation');
      const requestingTracking = hash === 'tracking' || hash !== 'success' && current.step === 'tracking';
      if (!active) return;
      if (current.order && !(openingGift && confirmed(current))) {
        try {
          const requestingAccountOrder = current.order.role !== 'guest' && (requestingTracking || hash === 'success' && accountOrderId || current.order.role === 'purchaser' && confirmed(current));
          if (user && (requestingAccountOrder || requestingTracking && confirmed(current))) {
            const tracked = await readTrackedOrder(current, user.id, requestingTracking);
            current = tracked;
            if (active) setTrackedOrder({ orderId: tracked.order.id, userId: user.id });
          } else {
            current = await resume(current, useServerDraft);
            if (active && requestingTracking && user && confirmed(current)) {
              const tracked = await readTrackedOrder(current, user.id, true);
              current = tracked;
              if (active) setTrackedOrder({ orderId: tracked.order.id, userId: user.id });
            }
          }
          if (confirmed(current)) current.step = requestingTracking ? 'tracking' : 'success';
          else if (accountOrderId && (hash === 'tracking' || hash === 'success')) throw new Error('This order has not been confirmed yet.');
          else if (locked(current)) current.step = 'payment';
        } catch (failure) { if (active) setError(message(failure)); if (orderId || accountOrderId) return; }
      }
      if (active && openingGift && confirmed(current)) {
        try { await archiveOrder(current); }
        catch (failure) { if (active) setError(message(failure)); return; }
        current = newJourneySession(product);
      }
      if (!confirmed(current) && !locked(current) && stages.includes(hash)) current.step = hash;
      if (!locked(current) && current.step !== 'drafts') {
        if (Object.keys(validatePersonalisation(current.draft)).length) current.step = 'personalisation';
        else if (current.step === 'payment' && Object.keys(validateDelivery(current.draft, availability)).length) current.step = 'delivery';
      }
      if (active && replacedSession) {
        try { await preserveJourneySession(replacedSession.key, replacedSession.session); }
        catch (failure) { if (active) setError(message(failure)); return; }
      }
      if (active) { change(current); setSaveState('saved'); }
    })();
    return () => { active = false; alive.current = false; };
  }, [product.id, authLoading, user?.id, requestedAccountOrder, requestedDraftKey]);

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
  // Embedded editors own their local object URLs. Keep remote previews alive across
  // local edits so adding a photo cannot interrupt a song from a saved order.
  const previewFiles = session && embeddedEditor(session.draft) ? session.requestKey : session?.files;
  useEffect(() => {
    if (!session) return;
    const urls: Record<string, string> = {};
    const evening = embeddedEditor(session.draft);
    if (!evening) {
      for (const [id, file] of Object.entries(session.files)) urls[id] = URL.createObjectURL(file);
    }
    const owned = Object.values(urls);
    let active = true;
    setMediaUrls(urls);
    const ids = [...session.draft.photos, ...session.draft.musicIds, session.draft.attachment || ''].filter(id => id && !id.startsWith('art:') && !session.files[id]);
    if (session.order && session.step === 'personalisation') void Promise.allSettled(ids.map(async id => {
      try {
        const result = await request<{ signed_url: string }>('uploads.read', { upload_id: id }, session);
        // Signed reads last one minute. Keep a preview in memory until the
        // editor closes so reordering or a later preview never reuses an expired URL.
        const response = await fetch(result.signed_url, { credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', signal: AbortSignal.timeout(30000) });
        if (!response.ok) throw new Error('Media unavailable');
        const media = await response.blob();
        if (!active) return;
        const url = URL.createObjectURL(media);
        owned.push(url);
        setMediaUrls(previous => ({ ...previous, [id]: url }));
      } catch {
        if (active) setError(session.draft.musicIds.includes(id)
          ? 'Couldn’t load your song. Reload the draft or choose another song.'
          : 'Couldn’t load a saved photo. Reload the draft or choose a new photo.');
      }
    }));
    return () => { active = false; owned.forEach(url => URL.revokeObjectURL(url)); };
  }, [previewFiles, session?.step, session?.order?.id]);
  useEffect(() => {
    const current = latest.current;
    if (!current || inFlight.current) return;
    // The product link opens the first step without a hash. Browser Back
    // returns to that URL after the buyer visits delivery.
    const step = (location.hash.slice(1) || 'personalisation') as Step;
    if (confirmed(current) && (step === 'success' || step === 'tracking') && step !== current.step) {
      if (step === 'tracking') void viewOrder();
      else change({ ...current, step });
      return;
    }
    if (embeddedEditor(current.draft) && locked(current)) return;
    if (!stages.includes(step) || step === current.step || confirmed(current) || ['success', 'tracking'].includes(current.step)) return;
    if (step !== 'personalisation' && Object.keys(validatePersonalisation(current.draft)).length) return;
    if (step === 'payment' && Object.keys(validateDelivery(current.draft, availability)).length) return;
    change({ ...current, step });
  }, [location.hash, change]);
  useEffect(() => {
    if (!session || session.step === 'tracking' && !user) return;
    window.scrollTo({ top: 0 });
    document.getElementById('screen-heading')?.focus({ preventScroll: true });
  }, [session?.step, user?.id]);
  // Poll only an actually completed order. Server delivery states stay authoritative.
  useEffect(() => {
    if (!session?.order || !['success', 'tracking'].includes(session.step)) return;
    try { window.sessionStorage.setItem(confirmationKey(product.slug), session.order.id); } catch { /* Storage is optional. */ }
    let cancelled = false;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible' || inFlight.current) return;
      const current = latest.current;
      if (!current?.order) return;
      const refresh = user && trackedOrder?.userId === user.id && trackedOrder.orderId === current.order?.id
        ? readTrackedOrder(current, user.id) : resume(current);
      void refresh.then(next => {
        if (!cancelled && !inFlight.current && latest.current === current) change(next);
      }).catch(() => {});
    }, 15000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [session?.step, session?.order?.id, trackedOrder, user?.id]);
  useEffect(() => {
    if (user || session?.step !== 'payment') {
      if (loginOpen) setError('');
      setLoginOpen(false);
      setCouponLoginOpen(false);
    }
  }, [user?.id, session?.step, loginOpen]);
  useEffect(() => {
    if (!loginOpen || user) return;
    const heading = document.getElementById('journey-sign-in-heading');
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: 'start' });
  }, [loginOpen, user?.id]);

  function clearSavedCoupon() {
    if (latest.current?.couponCode) {
      const next = change(current => ({ ...current, couponCode: undefined }));
      void persist(next).catch(failure => setError(message(failure)));
    }
  }

  async function signInForCoupon(code: string) {
    inFlight.current = true;
    setError('');
    setBusy('Saving your gift…');
    try {
      await persist(change(current => ({ ...current, couponCode: code })));
      setLoginOpen(false);
      setCouponLoginOpen(true);
    } catch (failure) { setError(message(failure)); }
    finally { inFlight.current = false; setBusy(''); }
  }

  async function saveAndExit() {
    if (!latest.current || inFlight.current) return;
    const current = latest.current;
    const next = { ...current, step: 'drafts' as const };
    try {
      await persist(next);
      if (!alive.current || latest.current !== current) return;
      change(next);
      setErrors({});
      navigate({ search: location.search, hash: '#drafts' });
    } catch (failure) { setError(message(failure)); }
  }
  async function go(step: Step) {
    if (inFlight.current) return;
    try { const next = change(current => ({ ...current, step })); await persist(next); setErrors({}); if (location.hash !== `#${step}`) navigate({ search: location.search, hash: `#${step}` }); }
    catch (failure) { setError(message(failure)); }
  }
  function refreshFieldErrors({ draft, step }: JourneySession) {
    setErrors(previous => {
      const fields = Object.keys(previous);
      if (!fields.length) return previous;
      const current = step === 'personalisation' ? validatePersonalisation(draft) : validateDelivery(draft, availability);
      return Object.fromEntries(fields.filter(field => current[field]).map(field => [field, current[field]]));
    });
  }
  function showFieldErrors(found: Record<string, string>) {
    setErrors(found);
    requestAnimationFrame(() => {
      document.querySelector<HTMLElement>('#journey-form [aria-invalid="true"]:not(:disabled)')?.focus();
    });
  }
  function patchDraft(draft: Draft) {
    if (inFlight.current || locked(latest.current!)) return;
    const selected = new Set([...draft.photos, ...draft.musicIds, draft.attachment]);
    const next = change(current => {
      const entries = Object.entries(current.files).filter(([id]) => selected.has(id));
      return { ...current, draft, files: entries.length === Object.keys(current.files).length ? current.files : Object.fromEntries(entries) };
    });
    refreshFieldErrors(next);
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
      if (music) {
        draft.musicIds = [...draft.musicIds]; draft.musicNames = [...draft.musicNames];
        draft.musicIds[index] = id; draft.musicNames[index] = prepared.name;
        draft.useExistingSongs = false;
      }
      else if (draft.giftKey === 'night-sky-love') {
        draft.photos = [...draft.photos.filter((photo, slot) => photo && slot !== index), id];
      } else { draft.photos = Array.from({ length: gifts.find(gift => gift.key === draft.giftKey)!.photoCount }, (_, slot) => slot === index ? id : draft.photos[slot] || ''); }
      const selected = new Set([...draft.photos, ...draft.musicIds, draft.attachment]);
      const next = { ...current, draft, files: Object.fromEntries(Object.entries({ ...current.files, [id]: prepared }).filter(([key]) => selected.has(key))) };
      // Commit only once the actual bytes have been saved on this device.
      await persist(next); refreshFieldErrors(change(next));
      if (!music) setPreviewIndex(draft.photos.indexOf(id));
    } finally { inFlight.current = false; setBusy(''); }
  }
  function nextStep() {
    if (busy || !session) return;
    const found = session.step === 'personalisation' ? validatePersonalisation(session.draft) : validateDelivery(session.draft, availability);
    if (Object.keys(found).length) {
      showFieldErrors(found);
      return;
    }
    void go(session.step === 'personalisation' ? 'delivery' : 'payment');
  }
  const contacts = (draft: Draft) => {
    const whatsapp = availability.whatsapp && draft.delivery.whatsappEnabled ? normalizeWhatsAppNumber(draft.delivery.whatsapp) : null;
    return { ...(availability.email && draft.delivery.emailEnabled ? { email: draft.delivery.email.trim() } : {}), ...(whatsapp ? { whatsapp } : {}) };
  };
  async function finalise() {
    let current = latest.current!;
    if (inFlight.current || !current || coupon.busy || coupon.reserved || (!coupon.ready && !pending) || ['success', 'tracking'].includes(current.step)) return;
    const appliedCoupon = couponAvailable ? coupon.quote : undefined;
    if (!locked(current)) {
      const personalErrors = validatePersonalisation(current.draft), deliveryErrors = validateDelivery(current.draft, availability);
      const personalisationInvalid = Object.keys(personalErrors).length > 0;
      if (personalisationInvalid || Object.keys(deliveryErrors).length) {
        await go(personalisationInvalid ? 'personalisation' : 'delivery');
        showFieldErrors(personalisationInvalid ? personalErrors : deliveryErrors);
        return;
      }
    }
    if (appliedCoupon && !user) { await signInForCoupon(appliedCoupon.code); return; }
    if (current.draft.kind === 'free' && !user) { setLoginOpen(true); return; }
    if (current.draft.kind === 'free' && capabilities.free_claims_enabled !== true) { setError('Free gifts are temporarily unavailable. Please check back soon.'); return; }
    if (!localSimulation && current.draft.kind === 'paid' && capabilities.payments_enabled !== true) { setError('Payments are temporarily unavailable. Your draft is saved.'); return; }
    if (!localSimulation && !user && capabilities.guest_checkout_enabled !== true) { setError('Guest checkout is temporarily unavailable. Sign in to continue.'); setLoginOpen(true); return; }
    inFlight.current = true; setError(''); setBusy('Saving your gift…');
    try {
      await persist(current);
      if (current.order) {
        current = await resume(current); change(current);
        if (confirmed(current)) { const next = change({ ...current, step: 'success', paymentNeedsCheck: false }); await persist(next); if (alive.current) navigate({ search: location.search, hash: '#success' }); return; }
        if (current.order?.coupon_state && couponCheckoutBlocksPayment({ state: current.order.coupon_state })) return;
      }
      if (!alive.current) return;
      if (appliedCoupon && user && current.order?.role === 'guest') {
        await backendRequest('checkout.claim', { order_id: current.order.id }, { expectedUserId: user.id, guestToken: current.guestToken });
        current = change(await resume(current)); await persist(current);
      }
      if (appliedCoupon && current.payment) throw new Error('An existing payment must be checked before changing checkout. Remove the coupon to check your payment.');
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
        const existingSongs = usesExistingSongs(current.draft);
        const selectedMusic = existingSongs ? [] : current.draft.musicIds;
        for (const id of [...current.draft.photos, ...selectedMusic, current.draft.attachment || ''].filter(id => id && !id.startsWith('art:'))) {
          if (!alive.current) return;
          let file = current.files[id]; if (!file || replaced[id]) continue;
          // Drafts saved before MP3 normalization can still contain local M4A files.
          if (current.draft.musicIds.includes(id) && file.type !== 'audio/mpeg') {
            setBusy('Preparing your song…');
            file = await prepareMusicFile(file);
            if (!alive.current) return;
            const next = {
              ...current,
              files: { ...current.files, [id]: file },
              draft: { ...current.draft, musicNames: current.draft.musicIds.map((value, index) => value === id ? file.name : current.draft.musicNames[index]) },
            };
            await persist(next);
            current = change(next);
          }
          setBusy('Uploading your private memories…');
          const result = await request<{ upload: PrivateUpload & { signed_url: string } }>('uploads.prepare', { order_id: current.order!.id, filename: file.name, content_type: file.type, size_bytes: file.size }, current);
          const response = await fetch(result.upload.signed_url, { method: 'PUT', headers: { 'content-type': file.type, 'x-upsert': 'false' }, body: file, signal: AbortSignal.timeout(60000), credentials: 'omit', referrerPolicy: 'no-referrer' });
          if (!response.ok) throw new Error('Your file could not be uploaded. Your local copy is saved; please try again.');
          await request('uploads.complete', { order_id: current.order!.id, upload_id: result.upload.id }, current);
          replaced[id] = result.upload.id;
          // Persist each completed file so interrupted uploads can resume.
          current = change({ ...current, draft: { ...current.draft, attachment: current.draft.attachment === id ? result.upload.id : current.draft.attachment, photos: current.draft.photos.map(value => value === id ? result.upload.id : value), musicIds: current.draft.musicIds.map(value => value === id ? result.upload.id : value) }, files: Object.fromEntries(Object.entries(current.files).filter(([key]) => key !== id)) });
          await persist(current);
        }
        if (!alive.current) return;
        setBusy('Finalising your gift…');
        const { order: deliveryOrder } = await request<{ order?: OrderSummary }>('checkout.delivery', { order_id: current.order!.id, delivery: contacts(current.draft) }, current);
        await request('personalizations.update', { order_id: current.order!.id, schema_version: 2, data: toPersonalizationData(current.draft), ...(current.draft.pin ? { pin: current.draft.pin } : {}) }, current);
        await request('personalizations.lock', { order_id: current.order!.id }, current);
        const retainedSongSlots = current.draft.musicIds.map((id, index) => ({ id, name: current.draft.musicNames[index] }))
          .filter(song => song.id && !song.id.startsWith('local-'));
        current = change({
          ...current,
          order: { ...(deliveryOrder ?? current.order!), personalization_locked_at: new Date().toISOString(), fulfilment_status: 'submitted' },
          draft: { ...current.draft, musicIds: retainedSongSlots.map(song => song.id), musicNames: retainedSongSlots.map(song => song.name), pin: '' },
          files: {},
        });
        await persist(current);
      }
      if (!alive.current) return;
      if (localSimulation) return;
      if (current.draft.kind === 'free') {
        setBusy('Creating your gift…');
        await request('gifts.prepare', { order_id: current.order!.id }, current);
        current = await resume(current); current = change({ ...current, step: 'success' }); await persist(current); if (alive.current) navigate({ search: location.search, hash: '#success' });
      } else if (appliedCoupon) {
        if (activeUserId.current !== user?.id) return;
        setBusy(appliedCoupon.amount_minor === 0 ? 'Confirming your gift…' : 'Opening discounted checkout…');
        await coupon.start(current.order!.id, appliedCoupon);
      } else {
        if (user && current.order?.role !== 'guest' && couponAvailable) {
          const checkout = await coupon.read(current.order!.id);
          if (!checkout || couponCheckoutBlocksPayment(checkout) || activeUserId.current !== user.id) return;
        }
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

  async function refreshConfirmedCoupon(orderId: string) {
    const current = latest.current;
    const userId = user?.id;
    if (current?.order?.id !== orderId || !userId) return;
    const refreshed = await resume(current);
    if (!alive.current || activeUserId.current !== userId || latest.current?.order?.id !== current.order.id) return;
    if (!confirmed(refreshed)) throw new Error('Your gift confirmation is updating. Check your checkout status in a moment.');
    const next = change({ ...refreshed, step: 'success', paymentNeedsCheck: false });
    await persist(next).catch(() => {});
    if (alive.current && activeUserId.current === userId) navigate({ search: location.search, hash: '#success' }, { replace: true });
  }
  async function applyPayment(result: PaymentResult, current: JourneySession) {
    const captured = result.payment?.status === 'captured';
    const pending = Boolean(result.pending || result.payment?.status === 'authorized' || ['creating', 'unknown'].includes(result.payment?.setup_state || ''));
    current = { ...current, payment: result.payment, paymentNeedsCheck: pending, step: captured ? 'success' : 'payment' };
    current = change(current); await persist(current); if (alive.current) navigate({ search: location.search, hash: `#${current.step}` });
    if (captured && alive.current) { try { const refreshed = await resume(current); change({ ...refreshed, step: 'success' }); } catch { /* Captured response remains verified even if a status refresh fails. */ } }
  }
  async function refreshOrder() {
    const current = latest.current;
    if (inFlight.current || !current?.order) return;
    inFlight.current = true; setBusy('Checking your gift…'); setError('');
    try {
      const next = user && trackedOrder?.orderId === current.order.id && trackedOrder.userId === user.id
        ? await readTrackedOrder(current, user.id) : await resume(current);
      if (alive.current && latest.current === current) {
        change(next); setLastStatusCheck(new Date().toISOString()); await persist(next);
      }
    } catch (failure) { if (alive.current && latest.current === current) setError(message(failure)); }
    finally { inFlight.current = false; if (alive.current) setBusy(''); }
  }
  async function viewOrder() {
    const current = latest.current;
    if (inFlight.current || !current?.order) return;
    if (!user) { await go('tracking'); return; }
    const userId = user.id;
    inFlight.current = true; setBusy('Opening your order…'); setError('');
    try {
      const loaded = await readTrackedOrder(current, userId, true);
      if (!alive.current || activeUserId.current !== userId || latest.current !== current) return;
      const next = change({ ...loaded, step: 'tracking' });
      setTrackedOrder({ orderId: loaded.order.id, userId });
      await persist(next);
      if (alive.current && activeUserId.current === userId && location.hash !== '#tracking') navigate({ search: location.search, hash: '#tracking' });
    } catch (failure) { if (alive.current && activeUserId.current === userId) setError(message(failure)); }
    finally { inFlight.current = false; if (alive.current) setBusy(''); }
  }
  async function leave() {
    if (inFlight.current) return;
    try { await persist(); navigate(`/gifts/${product.slug}`); } catch (failure) { setError(message(failure)); }
  }
  async function startAnother() {
    if (inFlight.current) return;
    try {
      // Preserve access to the completed order before starting another draft.
      if (session) await archiveOrder(session);
      if (storageKey.current !== product.slug) {
        const otherDraft = await loadJourneySession(product.slug);
        if (otherDraft) await preserveJourneySession(product.slug, otherDraft);
        storageKey.current = product.slug;
      }
      const next = newJourneySession(product); await persist(next); change(next); setTrackedOrder(null); setLastStatusCheck(undefined); setError(''); navigate({ search: '', hash: '#personalisation' });
    } catch (failure) { setError(message(failure)); }
  }
  const downloadReceipt = useCallback(async () => {
    const current = latest.current;
    if (receiptInFlight.current || current?.order?.kind !== 'paid' || current.order.coupon_confirmed_at || current.payment?.status !== 'captured' || current.payment.amount_minor <= 0 || current.payment.order_id !== current.order.id) return;
    receiptInFlight.current = true;
    setReceiptBusy(true); setReceiptError(''); setReceiptOrderId(undefined);
    try {
      const { createOrderReceipt } = await import('../lib/order-receipt.client');
      const { blob, filename } = await createOrderReceipt(current.order, current.payment);
      if (!alive.current || latest.current?.order?.id !== current.order.id) return;
      const url = URL.createObjectURL(blob), anchor = document.createElement('a');
      anchor.href = url; anchor.download = filename; document.body.append(anchor); anchor.click(); anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setReceiptOrderId(current.order.id);
      try { window.localStorage.setItem(receiptDownloadKey(current.order.id), '1'); } catch { /* Manual download still works when storage is unavailable. */ }
    } catch (failure) {
      if (alive.current && latest.current?.order?.id === current.order.id) setReceiptError(message(failure));
    }
    finally { receiptInFlight.current = false; if (alive.current) setReceiptBusy(false); }
  }, []);

  useEffect(() => {
    const current = latest.current;
    if (current?.step !== 'success' || current.order?.kind !== 'paid' || current.order.coupon_confirmed_at || current.payment?.status !== 'captured' || current.payment.amount_minor <= 0 || current.payment.order_id !== current.order.id) return;
    const orderId = current.order.id;
    if (automaticReceiptAttempts.current.has(orderId)) return;
    try { if (window.localStorage.getItem(receiptDownloadKey(orderId)) === '1') return; } catch { /* Still allow one automatic attempt in this page. */ }
    // Reserve the attempt before generating the PDF so rerenders cannot duplicate it.
    // Failed attempts remain retryable through the manual download button.
    automaticReceiptAttempts.current.add(orderId);
    void downloadReceipt();
  }, [session?.step, session?.order?.id, session?.order?.kind, session?.payment?.id, session?.payment?.status, downloadReceipt]);

  if (!authLoading && !user && requestedAccountOrder && orderIdPattern.test(requestedAccountOrder)) {
    return <section className="personalisation-journey"><div className="landing-page">
      <section className="journey-login" aria-labelledby="order-sign-in-heading">
        <h1 id="order-sign-in-heading">Sign in to view your order</h1>
        <SignInForm />
      </section>
    </div></section>;
  }
  if (!session || session.ownerUserId && session.ownerUserId !== user?.id) {
    if (error) return <PageError kind="draft" detail={error} />;
    return <BloomLoader label="Opening your little details…" />;
  }
  const d = session.draft, step = session.step, isJourney = stages.includes(step), isLocked = locked(session);
  const tracking = step === 'tracking' && Boolean(user && trackedOrder?.userId === user.id && trackedOrder.orderId === session.order?.id);
  const orderLoginOpen = step === 'tracking' && !user;
  if (session.order && (step === 'success' || step === 'tracking')) {
    const helpButton = <button type="button" className="text-button" aria-expanded={helpOpen}
      aria-controls={helpOpen ? 'checkout-help' : undefined} onClick={() => setHelpOpen(!helpOpen)}>
      {!tracking && <Icon name="help" size={17} />}Help with your gift
    </button>;
    const helpPanel = helpOpen && <aside id="checkout-help" className="help-panel" aria-labelledby="checkout-help-heading">
      <h2 id="checkout-help-heading">Help with your gift</h2>
      <p>Sign in to view your order details and check each delivery.</p>
      <Link className="text-button" to="/help">Get help with your gift</Link>
    </aside>;
    return <div className={`checkout-complete${tracking ? '' : ' checkout-complete--success'}`}>
      {tracking ? <CompletedCheckoutSteps free={session.order.kind === 'free'} /> : <header className="journey-header">
        <div className="journey-header-bar">
          <Link className="journey-wordmark" to="/">Forever Link<span aria-hidden="true">.</span></Link>
          {helpButton}
        </div>
        {helpPanel}
      </header>}
      {error && <p className="checkout-notice" role="alert">{error}</p>}
      {busy && <div className="checkout-notice" role="status"><LoadingIndicator>{busy}</LoadingIndicator></div>}
      <CheckoutConfirmation order={session.order} payment={session.payment} tracking={tracking}
        signedIn={Boolean(user)} showSignIn={orderLoginOpen && !user} busy={Boolean(busy)}
        receiptBusy={receiptBusy} receiptDownloadStarted={receiptOrderId === session.order.id} receiptError={receiptError}
        lastStatusCheck={lastStatusCheck} onRefreshOrder={() => void refreshOrder()} onDownloadReceipt={() => void downloadReceipt()}
        onDismissReceiptError={() => setReceiptError('')} onViewOrder={() => void viewOrder()}
      />
      <footer className="journey-footer">
        <div className="journey-links">
          {tracking && <button type="button" className="text-button" disabled={Boolean(busy)} onClick={() => void go('success')}>Back to confirmation</button>}
          <button type="button" className="text-button" disabled={Boolean(busy)} onClick={() => { setReceiptError(''); void startAnother(); }}>Create another gift</button>
          <Link className="text-button" to="/gifts">Explore more gifts{!tracking && <Icon name="arrow" size={16} />}</Link>
          {tracking && helpButton}
        </div>
        {tracking && helpPanel}
      </footer>
    </div>;
  }
  if (step === 'personalisation' && embeddedEditor(d) && !isLocked) {
    return <OurEveningEditor key={session.requestKey} draft={d} files={session.files} mediaUrls={mediaUrls}
      saveState={saveState} onExit={() => void saveAndExit()} error={error || Object.values(errors)[0] || ''}
      onEdit={(patch, added) => {
        if (inFlight.current || !latest.current || locked(latest.current)) return;
        const next = change(current => {
          const draft = { ...current.draft, ...patch };
          const selected = new Set([...draft.photos, ...draft.musicIds, draft.attachment]);
          if (!added.length && Object.keys(current.files).every(id => selected.has(id))) return { ...current, draft };
          const files = Object.fromEntries(Object.entries(current.files).filter(([id]) => selected.has(id)));
          for (const { id, blob } of added) {
            files[id] = draft.attachment === id
              ? new File([blob], draft.attachmentName || 'attachment', { type: blob.type })
              : draft.musicIds.includes(id)
              ? new File([blob], draft.musicNames[0], { type: 'audio/mpeg' })
              : new File([blob], 'memory-' + id.slice(6, 14) + '.jpg', { type: 'image/jpeg' });
          }
          return { ...current, files, draft };
        });
        refreshFieldErrors(next);
      }}
      onContinue={() => {
        const current = latest.current;
        if (!current || inFlight.current || locked(current)) return;
        const found = validatePersonalisation(current.draft);
        if (Object.keys(found).length) return showFieldErrors(found);
        void go('delivery');
      }} />;
  }
  const stepIndex = stages.indexOf(step);
  const lastLabel = d.kind === 'free' ? 'Confirm gift' : 'Payment';
  const couponNeedsSignIn = !user && Boolean(coupon.quote) && !coupon.reserved;
  const editing = step === 'personalisation' && !embeddedEditor(d);
  const holdPersonalisation = step === 'personalisation' && d.giftKey === 'hold-me-close';
  const valentinePersonalisation = step === 'personalisation' && d.giftKey === 'valentine-edition';
  const noPayment = d.kind === 'free' || coupon.quote?.amount_minor === 0;
  const paymentLabel = localSimulation ? 'Submit local test gift' : pending ? 'Check payment status'
    : couponNeedsSignIn ? 'Sign in to redeem'
    : d.kind === 'free' ? 'Create my free gift'
    : coupon.quote?.amount_minor === 0 ? 'Create my gift'
    : coupon.quote ? couponSubmitLabel(coupon.quote)
    : `Pay ${formatMoney(session.order?.amount_minor ?? product.price_minor, product.currency)} securely`;
  const buttonLabel = step === 'personalisation' ? 'Continue to delivery'
    : step === 'delivery' ? `Continue to ${d.kind === 'free' ? 'confirmation' : 'payment'}`: paymentLabel;
  const paymentActionDescription = couponNeedsSignIn ? 'coupon-sign-in' : `${!isLocked ? 'payment-finality ' : ''}payment-assurance`;
  const primaryAction = step === 'payment' && localSimulation && isLocked && order
    ? order.role === 'guest' || !user
      ? <p role="status">Guest gift saved and locked for checkout. Payment simulation requires an account order.</p>
      : <LocalGiftCheckout order={order} onChanged={() => window.location.reload()} />
    : !(step === 'payment' && coupon.reserved) && <button
    ref={step === 'payment' ? paymentActionRef : undefined}
    type={step === 'payment' ? 'button' : 'submit'} form="journey-form" className="primary-button"
    aria-busy={Boolean(busy)} aria-describedby={step === 'payment' ? paymentActionDescription : undefined}
    aria-haspopup={step === 'payment' && couponNeedsSignIn ? 'dialog' : undefined}
    disabled={Boolean(busy) || authLoading || (step === 'payment' && (coupon.busy || (!coupon.ready && !pending)))}
    onClick={step === 'payment' ? () => void finalise() : undefined}>
    {busy || authLoading ? <LoadingIndicator>{busy || 'Checking your account…'}</LoadingIndicator> : buttonLabel}
    <Icon name={step === 'payment' && !noPayment && !couponNeedsSignIn ? 'lock' : 'arrow'} size={18} />
  </button>;
  const heading = step === 'personalisation' ? (holdPersonalisation ? `Personalise ${product.title}` : 'Make it personal.') : step === 'delivery' ? 'Where should we send your gift link?' : d.kind === 'free' ? 'Confirm your gift' : 'Complete your order';
  const description = step === 'personalisation'
    ? (valentinePersonalisation ? 'Add the names, dates and memories they’ll see in Valentine Edition.' : holdPersonalisation ? 'Add the names, photos and words they’ll see in their gift.' : 'Your words, your memories. Something only you could give.')
    : noPayment || couponNeedsSignIn ? 'We’ll prepare your gift after confirmation.' : 'We’ll prepare your gift after payment.';
  return <div className={`personalisation-journey${editing ? ' editing' : ''}${step === 'payment' ? ' payment-stage' : ''}`}>
    <header className="brand-header">
      <Link className="brand" to="/">Forever Link<span>.</span></Link>
      {step !== 'payment' && <span className="header-gift">{product.title}</span>}
      <div className="header-actions"><button type="button" className="help-button" aria-label="Help with your gift" onClick={() => setHelpOpen(!helpOpen)}><Icon name="help" size={19} /></button>{isJourney && <button type="button" className="text-button" disabled={Boolean(busy)} onClick={() => void saveAndExit()}>Save & exit</button>}</div>
    </header>
    {helpOpen && <aside className="help-panel"><strong>A little help</strong><p>Your draft is saved in this browser, including your selected files. Use your own delivery contacts; you’ll share the surprise when it’s ready.</p><p>Paid gifts support guest checkout. Free gifts need a verified account to check your allowance.</p><Link to="/help">Get help with your gift</Link><button type="button" className="text-button" onClick={() => setHelpOpen(false)}>Got it<Icon name="check" size={15} /></button></aside>}
    {isJourney && <nav className="stepper" aria-label="Your gift journey"><ol>{['Personalisation', 'Delivery', lastLabel].map((label, index) => <li key={label} className={`${stepIndex === index ? 'active' : ''} ${stepIndex > index ? 'done' : ''}`}><button type="button" disabled={Boolean(busy) || index > 0 && Object.keys(validatePersonalisation(d)).length > 0 || index > 1 && Object.keys(validateDelivery(d, availability)).length > 0} aria-current={stepIndex === index ? 'step' : undefined} onClick={() => void go(stages[index])}><span className="step-circle">{stepIndex > index ? <Icon name="check" size={17} /> : index + 1}</span><span>{label}</span></button>{index < 2 && <span className="step-line" />}</li>)}</ol></nav>}
    {error && <div className="journey-feedback notice error-notice" role="alert"><Icon name="help" /><p>{error}</p><button className="icon-button" type="button" aria-label="Dismiss error" onClick={() => setError('')}><Icon name="close" /></button></div>}
    {isJourney ? <>
      <div className={`journey-layout stage-${step}${holdPersonalisation ? ' hold-personalisation' : ''}${valentinePersonalisation ? ' valentine-personalisation' : ''}`}><div className="journey-main" key={step}><button type="button" className="back-link" disabled={Boolean(busy) || (isLocked && embeddedEditor(d))} onClick={() => step === 'personalisation' ? void leave() : void go(step === 'delivery' ? 'personalisation' : 'delivery')}><Icon name="back" size={17} />{step === 'personalisation' ? 'Back to gift' : step === 'delivery' ? 'Back to personalisation' : 'Back to delivery'}</button><h1 id="screen-heading" tabIndex={-1}>{heading}</h1>{step !== 'delivery' && <p className="screen-description">{description}</p>}
      {d.kind === 'free' && capabilities.free_claims_enabled === false && <p className="notice" role="status">Free gifts are temporarily unavailable. Your draft can still be saved.</p>}
      {step === 'payment' && saveState === 'error' && <p className="notice error-notice" role="status">Couldn’t save on this device. Keep this page open while you complete your order.</p>}
      <form id="journey-form" noValidate onSubmit={event => { event.preventDefault(); if (step !== 'payment') nextStep(); }}>
        {step === 'personalisation' ? <PersonalisationStep draft={d} onChange={patchDraft} onPreviewPhoto={setPreviewIndex} errors={errors} locked={isLocked} onPhoto={(file, index) => chooseFile(file, index, false)} onMusic={(file, index) => chooseFile(file, index, true)} photoUrls={mediaUrls} musicUrls={mediaUrls} busyMedia={Boolean(busy)} /> : step === 'delivery' ? <DeliveryStep draft={d} onChange={patchDraft} errors={errors} locked={isLocked || Boolean(busy)} availability={availability} /> : <PaymentStep draft={d} product={{ ...product, price_minor: session.order?.amount_minor ?? product.price_minor, hosting_months: session.order?.hosting_months ?? product.hosting_months }} locked={isLocked} paymentState={pending && !coupon.reserved ? 'pending' : session.payment?.status === 'failed' ? 'failed' : 'idle'} action={primaryAction}
          coupon={coupon.quote} couponNeedsSignIn={couponNeedsSignIn} couponControls={<CouponControls compact checkout={coupon}
            enabled={couponAvailable && !authLoading} orderId={session.order?.id} disabled={Boolean(busy)}
            previewNotice={couponNeedsSignIn ? saveState === 'saved' ? 'Sign in to redeem. Your gift draft is saved.' : 'Sign in to redeem.' : undefined} />} />}
      </form>
      {step === 'payment' && couponLoginOpen && !user
        && <AccountDialog couponSignIn triggerRef={paymentActionRef} onClose={() => setCouponLoginOpen(false)} />}
      {loginOpen && !user && <section className="journey-login"><h2 id="journey-sign-in-heading" tabIndex={-1}>{d.kind === 'free' ? 'Sign in to confirm your free gift' : 'Sign in to continue'}</h2><p>{d.kind === 'free' ? 'Your details are saved. We’ll check your free-gift allowance after verification.' : 'Your draft stays here while you sign in.'}</p><SignInForm /></section>}
      </div>{step !== 'payment' && <aside className="product-column">
        {editing ? <>
          <DraftPreview draft={d} product={product} urls={mediaUrls} busy={Boolean(busy)}
            index={previewIndex} onSelect={setPreviewIndex} onMissing={showFieldErrors} />
          <FormSectionNavigation giftKey={d.giftKey} />
        </> : <ProductSummary product={product} />}
      </aside>}</div>
      {step !== 'payment' && <footer className="action-footer"><div className="action-footer-inner"><div className={`save-status ${saveState}`} role="status"><span className="saved-icon">{saveState !== 'saving' && <Icon name={saveState === 'error' ? 'help' : 'check'} size={15} />}</span><span>{saveState === 'saving' ? <LoadingIndicator>Saving your little details…</LoadingIndicator> : saveState === 'error' ? 'Couldn’t save on this device' : 'Draft saved on this device'}<small>{isLocked ? 'Your personalisation is finalised.' : (holdPersonalisation || valentinePersonalisation) ? 'Fields marked * are required.' : 'You can edit it before placing your order.'}</small></span></div>{primaryAction}</div></footer>}
    </> : step === 'drafts' ? <div className="landing-page"><div className="landing-copy"><h1 id="screen-heading" tabIndex={-1}>Good things<br /><em>take a little time.</em></h1><p>Your draft is saved on this device. Come back when the words feel right.</p><button type="button" className="primary-button" onClick={() => void go(isLocked ? 'payment' : 'personalisation')}>Continue my gift<Icon name="arrow" /></button><Link className="back-link" to={`/gifts/${product.slug}`}>Back to gift</Link></div><ProductSummary product={product} /></div> : null}
  </div>;
}
