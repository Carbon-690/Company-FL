import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { FlightPath, TopicIcon } from '../components/HelpArtwork';
import { InkArrow, OccasionIcon } from '../components/StorefrontArtwork';
import { SupportDialog } from '../components/SupportDialog';
import { Icon } from '../components/personalisation/icons';
import { getWhatsAppSupportUrl } from '../config/support';
import { questions, searchHelp, topics, type Topic } from '../data/help';
import { breadcrumbs, seoMeta } from '../lib/seo';
import styles from './help.module.css';

export const meta = () => seoMeta({
  title: 'Digital Gift Help & Support | Forever Link',
  description: 'Find answers about your Forever Link orders, custom gifts, payments and account, or get in touch with support.',
  path: '/help',
  structuredData: [breadcrumbs([{ name: 'Home', path: '/' }, { name: 'Help & Support', path: '/help' }])],
});

export const links = () => [
  { rel: 'preload', as: 'font', href: '/assets/fonts/dm-serif-display/regular.woff2', type: 'font/woff2', crossOrigin: 'anonymous' },
  { rel: 'preload', as: 'font', href: '/assets/fonts/caveat/medium-latin.woff2', type: 'font/woff2', crossOrigin: 'anonymous' },
];

const supportUrl = getWhatsAppSupportUrl(import.meta.env.VITE_WHATSAPP_BUSINESS_NUMBER);

function HelpDrawing({ desk = false }: { desk?: boolean }) {
  return <div className={desk ? styles.desk : styles.postbox} aria-hidden="true">
    <img src="/assets/help/help-desk.webp" alt="" width="1024" height="1536" fetchPriority={desk ? 'auto' : 'high'} />
  </div>;
}

