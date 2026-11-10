// Schema-2 adapter. Personal content arrives only through the private loader.
export function adaptPromisesGift(payload, mediaUrl) {
  const text = (value, max) => {
    if (typeof value !== 'string' || !value.trim() || value.length > max) throw new Error('Invalid gift');
    return value;
  };
  if (!payload || !Array.isArray(payload.photos) || payload.photos.length !== 5 ||
      !Array.isArray(payload.promises) || payload.promises.length !== 5 ||
      new Set(payload.photos.map(photo => photo?.id)).size !== 5) throw new Error('Invalid gift');
  const name = text(payload.recipient, 120);
  const promises = payload.promises.map((promise, index) => ({
    heading: `Promise #${index + 1}`, text: text(promise, 1000), image: mediaUrl(payload.photos[index]),
  }));
  return { name, promises };
}
