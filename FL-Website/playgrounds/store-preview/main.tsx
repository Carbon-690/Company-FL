import { createRoot } from 'react-dom/client';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { gifts, giftSlug } from '../../app/data/gifts';
import Gifts from '../../app/routes/gifts';
import '../../app/styles/tokens.css';
import '../../app/styles/global.css';

const covers = [
  'f1156c35-b380-46e0-8fb8-250d28c62a7c', '91f74c40-48ed-4d4a-8cb9-98e9402ace85',
  'ab498b35-69f2-4dde-9a18-f7150789569b', '823ba014-81c5-44d5-8cd0-d6a3eb633683',
  '4aa4ac56-63d3-46ca-a8ed-73404d961711',
];
const products = gifts.map((gift, i) => ({
  ...gift, published: true, slug: giftSlug(gift), template_key: giftSlug(gift), template_version: 2,
  price_minor: gift.price === 'Free' ? 0 : 6900, currency: 'INR', tagline: gift.description,
  search_keywords: gift.search, demo_url: gift.preview, catalog_label: gift.catalogLabel,
  cover_image: { id: covers[i], url: gift.image, alt: gift.title },
}));

// Keep the original study links usable with the implemented Store dialog.
const gift = products.find(product => location.hash === '#' + product.slug);
const router = createMemoryRouter([{
  id: 'root', path: '/gifts', loader: () => ({ catalog: { products } }),
  element: <div onClickCapture={event => {
    if ((event.target as Element).closest('a')) {
      event.preventDefault();
      event.stopPropagation();
    }
  }}><Gifts /></div>,
}], {
  initialEntries: gift ? ['/gifts', { pathname: '/gifts', hash: '#gift-preview', state: { storePreview: gift.id } }] : ['/gifts'],
});
createRoot(document.getElementById('root')!).render(<RouterProvider router={router} />);
