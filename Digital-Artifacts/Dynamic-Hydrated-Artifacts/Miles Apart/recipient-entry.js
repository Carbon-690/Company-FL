import { loadRecipientGift } from './gift-loader.js';

function mount(gift) {
  const frame = document.createElement('iframe');
  frame.title = 'Miles Apart';
  frame.referrerPolicy = 'no-referrer';
  frame.milesGift = gift;
  frame.src = 'scene.html';
  document.getElementById('gift-content').replaceChildren(frame);
  return () => {
    delete frame.milesGift;
    frame.remove();
  };
}

function hydrate(p, resolveMedia) {
  const text = (s, max) => typeof s === 'string' && s.trim() && [...s].length <= max;
  const list = (a, n, max) => Array.isArray(a) && a.length === n && a.every(s => text(s, max));
  const count = s => typeof s === 'string' && /^(0|[1-9][0-9]{0,4})$/.test(s);
  const n = p.album?.length;
  if (!text(p.recipient, 32) || !text(p.sender, 32) || !text(p.heading, 32) ||
      !count(p.days_until) || !count(p.days_together) || !text(p.final_message, 240) ||
      !text(p.message, 3000) || !Array.isArray(p.promises) || p.promises.length < 1 ||
      p.promises.length > 5 || !p.promises.every(plan => text(plan, 100)) || !Array.isArray(p.album) ||
      n < 3 || n > 5 || !list(p.captions, n, 32) || !list(p.notes, n, 140) ||
      !Array.isArray(p.photos) || p.photos.length !== p.album.filter(s => s === 'upload').length ||
      (p.music !== undefined && (!Array.isArray(p.music) || p.music.length > 1))) throw Error('Incomplete gift');
  let photo = 0;
  const memories = p.album.map((scene, i) => {
    if (!['upload', 'car', 'date', 'last', 'goodbye'].includes(scene)) throw Error('Invalid memory');
    return { scene, photo: scene === 'upload' ? resolveMedia(p.photos[photo++]) : '',
      title: p.captions[i], note: p.notes[i] };
  });
  const [greeting, ...paragraphs] = p.message.split(/\n\s*\n/);
  return mount({
    ...window.gift, to: p.recipient, from: p.sender, heading: p.heading,
    sampleDaysToGo: Number(p.days_until), sampleDaysTogether: Number(p.days_together),
    memories, greeting, paragraphs, promises: p.promises, lastBubble: p.final_message,
    ticket: p.attachment ? resolveMedia(p.attachment) : '', ticketIsPDF: p.attachment?.pdf === true,
    music: p.music?.length ? resolveMedia(p.music[0]) : '',
  });
}

loadRecipientGift({ templateKey: 'miles-apart', templateVersion: 2,
  mountDemo: () => mount(window.gift), hydrate });
