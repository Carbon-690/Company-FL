import stories from './story-artifacts.json' with { type: 'json' };
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import demos from '../app/data/store-demos.json' with { type: 'json' };

export const digest = bytes => createHash('sha256').update(bytes).digest('hex');

// Only reviewed public artwork. Never derive a preview from a request, gift
// payload, uploaded photo, or a URL supplied by a customer.
const miles = {
  file: new URL('../../Digital-Artifacts/Dynamic-Hydrated-Artifacts/Miles Apart/delivery/whatsapp-v1.jpg', import.meta.url),
  path: 'delivery/whatsapp-v1.jpg',
  type: 'image/jpeg',
  hash: '01e7fbdcfb306f1b30b8d0df5b93f4b6a27ff6f159997d92b9eea274dc00ef0b',
  title: 'Miles Apart',
  alt: 'Two hands meet on a night drive along the coast.',
};
const evening = {
  file: new URL('../../Digital-Artifacts/Dynamic-Hydrated-Artifacts/Our evening/delivery/whatsapp-v1.jpg', import.meta.url),
  path: 'delivery/whatsapp-v1.jpg',
  type: 'image/jpeg',
  hash: '0b0beab951b88ca3331ebc83def2466ef93f6bd3fb3170bd4a39c7c8338fad27',
  title: 'Our evening',
  alt: 'A couple sit together under a crescent moon.',
};
const standard = {
  file: new URL('../public/assets/gift-delivery/whatsapp-preview-v1.png', import.meta.url),
  url: 'https://foreverlink.online/assets/gift-delivery/whatsapp-preview-v1.png',
  type: 'image/png',
  hash: '4cda1c1241d6930025c0982ea3a040dca0aaa3d69b4f8b1a4418b9a02d5be227',
  title: 'A little surprise awaits.',
  alt: 'Forever Link. Something special. Made with love.',
};

export function previewSpec(key) {
  const root = demos[key];
  if (!Object.hasOwn(demos, key) || !/^https:\/\/[a-z0-9-]+\.(?:foreverlink\.online|pages\.dev)\/$/.test(root)) {
    throw new Error('Register a public gift root before packaging: ' + key);
  }
  const story = stories[key];
  const art = story ? {
    file: new URL('../../Digital-Artifacts/Dynamic-Hydrated-Artifacts/' + story.folder + '/delivery/whatsapp-v1.jpg', import.meta.url),
    path: 'delivery/whatsapp-v1.jpg', type: 'image/jpeg', hash: story.previewHash, title: story.title, alt: story.alt,
  } : key === 'miles-apart' ? miles : key === 'our-evening' ? evening : standard;
  const properties = {
    'og:title': art.title,
    'og:description': 'A personalized digital experience by Forever Link.',
    'og:type': 'website',
    'og:url': root,
    'og:image': art.url ?? root + art.path,
    'og:image:type': art.type,
    'og:image:width': '1200',
    'og:image:height': '630',
    'og:image:alt': art.alt,
  };
  return { root, art, properties };
}

export function checkArtwork(bytes, art) {
  // The digest pins a reviewed 1200 x 630 image, including its format.
  if (bytes.length >= 600000 || digest(bytes) !== art.hash) throw new Error('Missing, oversized or unapproved preview image');
}

export function checkHead(html, properties) {
  const head = html.replace(/<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script>/gi, '').match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1];
  if (!head) throw new Error('Gift preview needs an HTML head');
  const meta = [...head.matchAll(/<meta\s+[^>]*>/gi)].map(([tag]) =>
    Object.fromEntries([...tag.matchAll(/([\w-]+)\s*=\s*(["'])(.*?)\2/g)].map(([, name, , value]) => [name.toLowerCase(), value])));
  for (const name of ['og:image', 'og:title', 'og:description', 'og:type', 'og:url', 'og:image:type', 'og:image:width', 'og:image:height', 'og:image:alt']) {
    const content = properties[name];
    const tags = meta.filter(tag => (tag.property ?? tag.name)?.toLowerCase() === name);
    if (!content || tags.length !== 1 || tags[0].content !== content) throw new Error('Missing or incorrect preview metadata: ' + name);
  }
  if (meta.some(tag => /^(og:|twitter:)/i.test(tag.property ?? tag.name) && !Object.hasOwn(properties, tag.property ?? tag.name))) {
    throw new Error('Unreviewed social metadata in gift preview');
  }
}

export async function previewAssets(key, headers, html) {
  const { art, properties } = previewSpec(key);
  const bytes = await readFile(art.file);
  checkArtwork(bytes, art);
  const tags = Object.entries(properties).map(([property, content]) =>
    `<meta property="${property}" content="${content}">`).join('\n');
  for (const entry of html) {
    checkHead(entry.toString().replace(/<\/head>/i, tags + '</head>'), properties);
  }
  const worker = await readFile(new URL('./gift-link-preview-worker.js', import.meta.url), 'utf8');
  const config = { tags, headersByPath: entryHeaders(headers.toString()) };
  return {
    '_worker.js': `${worker}\nexport default giftLinkPreview(${JSON.stringify(config)});\n`,
    '_routes.json': JSON.stringify({ version: 1, include: entryPaths, exclude: [] }, null, 2) + '\n',
    ...(art.path ? { [art.path]: bytes } : {}),
  };
}

const entryPaths = ['/', '/index.html', '/v2', '/v2/', '/v2/index.html'];

function entryHeaders(source) {
  const rules = new Map();
  let path;
  for (const line of source.split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) {
      path = line.trim();
      continue;
    }
    if (path !== '/*' && !entryPaths.includes(path)) continue;
    const match = /^\s+([A-Za-z0-9-]+):\s*(.+)$/.exec(line);
    if (!match) throw new Error('Unsupported renderer entry header directive');
    if (!rules.has(path)) rules.set(path, {});
    rules.get(path)[match[1].toLowerCase()] = match[2].trim();
  }
  return Object.fromEntries(entryPaths.map(path => [path, {
    ...rules.get('/*'),
    ...rules.get(path === '/v2' ? '/v2/' : path),
  }]));
}
