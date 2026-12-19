// The optional local review file can be opened after the preview server stops.
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export async function offlineCopy(directory, files, bundle) {
  const types = { woff2: 'font/woff2', webp: 'image/webp', svg: 'image/svg+xml' };
  const sheets = {};
  const licenses = [];
  let html = await readFile(join(directory, 'index.html'), 'utf8');
  let css = bundle.find(file => file.fileName.endsWith('.css')).source;
  let js = bundle.find(file => file.isEntry).code;
  for (const file of files) {
    const bytes = await readFile(join(directory, file));
    const ext = file.split('.').at(-1);
    if (ext === 'txt') {
      licenses.push(bytes.toString());
      continue;
    }
    const url = 'data:' + types[ext] + ';base64,' + bytes.toString('base64');
    if (ext === 'webp') sheets['/' + file] = url;
    else {
      css = css.replaceAll('/' + file, url);
      html = html.replaceAll('/' + file, url);
    }
  }
  // The shared Sketch component chooses a sprite sheet at render time.
  const path = /\x60\/assets\/custom\/sketchbook-\$\{\w+\}\.webp\x60/g;
  if (!path.test(js)) throw new Error('The sketchbook paths have changed. Check the standalone preview.');
  js = js.replace(path, 'sheets[$&]');
  html = html.replace(/<link rel="stylesheet"[^>]+>/, () => '<style>' + css + '</style>')
    .replace(/<script type="module"[^>]+><\/script>/, () =>
      '<script type="module">const sheets=' + JSON.stringify(sheets) + ';\n' + js.replace(/<\/script/gi, '<\\/script') + '</script>');
  await writeFile(join(directory, 'Forever-Link-Chat.html'), html + '\n<!--\n' + licenses.join('\n') + '\n-->\n');
}
