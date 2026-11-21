import { useEffect, type ReactNode } from 'react';
import { Links, Meta, Outlet, Scripts, ScrollRestoration, isRouteErrorResponse, useRouteError, useLocation, useNavigation, useNavigationType } from 'react-router';
import type { Route } from './+types/root';
import type { ShouldRevalidateFunction } from 'react-router';
import type { Catalog } from './lib/backend';
import { serverCatalog } from './lib/catalog.server';
import { cachedCatalog, requestCatalog } from './lib/useCatalog';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { AuraBackground } from './components/AuraBackground';
import { AuthProvider, useAuth } from './auth/AuthProvider';
import { LoadingIndicator } from './components/LoadingSkeleton';
import tokens from './styles/tokens.css?url';
import global from './styles/global.css?url';
import loading from './styles/loading.css?url';

const catalogPage = (pathname: string) => pathname === '/' || pathname === '/gifts' || pathname.startsWith('/gifts/');
function catalogData(catalog: Catalog | null, pathname: string) {
  const slug = /^\/gifts\/([^/]+)\/?$/.exec(pathname)?.[1];
  if (catalog && slug && !catalog.products.some(product => product.slug === decodeURIComponent(slug))) {
    throw new Response('Gift not found', { status: 404 });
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

export const shouldRevalidate: ShouldRevalidateFunction = ({ currentUrl, nextUrl, defaultShouldRevalidate }) =>
  currentUrl.pathname !== nextUrl.pathname || defaultShouldRevalidate;

// Each public route supplies its complete metadata. The unmatched/private shell
// and error boundaries default to noindex even before application hydration.
export const meta = () => [{ title: 'Forever Link' }, { name: 'robots', content: 'noindex, nofollow' }];

export const links = () => [
  { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
  { rel: 'preload', href: '/assets/fonts/dm-sans/variable-latin.woff2', as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' },
  { rel: 'stylesheet', href: tokens },
  { rel: 'stylesheet', href: global },
  { rel: 'stylesheet', href: loading },
];

export function Layout({ children }: {children: ReactNode}) {
  return <html lang="en"><head><meta charSet="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/><Meta/><Links/></head><body>{children}<ScrollRestoration/><Scripts/></body></html>;
}

export function HydrateFallback() {
  return <main id="main-content" className="loading-page" aria-busy="true">
    <span className="loading-status" role="status">Loading Forever Link…</span>
    <div className="loading-wireframe" aria-hidden="true">
      <div className="loading-header">
        <span className="loading-shape loading-logo" />
        <div className="loading-nav"><span className="loading-shape" /><span className="loading-shape" /><span className="loading-shape" /><span className="loading-shape" /></div>
        <span className="loading-shape loading-icon" />
      </div>
      <div className="loading-hero">
        <div className="loading-copy">
          <span className="loading-shape loading-eyebrow" />
          <span className="loading-shape loading-title" />
          <span className="loading-shape loading-title loading-title-short" />
          <span className="loading-shape loading-line" />
          <span className="loading-shape loading-line loading-line-short" />
          <div className="loading-actions"><span className="loading-shape" /><span className="loading-shape" /></div>
        </div>
        <div className="loading-shape loading-art" />
      </div>
      <div className="loading-features"><span className="loading-shape" /><span className="loading-shape" /><span className="loading-shape" /><span className="loading-shape" /></div>
    </div>
  </main>;
}

function AccountAwareFooter({ pathname, legalPage }: { pathname: string; legalPage: boolean }) {
  const { user, loading } = useAuth();
  if (legalPage || (['/account', '/admin'].includes(pathname) && (user || loading))) return null;
  return <Footer />;
}

export default function App() {
  const { pathname, key, hash } = useLocation();
  const navigationType = useNavigationType();
  const navigation = useNavigation();
  const legalPage = ['/privacy-policy.html', '/terms-and-conditions.html', '/refund-policy.html'].includes(pathname);
  const personalising = pathname.startsWith('/personalise/');
  useEffect(() => {
    // Leave history restoration and links to specific sections to the router.
    if (navigationType !== 'POP' && !hash) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
  }, [key, hash, navigationType]);
  return <AuthProvider>{navigation.state !== 'idle' && <div className="route-loading"><LoadingIndicator>Loading page…</LoadingIndicator></div>}{pathname !== '/custom' && !personalising && <AuraBackground/>}{pathname !== '/' && !personalising && <Header/>}<main id="main-content" aria-busy={navigation.state !== 'idle'}><Outlet/></main>{!personalising && <AccountAwareFooter pathname={pathname} legalPage={legalPage} />}</AuthProvider>;
}

export function ErrorBoundary() {
  const error = useRouteError();
  const missing = isRouteErrorResponse(error) && error.status === 404;
  const unavailable = isRouteErrorResponse(error) && error.status === 503;
  return <div style={{padding:'8rem 7.5vw',minHeight:'65vh'}}><h1>{missing ? 'Gift not found.' : unavailable ? 'Catalogue temporarily unavailable.' : 'Something went wrong.'}</h1><p>{missing ? 'This gift may no longer be available. Explore the current collection.' : unavailable ? 'Please try again shortly.' : 'This page could not be displayed.'}</p><a href="/gifts">Explore digital gifts</a></div>;
}