export default function Help() {
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const [topic, setTopic] = useState<Topic>('all');
  const [showAll, setShowAll] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLElement>(null);
  const location = useLocation();
  const navigate = useNavigate();
  // The two form destinations survive a Google sign-in round trip. Never put a draft in the URL.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const action = location.hash.slice(1);

  function openDialog(next: 'issue' | 'contact' | 'tracking') {
    void navigate('#' + next, { preventScrollReset: true, state: { fromHelp: true } });
  }

  function closeDialog() {
    if (location.state?.fromHelp) void navigate(-1);
    else void navigate(action === 'tracking' ? '/help' : '#contact-support', { replace: true });
  }

  const visible = query ? searchHelp(query) : questions.filter(item =>
    topic === 'all' ? showAll || item.featured : item.topic === topic);
  const title = query ? 'Search results' : topic !== 'all' ? topics.find(item => item.id === topic)?.label
    : showAll ? 'All questions' : 'Common questions';

  function browse(next: Topic, all = false) {
    setQuery('');
    setInput('');
    setOpen(null);
    setShowAll(all);
    setTopic(next);
  }

  function focusResults() {
    // Wait for the new questions to lay out before moving focus and the viewport.
    requestAnimationFrame(() => {
      results.current?.focus({ preventScroll: true });
      results.current?.scrollIntoView({ block: 'start' });
    });
  }

  function selectTopic(next: Topic) {
    browse(next);
    // Bring the first question back when switching from deep in the full list.
    const heading = results.current?.querySelector('h2');
    if (heading) heading.scrollIntoView({ block: 'nearest' });
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const term = input.trim();
    setQuery(term);
    setShowAll(false);
    setTopic('all');
    setOpen(term ? searchHelp(term)[0]?.id ?? null : null);
    focusResults();
  }

  const actions = {
    orders: <button type="button" disabled={!mounted} onClick={() => openDialog('tracking')} aria-haspopup="dialog">Track your order <InkArrow /></button>,
    contact: <Link to="#contact-support">Contact support <InkArrow /></Link>,
    issue: <button type="button" disabled={!mounted} onClick={() => openDialog('issue')} aria-haspopup="dialog">Report a problem <InkArrow /></button>,
    custom: <Link to="/custom">Explore custom orders <InkArrow /></Link>,
    refund: <><Link to="#contact-support">Contact support <InkArrow /></Link><Link to="/refund-policy.html">Read the refund policy</Link></>,
    account: <Link to="/account">Go to my account <InkArrow /></Link>,
  };

  return <div className={styles.page} data-paper-page>
    <section className={styles.intro} aria-labelledby="help-title">
      <div className={styles.mail}>
        <FlightPath />
        <HelpDrawing />
      </div>
      <div className={styles.title}>
        <p>
          <svg width="63" height="16" viewBox="0 0 63 16" aria-hidden="true">
            <path fill="#d46368" d="M0 8 7 1l2 1 5 6-7 7Z" />
            <path fill="#6b9075" d="m16 8 7-8 7 7-1 2-6 6Z" />
            <path fill="#dd913a" d="m32 8 7-7 7 7-7 8-6-6Z" />
            <path fill="#9f6b90" d="m48 8 7-8 8 8-7 7-2-1Z" />
          </svg>
          Help &amp; Support
        </p>
        <h1 id="help-title">How can we <em>help?
          <svg viewBox="0 0 180 20" aria-hidden="true">
            <path d="M2 15Q82 1 177 5M24 18Q94 6 169 9" />
          </svg>
        </em></h1>
      </div>
      <form role="search" onSubmit={search} className={styles.search}>
        <label htmlFor="help-search" className="sr-only">Search help articles</label>
        <svg width="23" height="23" viewBox="0 0 26 26" aria-hidden="true"><path d="M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-2 6 6 6" /></svg>
        <input ref={searchRef} id="help-search" value={input} disabled={!mounted} type="search" enterKeyHint="search" maxLength={160}
          onChange={event => {
            setInput(event.target.value);
            if (!event.target.value && query) browse('all');
          }} placeholder="Search help…" />
        <button type="submit" disabled={!mounted}>Search <InkArrow /></button>
      </form>
      <div className={styles.shortcuts}>
        <button type="button" disabled={!mounted} onClick={() => openDialog('tracking')} aria-haspopup="dialog">
          <OccasionIcon name="all" />Track my order
        </button>
        <Link to="#contact-support"><OccasionIcon name="sorry" />Contact support</Link>
      </div>
    </section>

    <div className={styles.directory} id="faqs">
      <section className={styles.topics} aria-labelledby="topic-label">
        <h2 id="topic-label">Browse by topic</h2>
        <div>{topics.map(item =>
          <button type="button" disabled={!mounted} key={item.id} aria-pressed={!query && topic === item.id}
            aria-controls="help-results" onClick={() => selectTopic(item.id)}>
            <TopicIcon topic={item.id} />
            <span className={styles.fullLabel}>{item.label}</span>
            <span className={styles.shortLabel}>{'short' in item ? item.short : item.label}</span>
            <InkArrow />
          </button>
        )}</div>
      </section>

      <section ref={results} id="help-results" className={styles.results} tabIndex={-1} aria-labelledby="results-heading">
        <h2 id="results-heading">{title}</h2>
        {query && <div className={styles.matches}>
          <span role="status">{visible.length} {visible.length === 1 ? 'answer' : 'answers'} found for “{query}”</span>
          <button type="button" onClick={() => { browse('all', true); focusResults(); }}>Show all FAQs</button>
        </div>}
        {!query && <span className="sr-only" role="status">{visible.length} questions in {title}</span>}
        {visible.map(item => <article key={item.id} className={styles.question} id={'faq-' + item.id}>
          <h3><button type="button" disabled={!mounted} id={'question-' + item.id} aria-expanded={open === item.id}
            aria-controls={'answer-' + item.id} onClick={event => {
              const trigger = event.currentTarget;
              setOpen(open === item.id ? null : item.id);
              if (open && open !== item.id) requestAnimationFrame(() => trigger.scrollIntoView({ block: 'nearest' }));
            }}>
            {item.question}<span aria-hidden="true" />
          </button></h3>
          <div id={'answer-' + item.id} role="region" aria-labelledby={'question-' + item.id} hidden={open !== item.id}>
            <p>{item.answer}</p>
            {item.next && <div className={styles.links}>{actions[item.next]}</div>}
          </div>
        </article>)}
        {!visible.length && <div className={styles.empty}>
          <h3>We couldn’t find a match.</h3>
          <p>Try a shorter phrase like “gift link” or tell us what happened.</p>
          <div className={styles.links}>
            <button type="button" onClick={() => { searchRef.current?.focus(); searchRef.current?.select(); }}>Try another search</button>
            {actions.contact}
          </div>
        </div>}
        {!query && topic === 'all' && <button className={styles.more} type="button" disabled={!mounted} onClick={() => {
          if (showAll) {
            browse('all');
            focusResults();
          } else {
            setShowAll(true);
            const firstExtra = questions.find(item => !item.featured);
            requestAnimationFrame(() => document.getElementById('question-' + firstExtra?.id)?.focus());
          }
        }}>{showAll ? 'Show fewer questions' : 'Show all FAQs'} <span aria-hidden="true">{showAll ? '↑' : '↓'}</span></button>}
      </section>
    </div>

    <section className={styles.contact} id="contact-support" aria-labelledby="contact-title">
      <div>
        <h2 id="contact-title">Still need <em>help?</em></h2>
        <p>Tell us what happened. If it’s about an order, include your order reference so we can find it.</p>
        <div className={styles.channels}>
          <button type="button" disabled={!mounted} onClick={() => openDialog('contact')} aria-haspopup="dialog">Write to us <InkArrow /></button>
          {supportUrl && <a href={supportUrl} target="_blank" rel="noopener noreferrer">
            <Icon name="whatsapp" size={23} />Chat on WhatsApp
          </a>}
        </div>
        <p className={styles.report}>Something isn’t working? <button type="button" disabled={!mounted} aria-haspopup="dialog" onClick={() => openDialog('issue')}>Submit an Issue</button></p>
        {!supportUrl && <a className={styles.email} href="mailto:foreverlink.support@gmail.com">foreverlink.support@gmail.com</a>}
      </div>
      <HelpDrawing desk />
    </section>
    {mounted && (action === 'contact' || action === 'issue' || action === 'tracking') &&
      <SupportDialog key={action} action={action} onClose={closeDialog} />}
  </div>;
}
