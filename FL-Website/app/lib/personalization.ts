import type { PersonalizationData, PersonalizationRecord, PrivateUpload } from './backend';

const templates = ['hold-me-close', 'promises-i-made', 'warm-of-kiss', 'melody-secret', 'valentine-edition'] as const;
export type PersonalizationTemplate = typeof templates[number];
export const photoContentTypes = ['image/jpeg', 'image/png', 'image/webp'];
export const musicContentTypes = ['audio/mpeg', 'audio/mp4'];

export function personalizationTemplate(record: PersonalizationRecord | null): PersonalizationTemplate | null {
  return record?.template_version === 2 && record.personalization.schema_version === 2 && templates.some(key => key === record.template_key)
    ? record.template_key as PersonalizationTemplate : null;
}

export function personalizationPhotoCount(template: PersonalizationTemplate | null) {
  return template === 'hold-me-close' ? 3 : template && template !== 'melody-secret' ? 5 : 0;
}

function calendarDate(value: string | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function personalizationReadyToLock(template: PersonalizationTemplate | null, data: PersonalizationData, photos: string[], music: string[], uploads: PrivateUpload[]) {
  const required = (value: string | undefined, limit: number) => Boolean(value?.trim()) && (value?.length || 0) <= limit;
  const optional = (value: string | undefined, limit: number) => (value?.length || 0) <= limit;
  if (!template) return Boolean(data.recipient?.trim() && data.sender?.trim() && data.message?.trim());
  const count = personalizationPhotoCount(template);
  if (photos.length !== count || new Set(photos).size !== count || photos.some(id => !id || !uploads.some(file => file.id === id && file.status === 'ready' && photoContentTypes.includes(file.content_type)))) return false;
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
