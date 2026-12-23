import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { policyFor } from '../legal/policies';
import { UserIcon } from './icons';
import { useAuth } from '../auth/AuthProvider';
import { PostcardMenu } from './PostcardMenu';
import styles from './Header.module.css';

const AccountDialog = lazy(() => import('./AccountDialog').then(module => ({ default: module.AccountDialog })));

export function Header({ cinematic = false }: { cinematic?: boolean }) {
  const { user } = useAuth();
  const signedIn = Boolean(user);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuExiting, setMenuExiting] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountOrigin, setAccountOrigin] = useState<'header' | 'menu'>('header');
  // On the homepage CSS can show the links before fonts and measuring are ready.
  const [navFits, setNavFits] = useState<boolean | undefined>(cinematic ? undefined : false);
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
  const occasion = location.pathname.startsWith('/occasions/');
  const paperPage = occasion || location.pathname.startsWith('/gifts/') || Boolean(policyFor(location.pathname)) || ['/custom', '/about', '/help', '/account', '/admin', '/auth/callback'].includes(location.pathname);
  const sticky = storefront || paperPage;
  const previousPath = useRef(location.pathname);
  const menuMounted = menuOpen || menuExiting;
  const accountInCard = menuMounted && navFits === true;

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
  const closeMenu = useCallback(() => {
    setMenuOpen(false);
    setMenuExiting(true);
    menuTriggerRef.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    const root = menuContainerRef.current;
    if (!menuMounted || !root) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeMenu();
      if (event.key !== 'Tab') return;
      const controls = [...root.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), summary')]
        .filter(element => !element.closest('[inert]') && element.getClientRects().length > 0);
      const first = controls[0];
      const last = controls[controls.length - 1];
      const outside = !root.contains(document.activeElement);
      if (event.shiftKey && (outside || document.activeElement === first)) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && (outside || document.activeElement === last)) {
        event.preventDefault();
        first?.focus({ preventScroll: true });
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', handleKey);
    };
  }, [menuMounted, closeMenu]);
  useEffect(() => {
    if (!menuOpen) return;
    if (waitlistsRef.current) waitlistsRef.current.open = false;
    menuTriggerRef.current?.focus({ preventScroll: true });
  }, [menuOpen, navFits]);
  useEffect(() => {
    if (!menuExiting) return;
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 200;
    const timer = window.setTimeout(() => setMenuExiting(false), duration);
    return () => window.clearTimeout(timer);
  }, [menuExiting]);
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
  const openAccount = (origin: 'header' | 'menu') => {
    setMenuOpen(false);
    setMenuExiting(false);
    setAccountOrigin(origin);
    setAccountOpen(true);
  };

  return <div ref={menuContainerRef} data-forever-header data-gift-store={storefront || undefined} data-paper-page={paperPage || undefined}
    className={[sticky ? styles.stickyRoot : '', menuMounted ? styles.menuRootActive : '', menuMounted && cinematic ? styles.menuRootFixed : ''].filter(Boolean).join(' ') || undefined}
    role={menuMounted ? 'dialog' : undefined} aria-modal={menuMounted || undefined} aria-label={menuMounted ? 'Site menu' : undefined}>
    <header role={cinematic ? 'banner' : undefined} className={`${styles.header} ${styles.sharedHeader} ${location.pathname === '/' || storefront || paperPage ? styles.homeHeader : ''} ${cinematic ? styles.cinematicHeader : ''} ${menuMounted ? styles.menuHeaderActive : ''}`}>
      <div ref={innerRef} className={styles.inner}>
        <Link ref={logoRef} className={styles.logo} to="/" aria-label="Forever Link home" onClick={menuOpen ? closeMenu : undefined}>Forever&nbsp; Link<span>.</span></Link>
        <nav ref={navRef} className={styles.desktopNav} data-fit={navFits} aria-label="Main navigation" aria-hidden={navFits === false} inert={navFits === false}
          onClick={event => { if (menuOpen && event.target instanceof Element && event.target.closest('a')) closeMenu(); }}>
          <NavLink to="/" end className={({ isActive }) => isActive ? styles.active : ''}>Home</NavLink>
          <NavLink to="/gifts" className={({ isActive }) => isActive || storefront || occasion ? styles.active : ''}>Gift Store</NavLink>
          <NavLink to="/custom" className={({ isActive }) => isActive ? styles.active : ''}>Custom Orders</NavLink>
          <details ref={waitlistsRef} className={styles.waitlists} onKeyDown={event => {
            if (event.key !== 'Escape' || !event.currentTarget.open) return;
            event.currentTarget.open = false;
            event.currentTarget.querySelector('summary')?.focus();
            event.stopPropagation();
          }}>
            <summary onClick={() => { setMenuOpen(false); setMenuExiting(false); }}>
              Waitlists<img src="/assets/icons/phosphor/caret-down-light.svg" alt="" width="18" height="18" />
            </summary>
            <div className={styles.waitlistMenu}>
              <div>Creator Waitlist <span>Coming soon</span></div>
              <div>Developer Waitlist <span>Coming soon</span></div>
            </div>
          </details>
          <NavLink to="/about" className={({ isActive }) => isActive ? styles.active : ''}>About Us</NavLink>
        </nav>
        <div ref={actionsRef} className={styles.actions}>
          <button ref={accountTriggerRef} type="button" className={`${styles.accountButton} ${!signedIn ? styles.signInButton : ''}`}
            inert={accountInCard} aria-label={signedIn ? 'Your account' : menuOpen ? 'Sign in' : 'Your account — sign in'}
            aria-haspopup="dialog" aria-expanded={accountOpen && accountOrigin === 'header'}
            aria-controls={accountOpen && accountOrigin === 'header' ? 'customer-account' : undefined}
            onClick={() => openAccount(menuOpen && !signedIn ? 'menu' : 'header')}>
            <UserIcon />{!signedIn && <span>Sign in</span>}
          </button>
          <button ref={menuTriggerRef} type="button"
            className={[styles.iconButton, styles.menuTrigger, styles.burger, menuOpen && styles.burgerActive].filter(Boolean).join(' ')}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-haspopup="dialog" aria-expanded={menuOpen}
            aria-controls={menuMounted ? 'site-menu' : undefined}
            onClick={() => {
              if (menuOpen) return closeMenu();
              setMenuExiting(false);
              setMenuOpen(true);
            }}>
            <span className={styles.burgerLine} /><span className={styles.burgerLine} />
          </button>
        </div>
      </div>
    </header>
    {menuMounted && <PostcardMenu open={menuOpen} wide={navFits === true} signedIn={signedIn}
      onClose={closeMenu} onSignIn={() => openAccount('menu')} />}
    {accountOpen && <Suspense fallback={<p className={styles.accountPending} role="status">Opening account…</p>}>
      <AccountDialog onClose={() => setAccountOpen(false)} triggerRef={accountOrigin === 'header' ? accountTriggerRef : menuTriggerRef} initialView={accountOrigin === 'header' ? 'account' : 'signin'} />
    </Suspense>}
  </div>;
}
