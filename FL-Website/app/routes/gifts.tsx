import { Storefront } from '../components/Storefront';
export const meta = () => [
  { title: 'Digital Gift Storefront — Forever Link' },
  { name: 'description', content: 'Find a digital gift that feels like them. Explore personal, interactive gifts made from your words, memories and favourite songs.' },
];
export default function Gifts() {
  return <Storefront entrance />;
}
