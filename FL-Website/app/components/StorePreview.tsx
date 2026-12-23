import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useLinkClickHandler, useLocation, useNavigate } from 'react-router';
import type { storeTicket } from '../data/store-tickets';
import { GiftRibbon, ScarfDiamonds } from './StorefrontArtwork';
import styles from './StorePreview.module.css';

export function PreviewLink({ gift, className, children, label }: {
  gift: ReturnType<typeof storeTicket>; className: string; children: ReactNode; label?: string;
}) {
  const { search, hash, state } = useLocation();
  // Keep the demo URL usable before hydration. The dialog closes by going Back.
  const openPreview = useLinkClickHandler({ search, hash: '#gift-preview' }, {
    state: { storePreview: gift.id }, preventScrollReset: true, replace: false,
  });

  return <>
    <a href={gift.directPreview} className={className} aria-label={label} rel="noreferrer" aria-haspopup="dialog" onClick={openPreview}>
      {children}
    </a>
    {hash === '#gift-preview' && state?.storePreview === gift.id && <StorePreview gift={gift} />}
  </>;
}

export function StorePreview({ gift }: { gift: ReturnType<typeof storeTicket> }) {
  const navigate = useNavigate();
  const dialog = useRef<HTMLDialogElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [phone, setPhone] = useState(false);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  useLayoutEffect(() => {
    if (status !== 'loading') return;
    const timeout = window.setTimeout(() => setStatus('error'), 20000);
    return () => window.clearTimeout(timeout);
  }, [status]);

  useLayoutEffect(() => {
    function receive(event: MessageEvent) {
      if (!gift.demoPath || event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      if (event.data === 'store-demo:close') navigate(-1);
      if (event.data === 'store-demo:ready' || event.data === 'store-demo:error') {
        setStatus(event.data === 'store-demo:ready' ? 'ready' : 'error');
      }
    }
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [gift.demoPath, navigate]);

  return createPortal(
    <dialog ref={dialog} data-paper-page="" aria-label={`${gift.title} preview`}
      className={phone ? styles.viewer : `${styles.viewer} ${styles.wide}`}
      onCancel={event => { event.preventDefault(); navigate(-1); }}
      onClick={event => { if (event.target === event.currentTarget) navigate(-1); }}>
      <div className={styles.shell}>
        <div className={styles.bar}>
          <div className={styles.name}>
            <span><ScarfDiamonds />Gift preview</span>
            <strong>{gift.title}</strong>
          </div>
          <GiftRibbon />
          <div className={styles.devices} role="group" aria-label="Preview size">
            <button type="button" title="Desktop" aria-label="Desktop" aria-pressed={!phone} onClick={() => setPhone(false)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="4" width="20" height="13" rx="2" /><path d="M12 17v4m-4 0h8" /></svg>
            </button>
            <button type="button" title="Phone" aria-label="Phone" aria-pressed={phone} onClick={() => setPhone(true)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="2.5" /><path d="M11 19h2" /></svg>
            </button>
          </div>
          <button type="button" aria-label="Close preview" onClick={() => navigate(-1)}>
            <svg width="20" height="20" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
              <path d="M4 4l12 12M4 16L16 4" />
            </svg>
          </button>
        </div>
        <div className={styles.stage}>
          {/* Only the fixed, build-owned samples run as website code. Sandbox all catalogue URLs. */}
          {status !== 'error' && <iframe ref={frame} title={gift.title}
            sandbox={gift.demoPath ? undefined : 'allow-scripts'} tabIndex={status === 'ready' ? 0 : -1}
            src={gift.demoPath || gift.preview} referrerPolicy="no-referrer"
            onLoad={() => { if (!gift.demoPath) setStatus('ready'); }} />}
          {status === 'loading' && <div className={styles.notice} role="status">Opening your preview…</div>}
          {status === 'error' && <div className={styles.notice}>
            <span role="alert">We couldn’t open this preview.</span>
            <button type="button" onClick={() => setStatus('loading')}>Try again</button>
            <a href={gift.directPreview} referrerPolicy="no-referrer">Open the demo directly</a>
          </div>}
        </div>
        {!gift.demoPath && status === 'ready' && <a className={styles.external} href={gift.preview} referrerPolicy="no-referrer">
          Open the demo directly
        </a>}
      </div>
    </dialog>, document.body,
  );
}
