// Shared by the checkout, saved drafts and the private recipient API.
// Only the fields for this gift can cross the private payload boundary.
const exams = ['questions', 'closing_note'] as const;
const apology = ['apology', 'promise', 'responses', 'notes', 'answers'] as const;
const specificFields = {
  'all-our-sundays': ['dates', 'ending', 'sign', 'invite_title', 'invite_when', 'invite_where', 'invite_note'],
  'for-those-days': ['intro', 'sign', 'occasions', 'letters', 'postscripts', 'dates'],
  'the-rose-i-kept': ['date', 'opening', 'beginning', 'titles', 'reasons', 'closing', 'invitation', 'inscription'],
  'im-sorry-for-her': apology,
  'im-sorry-for-him': apology,
  'missing-you-oclock': [],
  'make-some-wishes': ['age'],
  'birthday-book': ['opening_note', 'notes'],
  'birthday-airmail': ['age', 'notes', 'plan_titles', 'plan_details', 'sign', 'goodbye'],
  'birthday-picnic': ['age', 'pose_photos', 'sign', 'ps', 'caption', 'ticket_title', 'ticket_note'],
  'a-year-together': ['year', 'days', 'plays', 'intro', 'day_note', 'stat_values', 'stat_labels', 'stat_notes',
    'titles', 'months', 'track', 'artist', 'promises', 'closing', 'postscript'],
  'girlfriend-board-exam': exams,
  'boyfriend-board-exam': exams,
} as const;

export type StoryKey = keyof typeof specificFields;
export const storyKeys = Object.keys(specificFields) as StoryKey[];
export const isStoryGift = (key: unknown): key is StoryKey => typeof key === 'string' && Object.hasOwn(specificFields, key);

export type StoryQuestion = { question: string; choices: string[]; answer: string; reaction?: string; dare: string };
export type StoryWriting = {
  dates?: string[]; ending?: string; invite_title?: string; invite_when?: string; invite_where?: string; invite_note?: string;
  occasions?: string[]; letters?: string[]; postscripts?: string[];
  date?: string; opening?: string; beginning?: string; reasons?: string[]; invitation?: string; inscription?: string;
  apology?: string; promise?: string; responses?: string[]; answers?: string[];
  opening_note?: string; notes?: string[]; age?: string; plan_titles?: string[]; plan_details?: string[];
  pose_photos?: string[]; sign?: string; goodbye?: string; ps?: string; caption?: string; ticket_title?: string; ticket_note?: string;
  year?: string; days?: string; plays?: string; intro?: string; day_note?: string; stat_values?: string[];
  stat_labels?: string[]; stat_notes?: string[]; titles?: string[]; months?: string[]; track?: string;
  artist?: string; promises?: string[]; closing?: string; postscript?: string;
  closing_note?: string; questions?: StoryQuestion[];
};
type Fields = Partial<Record<keyof StoryWriting | 'recipient' | 'sender' | 'message' | 'photos' | 'captions' | 'music', unknown>>;

export function storyWriting(key: StoryKey, data: Fields): StoryWriting {
  return Object.fromEntries(specificFields[key].filter(k => data[k] !== undefined).map(k => [k, data[k]]));
}

const text = (s: unknown, max: number) => typeof s === 'string' && !!s.trim() && [...s].length <= max;
const optional = (s: unknown, max: number) => s === undefined || (typeof s === 'string' && [...s].length <= max);
const list = (a: unknown, n: number, max: number, blank = false) =>
  Array.isArray(a) && a.length === n && a.every(s => text(s, max) || (blank && typeof s === 'string' && [...s].length <= max));
const count = (s: unknown, max: number) => typeof s === 'string' && /^(0|[1-9][0-9]*)$/.test(s) && Number(s) <= max;
const months = 'January February March April May June July August September October November December'.split(' ');

function validQuestion(q: StoryQuestion) {
  return !!q && typeof q === 'object' && Object.keys(q).every(k => ['question', 'choices', 'answer', 'reaction', 'dare'].includes(k))
    && text(q.question, 120) && text(q.dare, 120) && optional(q.reaction, 120)
    && Array.isArray(q.choices) && q.choices.length >= 2 && q.choices.length <= 6 && q.choices.every(c => text(c, 60))
    && text(q.answer, 1) && 'ABCDEF'.slice(0, q.choices.length).includes(q.answer);
}

function openingDate(s: unknown) {
  if (s === '') return true;
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s) || s.startsWith('0000')) return false;
  const date = new Date(s + 'T00:00:00Z');
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === s;
}

