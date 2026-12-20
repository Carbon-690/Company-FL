import { giftTokenFromHash } from './gift-token.ts';

// These hosts serve the same v2 renderer at both addresses. Keep this list
// independent of editable demo URLs. A new version needs its own routing review.
const roots = {
  'missing-you-oclock': 'https://missing-you-oclock.foreverlink.online/',
  'make-some-wishes': 'https://make-some-wishes.foreverlink.online/',
  'birthday-book': 'https://birthday-book.foreverlink.online/',
  'birthday-airmail': 'https://birthday-airmail.foreverlink.online/',
  'birthday-picnic': 'https://birthday-picnic.foreverlink.online/',
  'a-year-together': 'https://a-year-together.foreverlink.online/',
  'girlfriend-board-exam': 'https://girlfriend-board-exam.foreverlink.online/',
  'boyfriend-board-exam': 'https://boyfriend-board-exam.foreverlink.online/',
  'all-our-sundays': 'https://all-our-sundays.foreverlink.online/',
  'for-those-days': 'https://for-those-days.foreverlink.online/',
  'the-rose-i-kept': 'https://the-rose-i-kept.foreverlink.online/',
  'im-sorry-for-her': 'https://im-sorry-for-her.foreverlink.online/',
  'im-sorry-for-him': 'https://im-sorry-for-him.foreverlink.online/',
  'miles-apart': 'https://miles-apart.foreverlink.online/',
  'our-evening': 'https://our-evening.foreverlink.online/',
  'night-sky-love': 'https://constellation-love.pages.dev/',
  'melody-secret': 'https://melody-secret.foreverlink.online/',
  'valentine-edition': 'https://valentine-edition.foreverlink.online/',
  'hold-me-close': 'https://hold-me-close.foreverlink.online/',
  'warm-of-kiss': 'https://warm-of-kiss.foreverlink.online/',
  'promises-i-made': 'https://promises-i-made.foreverlink.online/',
} as const;

export type RecipientKey = keyof typeof roots;

// Compare exact strings before any URL parsing can normalize an untrusted path.
export function recipientLink(link: string, allowLocal = false) {
  const split = link.indexOf('#');
  if (split < 0) return null;
  const fragment = link.slice(split);
  if (!giftTokenFromHash(fragment)) return null;
  const base = link.slice(0, split);
  for (const key of Object.keys(roots) as RecipientKey[]) {
    const root = roots[key];
    if (base === root || base === root + 'v2/') return { key, link: root + fragment };
    if (allowLocal) {
      const local = 'https://localhost/templates/' + key + '/';
      if (base === local || base === local + 'v2/') return { key, link: local + fragment };
    }
  }
  return null;
}

// Called only for server-issued links. Preserve other registered releases and
// the entire case-sensitive fragment, including historical long tokens.
export function publicGiftLink(link: string) {
  return recipientLink(link, true)?.link ?? link;
}
