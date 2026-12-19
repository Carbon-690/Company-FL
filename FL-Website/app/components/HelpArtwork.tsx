import type { Topic } from '../data/help';
import { OccasionIcon } from './StorefrontArtwork';

export function TopicIcon({ topic }: { topic: Topic }) {
  if (topic === 'orders') return <OccasionIcon name="all" />;
  if (topic === 'custom') return <OccasionIcon name="custom" />;
  return <svg width="26" height="26" viewBox="0 0 32 32" fill="none" stroke="#53382f"
    strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6" aria-hidden="true">
    {topic === 'all' && <>
      <path fill="#ffda88" d="m15 2 4 9 10 1-7.5 7 1.7 10-9-5.2L5 28l2.4-10L1 11l10-.5Z" />
      <path d="m15 8-2.4 5-5 .4" stroke="#fff7e6" strokeWidth="2" />
      <path d="m23 6 2-3m2 5 3-.7" />
    </>}
    {topic === 'payments' && <>
      <path fill="#a4ceb1" d="M3 8Q4 6 7 6l20 1q3 0 3 3l-1 13q-.2 3-3 3L5 25q-3 0-3-3Z" />
      <path d="m3 11 26 1-.4 3L3 14Z" fill="#56846d" />
      <path d="m6 20 6 .4m3 0 2 .2" />
      <circle cx="25" cy="23" r="6" fill="#ffcf6c" />
      <path d="M22 23h5m-2-3v6" stroke="#a67332" />
    </>}
    {topic === 'account' && <>
      <path fill="#f2ba69" d="M16 16 6 27l-4 .5 1-6 9-9C7-1 29-2 29 10c0 6-6 10-13 6Z" />
      <circle cx="22" cy="8" r="3" fill="#fff8e8" />
      <path d="m7 21 5-5M8 26l3 2 3-3-3-2m2-2 3 2 2-2-3-2" fill="#f2ba69" />
    </>}
    {topic === 'technical' && <>
      <path d="M5 22 4 8q0-2 2-2l19-1q2 0 2 2l.5 15" fill="#d6c3e3" />
      <path d="m8 9 16-.6.3 11L8.5 20Z" fill="#fff8e8" strokeWidth="1.2" />
      <path d="m2 23 28-1-2 4-23 1Z" fill="#bc92b6" />
      <path d="M16 18q-8-6-3-7 2 0 3 2 2-4 4-1 1 2-4 6" fill="#d76577" strokeWidth="1.1" />
    </>}
  </svg>;
}

export function FlightPath() {
  return <svg aria-hidden="true" viewBox="0 0 232 94" fill="none" stroke="#a54b60" strokeWidth="1.8" strokeLinecap="round">
    <path strokeDasharray="6 7" d="M-5 69C35 57 54 18 96 49C134 77 87 98 84 67C80 27 198 82 230 4" />
  </svg>;
}
