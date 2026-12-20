// Shared by the buyer preview and authorised recipient. Only explicit inputs
// reach the private scene. In particular no sample album or plans are merged.
function text(value, limit, optional = false) {
  if (optional && value === undefined) return '';
  if (typeof value !== 'string' || [...value].length > limit || (!optional && !value.trim()))
    throw new Error('Invalid Birthday Airmail text');
  return value.trim();
}

function list(values, min, max, limit) {
  if (!Array.isArray(values) || values.length < min || values.length > max)
    throw new Error('Invalid Birthday Airmail list');
  return values.map(value => text(value, limit));
}

export function storyConfig(p, resolveMedia) {
  const to = text(p.recipient, 25);
  const from = text(p.sender, 25);
  const age = text(p.age, 3);
  if (!/^[1-9][0-9]{0,2}$/.test(age)) throw new Error('Invalid birthday age');
  if (!Array.isArray(p.photos) || p.photos.length < 1 || p.photos.length > 8)
    throw new Error('Invalid Birthday Airmail album');
  const captions = list(p.captions, p.photos.length, p.photos.length, 62);
  const titles = list(p.plan_titles, 3, 3, 32);
  const details = list(p.plan_details, 3, 3, 71);
  return {
    to, from, age,
    reasons: list(p.notes, 1, 5, 108),
    memories: p.photos.map((photo, i) => ({
      src: resolveMedia(photo), alt: 'Birthday photo ' + (i + 1), text: captions[i],
    })),
    letter: text(p.message, 3000).split(/\n\s*\n/),
    sign: text(p.sign, 100, true) || 'Happy birthday!',
    plans: titles.map((title, i) => ({ title, detail: details[i] })),
    goodbye: text(p.goodbye, 68, true) || 'Happy birthday, ' + to + '!',
  };
}
