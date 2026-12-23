import { storyWriting, type StoryWriting } from '../../../supabase/functions/foreverlink-api/story-gifts';
import type { PersonalizationData, PrivateUpload } from '../../lib/backend';
import { isStoryGift, storyComplete, calendarDate, eveningTextComplete, milesTextComplete, holdLetterCharacterLimit, isGiftPin, nightSkyLimits, valentineLimits, valentineMilestones, type PersonalizationTemplate } from '../../lib/personalization';
import { normalizeWhatsAppNumber, whatsAppNumberError, whatsAppNumberForInput } from '../../lib/whatsapp-number';

export type GiftKey = PersonalizationTemplate;
export function messageCharacterLimit(giftKey: GiftKey) {
  if (giftKey === 'all-our-sundays') return 130;
  if (giftKey === 'for-those-days') return 1600;
  if (giftKey.startsWith('im-sorry-for-')) return 1200;
  if (isStoryGift(giftKey) || giftKey === 'our-evening' || giftKey === 'miles-apart') return 3000;
  if (giftKey === 'hold-me-close') return holdLetterCharacterLimit;
  return giftKey === 'melody-secret' ? 2900 : 10000;
}
export type Gift = { key: GiftKey; photoCount: number; hasLetter: boolean; hasSender: boolean; musicCount: number };
export const gifts: Gift[] = [
  { key: 'all-our-sundays', photoCount: 12, hasLetter: true, hasSender: true, musicCount: 1 },
  { key: 'for-those-days', photoCount: 0, hasLetter: true, hasSender: true, musicCount: 0 },
  { key: 'the-rose-i-kept', photoCount: 4, hasLetter: true, hasSender: true, musicCount: 0 },
  { key: 'im-sorry-for-her', photoCount: 0, hasLetter: true, hasSender: true, musicCount: 1 },
  { key: 'im-sorry-for-him', photoCount: 0, hasLetter: true, hasSender: true, musicCount: 1 },
  { key: 'birthday-airmail', photoCount: 8, hasLetter: true, hasSender: true, musicCount: 0 },
  { key: 'birthday-picnic', photoCount: 8, hasLetter: true, hasSender: true, musicCount: 1 },
  { key: 'a-year-together', photoCount: 6, hasLetter: true, hasSender: true, musicCount: 1 },
  { key: 'girlfriend-board-exam', photoCount: 0, hasLetter: true, hasSender: true, musicCount: 1 },
  { key: 'boyfriend-board-exam', photoCount: 0, hasLetter: true, hasSender: true, musicCount: 1 },
  { key: 'missing-you-oclock', photoCount: 0, hasLetter: false, hasSender: true, musicCount: 1 },
  { key: 'make-some-wishes', photoCount: 5, hasLetter: true, hasSender: true, musicCount: 0 },
  { key: 'birthday-book', photoCount: 8, hasLetter: true, hasSender: true, musicCount: 1 },
  { key: 'miles-apart', photoCount: 5, hasLetter: true, hasSender: true, musicCount: 1 },
  { key: 'our-evening', photoCount: 3, hasLetter: true, hasSender: true, musicCount: 1 },
  { key: 'hold-me-close', photoCount: 3, hasLetter: true, hasSender: true, musicCount: 0 },
  { key: 'promises-i-made', photoCount: 5, hasLetter: false, hasSender: false, musicCount: 0 },
  { key: 'warm-of-kiss', photoCount: 5, hasLetter: false, hasSender: false, musicCount: 0 },
  { key: 'melody-secret', photoCount: 0, hasLetter: true, hasSender: false, musicCount: 2 },
  { key: 'valentine-edition', photoCount: 5, hasLetter: true, hasSender: true, musicCount: 0 },
  { key: 'night-sky-love', photoCount: nightSkyLimits.photos, hasLetter: false, hasSender: false, musicCount: 0 },
];

