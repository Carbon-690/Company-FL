import type { ReactNode } from 'react';
import styles from './AccountStationery.module.css';

type Tone = 'ready' | 'draft' | 'delayed' | 'progress' | 'archived';

export function RecordStatus({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={styles.status} data-tone={tone}>
    <svg viewBox="0 0 18 18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      {tone === 'draft' ? <path d="M3 11 12 2l4 4-9 9-5 1Z M10 4l4 4M3 11l4 4" /> : <>
        <circle cx="9" cy="9" r="7.4" />
        {tone === 'ready' && <path d="m5 9 3 3 5-6" />}
        {tone === 'progress' && <path d="M9 4v5l3 2" />}
        {tone === 'delayed' && <path d="M9 5v5m0 2.5v.3" />}
        {tone === 'archived' && <path d="M6 9h6" />}
      </>}
    </svg>
    {children}
  </span>;
}

