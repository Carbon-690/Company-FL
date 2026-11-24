import { readFile } from 'node:fs/promises';

// Each fixture is a short synthesized tone encoded with the corresponding codec.
export function musicTone(extension: 'aac' | 'm4a' | 'ogg' | 'opus' | 'wav') {
  return readFile(new URL(`../fixtures/music/tone.${extension}`, import.meta.url));
}

export function startsWithMp3Frame(bytes: Buffer) {
  // Require the MPEG sync word and Layer III bits. Raw AAC also starts with sync bits.
  return bytes.length >= 2 && (bytes.readUInt16BE(0) & 0xffe6) === 0xffe2;
}

export async function musicWithLargeTag(size = 4 * 1024 * 1024 + 1) {
  const sample = await readFile(new URL('../../../Digital-Artifacts/Dynamic-Hydrated-Artifacts/Melody Secret/asset/music2.mp3', import.meta.url));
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
