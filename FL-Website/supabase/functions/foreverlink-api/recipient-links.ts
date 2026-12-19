import { giftTokenFromHash } from './gift-token.ts';

// These hosts serve the same v2 renderer at both addresses. Keep this list
// independent of editable demo URLs. A new version needs its own routing review.
const roots = {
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
