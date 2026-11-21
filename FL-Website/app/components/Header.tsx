import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { UserIcon } from './icons';
import { useAuth } from '../auth/AuthProvider';
import { useDesktopMotion } from './desktop-motion';
import styles from './Header.module.css';

const AccountDialog = lazy(() => import('./AccountDialog').then(module => ({ default: module.AccountDialog })));

const links = [
  { to: '/gifts', label: 'Gift Store' },
  { to: '/custom', label: 'Custom Order' },
  { to: '/#discover', label: 'How it works' },
  { to: '/about', label: 'About Us' },
  { to: '/help', label: 'Help & Support' },
];

export function Header({ cinematic = false, signedIn: previewSignedIn = false }: { cinematic?: boolean; signedIn?: boolean }) {
  const { user } = useAuth();
  const signedIn = Boolean(user) || previewSignedIn;
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuExiting, setMenuExiting] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountOrigin, setAccountOrigin] = useState<'header' | 'menu'>('header');
  const [navFits, setNavFits] = useState(false);
  const [heroOverlay, setHeroOverlay] = useState(cinematic);
  const desktopMotion = useDesktopMotion();
  const innerRef = useRef<HTMLDivElement>(null);
  const logoRef = useRef<HTMLAnchorElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const menuContainerRef = useRef<HTMLDivElement>(null);
  const menuTriggerRef = useRef<HTMLButtonElement>(null);
  const accountTriggerRef = useRef<HTMLButtonElement>(null);
  const waitlistsRef = useRef<HTMLDetailsElement>(null);
  const location = useLocation();
  const storefront = location.pathname === '/gifts' || location.pathname === '/storefront-playground';
  const sticky = storefront || location.pathname === '/about' || location.pathname === '/custom' || ['/privacy-policy.html', '/terms-and-conditions.html', '/refund-policy.html'].includes(location.pathname);
  const previousPath = useRef(location.pathname);
  const menuMounted = menuOpen || menuExiting;

  useEffect(() => {
    if (!cinematic || !desktopMotion) return;
    let frame = 0;
    let threshold = 0;
    const experience = menuContainerRef.current?.closest<HTMLElement>('[data-cinematic-experience]');
    const update = () => {
      frame = 0;
      setHeroOverlay(window.scrollY < threshold);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    const measure = () => {
      const heroHeight = experience ? parseFloat(getComputedStyle(experience).getPropertyValue('--cinematic-hero-height')) || window.innerHeight : window.innerHeight;
      threshold = Math.max(0, heroHeight - window.innerHeight) + window.innerHeight * .45;
      schedule();
    };
    // Cinematic measurements update this inline property after fonts/resize.
    const geometry = new MutationObserver(measure);
    if (experience) geometry.observe(experience, { attributes: true, attributeFilter: ['style'] });
    measure();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      geometry.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', measure);
    };
  }, [cinematic, desktopMotion]);

  useEffect(() => {
    if (!storefront || !menuContainerRef.current) return;
    const element = menuContainerRef.current;
    const root = document.documentElement;
    const previous = root.style.getPropertyValue('--storefront-header-height');
    const measure = () => root.style.setProperty('--storefront-header-height', `${element.getBoundingClientRect().height}px`);
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => {
      observer.disconnect();
      if (previous) root.style.setProperty('--storefront-header-height', previous);
      else root.style.removeProperty('--storefront-header-height');
    };
  }, [storefront]);

  useEffect(() => {
    const element = menuContainerRef.current;
    const controls = document.querySelector<HTMLElement>('[data-store-controls]');
    if (!storefront || !element || !controls) return;
    const root = document.documentElement;
    let previousY = window.scrollY;
    let travel = 0;
    let frame = 0;
    let threshold = 0;
    const reveal = () => {
      element.dataset.scrollHidden = 'false';
      root.style.setProperty('--storefront-header-visible-height', 'var(--storefront-header-height)');
    };
    const measure = () => {
      let top = 0;
      let node: HTMLElement | null = controls;
      while (node) { top += node.offsetTop; node = node.offsetParent as HTMLElement | null; }
      threshold = top - element.offsetHeight;
      travel = 0;
      reveal();
    };
    const update = () => {
      frame = 0;
      const y = Math.max(0, Math.min(window.scrollY, root.scrollHeight - window.innerHeight));
      const delta = y - previousY;
      previousY = y;
      if (menuMounted || accountOpen || y <= threshold || element.querySelector(':focus-visible')) {
        travel = 0;
        reveal();
        return;
      }
      travel = Math.sign(delta) === Math.sign(travel) ? travel + delta : delta;
      if (Math.abs(travel) < 8) return;
      const hidden = travel > 0;
      element.dataset.scrollHidden = String(hidden);
      root.style.setProperty('--storefront-header-visible-height', hidden ? '0px' : 'var(--storefront-header-height)');
      travel = 0;
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    observer.observe(controls);
    measure();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', measure);
    element.addEventListener('focusin', reveal);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', measure);
      element.removeEventListener('focusin', reveal);
      delete element.dataset.scrollHidden;
      root.style.removeProperty('--storefront-header-visible-height');
    };
  }, [storefront, menuMounted, accountOpen]);

  useEffect(() => {
    if (previousPath.current === location.pathname) return;
    previousPath.current = location.pathname;
    setMenuOpen(false);
    setMenuExiting(false);
    setAccountOpen(false);
    if (waitlistsRef.current) waitlistsRef.current.open = false;
  }, [location.pathname]);
  useEffect(() => {
    const closeWaitlists = (event: PointerEvent) => {
      const waitlists = waitlistsRef.current;
      if (waitlists && event.target instanceof Node && !waitlists.contains(event.target)) waitlists.open = false;
    };
    document.addEventListener('pointerdown', closeWaitlists);
    return () => document.removeEventListener('pointerdown', closeWaitlists);
  }, []);
  useEffect(() => {
    if (!menuMounted) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setMenuExiting(true);
        menuTriggerRef.current?.focus();
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => { document.body.style.overflow = previous; window.removeEventListener('keydown', handleKey); };
  }, [menuMounted]);
  useEffect(() => { if (menuOpen) menuTriggerRef.current?.focus({ preventScroll: true }); }, [menuOpen]);
  useEffect(() => {
    if (!menuExiting) return;
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : desktopMotion ? 650 : 180;
    const timer = window.setTimeout(() => setMenuExiting(false), duration);
    return () => window.clearTimeout(timer);
  }, [menuExiting, desktopMotion]);
  useEffect(() => {
    const inner = innerRef.current, logo = logoRef.current, nav = navRef.current, actions = actionsRef.current;
    if (!inner || !logo || !nav || !actions) return;
    let active = true;
    const measure = () => {
      if (!active) return;
      const style = getComputedStyle(inner);
      const available = inner.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const gap = parseFloat(style.columnGap) || 0;
      setNavFits(available >= logo.getBoundingClientRect().width + nav.scrollWidth + actions.getBoundingClientRect().width + gap * 2);
    };
    const observer = new ResizeObserver(measure);
    [inner, logo, nav, actions].forEach(element => observer.observe(element));
    measure();
    document.fonts.ready.then(measure);
    return () => { active = false; observer.disconnect(); };
  }, []);
  const closeMenu = () => { setMenuOpen(false); setMenuExiting(true); menuTriggerRef.current?.focus(); };

  return <div ref={menuContainerRef} data-forever-header className={[sticky ? styles.stickyRoot : '', menuMounted ? `${styles.menuRootActive} ${cinematic ? styles.menuRootFixed : ''}` : ''].filter(Boolean).join(' ') || undefined} role={menuMounted ? 'dialog' : undefined} aria-modal={menuMounted ? true : undefined} aria-label={menuMounted ? 'Site menu' : undefined}
    onKeyDown={event => {
      if (!menuMounted || event.key !== 'Tab') return;
      const controls = [...event.currentTarget.querySelectorAll<HTMLElement>('a[href], button:not(:disabled)')].filter(element => !element.closest('[inert]') && element.getClientRects().length > 0);
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus({ preventScroll: true }); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus({ preventScroll: true }); }
    }}>
    <header role={cinematic ? 'banner' : undefined} data-hero-overlay={cinematic ? heroOverlay && !menuMounted : undefined} className={`${styles.header} ${styles.sharedHeader} ${location.pathname === '/' ? styles.homeHeader : ''} ${cinematic ? styles.cinematicHeader : ''} ${menuMounted ? styles.menuHeaderActive : ''}`}>
      <div ref={innerRef} className={styles.inner}>
        <Link ref={logoRef} className={styles.logo} to="/" aria-label="Forever Link home" onClick={menuOpen ? closeMenu : undefined}>Forever&nbsp; Link<span>.</span></Link>
        <nav ref={navRef} className={styles.desktopNav} data-fit={navFits} aria-label="Main navigation" aria-hidden={!navFits} inert={!navFits}
          onClick={event => { if (menuOpen && event.target instanceof Element && event.target.closest('a')) closeMenu(); }}>
          <NavLink to="/" end className={({ isActive }) => isActive ? styles.active : ''}>Home</NavLink>
          <NavLink to="/gifts" className={({ isActive }) => isActive || storefront ? styles.active : ''}>Gift Store</NavLink>
          <NavLink to="/custom" className={({ isActive }) => isActive ? styles.active : ''}>Custom Orders</NavLink>
          <details ref={waitlistsRef} className={styles.waitlists} onKeyDown={event => { if (event.key === 'Escape') { event.currentTarget.open = false; event.currentTarget.querySelector('summary')?.focus(); event.stopPropagation(); } }}>
            <summary>Waitlists<img src="/assets/icons/phosphor/caret-down-light.svg" alt="" width="18" height="18" /></summary>
            <div className={styles.waitlistMenu}>
              <div>Creator Waitlist <span>Coming soon</span></div>
              <div>Developer Waitlist <span>Coming soon</span></div>
            </div>
          </details>
          <NavLink to="/about" className={({ isActive }) => isActive ? styles.active : ''}>About Us</NavLink>
        </nav>
        <div ref={actionsRef} className={styles.actions}>
          <button ref={accountTriggerRef} type="button" className={`${styles.accountButton} ${!signedIn ? styles.signInButton : ''}`} aria-label={signedIn ? 'Your account' : 'Your account — sign in'} aria-haspopup="dialog" aria-expanded={accountOpen && accountOrigin === 'header'} aria-controls={accountOpen && accountOrigin === 'header' ? 'customer-account' : undefined} onClick={() => { setMenuOpen(false); setMenuExiting(false); setAccountOrigin('header'); setAccountOpen(true); }}><UserIcon />{!signedIn && <span>Sign in</span>}</button>
          <button ref={menuTriggerRef} type="button" className={`${styles.iconButton} ${styles.menuTrigger} ${styles.burger} ${menuOpen ? styles.burgerActive : ''}`} aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-haspopup="dialog" aria-expanded={menuOpen} aria-controls={menuMounted ? 'site-menu' : undefined} onClick={() => { if (menuOpen) closeMenu(); else { setMenuExiting(false); setMenuOpen(true); } }}><span className={styles.burgerLine} /><span className={styles.burgerLine} /></button>
        </div>
      </div>
    </header>
    <div className={styles.menuLayer} data-open={menuOpen} aria-hidden={!menuOpen} inert={!menuOpen}>
      <aside id="site-menu" className={styles.drawer} aria-hidden={!menuOpen} inert={!menuOpen}
        onTransitionEnd={event => { if (event.target === event.currentTarget && event.propertyName === 'transform' && !menuOpen) setMenuExiting(false); }}>
        <nav className={styles.drawerNav} aria-label="Menu navigation">
          {!navFits && <div className={styles.menuGroup}>
            <Link to="/" onClick={closeMenu}>Home</Link>
            {links.slice(0, 2).map(({ to, label }) => <Link to={to} key={label} onClick={closeMenu}>{label}<i aria-hidden="true" className={`${styles.menuIcon} ${to === '/gifts' ? styles.giftIcon : styles.wandIcon}`} /></Link>)}
          </div>}
          <div className={styles.menuGroup}>
            {signedIn ? <>
              <Link to="/account" onClick={closeMenu}>My Dashboard</Link>
              {!navFits && <Link to="/account" onClick={closeMenu}>Manage Account</Link>}
            </> : <button type="button" onClick={() => { setMenuOpen(false); setMenuExiting(false); setAccountOrigin('menu'); setAccountOpen(true); }}>Sign in</button>}
            {navFits && <>
              <span className={styles.unavailable}>FL Ecosystem<small>Coming soon</small><i aria-hidden="true" className={`${styles.menuIcon} ${styles.leafIcon}`} /></span>
              <Link to="/help" onClick={closeMenu}>Help &amp; Support<i aria-hidden="true" className={`${styles.menuIcon} ${styles.supportIcon}`} /></Link>
            </>}
          </div>
          {!navFits && <div className={styles.menuGroup}>
            <span className={styles.unavailable}>FL Ecosystem<small>Coming soon</small><i aria-hidden="true" className={`${styles.menuIcon} ${styles.leafIcon}`} /></span>
            {links.slice(2).map(({ to, label }) => <Link to={to} key={label} onClick={closeMenu}>{label}{to === '/help' && <i aria-hidden="true" className={`${styles.menuIcon} ${styles.supportIcon}`} />}</Link>)}
          </div>}
        </nav>
      </aside>
    </div>
    {accountOpen && <Suspense fallback={<p className={styles.accountPending} role="status">Opening account…</p>}>
      <AccountDialog onClose={() => setAccountOpen(false)} triggerRef={accountOrigin === 'header' ? accountTriggerRef : menuTriggerRef} initialView={accountOrigin === 'header' ? 'account' : 'signin'} />
    </Suspense>}
  </div>;
}
