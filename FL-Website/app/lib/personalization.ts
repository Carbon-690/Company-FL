import type { PersonalizationData, PersonalizationRecord, PrivateUpload } from './backend';

const templates = ['hold-me-close', 'promises-i-made', 'warm-of-kiss', 'melody-secret', 'valentine-edition', 'night-sky-love'] as const;
export type PersonalizationTemplate = typeof templates[number];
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
  return record?.template_version === 2 && record.personalization.schema_version === 2 && templates.some(key => key === record.template_key)
    ? record.template_key as PersonalizationTemplate : null;
}

export function personalizationPhotoCount(template: PersonalizationTemplate | null) {
  if (template === 'night-sky-love') return nightSkyLimits.photos;
  return template === 'hold-me-close' ? 3 : template && template !== 'melody-secret' ? 5 : 0;
}

export function calendarDate(value: string | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function personalizationReadyToLock(template: PersonalizationTemplate | null, data: PersonalizationData, photos: string[], music: string[], uploads: PrivateUpload[]) {
  const required = (value: string | undefined, limit: number) => Boolean(value?.trim()) && (value?.length || 0) <= limit;
  const optional = (value: string | undefined, limit: number) => (value?.length || 0) <= limit;
  if (!template) return Boolean(data.recipient?.trim() && data.sender?.trim() && data.message?.trim());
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
