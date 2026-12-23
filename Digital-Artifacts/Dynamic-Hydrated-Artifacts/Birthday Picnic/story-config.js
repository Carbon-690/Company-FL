// Shared by the buyer preview and authorised recipient. Empty options skip
// their scenes or controls, so no sample captions, voice or plans can leak in.
function text(value, limit, optional = false) {
  if (optional && value === undefined) return '';
  if (typeof value !== 'string' || [...value].length > limit || (!optional && !value.trim()))
    throw new Error('Invalid Birthday Picnic text');
  return value.trim();
}

export function storyConfig(p, resolveMedia) {
  const to = text(p.recipient, 24);
  const from = text(p.sender, 24);
  // Incomplete drafts and previously issued gifts can have no age.
  const age = text(p.age, 3, true);
  if (age && !/^[1-9][0-9]{0,2}$/.test(age)) throw new Error('Invalid birthday age');
  const { photos = [], captions = [], voice = [] } = p;
  if (!Array.isArray(photos) || photos.length > 8 ||
      !Array.isArray(captions) || photos.length !== captions.length ||
      !Array.isArray(voice) || voice.length > 1) throw new Error('Invalid Birthday Picnic media');
  const { pose_photos: poses = ['0','0','0','0'] } = p;
  if (!Array.isArray(poses) || poses.length !== 4 ||
      !poses.every(n => typeof n === 'string' && (n === '' || /^art:[0-3]$/.test(n) || (/^[0-8]$/.test(n) && Number(n) <= photos.length))))
    throw new Error('Invalid camera photos');
  const ticketTitle = text(p.ticket_title, 35, true);
  const ticketNote = text(p.ticket_note, 110, true);
  if (ticketNote && !ticketTitle) throw new Error('Missing ticket title');
  return {
    to, from, age, poses,
    memories: photos.map((photo, i) => ({
      src: resolveMedia(photo), alt: 'Birthday photo ' + (i + 1), note: text(captions[i], 110, true),
    })),
    greeting: '',
    letter: text(p.message, 3000),
    sign: text(p.sign, 80, true),
    ps: text(p.ps, 270, true),
    caption: text(p.caption, 52, true),
    ticketTitle, ticketNote, ticketArt: 'flowers',
    voice: voice.length ? resolveMedia(voice[0]) : '',
  };
}
