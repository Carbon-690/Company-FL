import type { ReactNode } from 'react';
import styles from './PostageStamp.module.css';

export function PostageStamp(props: { portrait: true } | { children: ReactNode }) {
  const portrait = 'portrait' in props;
  return <div className={portrait ? styles.portrait : styles.stamp} aria-hidden="true">
    <div className={styles.perforations}>
      <div className={styles.print}>{!portrait && props.children}</div>
    </div>
    {!portrait && <svg className={styles.postmark} viewBox="0 0 142 80" stroke="currentColor" fill="none" strokeLinecap="round" strokeWidth="1.6">
      <circle cx="104" cy="40" r="34" />
      <path d="M83 12C132-14 166 63 112 74M84 60a27 27 0 1 1 12 5" />
      <path d="M4 21c23 -14 49 13 78 0M2 32c26-13 49 13 79 0M7 43c18-12 47 12 73 0M3 54c20-14 44 15 80 0" />
      <path d="M105 53C92 44 87 39 91 33Q98 26 104 37Q112 21 119 32C123 39 114 45 105 54M103 52q-13-10-13-15M111 49q5-3 7-10" strokeWidth="1.9" />
    </svg>}
  </div>;
}
