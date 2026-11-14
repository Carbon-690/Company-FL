import type { ProductLabel as Label } from '../data/product-labels';
import styles from './ProductLabel.module.css';

export function ProductLabel({ label }: { label?: Label | null }) {
  return label ? <span className={styles.label} data-product-label={label}>{label}</span> : null;
}
