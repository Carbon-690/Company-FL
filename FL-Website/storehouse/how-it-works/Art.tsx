import { Link } from 'react-router';
import { type CSSProperties, type ReactNode } from 'react';
import s from './Comparison.module.css';

import stepsArt from './steps.webp';
import storyArt from './story.webp';

export const steps = [
  { title: 'Choose a gift', text: 'Pick a digital gift that reminds you of them.', caption: 'This one feels like her.', color: '#c4565d' },
  { title: 'Make it yours', text: 'Add your words or photos. Review it before checkout.', caption: 'A memory only we share.', color: '#5d846e' },
  { title: 'Get your link', text: 'After checkout, we send the gift link to your email or WhatsApp.', caption: 'Ready when I am.', color: '#cc792b' },
  { title: 'Make their day', text: 'Share the link or QR code when the moment feels right.', caption: 'She’s smiling already.', color: '#916584' },
];

const drawings = {
  choose: [stepsArt, '0% 0%', 'He picks a digital gift on his phone.'],
  write: [stepsArt, '100% 0%', 'He writes a note to go with their photos.'],
  link: [stepsArt, '0% 100%', 'The gift link arrives on his phone.'],
  smile: [stepsArt, '100% 100%', 'She opens his gift with a smile.'],
  think: [storyArt, '0% 0%', 'He smiles at the thought of her.'],
  read: [storyArt, '100% 0%', 'She reads a book over a cup of tea.'],
  send: [storyArt, '0% 100%', 'He sends her the gift link.'],
  receive: [storyArt, '100% 100%', 'She puts down her book to open his surprise.'],
};

export type Drawing = keyof typeof drawings;
export const stepArt: Drawing[] = ['choose', 'write', 'link', 'smile'];

export function Art({ name, className = '' }: { name: Drawing; className?: string }) {
  const [src, position, alt] = drawings[name];
  return <span className={s.art + ' ' + className} role="img" aria-label={alt}
    style={{ backgroundImage: 'url(' + src + ')', backgroundPosition: position }} />;
}

export function Heading({ children, accent }: { children: ReactNode; accent: string }) {
  return <h2 className={s.heading}>{children}{' '}<em>{accent}
    <svg aria-hidden="true" viewBox="0 0 220 15" preserveAspectRatio="none">
      <path d="M2 14Q82 -6 218 8Q130 3 2 14M34 13Q125 1 201 11Q106 6 34 13" />
    </svg>
  </em></h2>;
}

export function Kicker() {
  return <div className={s.kicker}><span aria-hidden="true" /> How it works <span aria-hidden="true" /></div>;
}

export function Diamond({ index, numbered = false }: { index: number; numbered?: boolean }) {
  return <span className={s.diamond} style={{ '--dye': steps[index].color } as CSSProperties} aria-hidden="true">
    {numbered && <span>{index + 1}</span>}
  </span>;
}

export function Arrow() {
  return <svg width="26" height="17" viewBox="0 0 28 18" fill="none" stroke="currentColor" strokeLinecap="round"
    strokeLinejoin="round" strokeWidth="1.8" aria-hidden="true"><path d="M2 10Q14 8 26 9M17 2l9 7-10 7" /></svg>;
}

export function GiftLink() {
  return <Link to="/gifts" className={s.giftLink}>Create a gift <Arrow /></Link>;
}
