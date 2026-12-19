import { previewAssets, digest } from './gift-link-preview.mjs';
import { readdir, readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// Public template files only: no customer data, environment files or credentials.
const source=resolve(process.argv[2]||fileURLToPath(new URL('../../Digital-Artifacts/Dynamic-Hydrated-Artifacts/Hold Me close/',import.meta.url)));
const output=resolve(process.argv[3]||'/tmp/fl-hold-me-close-pages');
const entrypoints=['index.html','style.css','runtime-config.js','gift-loader.js','editMe.js','script.js'];
const assets=(await readdir(join(source,'assets'))).filter(name=>/^[A-Za-z0-9_.-]+\.(?:gif|jpe?g|png|webp|mp3|m4a|woff2)$/i.test(name)).sort().map(name=>`assets/${name}`);
const files=[...entrypoints,...assets],manifest={};
const headers=await readFile(join(source,'_headers'));
const preview=await previewAssets('hold-me-close',headers,[await readFile(join(source,'index.html'))]);
await mkdir(dirname(output), {recursive:true});
await mkdir(output);
for(const file of files) {
  const bytes=await readFile(join(source,file));
  for(const prefix of ['','v2/']) {
    const target=join(output,prefix,file);await mkdir(resolve(target,'..'),{recursive:true});await writeFile(target,bytes);
    manifest[`${prefix}${file}`]=digest(bytes);
  }
}
const preview_files={};
for (const [path,bytes] of Object.entries(preview)) {
  await writeFile(join(output,path),bytes,{flag:'wx'});
  preview_files[path]=digest(bytes);
}
await writeFile(join(output,'_headers'),headers);
manifest._headers=digest(headers);
const sorted=Object.fromEntries(Object.entries(manifest).sort(([a],[b])=>a.localeCompare(b)));
const identity=digest(JSON.stringify(sorted));
await writeFile(`${output}.manifest.json`,JSON.stringify({preview_files,template_key:'hold-me-close',template_version:2,release_identity:identity,files:sorted},null,2)+'\n');
console.log(JSON.stringify({output,files:Object.keys(sorted).length+Object.keys(preview_files).length,release_identity:identity,manifest:`${output}.manifest.json`}));
