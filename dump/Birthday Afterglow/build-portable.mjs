// Run node build-portable.mjs after changing the gift or its media.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const read = (path, encoding = 'utf8') => readFileSync(join(root, path), encoding);
const mime = {
  webp: 'image/webp',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  avif: 'image/avif',
  gif: 'image/gif',
  svg: 'image/svg+xml',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  ogg: 'audio/ogg',
  wav: 'audio/wav',
  woff2: 'font/woff2',
  woff: 'font/woff',
  ttf: 'font/ttf',
  otf: 'font/otf'
};

let html = read('index.html');
function inline(tag, content) {
  if (!html.includes(tag)) throw new Error('Missing in index.html: ' + tag);
  html = html.replace(tag, () => content);
}
inline('<link rel="stylesheet" href="style.css">', '<style>\n' + read('style.css') + '\n</style>');
for (const file of ['config.js', 'decor.js', 'script.js']) {
  const js = read(file).replace(/<\/script/gi, '<\\/script');
  inline('<script src="' + file + '"></script>', '<script>\n' + js + '\n</script>');
}

// Match literal paths in HTML, JS strings and CSS url(), including unquoted URLs.
const media = new Map();
html = html.replace(
  /(["'`(])(?:\.\/)?(assets\/[^"'`\n<>]*?\.[a-z0-9]+)(?=["'`)])/gi,
  (_, prefix, path) => {
    const type = mime[extname(path).slice(1).toLowerCase()];
    if (!type || path.split(/[\\/]/).includes('..')) throw new Error('Invalid media path: ' + path);
    if (!media.has(path)) media.set(path, 'data:' + type + ';base64,' + read(path, 'base64'));
    return prefix + media.get(path);
  }
);

const notices = readdirSync(join(root, 'assets'), { recursive: true })
  .filter((name) => /OFL.*\.txt$/i.test(name))
  .sort()
  .map((name) => read(join('assets', name)))
  .join('\n');
if (notices) inline('</body>', '<!--\n' + notices + '\n-->\n</body>');
const output = join(root, 'Birthday-Afterglow.html');
writeFileSync(output, html);
console.log(output, media.size, 'media files,', (Buffer.byteLength(html) / 1e6).toFixed(2), 'MB');
