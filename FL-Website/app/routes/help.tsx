import { breadcrumbs, seoMeta } from '../lib/seo';
import { LoadingIndicator, LoadingSkeleton } from '../components/LoadingSkeleton';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../auth/AuthProvider';
import { SignInForm } from '../components/SignInForm';
import { backendRequest } from '../lib/backend';
import { getWhatsAppSupportUrl } from '../config/support';
import styles from './help.module.css';

export const meta = () => seoMeta({
  title: 'Digital Gift Help & Support | Forever Link',
  description: 'Find answers about your Forever Link orders, custom gifts, payments and account, or get in touch with support.',
  path: '/help',
  structuredData: [breadcrumbs([{ name: 'Home', path: '/' }, { name: 'Help & Support', path: '/help' }])],
});

const categories = [
  { id: 'orders', icon: 'package', title: 'Orders & Delivery', description: 'Track orders, delivery times, sharing, and more.' },
  { id: 'custom', icon: 'heart', title: 'Custom Gift Pages', description: 'Create, edit, and manage your personalized gift pages.' },
  { id: 'payments', icon: 'credit-card', title: 'Payments & Billing', description: 'Payment questions, charges, refunds, and invoices.' },
  { id: 'account', icon: 'user', title: 'Account & Login', description: 'Manage your account, update details, and resolve login issues.' },
  { id: 'technical', icon: 'laptop', title: 'Technical Issues', description: 'Troubleshoot errors, report bugs, and get technical help.' },
] as const;

const questions = [
  { id: 'tracking', category: 'orders', featured: true, question: 'How can I track my order?', answer: 'For a paid gift, use the order-tracking link provided with your order. It’s the place to check its progress. If your gift hasn’t arrived, keep your order reference handy when contacting support.' },
  { id: 'editing', category: 'custom', featured: true, question: 'Can I edit my custom gift page after it’s created?', answer: 'Review your words, photos, and personal details before giving final approval. For changes to a custom gift, discuss them during your consultation. Changes after release depend on the gift and the scope of your request.' },
  { id: 'payment', category: 'payments', featured: true, question: 'What payment methods do you accept?', answer: 'The available payment methods will be shown at checkout when ordering opens. Payment collection opens once checkout is configured. You can see your saved orders and verified payments in your account.' },
  { id: 'refund', category: 'payments', featured: true, question: 'How do I request a refund or return?', answer: 'For a question about a paid digital gift, contact support with your order reference and a description of what happened. Refund eligibility depends on the order and the applicable policy; personalized digital gifts don’t have a physical return process.' },
  { id: 'login', category: 'account', featured: true, question: 'I’m having trouble logging into my account. What should I do?', answer: 'Sign in with Google or request a one-time email code. Check your inbox and spam folder, enter the latest code, and request a new one if it has expired. You don’t need a password. If you need help with an existing order, have your order reference ready and never share your verification codes.' },
  { id: 'delivery', category: 'orders', featured: false, question: 'When will my digital gift be ready?', answer: 'Standard paid gifts are expected within 15 minutes. Custom gifts follow the timeline agreed during your consultation. Your gift is delivered to you first, ready to share whenever you choose.' },
  { id: 'sharing', category: 'orders', featured: false, question: 'How do I share my gift?', answer: 'Once your gift is ready, share its unique link or QR code with your recipient. They can open a regular gift without creating an account.' },
  { id: 'custom-start', category: 'custom', featured: false, question: 'How do I request a custom gift?', answer: 'Visit Custom Artefact to describe your idea, the occasion, and the details that matter to you. Sign in, accept the terms, and create a ticket. Your saved request then connects your account with the WhatsApp consultation.' },
  { id: 'page-error', category: 'technical', featured: false, question: 'My gift page won’t open. What can I try?', answer: 'Check your internet connection and make sure you’ve copied the complete gift link. Try refreshing the page or opening it in an updated browser. If the problem continues, use Submit an Issue and describe the browser, device, and error you see.' },
  { id: 'report', category: 'technical', featured: false, question: 'How do I report a technical issue?', answer: 'Choose Submit an Issue below and describe what happened and what you expected. Include your device and browser, but leave out passwords, verification codes, or payment details. Sign in to review and submit your report securely.' },
];

