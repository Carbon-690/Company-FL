import { CustomOrder } from '../components/CustomOrder';

export const links = () => [
  { rel: 'preload', as: 'image', href: '/assets/custom/digital-story.webp', imageSrcSet: '/assets/custom/digital-story-960.webp 960w, /assets/custom/digital-story.webp 1448w', imageSizes: '(max-width: 900px) min(calc(100vw - 4px), 610px), min(59vw, 850px)', fetchPriority: 'high' },
  { rel: 'preload', as: 'font', href: '/assets/fonts/eb-garamond/regular-latin.woff2', type: 'font/woff2', crossOrigin: 'anonymous' },
  { rel: 'preload', as: 'font', href: '/assets/fonts/eb-garamond/italic-latin.woff2', type: 'font/woff2', crossOrigin: 'anonymous' },
];

export const meta = () => [
  { title: 'Custom Artefact — Forever Link' },
  { name: 'description', content: 'A digital gift imagined by you, made with us. Explore a personal, designer-made gift and discover how a custom order works.' },
];

export default function Custom() { return <CustomOrder />; }
