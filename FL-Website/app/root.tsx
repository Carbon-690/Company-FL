import { useEffect, type ReactNode } from 'react';
import { Links, Meta, Outlet, Scripts, ScrollRestoration, useLocation, useNavigationType } from 'react-router';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { AuraBackground } from './components/AuraBackground';
import { AuthProvider, useAuth } from './auth/AuthProvider';
import tokens from './styles/tokens.css?url';
import global from './styles/global.css?url';

export const links = () => [
  { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
  { rel: 'preload', href: '/assets/fonts/dm-sans/variable-latin.woff2', as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' },
  { rel: 'stylesheet', href: tokens },
  { rel: 'stylesheet', href: global },
];

export function Layout({ children }: {children: ReactNode}) {
  return <html lang="en"><head><meta charSet="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/><Meta/><Links/></head><body>{children}<ScrollRestoration/><Scripts/></body></html>;
}

export function HydrateFallback() {
  return <main id="main-content" style={{ padding: '4rem 7.5vw' }}><p role="status">Loading Forever Link…</p></main>;
}

function AccountAwareFooter({ pathname, legalPage }: { pathname: string; legalPage: boolean }) {
  const { user, loading } = useAuth();
  if (legalPage || (['/account', '/admin'].includes(pathname) && (user || loading))) return null;
  return <Footer />;
}

export default function App() {
  const { pathname, key, hash } = useLocation();
  const navigationType = useNavigationType();
  const legalPage = ['/privacy-policy.html', '/terms-and-conditions.html', '/refund-policy.html'].includes(pathname);
  const personalising = pathname.startsWith('/personalise/');
  useEffect(() => {
    // Leave history restoration and links to specific sections to the router.
    if (navigationType !== 'POP' && !hash) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
  }, [key, hash, navigationType]);
  return <AuthProvider>{pathname !== '/custom' && !personalising && <AuraBackground/>}{pathname !== '/' && !personalising && <Header/>}<main id="main-content"><Outlet/></main>{!personalising && <AccountAwareFooter pathname={pathname} legalPage={legalPage} />}</AuthProvider>;
}

export function ErrorBoundary() {
  return <div style={{padding:'8rem 7.5vw',minHeight:'65vh'}}><h1>Something went wrong.</h1><p>This page could not be displayed.</p><a href="/">Return to Forever Link</a></div>;
}