type Action = 'tracking' | 'contact' | 'issue' | 'chat';

function HelpIcon({ name, className = '' }: { name: string; className?: string }) {
  return <span aria-hidden="true" className={`${styles.icon} ${className}`} style={{ maskImage: `url('/assets/icons/phosphor/${name}-light.svg')` }} />;
}

function SupportDialog({ action, onClose }: { action: Action; onClose: () => void }) {
  const { user, loading } = useAuth();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const requestKey = useRef<string | null>(null);
  const [draft, setDraft] = useState({ subject: '', message: '', email: '' });
  const [reviewing, setReviewing] = useState(false);
  const [sending, setSending] = useState(false);
  const [reference, setReference] = useState('');
  const [error, setError] = useState('');
  const supportUrl = getWhatsAppSupportUrl(import.meta.env.VITE_WHATSAPP_BUSINESS_NUMBER);
  const title = { tracking: 'Track your order', contact: 'Contact support', issue: 'Submit an issue', chat: 'Live chat' }[action];

  useEffect(() => {
    const dialog = dialogRef.current;
    const focus = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (dialog && !dialog.open) dialog.showModal();
    return () => { document.body.style.overflow = overflow; focus?.focus({ preventScroll: true }); };
  }, []);

  function reviewRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setDraft({ subject: String(data.get('subject') ?? '').trim(), message: String(data.get('message') ?? '').trim(), email: String(data.get('email') ?? '').trim() });
    setError(''); setReviewing(true);
  }
  async function sendRequest() {
    if (!user || sending) return;
    setSending(true); setError('');
    try {
      requestKey.current ??= crypto.randomUUID();
      const result = await backendRequest<{ reference: string }>('support.create', { request_key: requestKey.current, ...draft });
      setReference(result.reference);
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Your request could not be saved. Please try again.'); }
    finally { setSending(false); }
  }

  return <dialog ref={dialogRef} className={styles.dialog} aria-labelledby="support-dialog-title" onClose={onClose} onClick={event => { if (event.target === event.currentTarget) dialogRef.current?.close(); }}>
    <button type="button" className={styles.close} aria-label="Close support dialog" onClick={() => dialogRef.current?.close()}><HelpIcon name="x" /></button>
    <span className={styles.dialogEyebrow}>FOREVER LINK SUPPORT</span>
    <h2 id="support-dialog-title">{title}</h2>
    {action === 'tracking' ? <>
      <p>Your account brings together saved orders, custom requests, and verified payments. For an unlinked older order, contact support with its reference.</p>
      <Link className={styles.primary} to="/account" onClick={onClose}>Open my orders</Link>
    </> : action === 'chat' ? <>
      <p>For a conversation, use the official WhatsApp contact when available. You can also submit a support request.</p>
      <p className={styles.notice}>Live chat is not available yet.</p>
    </> : loading ? <LoadingSkeleton variant="form" label="Checking your account…" /> : !user ? <>
      <p>Sign in to submit and keep a reference for your support request.</p><SignInForm />
    </> : reviewing ? <div role="status" className={styles.review}>
      <h3>{reference ? 'Your request is saved' : 'Review your request'}</h3><strong>{draft.subject}</strong><p>{draft.message}</p>
      {reference ? <p className={styles.notice}>Your reference is <strong>{reference}</strong>. Keep it for any follow-up.</p> : <>
        <p className={styles.notice}>Send this request to Forever Link support. Leave out passwords, sign-in codes, and payment credentials.</p>
        <button type="button" className={styles.primary} disabled={sending} onClick={() => void sendRequest()}>{sending ? <LoadingIndicator>Sending…</LoadingIndicator> : 'Send request'}</button>
        <button type="button" className={styles.primary} disabled={sending} onClick={() => { requestKey.current = null; setReviewing(false); }}>Edit request</button>
      </>}
    </div> : <form onSubmit={reviewRequest} className={styles.supportForm}>
      <p>{action === 'issue' ? 'Tell us what went wrong so we can understand the issue.' : 'Tell us a little about what you need help with.'}</p>
      <label>Your email<input name="email" type="email" defaultValue={draft.email || user.email} required maxLength={254} /></label>
      <label>Subject<input name="subject" defaultValue={draft.subject} required maxLength={140} placeholder={action === 'issue' ? 'e.g. My gift link won’t open' : 'What can we help you with?'} /></label>
      <label>{action === 'issue' ? 'Describe the issue' : 'Your message'}<textarea name="message" defaultValue={draft.message} required maxLength={3000} rows={4} placeholder={action === 'issue' ? 'What happened? Include your device and browser.' : 'Add the details that will help us understand your question.'} /></label>
      <p className={styles.notice}>You can review your message before sending it.</p>
      <button type="submit" className={styles.primary}>Review request <HelpIcon name="arrow-right" /></button>
    </form>}
    {error && <p className={styles.notice} role="alert">{error}</p>}
    {supportUrl && <a className={styles.whatsapp} href={supportUrl} target="_blank" rel="noopener noreferrer">Contact us on WhatsApp <HelpIcon name="arrow-right" /></a>}
  </dialog>;
}

