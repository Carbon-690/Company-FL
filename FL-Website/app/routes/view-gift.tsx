import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { buyerGift } from '../lib/buyer-gift';
import styles from './view-gift.module.css';

export const meta = () => [
  { title: 'Your gift | Forever Link' },
  { name: 'robots', content: 'noindex, nofollow' },
  { name: 'referrer', content: 'no-referrer' },
];

const paths = {
  open: 'M3 11h18V7H3z M5 11v10h14V11 M12 7v14 M12 7C1 7 6-3 12 7C18-3 23 7 12 7Z',
  copy: 'M9 15H7a5 5 0 0 1 0-10h4 M15 9h2a5 5 0 0 1 0 10h-4 M8 12h8',
  save: 'M12 3v12m-5-5 5 5 5-5 M4 15v4q0 2 2 2h12q2 0 2-2v-4',
  check: 'M4 12l5 5L20 6',
};

function Icon({ name }: { name: keyof typeof paths }) {
  return <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d={paths[name]} />
  </svg>;
}

function GiftActions({ gift }: { gift: NonNullable<ReturnType<typeof buyerGift>> }) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'manual' | 'started' | 'error'>('idle');
  const [busy, setBusy] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);
  useEffect(() => {
    if (status === 'manual') {
      field.current?.focus();
      field.current?.select();
    }
    if (status !== 'copied' && status !== 'started') return;
    const timer = setTimeout(() => setStatus('idle'), 3000);
    return () => clearTimeout(timer);
  }, [status]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(gift.link);
      setStatus('copied');
    } catch {
      setStatus('manual');
      field.current?.select();
    }
  }

  async function saveQr() {
    if (!gift.card || busy) return;
    setBusy(true);
    setStatus('idle');
    try {
      const { buyerQr } = await import('../lib/buyer-qr.client');
      const { blob, filename } = await buyerQr(gift.card, gift.link);
      if (!active.current) return;
      const anchor = document.createElement('a');
      const href = URL.createObjectURL(blob);
      anchor.href = href;
      anchor.download = filename;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(href), 60000);
      setStatus('started');
    } catch {
      setStatus('error');
    } finally {
      setBusy(false);
    }
  }

  return <section className={styles.sheet} aria-labelledby="gift-title">
    <div className={styles.picture}>
      <img src={`/assets/store/tickets/${gift.art}.webp`} width="686" height="373" alt="" />
      <svg aria-hidden="true" viewBox="0 0 72 60" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round">
        <path d="M23 54C-17 12 23 2 26 33 43-4 73 25 23 54ZM47 10l5-7m5 15 10-5m-8 15 8 1"/>
      </svg>
    </div>
    <div className={styles.details}>
      <p className={styles.label}>Your digital gift</p>
      <h1 id="gift-title">{gift.title}</h1>
      <div className={styles.actions}>
        <a href={gift.link} referrerPolicy="no-referrer"><Icon name="open" />Open your gift</a>
        <button type="button" onClick={copyLink}>
          <Icon name={status === 'copied' ? 'check' : 'copy'} />
          {status === 'copied' ? 'Link copied' : 'Copy gift link'}
        </button>
        {status === 'manual' && <label className={styles.manual}>Copy this link manually
          <input ref={field} readOnly value={gift.link} onClick={event => event.currentTarget.select()} />
        </label>}
        {gift.card && <button type="button" onClick={saveQr} aria-disabled={busy}>
          <Icon name="save" />{busy ? 'Preparing QR code…' : 'Download QR code'}
        </button>}
      </div>
      <div role="status" className={styles.note}>
        {status === 'error' ? 'Couldn’t save the QR code. Try again or use the card attached to your email.'
          : status === 'copied' ? 'Gift link copied. Paste it into your message.'
          : status === 'started' ? 'Download started. The QR code opens the gift directly.'
          : gift.card ? 'Share the link or QR code. Both open the gift directly.'
          : 'Share the link to open the gift directly.'}
      </div>
    </div>
  </section>;
}

export default function ViewGift() {
  const { hash } = useLocation();
  // Fragments are available only in the browser, after the initial server render.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const gift = ready ? buyerGift(hash) : null;
  return <div className={styles.page}>
    <div className={styles.brand}>Forever Link<span>.</span></div>
    {!ready ? <p role="status">Loading your gift…</p> : gift ? <GiftActions key={hash} gift={gift} /> :
      <section className={styles.missing}>
        <h1>We couldn’t find this gift</h1>
        <p>Open the original delivery email and select “View your gift” again.</p>
        <a href="/help#contact-support">Contact support</a>
      </section>}
  </div>;
}
