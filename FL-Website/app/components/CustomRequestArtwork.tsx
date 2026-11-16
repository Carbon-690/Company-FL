import styles from './CustomRequestArtwork.module.css';

type ProcessKind = 'conversation' | 'plan' | 'create' | 'gift';

export function ProcessIllustration({ kind }: { kind: ProcessKind }) {
  return <svg className={styles.processIllustration} viewBox="0 0 48 48" fill="none" aria-hidden="true">
    {kind === 'conversation' ? <>
      <path d="M20 12H36C38.2091 12 40 13.7909 40 16V25C40 27.2091 38.2091 29 36 29H32L27 33V29H20C17.7909 29 16 27.2091 16 25V16C16 13.7909 17.7909 12 20 12Z" fill="#F2E2E6" stroke="#6E1E32" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M11 18H27C29.2091 18 31 19.7909 31 22V31C31 33.2091 29.2091 35 27 35H19L14 39V35H11C8.79086 35 7 33.2091 7 31V22C7 19.7909 8.79086 18 11 18Z" fill="#FFF" stroke="#6E1E32" strokeWidth="1.8" strokeLinejoin="round" />
      <circle cx="15" cy="26.5" r="1.4" fill="#6E1E32" />
      <circle cx="19" cy="26.5" r="1.4" fill="#6E1E32" />
      <circle cx="23" cy="26.5" r="1.4" fill="#6E1E32" />
    </> : kind === 'plan' ? <>
      <rect x="12" y="8" width="24" height="32" rx="4" fill="#FFF" stroke="#6E1E32" strokeWidth="1.8" />
      <path d="M18 8V10.5C18 11.3284 18.6716 12 19.5 12H28.5C29.3284 12 30 11.3284 30 10.5V8" fill="#F2E2E6" stroke="#6E1E32" strokeWidth="1.8" />
      <path d="M16.5 19.5L18.2 21.2L21.5 17.8M16.5 26.5L18.2 28.2L21.5 24.8" stroke="#6E1E32" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M24.5 19.5H31.5M24.5 26.5H31.5M24.5 33H29.5" stroke="#6E1E32" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="18.8" cy="33" r="1.4" fill="#F2E2E6" stroke="#6E1E32" strokeWidth="1.5" />
    </> : kind === 'create' ? <>
      <rect x="10" y="17" width="21" height="21" rx="4" fill="#FFF" stroke="#6E1E32" strokeWidth="1.8" strokeDasharray="3 2.5" />
      <path d="M20.5 17V38M10 27.5H31" stroke="#6E1E32" strokeWidth="1.6" strokeDasharray="2.5 2.5" />
      <path d="M27 21L36.5 11.5C37.6046 10.3954 39.3954 10.3954 40.5 11.5C41.6046 12.6046 41.6046 14.3954 40.5 15.5L31 25L25.5 26.5L27 21Z" fill="#F2E2E6" stroke="#6E1E32" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M15 10V13M13.5 11.5H16.5" stroke="#6E1E32" strokeWidth="1.6" strokeLinecap="round" />
    </> : <>
      <rect x="11" y="21" width="26" height="18" rx="3" fill="#FFF" stroke="#6E1E32" strokeWidth="1.8" />
      <rect x="9" y="16" width="30" height="6" rx="2" fill="#F2E2E6" stroke="#6E1E32" strokeWidth="1.8" />
      <rect x="21.5" y="16" width="5" height="23" fill="#F2E2E6" stroke="#6E1E32" strokeWidth="1.6" />
      <path d="M24 16C24 16 17.5 9.5 14 11.8C11 13.8 14 16 24 16ZM24 16C24 16 30.5 9.5 34 11.8C37 13.8 34 16 24 16Z" fill="#FFF" stroke="#6E1E32" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M38 9V12M36.5 10.5H39.5" stroke="#6E1E32" strokeWidth="1.6" strokeLinecap="round" />
    </>}
  </svg>;
}

const ticketShape = 'M24 12H296C302.627 12 308 17.3726 308 24V76C298.059 76 290 84.0589 290 94C290 103.941 298.059 112 308 112V166C308 172.627 302.627 178 296 178H24C17.3726 178 12 172.627 12 166V112C21.9411 112 30 103.941 30 94C30 84.0589 21.9411 76 12 76V24C12 17.3726 17.3726 12 24 12Z';

export function TicketArtwork({ username, reference, revealed, saving }: {
  username: string;
  reference: string | null;
  revealed: boolean;
  saving: boolean;
}) {
  return <div className={styles.ticket} data-saving={saving} data-revealed={revealed}>
    <svg className={styles.ticketSvg} viewBox="0 0 320 190" fill="none" aria-hidden="true">
      <path className={styles.ticketFill} d={ticketShape} fill="#FFF" />
      <path className={styles.ticketOutline} d={ticketShape} stroke="#6E1E32" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <g className={styles.perforation}>
        <path d="M40 94H280" stroke="#E2C2CA" strokeWidth="1.8" strokeDasharray="5 5" />
        <text x="160" y="42" textAnchor="middle" fill="#6E1E32" fontFamily="'Request Inter', sans-serif" fontSize="9.5" fontWeight="600" letterSpacing="2">FOREVER LINK • CUSTOM STUDIO</text>
        <text x="160" y="64" textAnchor="middle" fill="#756A6C" fontFamily="'Request Inter', sans-serif" fontSize="11.5">{username ? `@${username}` : ''}</text>
      </g>
    </svg>
    {saving && !revealed ? <div className={styles.shimmerClip} aria-hidden="true"><span className={styles.shimmer} /></div> : null}
    <div className={styles.referenceSlot}>
      {revealed && reference ? <span className={styles.reference}>{reference}</span> : <span className={styles.skeleton} aria-hidden="true"><span />FL-C-••••</span>}
    </div>
  </div>;
}
