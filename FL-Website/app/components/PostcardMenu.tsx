import { Link, useLocation } from 'react-router';
import { PostageStamp } from './PostageStamp';
import styles from './PostcardMenu.module.css';

function Brush() {
  return <svg className={styles.brush} viewBox="0 0 160 12" aria-hidden="true" preserveAspectRatio="none">
    <path fill="#d88999" d="M1 10Q41 0 158 6Q80 5 8 12l19-4Z" />
    <path stroke="#bd5d75" fill="none" d="M14 11Q70 1 153 8" />
  </svg>;
}

function Label({ children }: { children: string }) {
  return <>
    <span className={styles.label}>{children}<Brush /></span>
    <svg className={styles.arrow} viewBox="0 0 28 18" aria-hidden="true">
      <path d="M2 10Q14 8 26 9M17 2l9 7-10 7" />
    </svg>
  </>;
}

type PostcardMenuProps = {
  open: boolean;
  wide: boolean;
  signedIn: boolean;
  onClose: () => void;
  onSignIn: () => void;
};

export function PostcardMenu({ open, wide, signedIn, onClose, onSignIn }: PostcardMenuProps) {
  const { pathname, hash } = useLocation();
  const story = hash === '#discover' || hash.startsWith('#chapter-');
  const current = pathname === '/' && story ? '/#discover'
    : pathname === '/account' && hash === '#account-settings' && !wide ? '/account#account-settings'
    : pathname === '/storefront-playground' || pathname.startsWith('/gifts/') ? '/gifts'
    : pathname;

  function item(to: string, label: string) {
    return <Link className={styles.item} to={to} onClick={onClose} aria-current={current === to ? 'page' : undefined}>
      <Label>{label}</Label>
    </Link>;
  }

  return <div className={styles.layer} data-open={open} data-wide={wide} data-member={signedIn} aria-hidden={!open} inert={!open}
    onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div id="site-menu" className={styles.paper}>
      <div className={styles.card}>
        <div className={styles.topline} aria-hidden="true">
          <span className={styles.hand}>Menu</span>
          <PostageStamp portrait />
        </div>
        <nav aria-label="Menu navigation">
          <div className={styles.lead}>
            {wide ? <>
              {signedIn ? item('/account', 'My Dashboard') : (
                <button className={styles.item} type="button" aria-haspopup="dialog" onClick={onSignIn}>
                  <Label>Sign in</Label>
                </button>
              )}
              {item('/help', 'Help & Support')}
            </> : <>
              {item('/', 'Home')}
              {item('/gifts', 'Gift Store')}
              {item('/custom', 'Custom Order')}
            </>}
          </div>
          {!wide && <div className={styles.secondary}>
            {signedIn && <>
              {item('/account', 'My Dashboard')}
              {item('/account#account-settings', 'Manage Account')}
            </>}
            {item('/#discover', 'How it works')}
            {item('/about', 'About Us')}
            {item('/help', 'Help & Support')}
          </div>}
        </nav>
        <div className={styles.later}><span>FL Ecosystem</span><small>Coming soon</small></div>
      </div>
    </div>
  </div>;
}
