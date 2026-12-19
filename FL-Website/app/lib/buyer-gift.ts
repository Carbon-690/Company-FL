import { recipientLink, type RecipientKey } from '../../supabase/functions/foreverlink-api/recipient-links';
import type { GiftQrTemplate } from '../../supabase/functions/foreverlink-api/gift-qr/draw';

type Gift = { title: string; card?: GiftQrTemplate; art?: string };
const releases: Record<RecipientKey, Gift> = {
  'our-evening': { title: 'Our evening', card: 'evening' },
  'night-sky-love': { title: 'Constellation Love', card: 'cosmic', art: 'constellation-love' },
  'melody-secret': { title: 'Melody Secret', card: 'vinyl' },
  'valentine-edition': { title: 'Valentine Edition', card: 'valentine' },
  'hold-me-close': { title: 'Hold Me Close' },
  'warm-of-kiss': { title: 'Warm of Kiss' },
  'promises-i-made': { title: 'Promises I made' },
};

// A fragment is untrusted. Match the entire released base, including the path,
// before using a link for navigation, copying or generating a QR card.
export function buyerGift(hash: string) {
  const fields = new URLSearchParams(hash.slice(1));
  const link = fields.get('link');
  if (!link || fields.getAll('link').length !== 1 || fields.getAll('qr').length > 1 ||
      [...fields.keys()].some(key => key !== 'link' && key !== 'qr')) return null;
  const address = recipientLink(link, import.meta.env.DEV);
  if (!address) return null;
  const { title, art = address.key, card } = releases[address.key];
  return { link: address.link, title, art, card: fields.get('qr') === card ? card : undefined };
}
