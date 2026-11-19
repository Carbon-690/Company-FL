export const coverMaxEdge = 960;
export const coverThumbnailEdge = 480;

type WebpHeader = { width: number; height: number; simple: boolean };

/** Read the dimensions and declared length from the first 30 bytes of a WebP. */
export function readWebpHeader(bytes: Uint8Array, fileSize: number): WebpHeader | null {
  if (bytes.length < 25) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const is = (offset: number, value: string) => [...value].every((char, index) => bytes[offset + index] === char.charCodeAt(0));
  if (!is(0, 'RIFF') || !is(8, 'WEBP') || view.getUint32(4, true) + 8 !== fileSize) return null;

  const chunkSize = view.getUint32(16, true);
  const chunkEnd = 20 + chunkSize + (chunkSize % 2);
  if (chunkEnd > fileSize) return null;

  if (is(12, 'VP8L') && chunkSize > 5 && bytes[20] === 0x2f) {
    const dimensions = view.getUint32(21, true);
    return { width: (dimensions & 0x3fff) + 1, height: ((dimensions >>> 14) & 0x3fff) + 1, simple: chunkEnd === fileSize };
  }
  if (bytes.length < 30) return null;
  if (is(12, 'VP8 ') && chunkSize > 10 && bytes[23] === 0x9d && bytes[24] === 1 && bytes[25] === 0x2a) {
    const width = view.getUint16(26, true) & 0x3fff;
    const height = view.getUint16(28, true) & 0x3fff;
    return width && height ? { width, height, simple: chunkEnd === fileSize } : null;
  }
  if (is(12, 'VP8X') && chunkSize === 10 && chunkEnd < fileSize) {
    const uint24 = (offset: number) => bytes[offset] + bytes[offset + 1] * 256 + bytes[offset + 2] * 65536;
    return { width: uint24(24) + 1, height: uint24(27) + 1, simple: false };
  }
  return null;
}
