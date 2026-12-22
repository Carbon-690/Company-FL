import stories from './story-artifacts.json' with { type: 'json' };
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import serveStatic from 'serve-static';
import { readProductFiles } from './package-product-artifact.mjs';
import demos from '../app/data/store-demos.json' with { type: 'json' };

// Recipient hosts retain their existing frame restrictions and private loader.
export const demoHeaders = {
  'X-Robots-Tag': 'noindex, nofollow',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com; font-src 'self' https://fonts.gstatic.com https://cdnjs.cloudflare.com; img-src 'self' data:; media-src 'self'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'",
};

// Render the public scene directly in the ticket. There is no second iframe,
// recipient entry point or private data channel in the Store sample.
function eveningDemo(files) {
  const scene = files.get('scene.html').toString();
  const lake = files.get('lake.js').toString();
  const input = 'window.sameSky = window.frameElement?.evening;';
  if (!lake.includes(input) || !scene.includes('<body data-part="0">')) throw new Error('Our evening scene entry changed');
  files.set('lake.js', lake.replace(input, () => files.get('sample.js').toString()));
  files.set('index.html', scene
    .replace('href="data:,"', 'href="favicon.ico"')
    .replace('</head>', '<script type="module" src="preview.js"></script></head>')
    .replace('<body data-part="0">', '<body id="gift-content" data-part="0"><div id="demo-label" hidden>Demo gift</div>'));
  files.set('preview.js', `import { loadRecipientGift } from './gift-loader.js';
loadRecipientGift({ mountDemo() {
  if (!window.sameSky || !window.lake) throw new Error('Could not open Our evening');
} });
`);
  files.set('style.css', files.get('style.css') + `
#demo-label { position: fixed; bottom: max(6px, env(safe-area-inset-bottom)); left: 6px; z-index: 10;
  border-radius: 2rem; background: #803045; color: white; font: .72rem/1.4 system-ui; padding: .25rem .7rem; pointer-events: none; }
`);
  for (const path of ['access.css', 'scene.html', 'recipient-entry.js', 'sample.js']) files.delete(path);
}

export async function* storeDemoFiles(keys = Object.keys(demos)) {
  const loader = await readFile(new URL('./store-demo-loader.js', import.meta.url));
  for (const key of keys) {
    const { files } = await readProductFiles(key);
    files.delete('_headers');
    files.delete('runtime-config.js');
    files.set('gift-loader.js', loader);
    if (key === 'our-evening') eveningDemo(files);
    if (key === 'miles-apart' || Object.hasOwn(stories, key)) {
      files.set('index.html', files.get('scene.html').toString()
        .replace(/<body([^>]*)>/, '<body$1 id="gift-content"><div id="demo-label" hidden>Demo gift</div>')
        .replace('</head>', '<script type="module" src="preview.js"></script></head>'));
      files.set('preview.js', "import { loadRecipientGift } from './gift-loader.js'; loadRecipientGift({ mountDemo() {} });");
      files.set('style.css', files.get('style.css') + '\n#demo-label { position:fixed;bottom:6px;left:6px;z-index:10;padding:4px 10px;background:#803045;color:white;border-radius:2rem;font-size:12px;pointer-events:none }');
      for (const name of ['scene.html', 'access.css', 'recipient-entry.js']) files.delete(name);
    }
    const html = files.get('index.html').toString()
      .replace(/<section\b[^>]*id="access-screen"[^>]*>[\s\S]*?<\/section>/, '')
      .replace(/<title>.*?<\/title>/, key === 'birthday-book' ? '<title>Birthday book</title>' : '<title>Gift preview</title>');
    if (html.includes('pin-form') || !html.includes('id="demo-label"')) throw new Error(`Invalid Store demo: ${key}`);
    files.set('index.html', html);
    if (files.has('config.js')) {
      // The website release excludes configuration files. This is public sample content.
      files.set('sample.js', files.get('config.js'));
      files.delete('config.js');
      files.set('script.js', files.get('script.js').toString().replace('./config.js', './sample.js'));
    }
    for (const [name, source] of files) yield [`${key}/${name}`, source];
  }
}

