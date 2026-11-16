import { breadcrumbs, seoMeta } from '../lib/seo';
import { Storefront } from '../components/Storefront';
export const meta = () => seoMeta({
  title: 'Personalized Digital Gift Store | Forever Link',
  description: 'Find a digital gift that feels like them. Explore personal, interactive gifts made from your words, memories and favourite songs.',
  path: '/gifts',
  structuredData: [breadcrumbs([{ name: 'Home', path: '/' }, { name: 'Digital Gifts', path: '/gifts' }])],
});
export default function Gifts() {
  return <Storefront entrance />;
}
