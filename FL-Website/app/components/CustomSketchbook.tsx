import styles from './CustomSketchbook.module.css';

// The coordinates isolate one drawing per subject, leaving the original pencil edges intact.
const drawings = {
  sisters: ['memories', 0, 107, 613, 508],
  couple: ['memories', 618, 89, 636, 527],
  friends: ['memories', 7, 679, 619, 513],
  stationery: ['memories', 641, 725, 575, 471],
  house: ['gifts', 3, 48, 635, 557],
  suitcase: ['gifts', 644, 75, 610, 520],
  jar: ['gifts', 13, 678, 580, 539],
  designer: ['gifts', 596, 643, 656, 573],
  book: ['surprises', 0, 120, 620, 454],
  hills: ['surprises', 626, 112, 628, 458],
  socks: ['surprises', 57, 726, 515, 454],
  bike: ['surprises', 631, 720, 590, 460],
} as const;

type Drawing = keyof typeof drawings;

export function Sketch({ art, alt = '', className, lazy }: { art: Drawing; alt?: string; className?: string; lazy?: boolean }) {
  const [sheet, x, y, w, h] = drawings[art];
  return <span className={`${styles.sketch} ${className || ''}`} style={{ aspectRatio: `${w} / ${h}` }}>
    <img src={`/assets/custom/sketchbook-${sheet}.webp`} alt={alt} width="1254" height="1254" draggable="false" loading={lazy ? 'lazy' : undefined}
      style={{ width: `${125400 / w}%`, left: `${-100 * x / w}%`, top: `${-100 * y / h}%` }} />
  </span>;
}
