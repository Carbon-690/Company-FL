import { useEffect, useState, type ReactNode } from 'react';
import { Links, Meta, Outlet, Scripts, ScrollRestoration, isRouteErrorResponse, useRouteError, useLocation, useNavigation, useNavigationType } from 'react-router';
import type { Route } from './+types/root';
import type { ShouldRevalidateFunction } from 'react-router';
import type { Catalog } from './lib/backend';
import { occasionCollections } from './data/occasion-collections';
import { serverCatalog } from './lib/catalog.server';
import { cachedCatalog, requestCatalog } from './lib/useCatalog';
import { policyFor } from './legal/policies';
import { Header } from './components/Header';
import { PageError } from './components/PageError';
import { Footer } from './components/Footer';
import { AuraBackground } from './components/AuraBackground';
import { AuthProvider, useAuth } from './auth/AuthProvider';
import { BloomLoader } from './components/BloomLoader';
import tokens from './styles/tokens.css?url';
import global from './styles/global.css?url';
import loading from './styles/loading.css?url';
import './styles/page-error.css';

const catalogPage = (pathname: string) => pathname === '/' || pathname === '/gifts' || pathname.startsWith('/gifts/') ||
  occasionCollections.some(collection => collection.path === pathname);
function catalogData(catalog: Catalog | null, pathname: string) {
  const slug = /^\/gifts\/([^/]+)\/?$/.exec(pathname)?.[1];
  if (catalog && slug) {
    let decoded: string;
    try { decoded = decodeURIComponent(slug); }
    catch { throw new Response('Gift not found', { status: 404 }); }
    if (!catalog.products.some(product => product.slug === decoded)) {
      throw new Response('Gift not found', { status: 404 });
    }
  }
  return { catalog };
}

export async function loader({ request }: Route.LoaderArgs) {
  const { pathname } = new URL(request.url);
  if (!catalogPage(pathname)) return { catalog: null };
  let catalog: Catalog;
  try { catalog = await serverCatalog(); }
  catch { throw new Response('The catalogue is temporarily unavailable.', { status: 503 }); }
  return catalogData(catalog, pathname);
}

export async function clientLoader({ request, serverLoader }: Route.ClientLoaderArgs) {
  const { pathname } = new URL(request.url);
  if (!catalogPage(pathname)) return { catalog: null };
  let catalog: Catalog | null;
  try { catalog = await requestCatalog(); }
  catch (failure) {
    // Keep the prerendered public content readable during an API outage.
    catalog = cachedCatalog();
    const fallback = catalog ? catalogData(catalog, pathname) : await serverLoader();
    return { ...fallback, catalogError: failure instanceof Error ? failure.message : 'The catalogue is temporarily unavailable.' };
  }
  return catalogData(catalog, pathname);
}

export const shouldRevalidate: ShouldRevalidateFunction = ({ currentUrl, nextUrl, defaultShouldRevalidate }) => {
  if (currentUrl.pathname !== nextUrl.pathname) return true;
  // Closing a Store preview must also work offline, without refetching the catalogue.
  if (currentUrl.hash === '#gift-preview' && nextUrl.hash !== currentUrl.hash && currentUrl.search === nextUrl.search) return false;
  return defaultShouldRevalidate;
};

function errorKind(error: unknown, pathname: string) {
  if (isRouteErrorResponse(error)) {
    if (error.status === 404) return /^\/gifts\/[^/]+\/?$/.test(pathname) ? 'gift' : 'page';
    if (error.status === 503) return 'catalogue';
  }
  return 'error';
}

const errorTitles = { page: 'Page not found', gift: 'Gift not found', catalogue: 'Catalogue temporarily unavailable', error: 'Something went wrong' };
// The unmatched/private shell stays noindex before hydration.
export const meta = () => [{ title: 'Forever Link' }, { name: 'robots', content: 'noindex, nofollow' }];

export const links = () => [
  { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' },
  { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/favicon-32x32.png' },
  { rel: 'icon', type: 'image/png', sizes: '16x16', href: '/favicon-16x16.png' },
  { rel: 'apple-touch-icon', sizes: '180x180', href: '/apple-touch-icon.png' },
  { rel: 'manifest', href: '/site.webmanifest' },
  { rel: 'preload', href: '/assets/fonts/dm-sans/variable-latin.woff2', as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' },
  { rel: 'stylesheet', href: tokens },
  { rel: 'stylesheet', href: global },
  { rel: 'stylesheet', href: loading },
];

export function Layout({ children }: {children: ReactNode}) {
  const error = useRouteError();
  const { pathname } = useLocation();
  // A component failure can leave the original route matched. Its metadata
  // would describe a working page, including its canonical URL and product data.
  return <html lang="en">
    <head>
      <meta charSet="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      {error ? <>
        <title>{`${errorTitles[errorKind(error, pathname)]} | Forever Link`}</title>
        <meta name="robots" content="noindex, nofollow" />
        <meta name="referrer" content="no-referrer" />
      </> : <Meta />}
      <Links />
    </head>
    <body id="top">{children}<ScrollRestoration /><Scripts /></body>
  </html>;
}

export function HydrateFallback() {
  return <main id="main-content" className="loading-page" aria-busy="true">
    <BloomLoader />
  </main>;
}

function AccountAwareFooter({ pathname }: { pathname: string }) {
  const { user, loading } = useAuth();
  if (['/account', '/admin'].includes(pathname) && (user || loading)) return null;
  return <Footer />;
}

export default function App() {
  const { pathname, key, hash } = useLocation();
  const navigationType = useNavigationType();
  const navigation = useNavigation();
  const personalising = pathname.startsWith('/personalise/');
  const changingPage = navigation.state !== 'idle' && navigation.location.pathname !== pathname;
  // Personalisation renders its own full-page wait while opening the gift.
  const [phase, setPhase] = useState<'startup' | 'navigation' | 'idle'>(personalising ? 'idle' : 'startup');
  const bloom = phase === 'navigation' && !changingPage ? 'idle' : phase;
  useEffect(() => {
    if (!changingPage) {
      setPhase('idle');
      return;
    }
    // Only cover the current page if the next one takes time to arrive.
    const timer = window.setTimeout(() => setPhase('navigation'), 180);
    return () => window.clearTimeout(timer);
  }, [changingPage]);
  useEffect(() => {
    // Leave history restoration and links to specific sections to the router.
    if (navigationType !== 'POP' && !hash) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
  }, [key, hash, navigationType]);
  // The private email link needs neither a sign-in session nor storefront navigation.
  if (pathname === '/view-gift' || pathname === '/view-gift/') return <main id="main-content"><Outlet /></main>;
  const showAura = !personalising && !pathname.startsWith('/gifts/') && !pathname.startsWith('/occasions/') && !policyFor(pathname) && !['/custom', '/help', '/account', '/admin', '/auth/callback'].includes(pathname);
  return <AuthProvider>
    <BloomLoader state={bloom} label={bloom === 'startup' ? 'Loading Forever Link…' : 'Loading page…'} />
    <div className="site-content" inert={bloom === 'navigation'}>
      {showAura && <AuraBackground />}
      {pathname !== '/' && !personalising && <Header />}
      <main id="main-content" aria-busy={navigation.state !== 'idle'}><Outlet /></main>
      {!personalising && <AccountAwareFooter pathname={pathname} />}
    </div>
  </AuthProvider>;
}

export function ErrorBoundary() {
  const error = useRouteError();
  const { pathname } = useLocation();
  return <main id="main-content"><PageError kind={errorKind(error, pathname)} /></main>;
}
