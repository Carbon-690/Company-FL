import { createRoot } from 'react-dom/client';
import { useEffect, lazy, Suspense } from 'react';
import { createBrowserRouter, Link, Outlet, Route, RouterProvider, Routes, ScrollRestoration, useLocation, useParams } from 'react-router';
import { Header } from '../../app/components/Header';
import { Footer } from '../../app/components/Footer';
import { GiftDetail } from '../../app/components/GiftDetail';
import { useCatalog } from '../../app/lib/useCatalog';
import { Study, type Design, type Product } from './Study';
import { Comparison } from './Comparison';
import fixtures from './products.json';
import Gifts from '../../app/routes/gifts';
import '../../app/styles/tokens.css';
import '../../app/styles/global.css';
import '../../app/styles/loading.css';

const PersonalisePage = lazy(() => import('../../app/routes/personalise'));
const Custom = lazy(() => import('../../app/routes/custom'));
const requested = new URLSearchParams(window.location.search).get('design');
const design: Design = requested === 'current' || requested === 'b' ? requested : 'a';
const products = fixtures as Product[];

function Sample() {
  const { slug } = useParams();
  const { catalog } = useCatalog();
  const product = products.find(item => item.slug === slug);
  useEffect(() => {
    if (product) {
      document.title = product.title + ' · Forever Link';
      if (window.parent !== window) window.parent.postMessage({ product: product.slug }, location.origin);
    }
  }, [product]);
  if (!product || !catalog) return <Link to="/gifts">Back to the Gift Store</Link>;
  if (design === 'current') return <GiftDetail key={product.id} product={product} error="" capabilities={catalog.capabilities} />;
  return <Study key={product.id} design={design} product={product} capabilities={catalog.capabilities} />;
}

function Website() {
  const { pathname } = useLocation();
  const personalising = pathname.startsWith('/personalise/');
  const giftPage = pathname.startsWith('/gifts/');
  const newHeader = giftPage && design !== 'current';
  return <>
    {!personalising && (newHeader
      ? <Routes location="/gifts"><Route path="/gifts" element={<Header />} /></Routes>
      : <Header />)}
    <main id="main-content"><Suspense fallback={<p>Loading…</p>}><Outlet /></Suspense></main>
    {!personalising && <Footer />}
    <ScrollRestoration />
  </>;
}

const router = createBrowserRouter([
  ...(window.name === 'product-review' ? [] : [{ path: '/', element: <Comparison design={design} /> }]),
  {
    id: 'root',
    loader: () => ({ catalog: { products, capabilities: {
      payments_enabled: false, guest_checkout_enabled: true, free_claims_enabled: true,
      artifacts_enabled: true, delivery_channels: { email: true, whatsapp: true },
    } } }),
    Component: Website,
    children: [
      { path: '/gifts', Component: Gifts },
      { path: '/gifts/:slug', Component: Sample },
      { path: '/personalise/:slug', Component: PersonalisePage },
      { path: '/custom', Component: Custom },
      { path: '*', element: <div className="outside-preview"><p>This page is outside the product preview.</p><Link to="/gifts">Back to the Gift Store</Link></div> },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(<RouterProvider router={router} />);
