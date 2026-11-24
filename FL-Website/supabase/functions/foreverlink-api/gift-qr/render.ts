import { Buffer } from 'node:buffer';
import { brotliDecompressSync, deflateSync } from 'node:zlib';
import { cosmic, valentine, vinyl } from './artwork.js';
import QRCode from './qr-code.js';

export type GiftQrTemplate = 'cosmic' | 'vinyl' | 'valentine';

type Colour = readonly [red: number, green: number, blue: number];
type Rectangle = readonly [x: number, y: number, width: number, height: number];
type CornerRadii = readonly [topLeft: number, topRight: number, bottomRight: number, bottomLeft: number];
type Template = {
  filename: string;
  artwork: string;
  center: readonly [x: number, y: number];
  symbolSize: number;
  ink: Colour;
  paper: Colour;
  heart?: Rectangle;
};

const dimension = 1254;
const stride = dimension * 3;
const samplesPerAxis = 4;
const samplesPerPixel = samplesPerAxis ** 2;
const gold: Colour = [255, 229, 201];
const templates: Record<GiftQrTemplate, Template> = {
  cosmic: {
    filename: 'cosmic-moonlit-glow-qr.png',
    artwork: cosmic,
    center: [635, 590],
    symbolSize: 430,
    ink: gold,
    paper: [12, 18, 27],
  },
  vinyl: {
    filename: 'maroon-vinyl-qr.png',
    artwork: vinyl,
    center: [627, 690],
    symbolSize: 460,
    ink: gold,
    paper: [67, 13, 14],
    heart: [575, 652, 107, 97],
  },
  valentine: {
    filename: 'me-and-my-love-valentine-qr.png',
    artwork: valentine,
    center: [626, 568],
    symbolSize: 536,
    ink: [88, 1, 4],
    paper: [252, 196, 188],
    heart: [570, 526, 117, 105],
  },
};

function paeth(left: number, above: number, upperLeft: number) {
  const dl = Math.abs(above - upperLeft);
  const da = Math.abs(left - upperLeft);
  const du = Math.abs(left + above - 2 * upperLeft);
  return dl <= da && dl <= du ? left : da <= du ? above : upperLeft;
}

function artworkPixels(artwork: string) {
  const pixels = brotliDecompressSync(Buffer.from(artwork, 'base64'));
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

function cornerInset(radius: number, distanceFromEdge: number) {
  if (distanceFromEdge >= radius) return 0;
  return radius - Math.sqrt(radius ** 2 - (radius - distanceFromEdge) ** 2);
}

// Paint whole runs of subpixels so adjacent modules share a clean edge.
function paintRoundedRect(
  mask: Uint8Array,
  maskStride: number,
  colour: 1 | 2,
  [x, y, width, height]: Rectangle,
  radii: CornerRadii,
) {
  const left = x * samplesPerAxis;
  const right = (x + width) * samplesPerAxis;
  const top = y * samplesPerAxis;
  const bottom = (y + height) * samplesPerAxis;
  const [tl, tr, br, bl] = radii.map((radius) => radius * samplesPerAxis);
  for (let row = Math.ceil(top - 0.5); row < Math.ceil(bottom - 0.5); row++) {
    const fromTop = row + 0.5 - top;
    const fromBottom = bottom - row - 0.5;
    const start = left + Math.max(cornerInset(tl, fromTop), cornerInset(bl, fromBottom));
    const end = right - Math.max(cornerInset(tr, fromTop), cornerInset(br, fromBottom));
    const offset = row * maskStride;
    mask.fill(colour, offset + Math.ceil(start - 0.5), offset + Math.ceil(end - 0.5));
  }
}

function qrMask(giftUrl: string, symbolSize: number) {
  const { modules } = QRCode.create(giftUrl, { errorCorrectionLevel: 'M' });
  const { size } = modules;
  const cell = symbolSize / size;
  if (cell < 5) throw new Error('The gift link is too long for the QR card.');

  const maskStride = symbolSize * samplesPerAxis;
  const mask = new Uint8Array(maskStride ** 2);
  const finders = [[0, 0], [0, size - 7], [size - 7, 0]];
  const isDark = (row: number, column: number) =>
    row >= 0 && row < size && column >= 0 && column < size && modules.get(row, column);

  const radius = cell * 0.23;
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      if (!isDark(row, column) || finders.some(([y, x]) =>
        row >= y && row < y + 7 && column >= x && column < x + 7)) continue;
      const above = isDark(row - 1, column);
      const right = isDark(row, column + 1);
      const below = isDark(row + 1, column);
      const left = isDark(row, column - 1);
      paintRoundedRect(mask, maskStride, 1, [column * cell, row * cell, cell, cell], [
        above || left ? 0 : radius,
        above || right ? 0 : radius,
        below || right ? 0 : radius,
        below || left ? 0 : radius,
      ]);
    }
  }

  const rings = [
    { inset: 0, side: 7, radius: 1.65, colour: 1 },
    { inset: 1, side: 5, radius: 1, colour: 2 },
    { inset: 2, side: 3, radius: 0.75, colour: 1 },
  ] as const;
  for (const [row, column] of finders) {
    for (const { inset, side, radius, colour } of rings) {
      const corner = radius * cell;
      paintRoundedRect(mask, maskStride, colour, [
        (column + inset) * cell, (row + inset) * cell, side * cell, side * cell,
      ], [corner, corner, corner, corner]);
    }
  }
  return mask;
}

function composite(pixels: Uint8Array, template: Template, mask: Uint8Array) {
  const { symbolSize, center, heart, ink, paper } = template;
  const left = center[0] - symbolSize / 2;
  const top = center[1] - symbolSize / 2;
  const maskStride = symbolSize * samplesPerAxis;
  for (let y = 0; y < symbolSize; y++) {
    for (let x = 0; x < symbolSize; x++) {
      // The original heart and its immediate surround are baked into the artwork.
      if (heart && left + x >= heart[0] && left + x < heart[0] + heart[2] &&
        top + y >= heart[1] && top + y < heart[1] + heart[3]) continue;

      let inkSamples = 0;
      let paperSamples = 0;
      for (let dy = 0; dy < samplesPerAxis; dy++) {
        const start = (y * samplesPerAxis + dy) * maskStride + x * samplesPerAxis;
        for (let dx = 0; dx < samplesPerAxis; dx++) {
          const colour = mask[start + dx];
          if (colour === 1) inkSamples++;
          if (colour === 2) paperSamples++;
        }
      }
      if (!inkSamples && !paperSamples) continue;
      const backgroundSamples = samplesPerPixel - inkSamples - paperSamples;
      const start = (top + y) * stride + (left + x) * 3;
      for (let c = 0; c < 3; c++) {
        pixels[start + c] = Math.round(
          (pixels[start + c] * backgroundSamples + ink[c] * inkSamples + paper[c] * paperSamples) / samplesPerPixel,
        );
      }
    }
  }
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

export function renderGiftQr(templateId: GiftQrTemplate, giftUrl: string): { filename: string; content: string } {
  const template = templates[templateId];
  const mask = qrMask(giftUrl, template.symbolSize);
  const pixels = artworkPixels(template.artwork);
  composite(pixels, template, mask);
  return { filename: template.filename, content: pngAttachment(pixels) };
}
