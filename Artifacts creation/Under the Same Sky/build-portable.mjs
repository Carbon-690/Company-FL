// Run node build-portable.mjs after editing the gift or replacing its assets.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const output = join(root, 'Under-the-Same-Sky.html');
const types = {
    svg: 'image/svg+xml', webp: 'image/webp', png: 'image/png', avif: 'image/avif',
    jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', woff2: 'font/woff2',
    woff: 'font/woff', ttf: 'font/ttf', mp3: 'audio/mpeg', m4a: 'audio/mp4',
    ogg: 'audio/ogg', wav: 'audio/wav'
};
const media = new Map();
function read(name, encoding = 'utf8') {
    const file = resolve(root, name);
    if (relative(root, file).startsWith('..')) throw new Error('File outside the gift folder: ' + name);
    return readFileSync(file, encoding);
}

function embed(source) {
    return source.replace(/(["'`])(assets\/[^"'`\r\n]+)\1/g, (_, quote, name) => {
        if (!media.has(name)) {
            const type = types[extname(name).slice(1).toLowerCase()];
            if (!type) throw new Error('Unsupported asset: ' + name);
            media.set(name, 'data:' + type + ';base64,' + read(name, 'base64'));
        }
        return quote + media.get(name) + quote;
    });
}

// Move deferred scripts to the end so they still run after the gift markup.
const scripts = [];
const template = read('index.html')
    .replace(/<script defer src="([^"?]+)(?:\?v=\d+)?"><\/script>/g, (_, name) => {
        const js = embed(read(name)).replace(/<\/script/gi, '<\\/script');
        scripts.push('<script>\n' + js + '\n</script>');
        return '';
    })
    .replace(/<link rel="stylesheet" href="style\.css(?:\?v=\d+)?">/, () => '<style>\n' + read('style.css') + '\n</style>');
if (scripts.length !== 3 || !template.includes('<style>') || !template.includes('</body>')) {
    throw new Error('Expected one stylesheet, three deferred gift scripts and a closing body tag');
}

const licences = readdirSync(join(root, 'assets/fonts'))
    .filter(name => name.endsWith('-OFL.txt')).sort()
    .map(name => read('assets/fonts/' + name)).join('\n');
const html = embed(template).replace('</body>', () =>
    scripts.join('\n') + '\n<!--\n' + licences + '\n-->\n</body>');
writeFileSync(output, html);
console.log(output, media.size, 'media files,', (Buffer.byteLength(html) / 1e6).toFixed(2), 'MB');
