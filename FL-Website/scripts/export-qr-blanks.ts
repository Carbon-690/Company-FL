import { storyArtwork } from '../supabase/functions/foreverlink-api/gift-qr/story-artwork.ts';
// Export only the empty cards. No gift URLs or customer data enter this script.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { blankQrPng, type GiftQrTemplate } from '../supabase/functions/foreverlink-api/gift-qr/render.ts';
import { eveningArtworkUrl, milesArtworkUrl } from '../supabase/functions/foreverlink-api/gift-qr/evening-artwork.ts';

const directory = new URL('../public/assets/qr-blanks/', import.meta.url);
const localArtwork: typeof fetch = async url => {
  const story = Object.values(storyArtwork).find(art => art.url === url);
  if (!story && url !== eveningArtworkUrl && url !== milesArtworkUrl) throw new Error('Unknown artwork');
  const file = new URL('../../Digital-Artifacts/Dynamic-Hydrated-Artifacts/' + (story?.folder ?? (url === milesArtworkUrl ? 'Miles Apart' : 'Our evening')) + new URL(story?.url ?? String(url)).pathname, import.meta.url);
  return new Response(await readFile(file));
};

await mkdir(directory, { recursive: true });
for (const id of ['clock', 'wishes', 'book', 'airmail', 'picnic', 'year', 'girlfriend', 'boyfriend', 'sundays', 'letters', 'rose', 'sorryher', 'sorryhim', 'miles', 'evening', 'cosmic', 'vinyl', 'valentine'] satisfies GiftQrTemplate[]) {
  const png = await blankQrPng(id, localArtwork);
  await writeFile(new URL(id + '.png', directory), Buffer.from(png, 'base64'));
}
