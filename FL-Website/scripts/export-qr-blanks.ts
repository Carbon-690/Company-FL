// Export only the empty cards. No gift URLs or customer data enter this script.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { blankQrPng, type GiftQrTemplate } from '../supabase/functions/foreverlink-api/gift-qr/render.ts';
import { eveningArtworkUrl } from '../supabase/functions/foreverlink-api/gift-qr/evening-artwork.ts';

const directory = new URL('../public/assets/qr-blanks/', import.meta.url);
const localArtwork: typeof fetch = async url => {
  if (url !== eveningArtworkUrl) throw new Error('Unknown artwork');
  const file = new URL('../../Digital-Artifacts/Dynamic-Hydrated-Artifacts/Our evening' + new URL(url).pathname, import.meta.url);
  return new Response(await readFile(file));
};

await mkdir(directory, { recursive: true });
for (const id of ['evening', 'cosmic', 'vinyl', 'valentine'] satisfies GiftQrTemplate[]) {
  const png = await blankQrPng(id, localArtwork);
  await writeFile(new URL(id + '.png', directory), Buffer.from(png, 'base64'));
}
