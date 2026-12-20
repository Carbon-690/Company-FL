import QRCode from './qr-code.js';

import type { storyArtwork } from './story-artwork.ts';

export type GiftQrTemplate = 'cosmic' | 'vinyl' | 'valentine' | 'evening' | 'miles' | keyof typeof storyArtwork;

type Colour = readonly [red: number, green: number, blue: number];
type Rectangle = readonly [x: number, y: number, width: number, height: number];
type CornerRadii = readonly [topLeft: number, topRight: number, bottomRight: number, bottomLeft: number];
type Template = {
  filename: string;
  center: readonly [x: number, y: number];
  symbolSize: number;
  ink: Colour;
  paper: Colour;
  heart?: Rectangle;
};

export const dimension = 1254;
const samplesPerAxis = 4;
const samplesPerPixel = samplesPerAxis ** 2;
const gold: Colour = [255, 229, 201];
export const templates: Record<GiftQrTemplate, Template> = {
  clock: {
    filename: 'missing-you-oclock-qr.png',
    center: [627, 601],
    symbolSize: 448,
    ink: [72, 43, 37],
    paper: [253, 245, 224],
  },
  wishes: {
    filename: 'make-some-wishes-qr.png',
    center: [627, 627],
    symbolSize: 448,
    ink: [73, 28, 41],
    paper: [254, 246, 236],
  },
  book: {
    filename: 'birthday-book-qr.png',
    center: [626, 585],
    symbolSize: 448,
    ink: [67, 36, 27],
    paper: [253, 243, 224],
  },
  airmail: {
    filename: 'birthday-airmail-qr.png',
    center: [622, 674],
    symbolSize: 448,
    ink: [66, 33, 61],
    paper: [253, 241, 227],
  },
  picnic: {
    filename: 'birthday-picnic-qr.png',
    center: [623, 606],
    symbolSize: 448,
    ink: [25, 43, 73],
    paper: [253, 246, 228],
  },
  year: {
    filename: 'a-year-together-qr.png',
    center: [627, 734],
    symbolSize: 448,
    ink: [73, 37, 63],
    paper: [252, 241, 231],
  },
  girlfriend: {
    filename: 'girlfriend-board-exam-qr.png',
    center: [625, 666],
    symbolSize: 448,
    ink: [67, 35, 48],
    paper: [253, 250, 246],
  },
  boyfriend: {
    filename: 'boyfriend-board-exam-qr.png',
    center: [627, 650],
    symbolSize: 448,
    ink: [35, 51, 82],
    paper: [253, 253, 253],
  },
  sundays: {
    filename: 'all-our-sundays-qr.png',
    center: [627, 627],
    symbolSize: 448,
    ink: [7, 54, 45],
    paper: [252, 244, 231],
  },
  letters: {
    filename: 'for-those-days-qr.png',
    center: [627, 627],
    symbolSize: 448,
    ink: [21, 53, 81],
    paper: [252, 231, 202],
  },
  rose: {
    filename: 'the-rose-i-kept-qr.png',
    center: [627, 627],
    symbolSize: 448,
    ink: [73, 23, 40],
    paper: [252, 245, 234],
  },
  sorryher: {
    filename: 'im-sorry-for-her-qr.png',
    center: [627, 627],
    symbolSize: 448,
    ink: [80, 40, 53],
    paper: [253, 245, 235],
  },
  sorryhim: {
    filename: 'im-sorry-for-him-qr.png',
    center: [623, 562],
    symbolSize: 448,
    ink: [82, 35, 51],
    paper: [253, 239, 212],
  },
  miles: {
    filename: 'miles-apart-qr.png',
    center: [624, 564],
    symbolSize: 448,
    ink: [55, 26, 50],
    paper: [253, 228, 202],
  },
  evening: {
    filename: 'our-evening-qr.png',
    center: [627, 627],
    symbolSize: 448,
    ink: [54, 32, 51],
    paper: [253, 236, 207],
  },
  cosmic: {
    filename: 'cosmic-moonlit-glow-qr.png',
    center: [635, 590],
    symbolSize: 430,
    ink: gold,
    paper: [12, 18, 27],
  },
  vinyl: {
    filename: 'maroon-vinyl-qr.png',
    center: [627, 690],
    symbolSize: 460,
    ink: gold,
    paper: [67, 13, 14],
    heart: [575, 652, 107, 97],
  },
  valentine: {
    filename: 'me-and-my-love-valentine-qr.png',
    center: [626, 568],
    symbolSize: 536,
    ink: [88, 1, 4],
    paper: [252, 196, 188],
    heart: [570, 526, 117, 105],
  },
};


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

type Pixels = Uint8Array | Uint8ClampedArray;

function composite(pixels: Pixels, channels: number, template: Template, mask: Uint8Array) {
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
      const start = ((top + y) * dimension + left + x) * channels;
      for (let c = 0; c < 3; c++) {
        pixels[start + c] = Math.round(
          (pixels[start + c] * backgroundSamples + ink[c] * inkSamples + paper[c] * paperSamples) / samplesPerPixel,
        );
      }
    }
  }
}

// Email uses RGB, browser ImageData uses RGBA. Leave the alpha channel untouched.
export function drawGiftQr(pixels: Pixels, templateId: GiftQrTemplate, giftUrl: string) {
  const template = templates[templateId];
  const channels = pixels.length / (dimension * dimension);
  if (channels !== 3 && channels !== 4) throw new Error('Unexpected QR artwork size.');
  composite(pixels, channels, template, qrMask(giftUrl, template.symbolSize));
}
