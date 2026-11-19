import { readFile } from 'node:fs/promises';

export async function musicWithLargeTag(size = 4 * 1024 * 1024 + 1) {
  const sample = await readFile(new URL('../../../Digital-Artifacts/dynamic-hydratiion-ARTIFACTS/Melody Secret/asset/music2.mp3', import.meta.url));
  const oldTagSize = sample.subarray(0, 3).toString() === 'ID3'
    ? sample.subarray(6, 10).reduce((total, byte) => (total << 7) + byte, 0) + 10
    : 0;
  const frames = sample.subarray(oldTagSize);
  const padding = size - frames.length - 10;
  const file = Buffer.alloc(size);
  file.write('ID3');
  file[3] = 3;
  for (let index = 0; index < 4; index++) file[9 - index] = (padding >> (7 * index)) & 127;
  frames.copy(file, 10 + padding);
  return file;
}
