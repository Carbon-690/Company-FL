import { organizationWebsiteData, seoMeta } from '../lib/seo';
import { CinematicExperience } from '../components/CinematicExperience';
import { UserReviews } from '../components/UserReviews';
import { Storefront } from '../components/Storefront';
import { FinalInvitation } from '../components/FinalInvitation';
import { FaqHelp } from '../components/FaqHelp';

// React preloads the high-priority hero image when rendering the page.
export const links = () => [
  { rel: 'preload', as: 'font', href: '/assets/fonts/dm-serif-display/regular.woff2', type: 'font/woff2', crossOrigin: 'anonymous' },
  { rel: 'preload', as: 'font', href: '/assets/fonts/caveat/medium-latin.woff2', type: 'font/woff2', crossOrigin: 'anonymous' },
];

export const meta = () => seoMeta({
  title: 'Personalized Digital Gifts Online | Forever Link',
  description: 'Create thoughtful personalized digital gifts with your words, photos, music and memories. Preview an interactive gift and share it by link, even when you’re far apart.',
  path: '/',
  structuredData: organizationWebsiteData(),
});

export default function Home() {
  return <>
    <CinematicExperience />
    <UserReviews />
    <Storefront />
    <FinalInvitation><FaqHelp /></FinalInvitation>
  </>;
}