export type Draft = {
  writing?: StoryWriting;
  giftKey: GiftKey; kind: 'paid' | 'free'; recipient: string; sender: string; message: string;
  promises: string[]; dates: { meeting: string; date: string; proposal: string };
  promise: string; bucketList: string; finalMessage: string; instagram: string; pin: string;
  valentineNotes?: string[]; bucketListExtra?: string[];
  messages?: string[]; captions?: string[]; notes?: string[];
  plansEdited?: boolean; heading?: string; daysUntil?: string; daysTogether?: string; attachment?: string; attachmentName?: string; attachmentType?: string;
  sampleFields?: string[]; sampleOrder?: number[];
  story?: string; specialDates?: string[];
  photos: string[]; musicIds: string[]; musicNames: string[]; useExistingSongs?: boolean;
  delivery: { emailEnabled: boolean; whatsappEnabled: boolean; email: string; whatsapp: string };
};
export type DeliveryAvailability = { email: boolean; whatsapp: boolean };

export function usesExistingSongs(draft: Draft) {
  return draft.giftKey === 'melody-secret' && (draft.useExistingSongs ?? !draft.musicIds.some(Boolean));
}

export function createDraft(giftKey: GiftKey, kind: Draft['kind']): Draft {
  return {
    ...(isStoryGift(giftKey) && { messages: [], notes: [], captions: [] }),
    ...(giftKey === 'miles-apart' ? { heading: '', daysUntil: '', daysTogether: '', captions: [], notes: [] } : {}),
    giftKey, kind, recipient: '', sender: '', message: '', promises: Array(giftKey === 'our-evening' ? 3 : 5).fill(''),
    ...(giftKey === 'our-evening' ? {
      messages: Array(5).fill(''), captions: Array(3).fill(''), notes: Array(3).fill(''),
    } : {}),
    dates: { meeting: '', date: '', proposal: '' }, promise: '', bucketList: '', finalMessage: '',
    ...(giftKey === 'night-sky-love' ? { story: '', specialDates: [] } : {}),
    instagram: '', pin: '', photos: [], musicIds: [], musicNames: [],
    delivery: { emailEnabled: false, whatsappEnabled: false, email: '', whatsapp: '' },
  };
}

