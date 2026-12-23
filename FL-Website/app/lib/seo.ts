import type { MetaDescriptor } from 'react-router';
import type { BackendProduct, Catalog } from './backend';
import { coverFiles } from './cover-sources.ts';
import { deliveryFor } from './gift-delivery-info.ts';

export const SITE_ORIGIN = 'https://foreverlink.online';
const DEFAULT_IMAGE = '/images/forever-link-share.jpg';
const organization = {
  '@type': 'Organization', '@id': `${SITE_ORIGIN}/#organization`, name: 'Forever Link', url: `${SITE_ORIGIN}/`,
};
type StructuredData = Record<string, unknown>;

/** Search URLs omit tracking/filter queries and use one consistent slash policy. */
export function canonicalUrl(path: string) {
  const { pathname } = new URL(path, SITE_ORIGIN);
  return `${SITE_ORIGIN}${pathname.replace(/\/+$/, '') || '/'}`;
}

function imageUrl(image: string) {
  try {
    const url = new URL(image, SITE_ORIGIN);
    return ['https:', 'http:'].includes(url.protocol) ? url.href : undefined;
  } catch { return undefined; }
}

export function seoMeta({ title, description, path, image = DEFAULT_IMAGE, imageAlt = 'Forever Link. Make a moment last forever. An illustrated couple sharing a smile.', type = 'website', noindex = false, structuredData = [] }: {
  title: string;
  description: string;
  path: string;
  image?: string;
  imageAlt?: string;
  type?: string;
  noindex?: boolean;
  structuredData?: StructuredData[];
}): MetaDescriptor[] {
  const canonical = canonicalUrl(path);
  const socialImage = imageUrl(image) || imageUrl(DEFAULT_IMAGE)!;
  return [
    { title },
    { name: 'description', content: description },
    { name: 'robots', content: noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large' },
    ...(!noindex ? [{ tagName: 'link' as const, rel: 'canonical', href: canonical }] : []),
    { property: 'og:site_name', content: 'Forever Link' },
    { property: 'og:locale', content: 'en_IN' },
    { property: 'og:title', content: title },
    { property: 'og:description', content: description },
    { property: 'og:url', content: canonical },
    { property: 'og:type', content: type },
    { property: 'og:image', content: socialImage },
    { property: 'og:image:alt', content: imageAlt },
    ...(socialImage === imageUrl(DEFAULT_IMAGE) ? [
      { property: 'og:image:width', content: '1200' },
      { property: 'og:image:height', content: '630' },
      { property: 'og:image:type', content: 'image/jpeg' },
    ] : []),
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:title', content: title },
    { name: 'twitter:description', content: description },
    { name: 'twitter:image', content: socialImage },
    { name: 'twitter:image:alt', content: imageAlt },
    // React Router serializes and escapes JSON-LD, including closing script tags.
    ...(!noindex ? structuredData.map(data => ({ 'script:ld+json': data })) : []),
  ];
}

export function breadcrumbs(items: { name: string; path: string }[]): StructuredData {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem', position: index + 1, name: item.name, item: canonicalUrl(item.path),
    })),
  };
}

export function organizationWebsiteData(): StructuredData[] {
  return [
    { '@context': 'https://schema.org', ...organization, logo: `${SITE_ORIGIN}/android-chrome-512x512.png` },
    { '@context': 'https://schema.org', '@type': 'WebSite', '@id': `${SITE_ORIGIN}/#website`, name: organization.name, url: organization.url, inLanguage: 'en', publisher: { '@id': organization['@id'] } },
  ];
}

export function productDescription(product: BackendProduct) {
  return product.sub_description?.trim() || product.tagline?.trim() || product.head_description?.trim() || `Personalize ${product.title}, an interactive digital gift from Forever Link.`;
}

export function productStructuredData(product: BackendProduct, capabilities?: Catalog['capabilities']): StructuredData[] {
  const path = `/gifts/${encodeURIComponent(product.slug)}`;
  const url = canonicalUrl(path);
  const cover = coverFiles(product.image_url, product.cover_image)?.url;
  const image = cover ? imageUrl(cover) : undefined;
  const price = product.price_minor;
  const hasPrice = product.published && price !== null && Number.isSafeInteger(price)
    && (product.kind === 'free' ? price === 0 : price > 0) && /^[A-Z]{3}$/.test(product.currency || '');
  const delivery = capabilities && deliveryFor(product, capabilities);
  // A catalogue refresh can fail while the last displayed price remains readable.
  const offer = hasPrice && {
    '@type': 'Offer', '@id': `${url}#offer`, url, seller: organization,
    priceCurrency: product.currency, price: (price / 100).toFixed(2),
    ...(delivery?.canOrder ? { availability: 'https://schema.org/OnlineOnly' } : {}),
  };
  return [
    {
      '@context': 'https://schema.org', '@type': 'Product', '@id': `${url}#product`,
      name: product.title, description: productDescription(product), url, mainEntityOfPage: url,
      brand: { '@type': 'Brand', name: organization.name }, category: 'Digital Gifts',
      ...(/^[A-Za-z0-9._-]+$/.test(product.id) ? { sku: product.id } : {}),
      ...(image ? { image: [image] } : {}),
      ...(delivery ? { additionalProperty: {
        '@type': 'PropertyValue', name: 'Hosting included', value: delivery.duration,
      } } : {}),
      ...(offer ? { offers: offer } : {}),
    },
    breadcrumbs([{ name: 'Home', path: '/' }, { name: 'Digital Gifts', path: '/gifts' }, { name: product.title, path }]),
  ];
}