export default function Help() {
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [openQuestion, setOpenQuestion] = useState<string | null>('tracking');
  const [action, setAction] = useState<Action | null>(null);
  const faqRef = useRef<HTMLElement>(null);
  const terms = query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const filtered = questions.filter(item => {
    const categoryTitle = categories.find(candidate => candidate.id === item.category)?.title ?? '';
    const text = `${item.question} ${item.answer} ${categoryTitle}`.toLocaleLowerCase();
    return (!category || item.category === category) && (terms.length ? terms.every(term => text.includes(term)) : category || item.featured);
  });
  const selectedCategory = categories.find(item => item.id === category);

  function showQuestions(nextCategory: string | null, nextQuery = '') {
    setCategory(nextCategory);
    setQuery(nextQuery);
    setOpenQuestion(null);
    faqRef.current?.scrollIntoView({ block: 'start' });
    faqRef.current?.focus({ preventScroll: true });
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    showQuestions(null, input.trim());
  }

  return <div className={styles.page}>
    <section className={styles.hero} aria-labelledby="help-title">
      <img src="/assets/help/support-hero.webp" className={styles.heroArt} alt="" width="2172" height="724" fetchPriority="high" />
      <div className={styles.heroInner}>
        <h1 id="help-title">Help &amp; Support</h1>
        <p className={styles.lead}>We’re here to help you with your orders, custom gifts,<br className={styles.desktopBreak} /> and account questions.</p>
        <div className={styles.accent} />
        <form role="search" onSubmit={search} className={styles.search}>
          <HelpIcon name="magnifying-glass" />
          <label className="sr-only" htmlFor="help-search">Search help articles</label>
          <input id="help-search" type="search" value={input} onChange={event => setInput(event.target.value)} placeholder="Search for help, orders, payments, custom gifts…" />
          <button type="submit">Search</button>
        </form>
      </div>
    </section>

    <div className={styles.content}>
      <section className={styles.categories} aria-labelledby="help-categories-title">
        <div className={styles.sectionHeading}><h2 id="help-categories-title">Explore Help by Category</h2><p>Find answers and guidance for the most common topics.</p></div>
        <div className={styles.categoryGrid}>{categories.map(item => <button type="button" key={item.id} className={styles.category} aria-pressed={category === item.id} onClick={() => { setInput(''); showQuestions(category === item.id ? null : item.id); }}>
          <span className={styles.iconCircle}><HelpIcon name={item.icon} /></span>
          <h3>{item.title}</h3><p>{item.description}</p><HelpIcon name="arrow-right" className={styles.categoryArrow} />
        </button>)}</div>
      </section>

      <section className={styles.quickActions} aria-labelledby="quick-actions-title">
        <div className={styles.quickIntro}><h2 id="quick-actions-title">Quick Actions</h2><p>Get help fast with our most common actions.</p></div>
        <div className={styles.quickButtons}>
          <button type="button" className={styles.primary} onClick={() => setAction('tracking')}><HelpIcon name="package" />Track Your Order</button>
          <a href="#contact-support" className={styles.outline}><HelpIcon name="chat-circle" />Contact Support</a>
          <button type="button" className={styles.outline} onClick={() => setAction('issue')}><HelpIcon name="warning" />Submit an Issue</button>
        </div>
      </section>

      <div className={styles.helpGrid}>
        <section id="faqs" ref={faqRef} tabIndex={-1} className={styles.faqs} aria-labelledby="faq-title">
          <h2 id="faq-title">{selectedCategory ? selectedCategory.title : query ? 'Search Results' : 'Frequently Asked Questions'}</h2>
          <p className={styles.faqIntro}>{query ? `Answers matching “${query}”.` : selectedCategory ? `Find answers about ${selectedCategory.title.toLowerCase()}.` : 'Find quick answers to common questions about Forever Link.'}</p>
          {(category || query) && <div className={styles.filterStatus}><span role="status">{filtered.length} {filtered.length === 1 ? 'answer' : 'answers'} found</span><button type="button" onClick={() => { setInput(''); setQuery(''); setCategory(null); setOpenQuestion('tracking'); }}>Show all FAQs <HelpIcon name="x" /></button></div>}
          <div className={styles.faqList}>{filtered.length ? filtered.map(item => <article key={item.id} id={`faq-${item.id}`} className={styles.faqItem} data-open={openQuestion === item.id}>
            <h3><button type="button" id={`question-${item.id}`} aria-expanded={openQuestion === item.id} aria-controls={`answer-${item.id}`} onClick={() => setOpenQuestion(openQuestion === item.id ? null : item.id)}>{item.question}<HelpIcon name="caret-down" /></button></h3>
            <div id={`answer-${item.id}`} role="region" aria-labelledby={`question-${item.id}`} hidden={openQuestion !== item.id}><p>{item.answer}</p></div>
          </article>) : <div className={styles.empty}><HelpIcon name="magnifying-glass" /><h3>No answers found</h3><p>Try a different word, such as “delivery” or “custom”, or explore a help category.</p></div>}</div>
        </section>

        <section id="contact-support" className={styles.contact} aria-labelledby="contact-title">
          <div className={styles.contactHeader}>
            <img src="/assets/help/support-envelope.webp" alt="" width="300" height="300" loading="lazy" />
            <h2 id="contact-title">Contact Support</h2><p>Still need help? We’re here to point<br className={styles.desktopBreak} /> you in the right direction.</p>
          </div>
          <div className={styles.contactBody}>
            <button type="button" className={styles.contactRow} onClick={() => setAction('contact')}><span className={styles.iconCircle}><HelpIcon name="envelope-simple" /></span><span><strong>Email Support</strong><span>Get help with your question.</span><em>Prepare a support request</em></span><HelpIcon name="arrow-right" className={styles.contactArrow} /></button>
            <button type="button" className={styles.contactRow} onClick={() => setAction('chat')}><span className={styles.iconCircle}><HelpIcon name="chat-circle" /></span><span><strong>Live Chat</strong><span>A little help, when you need it.</span><em>View chat availability</em></span><HelpIcon name="arrow-right" className={styles.contactArrow} /></button>
            <div className={styles.contactRow}><span className={styles.iconCircle}><HelpIcon name="clock" /></span><span><strong>Response Time</strong><span>Support hours and response times<br className={styles.desktopBreak} /> will be shared when support opens.</span></span></div>
          </div>
        </section>
      </div>
    </div>
    {action && <SupportDialog action={action} onClose={() => setAction(null)} />}
  </div>;
}
