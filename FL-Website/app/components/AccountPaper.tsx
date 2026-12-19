import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { InkArrow, ScarfDiamonds } from './StorefrontArtwork';
import styles from './AccountPaper.module.css';

export function SpaceLabel({ admin = false }: { admin?: boolean }) {
  return <span className={styles.label}><ScarfDiamonds />{admin ? 'Admin workspace' : 'Your space'}</span>;
}

export function LetterJar() {
  return <span aria-hidden="true" className={styles.jar}>
    <img alt="" src="/assets/custom/sketchbook-gifts.webp" width="1254" height="1254" decoding="async" />
  </span>;
}

type PaperProps = {
  admin?: boolean;
  title: ReactNode;
  children: ReactNode;
};

export function AccountPaper({ admin = false, title, children }: PaperProps) {
  return <section data-paper-page className={styles.page}>
    <div className={styles.paper}>
      <Link className={styles.back} to={admin ? '/account' : '/gifts'}>
        <InkArrow />{admin ? 'Back to your account' : 'Back to the gift store'}
      </Link>
      <div className={styles.card}>
        <div className={styles.intro}>
          <SpaceLabel admin={admin} />
          <h1>{title}</h1>
          {!admin && <LetterJar />}
        </div>
        <div className={styles.body}>{children}</div>
      </div>
    </div>
  </section>;
}
