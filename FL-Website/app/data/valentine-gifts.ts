import type { BackendProduct } from '../lib/backend';

export const valentinePath = '/occasions/valentines-day';

// The Love category also contains birthday gifts and apologies. Only include
// the specific editions described here, in the same order in HTML and JSON-LD.
const choices = [
  {
    slug: 'valentine-edition', photos: '5 photos, 3 dates and a letter',
    story: 'Ask “Will you be my Valentine?” after a timeline of your first meeting, first date and proposal day.',
  },
  {
    slug: 'melody-secret', photos: 'No photos needed', shortcut: 'No photos needed',
    story: 'They read your message as the music plays. Keep the original songs or choose your own for the “I love you” reveal.',
  },
  {
    slug: 'the-rose-i-kept', photos: '1–4 captioned photos',
    story: 'Hide five reasons you love them in the petals of a pressed rose. End with an invitation to your next date.',
  },
  {
    slug: 'warm-of-kiss', photos: '5 photos', freeShortcut: true,
    story: 'They fill a heart, open your photos and get a kiss from a teddy bear. No writing needed.',
  },
];

export function valentineGifts(products: BackendProduct[]) {
  return choices.flatMap(choice => {
    const product = products.find(item => item.published && item.slug === choice.slug &&
      item.template_key === choice.slug && item.template_version === 2);
    return product ? [{ product, ...choice }] : [];
  });
}
