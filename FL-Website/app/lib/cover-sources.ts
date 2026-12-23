import type { ProductImage } from './backend';

// Bundled derivatives for the five immutable public PNG objects in the legacy catalogue.
const legacyCovers = new Map([
  ['f1156c35-b380-46e0-8fb8-250d28c62a7c', { slug: 'melody', thumb: 480, full: 960 }],
  ['7319e97b-bd04-49dc-bebc-690799d346f6', { slug: 'valentine-edition', thumb: 480, full: 960 }],
  ['ab498b35-69f2-4dde-9a18-f7150789569b', { slug: 'warm-of-kiss', thumb: 480, full: 960 }],
  ['823ba014-81c5-44d5-8cd0-d6a3eb633683', { slug: 'hold-me-close', thumb: 478, full: 956 }],
  ['4aa4ac56-63d3-46ca-a8ed-73404d961711', { slug: 'promises-i-made', thumb: 480, full: 960 }],
]);
const legacyObject = /^https:\/\/[^/]+\.supabase\.co\/storage\/v1\/object\/public\/foreverlink-catalog\/products\/[^/]+\/([a-f0-9-]+)\.png$/;

/** Keep the full-size URL in Product data in sync with the responsive image. */
export function coverFiles(original: string | null | undefined, cover: ProductImage | null | undefined) {
  const src = original || cover?.url;
  if (!src) return null;
  if (cover?.url === src && cover.thumbnail && cover.width) {
    return { url: src, width: cover.width, thumbnail: cover.thumbnail };
  }

  const id = legacyObject.exec(src)?.[1];
  const legacy = id ? legacyCovers.get(id) : undefined;
  if (!legacy) return { url: src };

  const base = `/assets/store/legacy-covers/${legacy.slug}`;
  return { url: `${base}-960.webp`, width: legacy.full, thumbnail: { url: `${base}-480.webp`, width: legacy.thumb } };
}

export function coverSources(original: string | null | undefined, cover: ProductImage | null | undefined, sizes: string) {
  const files = coverFiles(original, cover);
  if (!files) return null;
  const { url, width, thumbnail } = files;
  if (!thumbnail) return { src: url };
  return { src: thumbnail.url, srcSet: `${thumbnail.url} ${thumbnail.width}w, ${url} ${width}w`, sizes };
}
