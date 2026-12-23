import type { BackendProduct } from '../lib/backend';

export const longDistancePath = '/occasions/long-distance';

// The gifts span Love and Care. Match the exact editions whose stories and
// personalisation requirements are described below.
const choices = [
  {
    slug: 'miles-apart', photos: 'No photos needed',
    story: 'Enter your days together and days until you meet. Add notes to 3–5 illustrations or photos, write a letter and plan your visit.',
  },
  {
    slug: 'missing-you-oclock', photos: 'No photos needed', shortcut: 'Just names',
    story: 'Just add your names. A little bear saves them a seat at sunset. The midnight letter is already written.',
  },
  {
    slug: 'for-those-days', photos: 'No photos needed', shortcut: '5 letters',
    story: 'Write five “Open when” letters and a final note. Give them something to read on the nights they miss you most.',
  },
  {
    slug: 'hold-me-close', photos: '3 photos', freeShortcut: true,
    story: 'Write a letter and add three photos. Two bears give them a hug for you.',
  },
];

export function longDistanceGifts(products: BackendProduct[]) {
  return choices.flatMap(choice => {
    const product = products.find(item => item.published && item.slug === choice.slug &&
      item.template_key === choice.slug && item.template_version === 2);
    return product ? [{ product, ...choice }] : [];
  });
}
