import type { BackendProduct } from '../lib/backend';
import { isPersonalizationTemplate } from '../lib/personalization';
import demos from './store-demos.json';
import { giftFromProduct } from './gifts';

// Each illustration belongs to one published cover. Replacing the cover or
// editing its tagline in Admin must take precedence over this edition.
const tickets = new Map<string, { art: string; alt: string; tagline?: string; caption?: string }>([
  ['1873a7b7-d84d-4258-94f5-9256332e2768', {
    art: 'our-evening', alt: 'A couple looking into each other’s eyes under a tiny heart',
  }],
  ['f1156c35-b380-46e0-8fb8-250d28c62a7c', {
    art: 'melody-secret', alt: 'A vinyl record in a floral sleeve',
    tagline: 'A stunning music experience that unfolds into a breathtaking confession.',
    caption: 'Send a song only they’ll understand.',
  }],
  ['91f74c40-48ed-4d4a-8cb9-98e9402ace85', {
    art: 'valentine-edition', alt: 'Love letter and two photographs',
    tagline: 'A breathtaking interactive journey through your love story.',
    caption: 'Relive your story, one date at a time.',
  }],
  ['ab498b35-69f2-4dde-9a18-f7150789569b', {
    art: 'warm-of-kiss', alt: 'A kiss on a handwritten note',
    tagline: 'A playful, interactive digital kiss that they can literally feel.',
    caption: 'Send a kiss across the miles.',
  }],
  ['823ba014-81c5-44d5-8cd0-d6a3eb633683', {
    art: 'hold-me-close', alt: 'Two teddy bears sharing a scarf',
    tagline: 'A digital hug to give them the warmth they need.',
    caption: 'Wrap them in a hug from afar.',
  }],
  ['4aa4ac56-63d3-46ca-a8ed-73404d961711', {
    art: 'promises-i-made', alt: 'A stack of notes tied with a red ribbon',
    tagline: 'A playful deck that unlocks a customized collection of your sweetest promises.',
    caption: 'Five promises for the two of you.',
  }],
  ['98b7cbeb-eead-4590-a910-dfb93218a7ea', {
    art: 'constellation-love', alt: 'A heart traced in stars beside the moon',
    tagline: 'Turn your favourite memories into a sky of your own.',
    caption: 'Turn your memories into stars.',
  }],
]);

export function storeTicket(product: BackendProduct) {
  const gift = giftFromProduct(product);
  const ticket = gift.cover && tickets.get(gift.cover.id);
  const personalizable = product.template_version === 2 && isPersonalizationTemplate(product.template_key);
  const demoPath = personalizable && product.template_key in demos && demos[product.template_key as keyof typeof demos] === gift.preview
    ? `/gift-previews/${product.template_key}/` : null;
  return {
    ...gift,
    slug: product.slug,
    photoRequirement: product.template_key === 'our-evening' && product.template_version === 2
      ? 'You’ll need 3 photos of your own' : null,
    demoPath,
    directPreview: product.template_key === 'our-evening' && demoPath ? demoPath : gift.preview,
    personalizable,
    illustration: ticket && { src: `/assets/store/tickets/${ticket.art}.webp`, alt: ticket.alt },
    caption: ticket?.caption && ticket.tagline === gift.description ? ticket.caption : gift.description,
  };
}