// Serve the gift-specific editor only when its journey is opened. The public
// assets contain no draft data, account code, or recipient access endpoints.
export const editorHeaders = {
  'X-Robots-Tag': 'noindex, nofollow',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-cache',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; frame-src 'self'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'",
};

export async function* eveningEditorFiles() {
  // Use the same reviewed scene files, with a separate in-memory loader and
  // editor CSP. Never pass buyer content into the Store's demo iframe.
  const classics = ['hold-me-close', 'warm-of-kiss', 'promises-i-made', 'melody-secret', 'valentine-edition', 'night-sky-love'];
  const loader = await readFile(new URL('./draft-preview-loader.js', import.meta.url));
  for await (const [name, data] of storeDemoFiles(classics)) {
    if (name.endsWith('/gift-loader.js')) yield [name, loader];
    else if (name.endsWith('/index.html')) {
      yield [name, data.toString().replace(/<link\b[^>]*https:\/\/[^>]*>/gi, '').replace('<title>Gift preview</title>', '<title>Your gift preview</title>')];
    } else if (name === 'valentine-edition/style.css') {
      // The private preview doesn't contact third-party icon or font servers.
      yield [name, data + `
.fas { font: normal 1em/1 system-ui, sans-serif; }
.fa-music::before { content: '♫'; }
.fa-pause::before { content: 'Ⅱ'; }
.fa-times::before { content: '×'; }
.fa-chevron-down::before { content: '⌄'; }
.fa-heart::before, .gallery-front::after { content: '♥'; font-family: serif; }
.gallery-front::before { content: '☞'; font-family: serif; }
.bucket-item.done .checkbox::after { content: '✓'; font-family: sans-serif; }
.letter-card::before { content: '“'; font-family: serif; }
`];
    } else yield [name, data];
  }

  const miles = await readProductFiles('miles-apart');
  for (const key of Object.keys(stories)) {
    const { source, files } = await readProductFiles(key);
    const shared = join(source, '..', 'Story editor');
    const html = (await readFile(join(shared, 'index.html'), 'utf8'))
      .replaceAll('{{title}}', stories[key].title).replaceAll('{{key}}', key);
    if (key === 'birthday-book') {
      // Both views share the recipient's real page builders, fonts and art.
      // Only the editor package gets selection controls and chapter shortcuts.
      const scene = files.get('scene.html').toString();
      const scripts = '<script src="sounds.js"></script>';
      if (!scene.includes(scripts)) throw Error('Birthday Book scene entry changed');
      yield [key + '/index.html', html
        .replace('</head>', '<link rel="stylesheet" href="book.css"></head>')
        .replace('<script src="editor.js">', '<script src="book.js"></script><script src="editor.js">')];
      yield [key + '/live.html', scene.slice(0, scene.indexOf(scripts))
        .replace('</head>', '<link rel="stylesheet" href="live.css"></head>')
        + '<script src="live.js"></script></body></html>'];
      files.set('scene.html', scene.replace('</body>', '<script src="chapter.js"></script></body>'));
      for (const name of ['book.js', 'book.css', 'live.js', 'live.css', 'chapter.js'])
        yield [key + '/' + name, await readFile(join(shared, 'birthday-book', name))];
    } else if (key === 'boyfriend-board-exam' || key === 'girlfriend-board-exam') {
      for (const name of ['quiz.js', 'quiz.css'])
        yield [key + '/' + name, await readFile(join(shared, 'board-exam', name))];
      yield [key + '/questions.js', await readFile(join(shared, key, 'questions.js'))];
      yield [key + '/index.html', html
        .replace('</head>', '<link rel="stylesheet" href="quiz.css"></head>')
        .replace('<script src="editor.js"></script>',
          '<script type="module" src="quiz.js"></script><script type="module" src="editor.js"></script>')];
    } else if (files.has('story-config.js')) {
      yield [key + '/keepsake-fields.js', await readFile(join(shared, 'keepsake-fields.js'))];
      yield [key + '/story-fields.js', await readFile(join(shared, 'story-fields.js'))];
      yield [key + '/index.html', html.replace('<script src="editor.js"></script>',
        '<script type="module" src="story-fields.js"></script><script type="module" src="editor.js"></script>')];
    } else yield [key + '/index.html', html];
    for (const name of ['editor.css', 'editor.js']) yield [key + '/' + name, await readFile(join(shared, name))];
    yield [key + '/form.css', await readFile(join(source, '..', 'Our evening', 'editor/editor.css'))];
    for (const name of ['dm-sans.woff2', 'dm-serif.woff2', 'caveat.woff2', 'dm-serif-OFL.txt', 'dm-sans-OFL.txt', 'caveat-OFL.txt'])
      yield [key + '/fonts/' + name, miles.files.get('assets/fonts/' + name)];
    for (const [name, data] of files) {
      if (!['_headers', 'index.html', 'access.css', 'recipient-entry.js', 'runtime-config.js', 'gift-loader.js'].includes(name))
        yield [key + '/' + name, data];
    }
  }
  for (const name of ['index.html', 'editor.css', 'editor.js'])
    yield ['miles-apart/' + name, await readFile(join(miles.source, 'editor', name))];
  for (const [name, content] of miles.files) {
    if (name.startsWith('assets/') || ['scene.html', 'style.css', 'sample.js', 'music.js', 'art.js', 'story.js'].includes(name))
      yield ['miles-apart/' + name, content];
  }
  const { source, files } = await readProductFiles('our-evening');
  yield ['miles-apart/form.css', await readFile(join(source, 'editor/editor.css'))];
  const scene = files.get('scene.html').toString();
  const symbols = scene.match(/<svg [^>]+class="symbols">[\s\S]+?<\/defs>\s*<\/svg>/)?.[0];
  if (!symbols) throw new Error('Missing Our evening icons');
  const editor = await readFile(join(source, 'editor/editor.template.html'), 'utf8');
  yield ['our-evening/index.html', editor.replace('<!-- SYMBOLS -->', () => symbols)
    .replace('<!-- SCENE -->', () => scene.slice(scene.indexOf('<body'), scene.indexOf('</body>')).replace(/^<body[^>]*>/, ''))];
  for (const name of ['editor.css', 'editor.js']) yield ['our-evening/' + name, await readFile(join(source, 'editor', name))];
  for (const [name, content] of files) {
    if (name.startsWith('assets/') || ['style.css', 'scene.html', 'lake.js', 'script.js', 'sample.js'].includes(name))
      yield ['our-evening/' + name, content];
  }
}

