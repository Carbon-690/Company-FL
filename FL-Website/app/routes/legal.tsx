import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { TopicIcon } from '../components/HelpArtwork';
import { InkArrow, ScarfDiamonds } from '../components/StorefrontArtwork';
import { policies, policyFor } from '../legal/policies';
import privacy from '../legal/privacy-policy.html?raw';
import terms from '../legal/terms-and-conditions.html?raw';
import refund from '../legal/refund-policy.html?raw';
import { breadcrumbs, seoMeta } from '../lib/seo';
import './legal.css';

const documents = {
  '/privacy-policy.html': {
    description: 'Learn how Forever Link handles account information, gift personalisation, recipient details, payments and privacy requests.',
    html: privacy,
    sections: [
      'About this policy', 'Information we handle', 'How we use information', 'Gift privacy and sharing',
      'Service providers', 'Browser storage', 'Retention and deletion', 'Your choices and requests',
      'Children’s information', 'Contact and updates',
    ],
  },
  '/terms-and-conditions.html': {
    description: 'Read the terms for Forever Link accounts, personalised digital gifts, hosting, payments and custom-gift services.',
    html: terms,
    sections: [
      'Using Forever Link', 'Accounts and guest access', 'Standard gifts and payment', 'Preparation and delivery',
      'Hosting and ownership', 'Custom gifts', 'Content and permitted use', 'Cancellations and refunds',
      'Availability and responsibility', 'Law and changes', 'Contact and complaints',
    ],
  },
  '/refund-policy.html': {
    description: 'Understand Forever Link’s cancellation and refund policy for paid digital gifts and custom-gift services, including how to request help.',
    html: refund,
    sections: [
      'What this policy covers', 'Standard digital gifts', 'Custom-order cancellation', 'Missing or faulty gifts',
      'Payment issues', 'Requesting a refund', 'Processing and disputes', 'Contact and complaints',
    ],
  },
};

export function meta({ location }: { location: { pathname: string } }) {
  const page = policyFor(location.pathname);
  if (!page) return [];
  return seoMeta({
    title: `${page.title} | Forever Link`,
    description: documents[page.path].description,
    path: page.path,
    structuredData: [breadcrumbs([{ name: 'Home', path: '/' }, { name: page.title, path: page.path }])],
  });
}

function SectionIndex({ labels, title }: { labels: string[]; title: string }) {
  const [active, setActive] = useState<number>();
  const [pinned, setPinned] = useState(false);
  const desktop = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const sections = Array.from(document.querySelectorAll<HTMLElement>('.legal-section'));
    const disclosure = menu.current!;
    const index = disclosure.closest('nav')!;
    let edge = 0;
    let stickyTop = 0;
    const update = () => {
      setPinned(index.getBoundingClientRect().top <= stickyTop + 1);
      const next = sections.findIndex(section => section.getBoundingClientRect().top > edge);
      setActive(next === -1 ? sections.length - 1 : Math.max(0, next - 1));
    };
    const closeOutside = (event: Event) => {
      if (!disclosure.contains(event.target as Node)) disclosure.open = false;
    };
    const resize = new ResizeObserver(() => {
      stickyTop = parseFloat(getComputedStyle(index).top);
      edge = parseFloat(getComputedStyle(sections[0]).scrollMarginTop) + 20;
      update();
    });
    resize.observe(document.body);
    resize.observe(index);
    window.addEventListener('scroll', update, { passive: true });
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOutside);
    return () => {
      resize.disconnect();
      window.removeEventListener('scroll', update);
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('focusin', closeOutside);
    };
  }, []);

  useEffect(() => {
    // Keep the current link visible on short displays without scrolling the document.
    const list = desktop.current!;
    const link = list.querySelector<HTMLElement>('[aria-current]');
    if (!link || !list.clientHeight || list.matches(':focus-within')) return;
    const top = link.offsetTop - list.scrollTop;
    if (top < 0) list.scrollTop += top;
    else if (top + link.offsetHeight > list.clientHeight) list.scrollTop += top + link.offsetHeight - list.clientHeight;
  }, [active]);

  // Let the router save a separate scroll position for each section in history.
  const links = labels.map((label, i) =>
    <Link key={label} to={`#section-${i + 1}`} aria-current={active === i ? 'location' : undefined}
      onClick={event => {
        if (event.button || event.metaKey || event.altKey || event.ctrlKey || event.shiftKey) return;
        menu.current!.open = false;
        document.getElementById(`section-${i + 1}`)?.focus({ preventScroll: true });
      }}>
      <span aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>{label}
    </Link>,
  );
  return <nav className="legal-index" aria-label={`${title} sections`}>
    <div className="legal-contents" ref={desktop}>
      <h2>{pinned ? title : 'On this page'}</h2>
      {links}
    </div>
    <details ref={menu} onToggle={({ currentTarget }) => {
      if (currentTarget.open && currentTarget.lastElementChild!.getBoundingClientRect().bottom > window.innerHeight) {
        currentTarget.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
    }} onKeyDown={event => {
      if (event.key === 'Escape' && event.currentTarget.open) {
        event.currentTarget.open = false;
        event.currentTarget.querySelector('summary')?.focus({ preventScroll: true });
      }
    }}>
      <summary>
        {pinned ? <><b>{title}</b><span className="sr-only"> sections</span></> : 'On this page'}
        <span className="legal-count">{active === undefined ? `${labels.length} sections` : `${active + 1} / ${labels.length}`}</span>
        <svg width="18" height="12" viewBox="0 0 18 12" aria-hidden="true">
          <path d="m2 3 7 6 7-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </summary>
      <div className="legal-choices">{links}</div>
    </details>
  </nav>;
}

export default function LegalPage() {
  const { pathname } = useLocation();
  const page = policyFor(pathname)!;
  const { html, sections } = documents[page.path];
  const lastWord = page.title.lastIndexOf(' ') + 1;

  return <div className="legal-page" data-paper-page>
    <header className="legal-intro">
      <div>
        <p><ScarfDiamonds />Our policies</p>
        <h1>{page.title.slice(0, lastWord)}<em>{page.title.slice(lastWord)}.</em></h1>
        <p>Last updated <time dateTime="2026-11-16">16 November 2026</time></p>
      </div>
      <div className="legal-journal" aria-hidden="true" />
    </header>
    <nav className="legal-policies" aria-label="Choose a policy">
      {policies.map(item => <Link key={item.path} to={item.path} aria-label={item.title}
        aria-current={page === item ? 'page' : undefined}>
        <TopicIcon topic={item.icon} /><span>{item.title}</span><span>{item.short}</span>
      </Link>)}
    </nav>
    <div className="legal-reader">
      <SectionIndex key={page.path} title={page.title} labels={sections} />
      <article aria-label={page.title}>
        <div dangerouslySetInnerHTML={{ __html: html }} />
        <nav className="legal-contact" aria-label="Contact and social links">
          <Link to="/help">Help &amp; Support <InkArrow /></Link>
          <a href="https://www.instagram.com/foreverlink.store">Instagram</a>
          <a href="https://www.threads.com/@foreverlink.store">Threads</a>
        </nav>
      </article>
    </div>
  </div>;
}
