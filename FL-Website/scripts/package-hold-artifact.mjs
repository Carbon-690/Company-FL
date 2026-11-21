import { readdir, readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Public template files only: no customer data, environment files or credentials.
const source=resolve(process.argv[2]||fileURLToPath(new URL('../../Digital-Artifacts/Dynamic-Hydrated-Artifacts/Hold Me close/',import.meta.url)));
const output=resolve(process.argv[3]||'/tmp/fl-hold-me-close-pages');
const entrypoints=['index.html','style.css','runtime-config.js','gift-loader.js','editMe.js','script.js'];
const assets=(await readdir(join(source,'assets'))).filter(name=>/^[A-Za-z0-9_.-]+\.(?:gif|jpe?g|png|webp|mp3|m4a|woff2)$/i.test(name)).sort().map(name=>`assets/${name}`);
const files=[...entrypoints,...assets],manifest={};
for(const file of files) {
  const bytes=await readFile(join(source,file));
  for(const prefix of ['','v2/']) {
    const target=join(output,prefix,file);await mkdir(resolve(target,'..'),{recursive:true});await writeFile(target,bytes);
    manifest[`${prefix}${file}`]=createHash('sha256').update(bytes).digest('hex');
  }
}
await writeFile(join(output,'_headers'),await readFile(join(source,'_headers')));
manifest._headers=createHash('sha256').update(await readFile(join(source,'_headers'))).digest('hex');
const sorted=Object.fromEntries(Object.entries(manifest).sort(([a],[b])=>a.localeCompare(b)));
const identity=createHash('sha256').update(JSON.stringify(sorted)).digest('hex');
await writeFile(`${output}.manifest.json`,JSON.stringify({template_key:'hold-me-close',template_version:2,release_identity:identity,files:sorted},null,2)+'\n');
console.log(JSON.stringify({output,files:Object.keys(sorted).length,release_identity:identity,manifest:`${output}.manifest.json`}));
