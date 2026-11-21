import type { PersonalizationData, PersonalizationRecord, PrivateUpload } from './backend';

const templates = ['hold-me-close', 'promises-i-made', 'warm-of-kiss', 'melody-secret', 'valentine-edition', 'night-sky-love'] as const;
export type PersonalizationTemplate = typeof templates[number];
export const nightSkyLimits = { story: 4000, photos: 8, dates: 12 };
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
  if (!required(data.message, 10000)) return false;
  if (template === 'melody-secret') return selectedMusic.length <= 2 && optional(data.instagram, 30) && (!data.instagram || /^[A-Za-z0-9._]+$/.test(data.instagram));
  if (!required(data.sender, 120) || !optional(data.final_message, 1000)) return false;
  return template === 'hold-me-close' || (calendarDate(data.first_meeting) && calendarDate(data.first_date) && calendarDate(data.proposal_date) && required(data.promise, 1000) && required(data.bucket_list, 2000));
}
