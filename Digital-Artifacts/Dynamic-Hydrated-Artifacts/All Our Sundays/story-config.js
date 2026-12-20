function requireValue(ok) {
  if (!ok) throw new Error('Invalid album');
}

function text(value, max, fallback) {
  if (value === undefined && fallback !== undefined) return fallback;
  requireValue(typeof value === 'string' && [...value].length <= max);
  if (!value.trim() && fallback !== undefined) return fallback;
  requireValue(value.trim());
  return value;
}

function lines(values, count, max) {
  requireValue(Array.isArray(values) && values.length === count);
  return values.map(value => text(value, max, ''));
}

// Preserve upload order, including blank captions. The chapter names, cover
// lettering, page timing and sound cues belong to the original book.
export function storyConfig(data, resolveMedia, sample) {
  requireValue(Array.isArray(data.photos) && data.photos.length >= 1 && data.photos.length <= 12);
  requireValue(data.music === undefined || (Array.isArray(data.music) && data.music.length <= 1));
  const audio = data.music?.length ? resolveMedia(data.music[0]) : '';
  requireValue(typeof audio === 'string' && (!data.music?.length || audio));
  const count = data.photos.length;
  const captions = lines(data.captions, count, 55);
  const dates = lines(data.dates, 4, 32);
  const photos = data.photos.map((item, i) => {
    const url = resolveMedia(item);
    requireValue(typeof url === 'string' && url);
    return [url, captions[i], 'Album photo ' + (i + 1)];
  });
  let start = 0;
  const chapters = sample.chapters.slice(0, count).map(({ name }, i) => {
    const size = Math.floor(count / 4) + (i < count % 4 ? 1 : 0);
    const chapter = { name, date: dates[i], photos: photos.slice(start, start + size) };
    start += size;
    return chapter;
  });
  return {
    recipient: text(data.recipient, 24),
    sender: text(data.sender, 24),
    title: sample.title,
    coverPhoto: 1,
    loosePrints: [Math.min(count, 2), count],
    dedication: text(data.message, 130),
    chapters,
    signoff: text(data.sign, 25, 'Love,'),
    ending: text(data.ending, 50),
    invite: {
      title: text(data.invite_title, 24),
      when: text(data.invite_when, 34, ''),
      where: text(data.invite_where, 38, ''),
      note: text(data.invite_note, 42, ''),
      photo: 1,
    },
    sound: true,
    playSeconds: 6,
    audio,
  };
}
