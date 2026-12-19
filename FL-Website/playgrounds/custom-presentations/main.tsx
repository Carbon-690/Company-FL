import { createRoot } from 'react-dom/client';
import { useEffect, useRef, useState } from 'react';
import { BrowserRouter } from 'react-router';
import '../../app/styles/tokens.css';
import '../../app/styles/global.css';
import '../../app/styles/hero-foundation.css';
import { CustomOrder } from '../../app/components/CustomOrder';
import { Ink } from '../../app/components/custom-chat/Artwork';
import { PreviewDialog } from './PreviewDialog';
import h from '../../app/components/Header.module.css';
import './page.css';
import './stage.css';

const layouts = { a: 'Side by side', b: 'Pick a story', c: 'Gift first' };
type Layout = keyof typeof layouts;
const choices = Object.keys(layouts) as Layout[];
const search = new URLSearchParams(window.location.search);
const layout = (document.body.dataset.layout || search.get('layout')) as Layout;
const linkFor = (id: Layout) => '?layout=' + id;

function Compare() {
  const [current, setCurrent] = useState<Layout>(choices.find(k => k === search.get('show')) ?? 'a');
  const [phone, setPhone] = useState(search.get('device') === 'phone');
  const space = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = space.current!;
    const observer = new ResizeObserver(() => {
      const scale = Math.min(1, (el.clientHeight - 24) / 844, (el.clientWidth - 24) / 390);
      el.style.setProperty('--fit', String(scale));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (location.protocol === 'file:') return;
    window.history.replaceState(null, '', '?show=' + current + (phone ? '&device=phone' : ''));
  }, [current, phone]);
  return <div className="compare">
    <header className="toolbar">
      <span>Layout preview</span>
      <div role="group" aria-label="Choose a presentation">
        {choices.map(id => <button key={id} aria-pressed={current === id} aria-label={id.toUpperCase() + ' · ' + layouts[id]}
          onClick={() => setCurrent(id)}><b>{id.toUpperCase()}</b><span>{layouts[id]}</span></button>)}
      </div>
      <div role="group" aria-label="Preview size">
        <button title="Fit window" aria-label="Fit window" aria-pressed={!phone} onClick={() => setPhone(false)}>
          <Ink><rect x="2" y="4" width="20" height="13" rx="2" /><path d="M7 21h10m-5-4v4" /></Ink>
        </button>
        <button title="Phone, 390 × 844" aria-label="Phone size" aria-pressed={phone} onClick={() => setPhone(true)}>
          <Ink><rect x="5.5" y="2" width="13" height="20" rx="2" /><path d="M11 19h2" /></Ink>
        </button>
        <a href={linkFor(current)} target="_blank" rel="noopener" title="Open without preview controls" aria-label="Open layout in a new tab">
          <Ink><path d="M14 4h6v6M10 14 20 4M9 4H4v16h16v-5" /></Ink>
        </a>
      </div>
    </header>
    <div className="viewport" ref={space} data-phone={phone}>
      <iframe key={current} title={layouts[current]} src={linkFor(current)} />
    </div>
  </div>;
}

function Header() {
  const [notice, setNotice] = useState('');
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const dismiss = (event: Event) => {
      if (!menu.current?.contains(event.target as Node)) menu.current?.removeAttribute('open');
    };
    window.addEventListener('pointerdown', dismiss);
    window.addEventListener('focusin', dismiss);
    return () => {
      window.removeEventListener('pointerdown', dismiss);
      window.removeEventListener('focusin', dismiss);
    };
  }, []);
  const top = () => window.scrollTo({ top: 0 });
  return <div className={h.stickyRoot} data-forever-header data-paper-page>
    <header className={[h.header,h.sharedHeader,h.homeHeader].join(' ')}>
      <div className={h.inner}>
        <button className={h.logo} onClick={top}>Forever Link<span>.</span></button>
        <nav className={h.desktopNav} aria-label="Main">
          {['Home','Gift Store','Custom Orders','Waitlists','About Us'].map(label =>
            <button key={label} className={label === 'Custom Orders' ? h.active : undefined}
              onClick={() => label === 'Custom Orders' ? top() : setNotice(label)}>{label}
              {label === 'Waitlists' && <Ink><path d="m5 8 7 7 7-7" /></Ink>}
            </button>)}
        </nav>
        <div className={h.actions}>
          <button className={h.accountButton + ' ' + h.signInButton} aria-label="Sign in" onClick={() => setNotice('Sign in')}>
            <Ink><circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></Ink><span>Sign in</span>
          </button>
          <details className="quick" ref={menu} onKeyDown={e => {
            if (e.key === 'Escape') { e.currentTarget.open = false; e.currentTarget.querySelector('summary')?.focus(); }
          }}>
            <summary className={[h.iconButton, h.burger, h.menuTrigger].join(' ')} aria-label="Page menu">
              <span className={h.burgerLine}/><span className={h.burgerLine}/>
            </summary>
            <nav onClick={() => menu.current?.removeAttribute('open')}>
              <a href="#custom-title">Custom Orders</a><a href="#custom-process">How it works</a>
              <a href="#custom-faq-title">Before you start</a>
            </nav>
          </details>
        </div>
      </div>
    </header>
    {notice && <PreviewDialog title={notice} onClose={() => setNotice('')} />}
  </div>;
}

function Page() {
  useEffect(() => { document.title = layouts[layout] + ' · Custom gift studio'; }, []);
  return <BrowserRouter>
    <Header />
    <main data-layout={layout} onClickCapture={e => {
      const a = (e.target as Element).closest('a');
      if (a?.getAttribute('href') === '/gifts') {
        e.preventDefault();
        document.querySelector<HTMLButtonElement>('.Header_desktopNav button:nth-child(2)')?.click();
      }
    }}>
      <CustomOrder />
    </main>
  </BrowserRouter>;
}
createRoot(document.querySelector('#root')!).render(choices.includes(layout) ? <Page /> : <Compare />);
