import { isStoryGift, storyComplete, storyKeys } from '../../supabase/functions/foreverlink-api/story-gifts';
export { isStoryGift, storyComplete };
import type { PersonalizationData, PersonalizationRecord, PrivateUpload } from './backend';

const templates = ['hold-me-close', 'promises-i-made', 'warm-of-kiss', 'melody-secret', 'valentine-edition', 'night-sky-love', 'our-evening', 'miles-apart', ...storyKeys] as const;
export type PersonalizationTemplate = typeof templates[number];
export function isPersonalizationTemplate(key?: string): key is PersonalizationTemplate {
  return templates.some(template => template === key);
}
export const hasGiftEditor = (key?: string | null) => key === 'our-evening' || key === 'miles-apart' || isStoryGift(key);
export const holdLetterCharacterLimit = 3000;
export const nightSkyLimits = { story: 4000, photos: 8, dates: 12 };
export const valentineLimits = { note: 240, bucketItem: 2000, extraItems: 2 };
export const valentineMilestones = [
  { key: 'meeting', date: 'first_meeting', note: 'first_meeting_note', label: 'First meeting', prompt: 'What do you remember about the day you met?' },
  { key: 'date', date: 'first_date', note: 'first_date_note', label: 'First date', prompt: 'What made your first date memorable?' },
  { key: 'proposal', date: 'proposal_date', note: 'proposal_note', label: 'Proposal day', prompt: 'What did one of you say or do in that moment?' },
] as const;
export const limitNightSkyStory = (story: string) => Array.from(story).slice(0, nightSkyLimits.story).join('');
export const photoContentTypes = ['image/jpeg', 'image/png', 'image/webp'];
export const musicContentTypes = ['audio/mpeg', 'audio/mp4'];
export const giftPinLength = 4;
export const giftPinPattern = `[0-9]{${giftPinLength}}`;
const giftPinRegex = new RegExp(`^${giftPinPattern}$`);

export function isGiftPin(value: string) {
  return giftPinRegex.test(value);
}

export function personalizationTemplate(record: PersonalizationRecord | null): PersonalizationTemplate | null {
  return record?.template_version === 2 && record.personalization.schema_version === 2 && isPersonalizationTemplate(record.template_key)
    ? record.template_key : null;
}

export function personalizationPhotoCount(template: PersonalizationTemplate | null) {
  if (template === 'all-our-sundays') return 12;
  if (template === 'the-rose-i-kept') return 4;
  if (template === 'for-those-days' || template?.startsWith('im-sorry-for-')) return 0;
  if (template === 'missing-you-oclock' || template?.endsWith('-board-exam')) return 0;
  if (template === 'birthday-airmail' || template === 'birthday-picnic') return 8;
  if (template === 'a-year-together') return 6;
  if (template === 'birthday-book') return 8;
  if (template === 'our-evening') return 3;
  if (template === 'night-sky-love') return nightSkyLimits.photos;
  return template === 'hold-me-close' ? 3 : template && template !== 'melody-secret' ? 5 : 0;
}

