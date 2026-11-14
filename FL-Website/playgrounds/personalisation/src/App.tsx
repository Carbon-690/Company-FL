import { useEffect, useRef, useState } from 'react';
import { createDraft, gifts, formatPrice, validateDelivery, validatePersonalisation, type Draft, type GiftKey } from './samples';
import { useLocalSession, useRoute, newSession, type Route, type Session } from './state';
import { PersonalisationStep } from './PersonalisationStep';
import { DeliveryStep, PaymentStep, Receipt } from './JourneySteps';
import { ProductSummary } from './ProductSummary';
import { ReviewTools } from './ReviewTools';
import { Icon } from './icons';

export function App() {
  const { session, setSession, saveStatus, saveNow } = useLocalSession();
  const { route, navigate } = useRoute();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [reviewOpen, setReviewOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState('');
  const [helpOpen, setHelpOpen] = useState(false);
  const paymentRef = useRef<HTMLDialogElement>(null);
  const loginRef = useRef<HTMLDialogElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const d = session.draft;
  const gift = gifts.find(g => g.key === d.giftKey)!;
  const isJourney = ['personalisation', 'delivery', 'payment'].includes(route);
  const step = route === 'delivery' ? 1 : route === 'payment' ? 2 : session.completed ? 3 : 0;

  useEffect(() => {
    const personalErrors = validatePersonalisation(session.draft), deliveryErrors = validateDelivery(session.draft);
    if (session.completed && ['personalisation', 'delivery', 'payment'].includes(route)) navigate('success');
    else if (['success', 'tracking', 'account'].includes(route) && !session.completed) navigate('personalisation');
    else if (route === 'tracking' && session.draft.kind === 'free') navigate('success');
    else if (route === 'tracking' && session.accountLinked) navigate('account');
    else if (route === 'account' && !session.accountLinked) navigate('success');
    else if (route === 'delivery' && Object.keys(personalErrors).length) navigate('personalisation');
    else if (route === 'payment' && Object.keys(personalErrors).length) navigate('personalisation');
    else if (route === 'payment' && Object.keys(deliveryErrors).length) navigate('delivery');
  }, [route, session.completed, session.accountLinked, session.stage, navigate]);
  useEffect(() => {
    setErrors({}); setPaymentOpen(false); window.scrollTo({ top: 0 });
    requestAnimationFrame(() => document.getElementById('screen-heading')?.focus({ preventScroll: true }));
  }, [route]);
  useEffect(() => { if (paymentOpen) paymentRef.current?.showModal(); else paymentRef.current?.close(); }, [paymentOpen]);
  useEffect(() => { if (loginOpen) loginRef.current?.showModal(); else loginRef.current?.close(); }, [loginOpen]);
  useEffect(() => { if (!toast) return; const timeout = setTimeout(() => setToast(''), 4500); return () => clearTimeout(timeout); }, [toast]);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  function patchDraft(next: Draft) {
    if (session.locked) return;
    setSession(current => current.locked || current.draft.giftKey !== next.giftKey ? current : { ...current, draft: next });
    if (Object.keys(errors).length) setErrors({});
  }
  function reset(key: GiftKey, kind: Draft['kind'], filled: boolean) {
    if (timer.current) clearTimeout(timer.current);
    setBusy(false); setErrors({}); setPaymentOpen(false); setLoginOpen(false);
    setSession(newSession(createDraft(key, kind, filled))); navigate('personalisation');
  }
  function go(next: Route) {
    if (busy) return;
    if (!saveNow()) { setToast('Your browser couldn’t save this draft. Try removing a photo or freeing some device storage.'); return; }
    navigate(next);
  }
  function nextStep() {
    if (busy) return;
    const nextErrors = route === 'personalisation' ? validatePersonalisation(d) : validateDelivery(d);
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      requestAnimationFrame(() => { const field = document.querySelector<HTMLElement>('[aria-invalid="true"]'); (field || document.getElementById('validation-summary'))?.focus(); if (!field) document.getElementById('photos-section')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' }); });
      return;
    }
    go(route === 'personalisation' ? 'delivery' : 'payment');
  }
  function finalise() {
    if (busy || paymentOpen || session.completed) return;
    if (!saveNow()) { setToast('Save your draft before placing the sample order.'); return; }
    if (session.payment === 'pending') { checkPayment(); return; }
    setSession(current => ({ ...current, locked: true }));
    if (d.kind === 'paid') setPaymentOpen(true);
    else {
      setBusy(true);
      timer.current = setTimeout(() => { setSession(current => ({ ...current, completed: true })); setBusy(false); navigate('success'); }, 750);
    }
  }
  function paymentOutcome(outcome: Session['payment']) {
    setBusy(true);
    timer.current = setTimeout(() => {
      setSession(current => ({ ...current, payment: outcome, completed: outcome === 'paid' }));
      setPaymentOpen(false); setBusy(false);
      if (outcome === 'paid') navigate('success');
    }, 900);
  }
  function checkPayment() {
    setBusy(true);
    timer.current = setTimeout(() => {
      setSession(current => ({ ...current, payment: 'paid', completed: true }));
      setBusy(false); navigate('success');
    }, 1100);
  }
  function previewLogin() {
    setSession(current => ({ ...current, accountLinked: true })); setLoginOpen(false); navigate('account');
  }
  const heading = route === 'personalisation' ? 'Make it personal.' : route === 'delivery' ? 'Add delivery address' : 'One last little look.';
  const subtitle = route === 'personalisation' ? 'Your words, your memories. Something only you could give.' : route === 'delivery' ? '' : d.kind === 'free' ? 'Everything look right? Your gift is ready to be created.' : 'Check the details, then we’ll take it from here.';
  const lastLabel = d.kind === 'free' ? 'Confirm gift' : 'Payment';
  const footerLabel = route === 'personalisation' ? 'Continue to delivery' : route === 'delivery' ? `Continue to ${d.kind === 'free' ? 'confirmation' : 'payment'}` : busy ? (d.kind === 'free' ? 'Creating your gift…' : 'Checking payment…') : session.payment === 'pending' ? 'Check payment status' : d.kind === 'free' ? 'Create my free gift' : session.payment === 'failed' ? 'Try payment again' : `Pay ${formatPrice(gift.price)} securely`;

  return <>
    <div className="playground-bar"><span>Personalisation playground</span><span className="playground-description">Sample journey · no orders or charges</span><button type="button" onClick={() => setReviewOpen(true)}><Icon name="sliders" size={15} />Review controls</button></div>
    <header className="brand-header"><button type="button" className="brand" aria-label="Forever Link — sample gift" onClick={() => go('gift')}>Forever Link<span>.</span></button><span className="header-gift">{gift.title}</span><div className="header-actions"><button type="button" className="help-button" aria-label="Help with your gift" onClick={() => setHelpOpen(!helpOpen)}><Icon name="help" size={19} /></button>{isJourney && <button type="button" className="text-button" disabled={busy} onClick={() => go('drafts')}>Save & exit</button>}</div></header>
    {helpOpen && <aside className="help-panel"><strong>A little help</strong><p>Your progress is saved on this device. Use your own delivery contacts; you’ll share the gift when it’s ready.</p><p>This is a local design playground. Try sample payment outcomes and different templates in Review controls.</p><button type="button" className="text-button" onClick={() => setHelpOpen(false)}>Got it<Icon name="check" size={15} /></button></aside>}
    {(isJourney || route === 'success') && <nav className="stepper" aria-label="Your gift journey"><ol>{(['Personalisation', 'Delivery', lastLabel] as const).map((label, i) => {
      const target: Route = (['personalisation', 'delivery', 'payment'] as const)[i];
      const valid = i === 0 || (Object.keys(validatePersonalisation(d)).length === 0 && (i < 2 || Object.keys(validateDelivery(d)).length === 0));
      const done = step > i;
      return <li key={i} className={`${step === i ? 'active' : ''} ${done ? 'done' : ''}`}><button type="button" disabled={!valid || busy || route === 'success'} aria-current={step === i ? 'step' : undefined} onClick={() => go(target)}><span className="step-circle">{done ? <Icon name="check" size={17} /> : i + 1}</span><span>{label}</span></button>{i < 2 && <span className="step-line" />}</li>;
    })}</ol></nav>}
    {isJourney ? <>
      <main className={`journey-layout stage-${route}`}>
        <div className="journey-main" key={route}><button type="button" className="back-link" onClick={() => go(route === 'personalisation' ? 'gift' : route === 'delivery' ? 'personalisation' : 'delivery')}><Icon name="back" size={17} />{route === 'personalisation' ? 'Back to gift' : route === 'delivery' ? 'Back to personalisation' : 'Back to delivery'}</button><h1 id="screen-heading" tabIndex={-1}>{heading}</h1>{subtitle && <p className="screen-description">{subtitle}</p>}
        {Object.keys(errors).length > 0 && <p id="validation-summary" tabIndex={-1} className="validation-summary" role="alert">A few little details need your attention. Check the fields below.</p>}
        <form id="journey-form" noValidate onSubmit={e => { e.preventDefault(); if (route !== 'payment') nextStep(); }}>
          {route === 'personalisation' ? <PersonalisationStep key={session.reference} draft={d} onChange={patchDraft} errors={errors} locked={session.locked} /> : route === 'delivery' ? <DeliveryStep draft={d} onChange={patchDraft} errors={errors} locked={session.locked} /> : <PaymentStep session={session} edit={go} />}
        </form></div>
        <aside className="product-column"><ProductSummary draft={d} /></aside>
      </main>
      <footer className="action-footer"><div className="action-footer-inner"><div className={`save-status ${saveStatus}`} role="status"><span className="saved-icon">{saveStatus === 'saving' ? <span className="spinner" /> : <Icon name={saveStatus === 'error' ? 'help' : 'check'} size={15} />}</span><span>{saveStatus === 'saving' ? 'Saving your little details…' : saveStatus === 'error' ? 'Couldn’t save on this device' : 'Draft saved on this device'}<small>{route === 'personalisation' ? 'You can edit it before placing your order.' : d.kind === 'free' ? 'No payment or account needed.' : 'Nothing is charged until you pay.'}</small></span></div><button type={route === 'payment' ? 'button' : 'submit'} form="journey-form" className="primary-button" aria-busy={busy} disabled={busy || session.completed} onClick={route === 'payment' ? finalise : undefined}>{busy && <span className="spinner" />}{footerLabel}<Icon name={route === 'payment' && d.kind === 'paid' ? 'lock' : 'arrow'} size={18} /></button></div></footer>
    </> : route === 'success' ? <main className="success-page"><div className="success-mark"><svg className="success-outline" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="49" pathLength="283" fill="none" stroke="#b78d9c" strokeWidth="1.3" /></svg><Icon name="check" size={34} /><span aria-hidden="true" /></div><h1 id="screen-heading" tabIndex={-1}>{session.stage === 'preparing' ? d.kind === 'paid' ? <>Payment confirmed.<br /><em>A little magic is in motion.</em></> : <>Your gift is on its way.<br /><em>A little magic is in motion.</em></> : <>Made with love.<br /><em>Ready to be shared.</em></>}</h1><p className="success-description">{session.stage === 'preparing' ? 'Your part is done. We’ll take care of the finishing touches.' : 'Your words and memories have a little world of their own.'}</p><p className="order-reference">{session.reference} · {gift.title}</p>
      <div className="success-status"><span className={`status-dot ${session.stage !== 'preparing' ? 'ready' : ''}`} /><div><strong>{session.stage === 'preparing' ? 'Your gift is being prepared' : session.stage === 'ready' ? 'Your gift is ready' : 'Your gift has been sent'}</strong><p>{session.stage === 'preparing' ? 'We’ll send your gift link to your selected contacts when it’s ready.' : session.stage === 'ready' ? 'Your gift is ready. Sending is a separate step.' : d.delivery.whatsappEnabled ? 'Email sent where selected. WhatsApp was marked as sent manually.' : 'Sent to your selected email contact.'}</p></div><Icon name={session.stage === 'preparing' ? 'clock' : 'gift'} size={24} /></div>
      <div className="success-contacts">{d.delivery.emailEnabled && <span><Icon name="mail" size={17} />{d.delivery.email}</span>}{d.delivery.whatsappEnabled && <span><Icon name="whatsapp" size={17} />{d.delivery.whatsapp}</span>}</div>
      {d.kind === 'paid' && <><Receipt session={session} /><button type="button" className="primary-button track-button" onClick={() => go(session.accountLinked ? 'account' : 'tracking')}>{session.accountLinked ? 'View your order' : 'Track your gift'}<Icon name="arrow" size={18} /></button></>}
      <div className="account-invitation"><Icon name="heart" size={24} /><h2>{session.accountLinked ? 'Your gift has a home.' : 'Keep the lovely things close.'}</h2><p>{session.accountLinked ? 'This sample order is now in your account preview.' : d.kind === 'paid' ? 'An account gives your gift a place to come back to. It’s completely optional.' : 'You can create and share this gift without an account. Join whenever you feel like it.'}</p><button type="button" className="text-button" onClick={() => session.accountLinked ? go('account') : setLoginOpen(true)}>{session.accountLinked ? 'View your account' : d.kind === 'paid' ? 'Log in to view your order' : 'Log in to Forever Link'}<Icon name="arrow" size={16} /></button></div>
      <p className="success-footnote">A sample completion for design review. No real gift has been created or sent.</p>
    </main> : route === 'gift' || route === 'drafts' ? <main className="landing-page"><div className="landing-copy"><button type="button" className="back-link" onClick={() => go(session.completed ? 'success' : 'personalisation')}><Icon name="back" size={17} />Back to your {session.completed ? 'order' : 'gift'}</button><h1 id="screen-heading" tabIndex={-1}>{route === 'drafts' ? <>Good things<br /><em>take a little time.</em></> : <>A little closer,<br /><em>even from afar.</em></>}</h1><p>{route === 'drafts' ? 'Your draft is saved on this device. Come back when the words feel right.' : gift.subtitle}</p><div className="landing-summary"><span>{gift.title}</span><strong>{d.kind === 'free' ? 'Free gift' : formatPrice(gift.price)}</strong></div><button type="button" className="primary-button" onClick={() => go(session.completed ? 'success' : session.locked ? 'payment' : 'personalisation')}>{session.completed ? 'View sample order' : route === 'drafts' ? 'Continue my gift' : 'Personalise this gift'}<Icon name="arrow" size={18} /></button></div><ProductSummary draft={d} /></main> : route === 'tracking' ? <main className="tracking-page"><button type="button" className="back-link" onClick={() => go('success')}><Icon name="back" size={17} />Back to confirmation</button><h1 id="screen-heading" tabIndex={-1}>A little closer to ready.</h1><p className="screen-description">Track your gift without an account.</p><div className="tracking-gift"><Icon name="gift" size={30} /><div><h2>{gift.title}</h2><span>{session.reference}</span></div></div><dl className="tracking-facts"><div><dt>Order date</dt><dd>{new Date(session.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</dd></div><div><dt>Payment</dt><dd>Confirmed · sample payment</dd></div><div><dt>Gift status</dt><dd>{session.stage === 'preparing' ? 'Being prepared' : session.stage === 'ready' ? 'Ready' : 'Sent'}</dd></div></dl><div className="progress-timeline">{['Payment confirmed', 'Preparing your gift', 'Ready to share'].map((label, i) => <div key={label} className={i < 2 || session.stage !== 'preparing' ? 'complete' : ''}><span>{i < 1 || session.stage !== 'preparing' ? <Icon name="check" size={14} /> : i === 1 ? <span className="status-dot" /> : null}</span><p>{label}</p></div>)}</div><div className="notice"><Icon name="lock" /><p>This guest preview shows basic progress. Log in to claim your order and access its private details.</p></div><button type="button" className="primary-button" onClick={() => setLoginOpen(true)}>Log in to view your order<Icon name="arrow" size={18} /></button></main> : route === 'account' ? <main className="account-page"><button type="button" className="back-link" onClick={() => go('success')}><Icon name="back" size={17} />Back to your gift</button><h1 id="screen-heading" tabIndex={-1}>Your lovely little collection.</h1><p className="screen-description">An account preview. No real account has been created.</p>{d.kind === 'paid' ? <><div className="account-order"><ProductSummary draft={d} /><div><span className="account-state">Order claimed · preview</span><h2>{gift.title}</h2><p>{session.reference}</p><p>For {d.recipient || 'someone special'}</p><strong>{session.stage === 'preparing' ? 'Being prepared' : session.stage === 'ready' ? 'Ready to share' : 'Sent'}</strong><p>Your paid guest order would be attached using its valid TransferCode.</p></div></div><Receipt session={session} /></> : <div className="notice"><Icon name="gift" /><p>Your free gift is available through its gift link when ready. This preview creates no paid order-management link or TransferCode.</p></div>}</main> : null}
    <ReviewTools open={reviewOpen} close={() => setReviewOpen(false)} session={session} reset={reset} setStage={stage => setSession(current => ({ ...current, stage }))} />
    <dialog ref={paymentRef} className="payment-dialog" aria-busy={busy} aria-labelledby="sample-checkout-title" onCancel={e => { if (busy) e.preventDefault(); else setPaymentOpen(false); }}><div className="payment-dialog-top"><span>Sample checkout</span><button type="button" className="icon-button" aria-label="Close sample checkout" disabled={busy} onClick={() => setPaymentOpen(false)}><Icon name="close" /></button></div><div className="payment-dialog-body"><div className="payment-provider-mark"><Icon name="lock" size={24} /></div><h2 id="sample-checkout-title">One step closer.</h2><p>{gift.title}</p><strong className="checkout-amount">{formatPrice(gift.price)}</strong><div className="sample-methods"><span>UPI</span><span>Cards</span><span>Net banking</span></div><p className="checkout-disclosure">This simulates the payment handoff. No bank details are collected and no money is charged.</p><button type="button" className="primary-button" aria-busy={busy} disabled={busy} onClick={() => paymentOutcome('paid')}>{busy ? <><span className="spinner" />Checking sample payment…</> : <>Simulate successful payment<Icon name="check" size={18} /></>}</button><div className="alternative-outcomes"><button type="button" className="quiet-button" disabled={busy} onClick={() => paymentOutcome('failed')}>Try a failed payment</button><button type="button" className="quiet-button" disabled={busy} onClick={() => paymentOutcome('pending')}>Leave payment pending</button></div></div></dialog>
    <dialog ref={loginRef} className="login-dialog" aria-labelledby="login-title" onCancel={() => setLoginOpen(false)}><button type="button" className="icon-button dialog-close" aria-label="Close account preview" onClick={() => setLoginOpen(false)}><Icon name="close" /></button><div className="login-heart"><Icon name="heart" size={30} /></div><h2 id="login-title">A home for your gifts.</h2><p>A place to find the lovely things you’ve made, whenever you need them.</p><div className="login-demo-note">Account preview · no sign-in will take place.</div><button type="button" className="secondary-button" onClick={previewLogin}><span className="google-g" aria-hidden="true">G</span>Continue with Google</button><button type="button" className="secondary-button" onClick={previewLogin}><Icon name="mail" size={19} />Continue with email</button><button type="button" className="quiet-button" onClick={() => setLoginOpen(false)}>Maybe later</button></dialog>
    {toast && <div className="toast" role="status"><Icon name="check" size={17} /><span>{toast}</span><button type="button" className="icon-button" aria-label="Dismiss notification" onClick={() => setToast('')}><Icon name="close" size={14} /></button></div>}
  </>;
}
