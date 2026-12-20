// A completed preview and a private gift use the same memory and petal order.
function text(value, max, optional = false) {
  if (optional && value === undefined) return '';
  if (typeof value !== 'string' || [...value].length > max || (!optional && !value.trim()))
    throw new Error('Invalid anniversary text');
  return value.trim();
}

export function storyConfig(p, resolveMedia) {
  const { photos, titles, captions, reasons } = p;
  if (!Array.isArray(photos) || photos.length < 1 || photos.length > 4 ||
      !Array.isArray(titles) || titles.length !== photos.length ||
      !Array.isArray(captions) || captions.length !== photos.length ||
      !Array.isArray(reasons) || reasons.length !== 5)
    throw new Error('Invalid memories or petals');
  return {
    to: text(p.recipient, 24),
    from: text(p.sender, 24),
    date: text(p.date, 35, true),
    opening: text(p.opening, 52),
    beginning: text(p.beginning, 560),
    memories: photos.map((photo, i) => {
      const picture = resolveMedia(photo);
      if (typeof picture !== 'string' || !picture) throw new Error('Missing anniversary photo');
      const title = text(titles[i], 35);
      return { picture, title, alt: 'Memory ' + (i + 1) + ' · ' + title, note: text(captions[i], 250) };
    }),
    reasons: reasons.map(note => text(note, 195)),
    letter: text(p.message, 3000),
    closing: text(p.closing, 75),
    invitation: text(p.invitation, 320),
    inscription: text(p.inscription, 52),
  };
}
