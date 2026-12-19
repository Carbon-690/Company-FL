import { RedThread } from './RedThread';
import { LoveLetter } from './LoveLetter';
import styles from './Comparison.module.css';

// Render in the homepage cover, where the original paper and font variables live.
export function SavedJourney({ design }: { design: 1 | 2 }) {
  return <section id="discover" className={styles.comparison} aria-label="How it works">
    {design === 1 ? <RedThread /> : <LoveLetter />}
  </section>;
}
