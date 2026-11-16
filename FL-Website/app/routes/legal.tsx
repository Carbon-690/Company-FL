import { breadcrumbs, seoMeta } from '../lib/seo';
import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import privacy from '../legal/privacy-policy.html?raw';
import terms from '../legal/terms-and-conditions.html?raw';
import refund from '../legal/refund-policy.html?raw';
import './legal.css';

const pages: Record<string, { title: string; description: string; html: string }> = {
  '/privacy-policy.html': { title: 'Privacy Policy', description: 'Learn how Forever Link handles account information, gift personalisation, recipient details, payments and privacy requests.', html: privacy },
  '/terms-and-conditions.html': { title: 'Terms & Conditions', description: 'Read the terms for Forever Link accounts, personalised digital gifts, hosting, payments and custom-gift services.', html: terms },
  '/refund-policy.html': { title: 'Refund Policy', description: 'Understand Forever Link’s cancellation and refund policy for paid digital gifts and custom-gift services, including how to request help.', html: refund },
};

export function meta({ location }: { location: { pathname: string } }) {
  const page = pages[location.pathname];
  return seoMeta({
    title: `${page?.title ?? 'Policy'} | Forever Link`,
    description: page?.description ?? 'Forever Link policies for personalised digital gifts.',
    path: location.pathname,
    structuredData: [breadcrumbs([{ name: 'Home', path: '/' }, { name: page?.title ?? 'Policy', path: location.pathname }])],
  });
}

export default function LegalPage() {
  const { pathname } = useLocation();
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const sections = Array.from(root.querySelectorAll<HTMLElement>('.legal-section'));
    const links = Array.from(root.querySelectorAll<HTMLAnchorElement>('.toc-link'));
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let disposed = false;
    let revertMotion: (() => void) | undefined;

    const onLinkClick = (event: MouseEvent) => {
      const link = (event.target as Element).closest<HTMLAnchorElement>('.toc-link');
      if (!link) return;
      const section = root.querySelector<HTMLElement>(link.getAttribute('href') || '');
      if (!section) return;
      event.preventDefault();
      const offset = Math.max(window.innerHeight * .15, 90);
      window.scrollTo({ top: section.getBoundingClientRect().top + window.scrollY - offset, behavior: reducedMotion ? 'instant' : 'smooth' });
      sections.forEach(item => item.classList.remove('highlight-pulse'));
      void section.offsetWidth;
      section.classList.add('highlight-pulse');
    };
    root.addEventListener('click', onLinkClick);

    void Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(([{ gsap }, { ScrollTrigger }]) => {
      if (disposed) return;
      gsap.registerPlugin(ScrollTrigger);
      const context = gsap.context(() => {
        if (!reducedMotion) {
          gsap.timeline().from('.hero-meta', { y: 20, opacity: 0, duration: .8, ease: 'power3.out', delay: .2 })
            .from('.hero-title', { y: 30, opacity: 0, duration: 1, ease: 'power3.out' }, '-=.6')
            .from('.toc', { x: -20, opacity: 0, duration: 1, ease: 'power3.out' }, '-=.5');
        }
        sections.forEach((section, index) => {
          if (!reducedMotion) gsap.from(section, { y: 40, opacity: 0, duration: .8, ease: 'power2.out', scrollTrigger: { trigger: section, start: 'top 85%', toggleActions: 'play none none reverse' } });
          ScrollTrigger.create({ trigger: section, start: 'top center', end: 'bottom center', onToggle: self => {
            if (!self.isActive) return;
            links.forEach(link => link.classList.remove('active'));
            links[index]?.classList.add('active');
          } });
        });
      }, root);
      revertMotion = () => context.revert();

    });

    return () => {
      disposed = true;
      revertMotion?.();
      root.removeEventListener('click', onLinkClick);
    };
  }, [pathname]);

  return <div className="legal-page" data-aura-section="storefront" ref={rootRef} dangerouslySetInnerHTML={{ __html: pages[pathname].html }} />;
}
