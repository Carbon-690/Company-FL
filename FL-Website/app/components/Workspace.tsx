import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { TopicIcon } from './HelpArtwork';
import { InkArrow, OccasionIcon, ScarfDiamonds } from './StorefrontArtwork';
import styles from './Workspace.module.css';

type Section = { id: string; label: string; description: string; count?: number };
type WorkspaceProps = {
  kind: 'account' | 'admin';
  sections: readonly Section[];
  section: Section;
  name?: string;
  utilities?: ReactNode;
  actions?: ReactNode;
  onNavigate?: () => void;
  children: ReactNode;
};

function SectionIcon({ id }: { id: string }) {
  switch (id) {
    case 'whatsapp': return <svg width="26" height="26" viewBox="0 0 32 32" fill="none" stroke="#53382f" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
      <path fill="#aad5b6" d="M4 22C-3 10 9 0 20 3s15 21-2 24q-5 1-9-1l-7 3Z" />
      <path fill="#fff9ec" d="M11 9q-5 2 1 9t10 2l-4-3-2 1-3-4 1-2Z" />
    </svg>;
    case 'catalogue': return <OccasionIcon name="all" />;
    case 'custom-requests':
    case 'custom-orders': return <TopicIcon topic="custom" />;
    case 'payments': return <TopicIcon topic="payments" />;
    case 'reviews': return <TopicIcon topic="all" />;
    case 'access':
    case 'account-settings': return <TopicIcon topic="account" />;
    case 'operations': return <TopicIcon topic="technical" />;
    case 'support': return <OccasionIcon name="sorry" />;
    default: return <svg width="26" height="26" viewBox="0 0 32 32" fill="none" stroke="#53382f"
      strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6" aria-hidden="true">
      {id === 'overview' ? <>
        <path fill="#ffdda1" d="m6 13 10-9 10 9 1 15-21 .6Z" />
        <path fill="#e78280" d="M2 14 15 2l15 11-3 3-12-9L4 17Z" />
        <path fill="#97bea6" d="m13 28-.5-10 6-.4L19 28Z" />
      </> : id === 'coupons' ? <>
        <path fill="#b1d5b8" d="M2 10 28 5l.7 6q-5 4 1.3 7l.4 5L5 28l-1-6q5-4-1-6Z" />
        <path d="m13 23 6-13" />
        <circle cx="11" cy="14" r="2" fill="#fff9ec" /><circle cx="21" cy="19" r="2" fill="#fff9ec" />
      </> : <>
        <path fill="#f7c687" d="m4 10 23-1 2 19-26 1Z" />
        <path d="M10 13C9 0 22-2 21 12" />
        <path fill="#de7280" d="M16 25Q4 15 13 16l3 2q5-6 6 0 0 2-6 7Z" />
      </>}
    </svg>;
  }
}

export function Workspace({ kind, name, sections, section, onNavigate, utilities, actions, children }: WorkspaceProps) {
  const admin = kind === 'admin';
  const heading = useRef<HTMLHeadingElement>(null);
  const nav = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState(false);
  const previousTitle = useRef(section.label);

  useEffect(() => {
    if (previousTitle.current !== section.label) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      heading.current?.focus({ preventScroll: true });
      previousTitle.current = section.label;
      setExpanded(false);
    }
  }, [section.label]);

  useEffect(() => {
    // Only scroll the strip. Reposition the active link after rotation or zoom.
    const strip = nav.current;
    const active = strip?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!strip || !active || expanded) return;
    const resize = new ResizeObserver(() => {
      if (strip.scrollWidth > strip.clientWidth) {
        strip.scrollLeft = active.offsetLeft - (strip.clientWidth - active.offsetWidth) / 2;
      }
    });
    resize.observe(strip);
    resize.observe(active);
    return () => resize.disconnect();
  }, [section.id, expanded]);

  return <div className={styles.page} data-paper-page>
    <div className={styles.layout}>
      <div className={styles.index} data-expanded={expanded} onKeyDown={event => {
        if (event.key !== 'Escape' || !expanded) return;
        setExpanded(false);
        toggle.current?.focus();
      }}>
        <div className={styles.identity}>
          <span className={styles.eyebrow}><ScarfDiamonds />{admin ? 'Forever Link' : 'My dashboard'}</span>
          <p>{admin ? 'Admin' : 'Hi'} <em>{admin ? 'workspace' : name}</em></p>
          <button ref={toggle} className={styles.toggle} type="button" aria-controls="workspace-sections"
            aria-expanded={expanded} onClick={() => setExpanded(open => !open)}>
            All sections
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d="m3 6 5 5 5-5" />
            </svg>
          </button>
        </div>
        <nav id="workspace-sections" ref={nav} aria-label={admin ? 'Administration sections' : 'Account sections'} className={styles.navigation}>
          {sections.map(item => <Link key={item.id} to={`/${kind}#${item.id}`} preventScrollReset
            aria-current={section.id === item.id ? 'page' : undefined} onClick={() => {
              setExpanded(false);
              onNavigate?.();
            }}>
            <SectionIcon id={item.id} /><span>{item.label}</span>{item.count ? <strong className={styles.pendingCount} aria-label={`${item.count} waiting`}>{item.count}</strong> : <InkArrow />}
          </Link>)}
        </nav>
        <div className={styles.utilities}>
          {admin ? <>
            <Link to="/account">Back to my account <InkArrow /></Link>
            <Link to="/gifts">View storefront <InkArrow /></Link>
          </> : utilities}
        </div>
      </div>
      <div className={styles.content} data-workspace={kind}>
        <header className={styles.heading}>
          <div><h1 ref={heading} tabIndex={-1}>{admin ? section.label : <span>{section.label}</span>}</h1>
            {section.description && <p>{section.description}</p>}
          </div>
          {actions}
        </header>
        {children}
      </div>
    </div>
  </div>;
}
