// Run with Node and ImageMagick after replacing the four-panel homepage sheet.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const story = fileURLToPath(new URL('../public/assets/story/', import.meta.url));
const original = story + 'gift-steps.webp';
const size = 627;
const stride = size * 2 * 3;
if (execFileSync('magick', ['identify', '-format', '%wx%h', original], { encoding: 'utf8' }) !== '1254x1254') {
  throw new Error('Check the portrait crops and responsive sizes for the new sheet dimensions.');
}

const pixels = execFileSync('magick', [original, '-depth', '8', 'rgb:-'], { maxBuffer: stride * size * 2 });
const sheet = Buffer.alloc(size * size * 3, 255);
for (let y = 0; y < size; y++) {
  for (let x = 0; x < size; x++) {
    // Keep the two diagonal portraits plus a small margin for sampling at the edges.
    if ((x >= 317 && y < 310) || (y >= 317 && x < 310)) continue;
    // Match Chromium's half-resolution mip level by truncating each 2x2 channel mean.
    for (let channel = 0; channel < 3; channel++) {
      const i = 2 * y * stride + 6 * x + channel;
      const sum = pixels[i] + pixels[i + 3] + pixels[i + stride] + pixels[i + stride + 3];
      sheet[(y * size + x) * 3 + channel] = Math.floor(sum / 4);
    }
  }
}
execFileSync('magick', [
  '-size', '627x627', '-depth', '8', 'rgb:-', '-define', 'webp:lossless=true',
  '-quality', '100', '-define', 'webp:method=6', story + 'gift-steps-store-627.webp',
], { input: sheet });
