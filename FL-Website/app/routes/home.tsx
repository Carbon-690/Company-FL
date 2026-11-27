import { organizationWebsiteData, seoMeta } from '../lib/seo';
import { CinematicExperience } from '../components/CinematicExperience';
import { UserReviews } from '../components/UserReviews';
import { SpatialTransition } from '../components/SpatialTransition';
import { Storefront } from '../components/Storefront';
import { FinalInvitation } from '../components/FinalInvitation';
import { FaqHelp } from '../components/FaqHelp';

// Start the visible picture before the five below-fold chapter requests.
export const links = () => [
  { rel: 'preload', as: 'image', href: '/images/hero-mobile-reference-v3.webp', imageSrcSet: '/images/hero-mobile-reference-v3-768.webp 768w, /images/hero-mobile-reference-v3.webp 941w', imageSizes: '100vw', media: '(max-width: 600px)', fetchPriority: 'high' },
  { rel: 'preload', as: 'image', href: '/images/hero-tablet-v1.webp', media: '(min-width: 600.01px) and (max-width: 900px)', fetchPriority: 'high' },
  { rel: 'preload', as: 'image', href: '/images/hero-atmosphere-v2.webp', media: '(min-width: 900.01px)', fetchPriority: 'high' },
  { rel: 'preload', as: 'font', href: '/assets/fonts/cormorant-garamond/medium-latin.woff2', type: 'font/woff2', crossOrigin: 'anonymous' },
  { rel: 'preload', as: 'font', href: '/assets/fonts/cormorant-garamond/medium-italic-latin.woff2', type: 'font/woff2', crossOrigin: 'anonymous' },
];

export const meta = () => seoMeta({
  title: 'Personalized Digital Gifts Online | Forever Link',
  description: 'Create thoughtful personalized digital gifts with your words, photos, music and memories. Preview an interactive gift and share it by link, even when you’re far apart.',
  path: '/',
  structuredData: organizationWebsiteData(),
});

export default function Home() {
  return <>
    <CinematicExperience/>
    <UserReviews />
    <SpatialTransition><Storefront /></SpatialTransition>
    <FinalInvitation><FaqHelp /></FinalInvitation>
  </>;
}
