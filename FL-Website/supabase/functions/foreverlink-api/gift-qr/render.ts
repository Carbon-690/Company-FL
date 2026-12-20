import { Buffer } from 'node:buffer';
import { brotliDecompressSync, deflateSync } from 'node:zlib';
import { cosmic, valentine, vinyl } from './artwork.js';
import { storyArtwork } from './story-artwork.ts';
import { readBlank } from './evening-artwork.ts';
import { eveningArtwork, milesArtwork } from './evening-artwork.ts';
import { dimension, drawGiftQr, templates, type GiftQrTemplate } from './draw.ts';
export type { GiftQrTemplate } from './draw.ts';

const stride = dimension * 3;
const artwork = { cosmic, vinyl, valentine };

function paeth(left: number, above: number, upperLeft: number) {
  const dl = Math.abs(above - upperLeft);
  const da = Math.abs(left - upperLeft);
  const du = Math.abs(left + above - 2 * upperLeft);
  return dl <= da && dl <= du ? left : da <= du ? above : upperLeft;
}

function artworkPixels(artwork: string | Uint8Array) {
  const pixels = brotliDecompressSync(typeof artwork === 'string' ? Buffer.from(artwork, 'base64') : artwork);
  for (let y = 0; y < dimension; y++) {
    const start = y * stride;
    for (let x = 0; x < stride; x++) {
      const i = start + x;
      const left = x >= 3 ? pixels[i - 3] : 0;
      const above = y ? pixels[i - stride] : 0;
      const upperLeft = y && x >= 3 ? pixels[i - stride - 3] : 0;
      pixels[i] += paeth(left, above, upperLeft);
    }
  }
  return pixels;
}

const crcTable = Uint32Array.from({ length: 256 }, (_, byte) => {
  let crc = byte;
  for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  return crc;
});

function pngChunk(type: string, data: Uint8Array) {
  const chunk = Buffer.allocUnsafe(data.length + 12);
  chunk.writeUInt32BE(data.length, 0);
  chunk.write(type, 4, 'ascii');
  chunk.set(data, 8);
  let crc = 0xffffffff;
  for (let i = 4; i < chunk.length - 4; i++) crc = (crc >>> 8) ^ crcTable[(crc ^ chunk[i]) & 255];
  chunk.writeUInt32BE((crc ^ 0xffffffff) >>> 0, chunk.length - 4);
  return chunk;
}

function pngAttachment(pixels: Uint8Array) {
  const scanlines = Buffer.allocUnsafe(dimension * (stride + 1));
  for (let y = 0; y < dimension; y++) {
    const input = y * stride;
    const output = y * (stride + 1);
    scanlines[output] = 4; // PNG Paeth filter.
    for (let x = 0; x < stride; x++) {
      const i = input + x;
      const left = x >= 3 ? pixels[i - 3] : 0;
      const above = y ? pixels[i - stride] : 0;
      const upperLeft = y && x >= 3 ? pixels[i - stride - 3] : 0;
      scanlines[output + 1 + x] = pixels[i] - paeth(left, above, upperLeft);
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(dimension, 0);
  header.writeUInt32BE(dimension, 4);
  header[8] = 8;
  header[9] = 2; // RGB.
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(scanlines, { level: 3 })),
    pngChunk('IEND', new Uint8Array(0)),
  ]).toString('base64');
}

const isStoryCard = (id: GiftQrTemplate): id is keyof typeof storyArtwork => Object.hasOwn(storyArtwork, id);

async function blankPixels(id: GiftQrTemplate, fetcher: typeof fetch) {
  if (isStoryCard(id)) {
    const { url, size, hash } = storyArtwork[id];
    return artworkPixels(await readBlank(fetcher, url, size, hash));
  }
  return artworkPixels(id === 'miles' ? await milesArtwork(fetcher) : id === 'evening' ? await eveningArtwork(fetcher) : artwork[id]);
}

// Only for exporting the public, unpersonalised artwork for the browser.
export async function blankQrPng(id: GiftQrTemplate, fetcher: typeof fetch) {
  return pngAttachment(await blankPixels(id, fetcher));
}

export async function renderGiftQr(templateId: GiftQrTemplate, giftUrl: string, fetcher: typeof fetch = fetch) {
  const pixels = await blankPixels(templateId, fetcher);
  drawGiftQr(pixels, templateId, giftUrl);
  return { filename: templates[templateId].filename, content: pngAttachment(pixels) };
}