export function calendarDate(value: string | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function milesTextComplete(data: PersonalizationData) {
  const text = (value: string | undefined, limit: number) =>
    typeof value === 'string' && !!value.trim() && Array.from(value).length <= limit;
  const list = (values: string[] | undefined, n: number, limit: number) =>
    values?.length === n && values.every(value => text(value, limit));
  const n = data.album?.length || 0;
  return n >= 3 && n <= 5 && data.album!.every(s => ['date', 'car', 'goodbye', 'last', 'upload'].includes(s))
    && data.album!.filter(s => s === 'upload').length === data.photos?.length
    && text(data.recipient, 32) && text(data.sender, 32) && text(data.heading, 32)
    && [data.days_until, data.days_together].every(s => /^(0|[1-9][0-9]{0,4})$/.test(s || ''))
    && list(data.captions, n, 32) && list(data.notes, n, 140)
    && Array.isArray(data.promises) && data.promises.length >= 1 && data.promises.length <= 5
    && data.promises.every(plan => text(plan, 100))
    && text(data.message, 3000) && text(data.final_message, 240);
}

export function eveningTextComplete(data: PersonalizationData) {
  const text = (value: string | undefined, limit: number) => typeof value === 'string' && !!value.trim() && Array.from(value).length <= limit;
  const list = (values: string[] | undefined, count: number, limit: number) =>
    values?.length === count && values.every(value => text(value, limit));
  return text(data.recipient, 32) && text(data.sender, 32) && text(data.message, 3000) && text(data.final_message, 160)
    && list(data.messages, 5, 100) && list(data.times, 5, 5)
    && data.times!.every(time => /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(time))
    && list(data.captions, 3, 32) && list(data.notes, 3, 240) && list(data.promises, 3, 140);
}

export function personalizationReadyToLock(template: PersonalizationTemplate | null, data: PersonalizationData, photos: string[], music: string[], uploads: PrivateUpload[]) {
  const required = (value: string | undefined, limit: number) => Boolean(value?.trim()) && (value?.length || 0) <= limit;
  const optional = (value: string | undefined, limit: number) => (value?.length || 0) <= limit;
  if (!template) return Boolean(data.recipient?.trim() && data.sender?.trim() && data.message?.trim());
  if (isStoryGift(template)) {
    const ready = (id: string, types: string[]) => uploads.some(f => f.id === id && f.status === 'ready' && types.includes(f.content_type));
    const ids = [...photos, ...music];
    return storyComplete(template, { ...data, photos: photos.length || template === 'birthday-picnic' ? photos : undefined, music: music.length ? music : undefined })
      && new Set(ids).size === ids.length && photos.every(id => ready(id, photoContentTypes))
      && music.every(id => ready(id, ['audio/mpeg']));
  }
  if (template === 'miles-apart') {
    const ready = (id: string, types: string[]) => uploads.some(f => f.id === id && f.status === 'ready' && types.includes(f.content_type));
    const ids = [...photos, ...music, ...(data.attachment ? [data.attachment] : [])];
    return milesTextComplete({ ...data, photos }) && new Set(ids).size === ids.length
      && photos.every(id => ready(id, photoContentTypes)) && music.length <= 1 && music.every(id => ready(id, ['audio/mpeg']))
      && (!data.attachment || ready(data.attachment, [...photoContentTypes, 'application/pdf']));
  }
  const count = personalizationPhotoCount(template);
  const nightSky = template === 'night-sky-love';
  const selectedPhotos = nightSky ? photos.filter(Boolean) : photos;
  if ((nightSky ? selectedPhotos.length < 1 || selectedPhotos.length > count : selectedPhotos.length !== count) ||
      new Set(selectedPhotos).size !== selectedPhotos.length ||
      selectedPhotos.some(id => !id || !uploads.some(file => file.id === id && file.status === 'ready' && photoContentTypes.includes(file.content_type)))) return false;
  if (nightSky) {
    return required(data.recipient, 120) && Boolean(data.story?.trim()) && Array.from(data.story || '').length <= nightSkyLimits.story
      && (data.dates || []).length <= nightSkyLimits.dates && (data.dates || []).filter(Boolean).every(calendarDate);
  }
  const selectedMusic = music.filter(Boolean);
  if (new Set(selectedMusic).size !== selectedMusic.length || selectedMusic.some(id => !uploads.some(file => file.id === id && file.status === 'ready' && musicContentTypes.includes(file.content_type)))) return false;
  if (template === 'our-evening') return eveningTextComplete(data) && selectedMusic.length <= 1;
  if (template === 'warm-of-kiss') return true;
  if (!required(data.recipient, 120)) return false;
  if (template === 'promises-i-made') return data.promises?.length === 5 && data.promises.every(promise => required(promise, 1000));
  if (!required(data.message, template === 'hold-me-close' ? holdLetterCharacterLimit : 10000)) return false;
  if (template === 'melody-secret') return selectedMusic.length <= 2 && (data.use_existing_songs !== false || selectedMusic.length > 0)
    && optional(data.instagram, 30) && (!data.instagram || /^[A-Za-z0-9._]+$/.test(data.instagram));
  if (!required(data.sender, 120) || !optional(data.final_message, 1000)) return false;
  return template === 'hold-me-close' || (
    valentineMilestones.every(({ date, note }) => calendarDate(data[date]) && optional(data[note], valentineLimits.note)) &&
    required(data.promise, 1000) && required(data.bucket_list, valentineLimits.bucketItem) &&
    (data.bucket_list_extra?.length || 0) <= valentineLimits.extraItems &&
    (data.bucket_list_extra || []).every(item => optional(item, valentineLimits.bucketItem))
  );
}