export function storeDemos() {
  return {
    name: 'store-demos',
    async configureServer(server) {
      const root = await mkdtemp(join(tmpdir(), 'fl-store-demos-'));
      server.httpServer?.once('close', () => void rm(root, { recursive: true, force: true }));
      const editors = join(root, 'editors');
      for await (const [path, source] of eveningEditorFiles()) {
        const file = join(editors, path);
        await mkdir(dirname(file), { recursive: true });
        await writeFile(file, source);
      }
      server.middlewares.use('/gift-editors', serveStatic(editors, {
        setHeaders(response) {
          for (const [name, value] of Object.entries(editorHeaders)) response.setHeader(name, value);
        },
      }));
      for await (const [path, source] of storeDemoFiles()) {
        const file = join(root, 'demos', path);
        await mkdir(dirname(file), { recursive: true });
        await writeFile(file, source);
      }
      server.middlewares.use('/gift-previews', serveStatic(join(root, 'demos'), {
        setHeaders(response) {
          for (const [name, value] of Object.entries(demoHeaders)) response.setHeader(name, value);
        },
      }));
    },
    async generateBundle() {
      if (this.environment.config.build.ssr) return;
      for await (const [path, source] of eveningEditorFiles()) {
        this.emitFile({ type: 'asset', fileName: 'gift-editors/' + path, source });
      }
      for await (const [path, source] of storeDemoFiles()) {
        this.emitFile({ type: 'asset', fileName: 'gift-previews/' + path, source });
      }
    },
  };
}
