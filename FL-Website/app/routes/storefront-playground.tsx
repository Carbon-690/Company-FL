import { StorefrontPlayground } from '../components/StorefrontPlayground';

export const meta = () => [
  { title: 'Storefront Playground — Forever Link' },
  { name: 'robots', content: 'noindex, nofollow' },
];

export default function StorefrontPlaygroundPage() {
  return <StorefrontPlayground />;
}