export function validatePersonalisation(draft: Draft): Record<string, string> {
  const errors: Record<string, string> = {};
  const gift = gifts.find(item => item.key === draft.giftKey)!;
  if (isStoryGift(draft.giftKey)) {
    if (!storyComplete(draft.giftKey, toPersonalizationData(draft))) errors.text = 'Check your names, photos and messages.';
    const ids = [...draft.photos, ...draft.musicIds];
    if (draft.musicIds.length > gift.musicCount || new Set(ids).size !== ids.length ||
        ids.some(id => !/^(?:local-)?[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)))
      errors.photos = 'Check your selected files.';
    if (draft.pin && !isGiftPin(draft.pin)) errors.pin = 'Use exactly 4 digits for your optional PIN.';
    return errors;
  }
  if (draft.giftKey === 'miles-apart') {
    const data = toPersonalizationData(draft);
    if (!milesTextComplete(data)) errors.text = 'Check your names, day counts, memories, plans and letter.';
    const ids = [...data.photos!, ...draft.musicIds, ...(draft.attachment ? [draft.attachment] : [])];
    if (new Set(ids).size !== ids.length || draft.musicIds.length > 1 ||
        ids.some(id => !/^(?:local-)?[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)))
      errors.photos = 'Check your photos, attachment and song.';
    if (draft.pin && !isGiftPin(draft.pin)) errors.pin = 'Use exactly 4 digits for your optional PIN.';
    return errors;
  }
  if (draft.giftKey === 'our-evening') {
    if (!eveningTextComplete(toPersonalizationData(draft))) errors.text = 'Complete your names, five messages, photo captions and notes, and letter.';
    const mediaId = /^(?:local-)?[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
    if (draft.photos.length !== 3 || new Set(draft.photos).size !== 3 || draft.photos.some(id => !mediaId.test(id)))
      errors.photos = 'Add all three of your own photos.';
    if (draft.musicIds.length > gift.musicCount || draft.musicIds.some(id => !mediaId.test(id) || draft.photos.includes(id)))
      errors.musicNames = 'Choose one song or use the original music.';
    if (draft.pin && !isGiftPin(draft.pin)) errors.pin = 'Use exactly 4 digits for your optional PIN.';
    return errors;
  }
  const hold = draft.giftKey === 'hold-me-close';
  const required = (key: string, value: string, limit: number, message: string) => {
    if (!value.trim()) errors[key] = message;
    else if (value.length > limit) errors[key] = `Use no more than ${limit.toLocaleString()} characters.`;
  };
  if (draft.giftKey !== 'warm-of-kiss') required('recipient', draft.recipient, 120, hold ? 'Enter their name.' : 'Add the name of the person this is for.');
  if (gift.hasSender) required('sender', draft.sender, 120, hold ? 'Enter your name.' : 'Add your name so they know who it is from.');
  if (gift.hasLetter) required('message', draft.message, messageCharacterLimit(draft.giftKey), hold ? 'Write a letter for the envelope.' : 'Write a little something from the heart.');
  if (draft.giftKey === 'promises-i-made') {
    for (let index = 0; index < 5; index++) required(`promises.${index}`, draft.promises[index] || '', 1000, `Add promise ${index + 1}.`);
  }
  const photos = draft.photos.filter(Boolean);
  if (draft.pin && !isGiftPin(draft.pin)) errors.pin = 'Use exactly 4 digits for your optional PIN.';
  if (draft.giftKey === 'night-sky-love') {
    if (photos.length < 1 || photos.length > gift.photoCount || new Set(photos).size !== photos.length) errors.photos = 'Choose one to eight different memory photos.';
    if (!draft.story?.trim()) errors.story = 'Write your story.';
    else if (Array.from(draft.story).length > nightSkyLimits.story) errors.story = 'Use no more than 4,000 characters.';
    const dates = draft.specialDates || [];
    if (dates.length > nightSkyLimits.dates || dates.filter(Boolean).some(date => !calendarDate(date))) errors.specialDates = 'Enter up to twelve valid calendar dates.';
    return errors;
  }
  if (photos.length !== gift.photoCount || new Set(photos).size !== gift.photoCount) errors.photos = `Choose ${gift.photoCount} different photos to complete this gift.`;
  const music = draft.musicIds.filter(Boolean);
  if (music.length > gift.musicCount || new Set(music).size !== music.length) errors.musicNames = `Choose up to ${gift.musicCount} different music files.`;
  else if (draft.giftKey === 'melody-secret' && !usesExistingSongs(draft) && !music.length) errors.musicNames = 'Add a song or choose Use existing songs.';
  if (draft.giftKey === 'valentine-edition') {
    for (const [index, { key, label }] of valentineMilestones.entries()) {
      if (!calendarDate(draft.dates[key])) errors[`dates.${key}`] = `Add a valid date for ${label.toLowerCase()}.`;
      if ((draft.valentineNotes?.[index]?.length || 0) > valentineLimits.note) errors[`valentineNotes.${index}`] = 'Use no more than 240 characters.';
    }
    required('promise', draft.promise, 1000, 'Add a promise for your next chapter.');
    required('bucketList', draft.bucketList, valentineLimits.bucketItem, 'Add something you would love to do together.');
    for (const [index, item] of (draft.bucketListExtra || []).entries()) {
      if (item.length > valentineLimits.bucketItem) errors[`bucketListExtra.${index}`] = 'Use no more than 2,000 characters.';
    }
  }
  if (draft.finalMessage.length > 1000) errors.finalMessage = 'Use no more than 1,000 characters.';
  if (draft.giftKey === 'melody-secret' && draft.instagram && !/^[A-Za-z0-9._]{1,30}$/.test(draft.instagram)) errors.instagram = 'Enter the reply username without @ or a link.';
  return errors;
}

export function validateDelivery(draft: Draft, availability: DeliveryAvailability = { email: true, whatsapp: true }): Record<string, string> {
  const errors: Record<string, string> = {}, delivery = draft.delivery;
  const emailEnabled = delivery.emailEnabled && availability.email, whatsappEnabled = delivery.whatsappEnabled && availability.whatsapp;
  if (!emailEnabled && !whatsappEnabled) errors.delivery = 'Choose at least one available way to deliver the gift.';
  if (emailEnabled && (delivery.email.trim().length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(delivery.email.trim()))) errors.email = 'Enter a valid email address.';
  if (whatsappEnabled && !normalizeWhatsAppNumber(delivery.whatsapp)) errors.whatsapp = whatsAppNumberError;
  return errors;
}

export function toPersonalizationData(draft: Draft): PersonalizationData {
  const gift = gifts.find(item => item.key === draft.giftKey)!;
  const data: PersonalizationData = {};
  if (isStoryGift(draft.giftKey)) {
    const writing = storyWriting(draft.giftKey, draft.writing || {});
    if (draft.giftKey === 'birthday-picnic') {
      // A resumed draft may still contain fields that are no longer shown in the editor.
      delete writing.caption;
      delete writing.ticket_title;
      delete writing.ticket_note;
    }
    return {
      recipient: draft.recipient, sender: draft.sender,
      ...writing,
      // The v2 API and database still require title slots. The sixth year photo is a separate surprise.
      ...((draft.giftKey === 'a-year-together' || draft.giftKey === 'the-rose-i-kept') && {
        titles: draft.photos.slice(0, 5).map((_, i) => 'Photo ' + (i + 1)),
      }),
      ...(draft.giftKey === 'birthday-airmail' && { notes: draft.writing?.notes?.filter(note => note.trim()) }),
      ...(gift.hasLetter && { message: draft.message }),
      ...(gift.photoCount > 0 && { photos: draft.photos, captions: draft.captions }),
      ...(draft.giftKey === 'birthday-book' && { opening_note: draft.messages?.[0], notes: draft.notes }),
      ...(gift.musicCount && draft.musicIds.length ? { music: draft.musicIds } : {}),
    };
  }
  if (gift.photoCount > 0) data.photos = draft.photos.filter(Boolean);
  if (draft.giftKey !== 'warm-of-kiss') data.recipient = draft.recipient;
  if (draft.giftKey === 'night-sky-love') {
    data.story = draft.story || '';
    data.dates = (draft.specialDates || []).filter(Boolean);
  }
  if (draft.giftKey === 'our-evening') {
    if (draft.musicIds.some(Boolean)) data.music = draft.musicIds.filter(Boolean);
    data.messages = draft.messages;
    // The v2 gift expects 24-hour times. Never take these from an editable or restored draft.
    data.times = ['18:07', '18:08', '18:09', '18:11', '18:12'];
    data.captions = draft.captions;
    data.notes = draft.notes;
    data.promises = draft.promises;
  }
  if (draft.giftKey === 'miles-apart') {
    data.heading = draft.heading;
    data.days_until = draft.daysUntil;
    data.days_together = draft.daysTogether;
    data.album = draft.photos.map(id => id.startsWith('art:') ? id.slice(4) : 'upload');
    data.photos = draft.photos.filter(id => !id.startsWith('art:'));
    data.captions = draft.captions;
    data.notes = draft.notes;
    data.promises = draft.promises;
    if (draft.attachment) data.attachment = draft.attachment;
    if (draft.musicIds.length) data.music = draft.musicIds;
  }
  if (gift.hasSender) data.sender = draft.sender;
  if (gift.hasLetter) data.message = draft.message;
  if (draft.giftKey === 'promises-i-made') data.promises = draft.promises.slice(0, 5);
  if (draft.giftKey === 'melody-secret') {
    const existingSongs = usesExistingSongs(draft);
    // When using bundled songs, keep already-uploaded selections in the server draft.
    data.music = draft.musicIds.filter(id => id && (!existingSongs || !id.startsWith('local-')));
    if (existingSongs && data.music.length) data.use_existing_songs = true;
    data.instagram = draft.instagram;
  }
  if (gift.hasSender) data.final_message = draft.finalMessage;
  if (draft.giftKey === 'valentine-edition') {
    for (const [index, { key, date, note }] of valentineMilestones.entries()) {
      data[date] = draft.dates[key];
      const description = draft.valentineNotes?.[index]?.trim();
      if (description) data[note] = description;
    }
    data.promise = draft.promise;
    data.bucket_list = draft.bucketList.trim();
    const extra = (draft.bucketListExtra || []).map(item => item.trim()).filter(Boolean);
    if (extra.length) data.bucket_list_extra = extra;
  }
  return data;
}

export function fromPersonalizationData(giftKey: GiftKey, kind: Draft['kind'], data: PersonalizationData, uploads: PrivateUpload[] = [], delivery?: { email?: string; whatsapp?: string }): Draft {
  const music = isStoryGift(giftKey) || giftKey === 'melody-secret' || giftKey === 'our-evening' || giftKey === 'miles-apart' ? data.music : null;
  const attachment = uploads.find(f => f.id === data.attachment);
  let photoIndex = 0;
  const musicIds = Array.isArray(music) ? music : music ? [music] : [];
  return {
    ...createDraft(giftKey, kind), recipient: data.recipient || '', sender: data.sender || '', message: data.message || '',
    ...(isStoryGift(giftKey) && { writing: storyWriting(giftKey, data), captions: data.captions || [], messages: [data.opening_note || ''], notes: data.notes || [] }),
    ...(giftKey === 'night-sky-love' ? { story: data.story || '', specialDates: data.dates || [] } : {}),
    ...(giftKey === 'our-evening' ? {
      messages: data.messages || [], captions: data.captions || [], notes: data.notes || [],
    } : {}),
    promises: giftKey === 'miles-apart' && data.promises?.length ? data.promises :
      Array.from({ length: giftKey === 'our-evening' ? 3 : 5 }, (_, index) => data.promises?.[index] || ''),
    ...(giftKey === 'miles-apart' ? {
      heading: data.heading, daysUntil: data.days_until, daysTogether: data.days_together,
      captions: data.captions || [], notes: data.notes || [], attachment: data.attachment,
      attachmentType: attachment?.content_type, attachmentName: attachment?.filename,
    } : {}),
    photos: giftKey === 'miles-apart' ? (data.album || []).map(s => s === 'upload'
      ? data.photos?.[photoIndex++] || '' : 'art:' + s) : data.photos || [],
    musicIds, musicNames: musicIds.map(id => uploads.find(file => file.id === id)?.filename || 'Your song'),
    ...(giftKey === 'melody-secret' && data.use_existing_songs !== undefined ? { useExistingSongs: data.use_existing_songs } : {}),
    dates: { meeting: data.first_meeting || '', date: data.first_date || '', proposal: data.proposal_date || '' },
    promise: data.promise || '', bucketList: data.bucket_list || '', finalMessage: data.final_message || '', instagram: data.instagram || '',
    ...(giftKey === 'valentine-edition' ? {
      valentineNotes: valentineMilestones.map(({ note }) => data[note] || ''),
      bucketListExtra: data.bucket_list_extra || [],
    } : {}),
    delivery: { emailEnabled: Boolean(delivery?.email), whatsappEnabled: Boolean(delivery?.whatsapp), email: delivery?.email || '', whatsapp: whatsAppNumberForInput(delivery?.whatsapp) },
  };
}
