import { isAvatarId } from '../lib/avatars';
import styles from './Avatar.module.css';

const sheets = ['/assets/avatars/01-10.webp', '/assets/avatars/11-20.webp', '/assets/avatars/21-30.webp'];

export function Avatar({ id, size = 36 }: { id?: number; size?: number | string }) {
  const index = isAvatarId(id) ? id - 1 : 0;
  return <span className={styles.avatar} aria-hidden="true" data-avatar={index + 1} style={{
    width: size, height: size,
    backgroundImage: `url(${sheets[Math.floor(index / 10)]})`,
    backgroundPosition: `${(index % 5) * 25}% ${index % 10 < 5 ? 0 : 100}%`,
  }} />;
}