export function storyComplete(key: StoryKey, data: Fields, issuedGift = false) {
  const exam = specificFields[key] === exams;
  const sorry = specificFields[key] === apology;
  const names = key === 'birthday-airmail' ? 25
    : ['birthday-picnic', 'a-year-together', 'all-our-sundays', 'the-rose-i-kept', 'for-those-days'].includes(key) ? 24 : 32;
  const audio = !['make-some-wishes', 'birthday-airmail', 'the-rose-i-kept', 'for-those-days'].includes(key);
  const fields = ['recipient', 'sender', ...specificFields[key]];
  if (audio) fields.push('music');
  if (key !== 'missing-you-oclock') {
    fields.push('message');
    if (!exam && !sorry && key !== 'for-those-days') fields.push('photos', 'captions');
  }
  if (Object.entries(data).some(([k, v]) => v !== undefined && !fields.includes(k))) return false;
  if (!text(data.recipient, names) || !text(data.sender, names)) return false;
  if (data.music !== undefined && (!Array.isArray(data.music) || data.music.length > 1)) return false;
  if (key === 'missing-you-oclock') return true;
  if (sorry) return text(data.apology, 320) && text(data.message, 1200) && text(data.promise, 320)
    && (data.responses === undefined || list(data.responses, 5, 110, true))
    && (data.notes === undefined || list(data.notes, 5, 320, true))
    && (data.answers === undefined || list(data.answers, 6, 220, true));
  if (key === 'for-those-days') return text(data.intro, 200) && optional(data.sign, 40) && text(data.message, 1600)
    && list(data.occasions, 5, 46) && list(data.letters, 5, 2400)
    && list(data.postscripts, 5, 130, true) && Array.isArray(data.dates) && data.dates.length === 5 && data.dates.every(openingDate);
  if (exam) return text(data.message, 600) && optional(data.closing_note, 300)
    && Array.isArray(data.questions) && data.questions.length >= 1 && data.questions.length <= 20 && data.questions.every(validQuestion);
  if (!Array.isArray(data.photos) || !text(data.message, 3000)) return false;
  const n = data.photos.length;
  if (key === 'all-our-sundays') return n >= 1 && n <= 12 && list(data.captions, n, 55, true)
    && list(data.dates, 4, 32, true) && text(data.message, 130) && text(data.ending, 50) && optional(data.sign, 25)
    && text(data.invite_title, 24) && optional(data.invite_when, 34) && optional(data.invite_where, 38) && optional(data.invite_note, 42);
  if (key === 'the-rose-i-kept') return n >= 1 && n <= 4 && list(data.titles, n, 35) && list(data.captions, n, 250)
    && optional(data.date, 35) && text(data.opening, 52) && text(data.beginning, 560) && list(data.reasons, 5, 195)
    && text(data.closing, 75) && text(data.invitation, 320) && text(data.inscription, 52);
  if (key === 'birthday-book') return n === 8 && list(data.captions, 6, 40) && text(data.opening_note, 240) && list(data.notes, 6, 120);
  const age = typeof data.age === 'string' && /^[1-9][0-9]{0,2}$/.test(data.age);
  const optionalAge = age || data.age === undefined || data.age === '';
  if (key === 'make-some-wishes') return optionalAge && n >= 3 && n <= 5 && list(data.captions, n, 40, true);
  if (key === 'birthday-airmail') return age && n >= 1 && n <= 8 && list(data.captions, n, 62)
    && Array.isArray(data.notes) && data.notes.length >= 1 && data.notes.length <= 5 && list(data.notes, data.notes.length, 108)
    && list(data.plan_titles, 3, 32) && list(data.plan_details, 3, 71) && optional(data.sign, 100) && optional(data.goodbye, 68);
  if (key === 'birthday-picnic') return (issuedGift ? optionalAge : age) && n <= 8 && list(data.captions, n, 110, true)
    && (data.pose_photos === undefined || (Array.isArray(data.pose_photos) && data.pose_photos.length === 4
      && data.pose_photos.every(slot => slot === '' || count(slot, n) ||
        (typeof slot === 'string' && /^art:[0-3]$/.test(slot)))))
    && optional(data.sign, 80) && optional(data.ps, 270) && optional(data.caption, 52) && optional(data.ticket_title, 35)
    && optional(data.ticket_note, 110) && (!text(data.ticket_note, 110) || text(data.ticket_title, 35));
  const year = Number(data.year);
  return (n === 5 || n === 6) && count(data.year, 9998) && year >= 1000
    && count(data.days, new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1 ? 366 : 365) && count(data.plays, 999999)
    && text(data.intro, 180) && text(data.day_note, 145) && list(data.stat_values, 6, 8) && list(data.stat_labels, 6, 30)
    && list(data.stat_notes, 6, 210) && list(data.titles, 5, 29) && list(data.captions, 5, 150)
    && Array.isArray(data.months) && data.months.length === 5 && data.months.every(m => months.includes(m))
    && text(data.track, 36) && optional(data.artist, 55) && list(data.promises, 4, 88) && text(data.message, 2400)
    && optional(data.closing, 30) && optional(data.postscript, 29) && (n === 6 || !text(data.postscript, 29));
}
