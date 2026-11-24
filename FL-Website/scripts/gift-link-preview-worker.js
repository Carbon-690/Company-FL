// The packaging step supplies the verified template URL and its header rules.
export function giftLinkPreview({ canonicalUrl, headersByPath }) {
  const image = 'https://foreverlink.online/assets/gift-delivery/whatsapp-preview-v1.png';
  const properties = {
    'og:title': 'A little surprise awaits.',
    'og:description': 'A personalized digital experience by Forever Link.',
    'og:type': 'website',
    'og:url': canonicalUrl,
    'og:image': image,
    'og:image:type': 'image/png',
    'og:image:width': '1200',
    'og:image:height': '630',
    'og:image:alt': 'Forever Link. Something special. Made with love.',
  };
  const escapeAttribute = value => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
  const tags = Object.entries(properties)
    .map(([property, content]) => `<meta property="${property}" content="${escapeAttribute(content)}">`)
    .join('\n');

  return {
    async fetch(request, env) {
      const path = new URL(request.url).pathname;
      if (!Object.hasOwn(headersByPath, path) || !['GET', 'HEAD'].includes(request.method)) {
        return env.ASSETS.fetch(request);
      }
      // An old static ETag or Range could otherwise return an empty or partial head.
      const requestHeaders = new Headers(request.headers);
      for (const name of ['if-none-match', 'if-modified-since', 'if-range', 'range']) requestHeaders.delete(name);
      const response = await env.ASSETS.fetch(new Request(request, { headers: requestHeaders }));
      if (response.status !== 200 || !/^text\/html\b/i.test(response.headers.get('content-type') ?? '')) return response;

      try {
        const headers = new Headers(response.headers);
        for (const [key, value] of Object.entries(headersByPath[path])) headers.set(key, value);
        headers.set('cache-control', 'no-store');
        for (const name of ['content-length', 'etag', 'last-modified', 'accept-ranges']) headers.delete(name);
        if (request.method === 'HEAD') return new Response(null, { headers });
        const html = new HTMLRewriter()
          .on('head meta[property], head meta[name]', {
            element(element) {
              if (Object.hasOwn(properties, element.getAttribute('property') ?? element.getAttribute('name') ?? '')) element.remove();
            },
          })
          .on('head', { element(element) { element.append(`\n${tags}\n`, { html: true }); } })
          .transform(response);
        return new Response(html.body, { headers });
      } catch {
        // The gift can still open if preview preparation fails.
        return env.ASSETS.fetch(request);
      }
    },
  };
}
