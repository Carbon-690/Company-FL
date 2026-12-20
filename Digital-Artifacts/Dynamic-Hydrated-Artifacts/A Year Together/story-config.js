const months = 'January February March April May June July August September October November December'.split(' ');
const icons = ['star', 'heart', 'gem', 'flower', 'glint', 'hug'];

function requireValue(condition) {
  if (!condition) throw new Error('Invalid year gift');
}

function text(value, max, fallback) {
  if (fallback !== undefined && value === undefined) return fallback;
  requireValue(typeof value === 'string' && [...value].length <= max);
  if (fallback !== undefined && !value.trim()) return fallback;
  requireValue(value.trim());
  return value;
}

function list(values, count, max) {
  requireValue(Array.isArray(values) && values.length === count);
  return values.map(value => text(value, max));
}

function number(value, min, max) {
  requireValue(typeof value === 'string' && /^(0|[1-9]\d*)$/.test(value) &&
    value.length <= String(max).length && Number(value) >= min && Number(value) <= max);
  return Number(value);
}

// Only the preview may fill blanks from examples before calling this adapter.
// Private gifts never inherit any personal sample values or media.
export function storyConfig(p, resolveMedia, sample) {
  const year = number(p.year, 1000, 9998);
  const days = number(p.days, 0, new Date(year, 1, 29).getMonth() === 1 ? 366 : 365);
  const values = list(p.stat_values, 6, 8);
  const labels = list(p.stat_labels, 6, 30);
  const notes = list(p.stat_notes, 6, 210);
  const titles = list(p.titles, 5, 29);
  const dates = list(p.months, 5, 9);
  requireValue(dates.every(month => months.includes(month)));
  const captions = list(p.captions, 5, 150);
  requireValue(Array.isArray(p.photos) && [5, 6].includes(p.photos.length));
  requireValue(p.music === undefined || (Array.isArray(p.music) && p.music.length <= 1));
  const photos = p.photos.map(item => resolveMedia(item));
  requireValue(photos.every(url => typeof url === 'string' && url));
  const audio = p.music?.length ? resolveMedia(p.music[0]) : '';
  requireValue(typeof audio === 'string' && (!p.music?.length || audio));
  return {
    to: text(p.recipient, 24),
    from: text(p.sender, 24),
    year,
    days,
    intro: text(p.intro, 180),
    dayNote: text(p.day_note, 145),
    stats: values.map((value, i) => [
      value, labels[i], notes[i],
      // A custom count may have nothing to do with the sample phone or camera.
      labels[i] === sample.stats[i][1] ? sample.stats[i][3] : icons[i],
    ]),
    photos,
    memories: titles.map((title, i) => [title, dates[i], captions[i]]),
    track: text(p.track, 36),
    artist: text(p.artist, 55, ''),
    plays: number(p.plays, 0, 999999),
    audio,
    promises: list(p.promises, 4, 88),
    letter: text(p.message, 2400),
    closing: text(p.closing, 30, 'With love,'),
    postscript: photos.length === 6 ? text(p.postscript, 29, '') : '',
    reply: '',
    theme: 0,
  };
}
