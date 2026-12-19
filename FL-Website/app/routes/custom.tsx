import { breadcrumbs, seoMeta } from '../lib/seo';
import { CustomOrder } from '../components/CustomOrder';

export const links = () => [
  { rel: 'preload', as: 'image', href: '/assets/custom/sketchbook-gifts.webp', fetchPriority: 'high' },
  { rel: 'preload', as: 'image', href: '/assets/custom/sketchbook-memories.webp' },
  { rel: 'prefetch', as: 'image', href: '/assets/custom/sketchbook-surprises.webp' },
  { rel: 'preload', as: 'font', href: '/assets/fonts/dm-serif-display/regular.woff2', type: 'font/woff2', crossOrigin: 'anonymous' },
  { rel: 'preload', as: 'font', href: '/assets/fonts/caveat/medium-latin.woff2', type: 'font/woff2', crossOrigin: 'anonymous' },
];

export const meta = () => seoMeta({
  title: 'Custom Personalized Digital Gifts | Forever Link',
  description: 'A digital gift imagined by you, made with us. Explore a personal, designer-made gift and discover how a custom order works.',
  path: '/custom',
  structuredData: [breadcrumbs([{ name: 'Home', path: '/' }, { name: 'Custom Gifts', path: '/custom' }])],
});

export default function Custom() { return <CustomOrder />; }
