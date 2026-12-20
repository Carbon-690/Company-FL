import { hasGiftEditor } from '../lib/personalization';
import { Link } from 'react-router';
import { LoadingIndicator, LoadingSkeleton } from './LoadingSkeleton';
import { useEffect, useId, useState, type FormEvent } from 'react';
import { backendRequest, type PersonalizationData as PersonalData, type PersonalizationRecord as RecordData, type PrivateUpload as Upload } from '../lib/backend';
import { convertImage } from '../lib/image-conversion';
import { isMusicFile, musicFileAccept, musicFileHint, prepareMusicFile } from '../lib/music-preparation';
import { giftPinLength, giftPinPattern, holdLetterCharacterLimit, isGiftPin, limitNightSkyStory, nightSkyLimits, musicContentTypes, photoContentTypes, personalizationPhotoCount, personalizationReadyToLock, personalizationTemplate, valentineLimits, valentineMilestones } from '../lib/personalization';
import { SpecialDatesFields } from './SpecialDatesFields';
import { OptionalValentineFields } from './OptionalValentineFields';
import { holdFormCopy, holdFormSections } from './personalisation/hold-form-copy';
import { SavedPersonalisation } from './SavedPersonalisation';
import styles from './PersonalizationEditor.module.css';

const failureMessage = (failure: unknown) => failure instanceof Error ? failure.message : 'Your personalization could not be saved. Please try again.';
const uploadTypes = `image/jpeg,image/png,image/webp,${musicFileAccept},video/mp4,application/pdf`;
const photoTypes = photoContentTypes.join(',');
const emptySlots = (count: number) => Array.from({ length: count }, () => '');

function withMelodyMusic(data: PersonalData, slots: string[], useExistingSongs: boolean): PersonalData {
  const music = slots.filter(Boolean);
  return { ...data, music, use_existing_songs: useExistingSongs === (music.length === 0) ? undefined : useExistingSongs };
}

function FilePicker({ label, caption, accept, disabled, onFile }: { label: string; caption: string; accept: string; disabled: boolean; onFile: (file: File) => void }) {
  return <label className={styles.uploadButton} data-disabled={disabled || undefined}><span>{caption}</span><input aria-label={label} type="file" accept={accept} disabled={disabled} onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) onFile(file); }} /></label>;
}

export function PersonalizationEditor({ orderId, onChanged, onLocked, summaryWhenLocked }: { orderId: string; summaryWhenLocked?: boolean; onChanged?: () => void; onLocked?: () => void }) {
  const id = useId();
  const [record, setRecord] = useState<RecordData | null>(null);
  const [data, setData] = useState<PersonalData>({});
  const [pin, setPin] = useState('');
  const [pending, setPending] = useState('load');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [downloads, setDownloads] = useState<Record<string, string>>({});
  const [photoSlots, setPhotoSlots] = useState<string[]>([]);
  const [musicSlots, setMusicSlots] = useState<string[]>([]);
  const [loadAttempt, setLoadAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setPending('load'); setError(''); setRecord(null); setData({}); setPhotoSlots([]); setMusicSlots([]); setPin(''); setNotice(''); setConfirmed(false); setDownloads({});
    backendRequest<RecordData>('personalizations.get', { order_id: orderId }).then(result => {
      if (active) {
        const template = personalizationTemplate(result), content = result.personalization.data || {};
        setRecord(result); setData(content);
        setPhotoSlots(template === 'night-sky-love' ? content.photos || []
          : emptySlots(personalizationPhotoCount(template)).map((_, index) => content.photos?.[index] || ''));
        const selectedMusic = Array.isArray(content.music) ? content.music : [content.music || ''];
        setMusicSlots(emptySlots(template === 'melody-secret' ? 2 : 0).map((_, index) => selectedMusic[index] || ''));
      }
    }).catch(failure => { if (active) setError(failureMessage(failure)); }).finally(() => { if (active) setPending(''); });
    return () => { active = false; };
  }, [orderId, loadAttempt]);
  const locked = Boolean(record?.personalization.locked_at);
  const template = personalizationTemplate(record);
  const holdV2 = template === 'hold-me-close';
  const messageLimit = holdV2 ? holdLetterCharacterLimit : 10000;
  const promisesV2 = template === 'promises-i-made';
  const warmV2 = template === 'warm-of-kiss';
  const nightSky = template === 'night-sky-love';
  const melodyV2 = template === 'melody-secret';
  const valentineV2 = template === 'valentine-edition';
  const photoCount = personalizationPhotoCount(template);
  const photoFiles = record?.uploads.filter(file => file.status === 'ready' && photoTypes.split(',').includes(file.content_type)) || [];
  const musicFiles = record?.uploads.filter(file => file.status === 'ready' && musicContentTypes.includes(file.content_type)) || [];
  const selectedMusic = Array.isArray(data.music) ? data.music : data.music ? [data.music] : [];
  const useExistingSongs = data.use_existing_songs ?? selectedMusic.length === 0;
  const musicChoiceHint = useExistingSongs ? 'The gift will play its built-in songs.' :
    selectedMusic.length === 0 ? 'Add at least one song, or use the existing songs.' : '';
  const unusedFiles = record?.uploads.filter(file => file.status === 'ready' && !(data.photos || []).includes(file.id) && !selectedMusic.includes(file.id)) || [];
  const hasAllPhotos = photoSlots.every(id => id && photoFiles.some(file => file.id === id)) && new Set(photoSlots).size === photoCount;
  const canLock = personalizationReadyToLock(template, data, photoSlots, musicSlots, record?.uploads || []);
  async function saveData(next = data) {
    if (nightSky) next = { ...next, dates: (next.dates || []).filter(Boolean) };
    if (valentineV2) {
      const extras = next.bucket_list_extra?.map(item => item.trim()).filter(Boolean);
      next = { ...next, bucket_list_extra: extras?.length ? extras : undefined };
      for (const { note } of valentineMilestones) next[note] = next[note]?.trim() || undefined;
    }
    if (pin && !isGiftPin(pin)) throw new Error('Use exactly 4 digits for your optional PIN.');
    return backendRequest('personalizations.update', { order_id: orderId, schema_version: record?.personalization.schema_version || 1, data: next, ...(pin ? { pin } : {}) });
  }
  async function save(event: FormEvent) {
    event.preventDefault(); if (pending || locked) return;
    setPending('save'); setError(''); setNotice('');
    try { await saveData(); setPin(''); setNotice('Personalization draft saved. Your gift has not been created.'); onChanged?.(); }
    catch (failure) { setError(failureMessage(failure)); }
    finally { setPending(''); }
  }
  async function lock() {
    if (pending || locked || !confirmed || !canLock) return;
    setPending('lock'); setError(''); setNotice('');
    try {
      await saveData(); await backendRequest('personalizations.lock', { order_id: orderId });
      const result = await backendRequest<RecordData>('personalizations.get', { order_id: orderId });
      setRecord(result); setPin(''); setNotice('Your reviewed content is locked. This does not collect payment, release your gift or start hosting.'); onLocked?.(); onChanged?.();
    } catch (failure) { setError(failureMessage(failure)); }
    finally { setPending(''); }
  }
  async function upload(file: File, photoSlot?: number, musicSlot = 0) {
    if (pending || locked) return;
    const music = photoSlot == null && (Boolean(template) || isMusicFile(file));
    if (photoSlot != null && !photoContentTypes.includes(file.type)) { setError('Choose a JPG, PNG or WebP photo.'); return; }
    if (photoSlot != null && file.size > 10 * 1024 * 1024) { setError('Each photo must be 10 MB or smaller.'); return; }
    setPending(music ? 'prepare-music' : 'upload'); setError(''); setNotice('');
    try {
      const prepared = music ? await prepareMusicFile(file)
        : photoContentTypes.includes(file.type) ? (await convertImage(file, 'photo')).primary.file : file;
      if (music) setPending('upload');
      const result = await backendRequest<{ upload: Upload & { signed_url: string; token?: string } }>('uploads.prepare', { order_id: orderId, filename: prepared.name, content_type: prepared.type, size_bytes: prepared.size });
      const response = await fetch(result.upload.signed_url, { method: 'PUT', headers: { 'content-type': prepared.type, 'x-upsert': 'false' }, body: prepared, credentials: 'omit', referrerPolicy: 'no-referrer' });
      if (!response.ok) throw new Error('This file could not be uploaded. Try again before locking your content.');
      await backendRequest('uploads.complete', { order_id: orderId, upload_id: result.upload.id });
      const id = result.upload.id;
      const nextSlots = photoSlot == null ? photoSlots : nightSky
        ? [...photoSlots.filter((value, index) => value && index !== photoSlot), id]
        : photoSlots.map((value, index) => index === photoSlot ? id : value);
      const nextMusicSlots = musicSlots.map((value, index) => index === musicSlot ? id : value);
      let next: PersonalData;
      if (music) next = melodyV2 ? withMelodyMusic(data, nextMusicSlots, false) : { ...data, music: id };
      else if (template) next = { ...data, photos: nextSlots.filter(Boolean) };
      else if (prepared.type.startsWith('image/')) next = { ...data, photos: [...(data.photos || []), id] };
      else if (prepared.type.startsWith('video/')) next = { ...data, videos: [...(data.videos || []), id] };
      else next = { ...data, document: id };
      await saveData(next); setData(next); if (photoSlot != null) setPhotoSlots(nextSlots); else if (template) setMusicSlots(nextMusicSlots);
      const refreshed = await backendRequest<RecordData>('personalizations.get', { order_id: orderId });
      setRecord(refreshed); setPin(''); setNotice('Private file uploaded and linked to this draft.');
    } catch (failure) { setError(failureMessage(failure)); }
    finally { setPending(''); }
  }
  async function selectPhotos(nextSlots: string[], message: string) {
    if (pending || locked) return;
    setPending('photos'); setError(''); setNotice('');
    const next = { ...data, photos: nextSlots.filter(Boolean) };
    try { await saveData(next); setData(next); setPhotoSlots(nightSky ? next.photos : nextSlots); setNotice(message); }
    catch (failure) { setError(failureMessage(failure)); }
    finally { setPending(''); }
  }
  async function selectMusic(nextSlots: string[], message: string, useExisting = useExistingSongs || !nextSlots.some(Boolean)) {
    if (pending || locked) return;
    setPending('music'); setError(''); setNotice('');
    const next = withMelodyMusic(data, nextSlots, useExisting);
    try { await saveData(next); setData(next); setMusicSlots(nextSlots); setNotice(message); }
    catch (failure) { setError(failureMessage(failure)); }
    finally { setPending(''); }
  }
  async function remove(upload: Upload) {
    if (pending || locked) return;
    if (template && ((data.photos || []).includes(upload.id) || selectedMusic.includes(upload.id))) { setError('Remove this file from its photo or music slot before deleting the private upload.'); return; }
    setPending(upload.id); setError(''); setNotice('');
    const next = { ...data, photos: (data.photos || []).filter(id => id !== upload.id), videos: (data.videos || []).filter(id => id !== upload.id), music: data.music === upload.id ? null : data.music, document: data.document === upload.id ? null : data.document };
    try {
      if (!template) { await saveData(next); setData(next); }
      await backendRequest('uploads.delete', { upload_id: upload.id });
      setRecord(previous => previous ? { ...previous, uploads: previous.uploads.filter(item => item.id !== upload.id) } : previous);
      setNotice('File removed from your draft.');
    } catch (failure) { setError(failureMessage(failure)); }
    finally { setPending(''); }
  }
  async function prepareDownload(upload: Upload) {
    if (pending) return;
    setPending(upload.id); setError('');
    try { const result = await backendRequest<{ signed_url: string }>('uploads.read', { upload_id: upload.id }); setDownloads(previous => ({ ...previous, [upload.id]: result.signed_url })); }
    catch (failure) { setError(failureMessage(failure)); }
    finally { setPending(''); }
  }
  if (pending === 'load') return <LoadingSkeleton variant="form" label="Loading your private personalization…" />;
  if (record && hasGiftEditor(template)) return locked ? <SavedPersonalisation record={record} />
    : <Link className={styles.button} to={`/personalise/${template}?order=${encodeURIComponent(orderId)}#personalisation`}>Continue personalising your gift</Link>;
  if (record && template && locked && summaryWhenLocked) return <>
    {notice && <p role="status" className={styles.notice}>{notice}</p>}
    <SavedPersonalisation record={record} />
  </>;
  const fieldDisabled = locked || Boolean(pending);
  const recipientLabel = nightSky ? 'Recipient’s name' : 'Their name';
  const recipientField = <label>{recipientLabel}
    <input aria-label={recipientLabel} aria-required={Boolean(template)} maxLength={120} value={data.recipient || ''} onChange={event => setData(previous => ({ ...previous, recipient: event.target.value }))} disabled={fieldDisabled} placeholder={holdV2 ? undefined : 'The person this is for'} />
  </label>;
  const senderField = (!template || holdV2 || valentineV2) && <label>Your name
    <input aria-label="Your name" aria-required={Boolean(template)} maxLength={120} value={data.sender || ''} onChange={event => setData(previous => ({ ...previous, sender: event.target.value }))} disabled={fieldDisabled} placeholder={holdV2 ? undefined : 'Who it’s from'} />
  </label>;
  const messageLabel = holdV2 ? holdFormCopy.letterLabel : 'Your message';
  const messageField = <label>{messageLabel}
    <textarea aria-label={messageLabel} aria-required={Boolean(template)} aria-describedby={`${holdV2 ? `${id}-letter-hint ` : ''}${id}-message-count`} rows={5} maxLength={messageLimit} value={data.message || ''} onChange={event => setData(previous => ({ ...previous, message: event.target.value }))} disabled={fieldDisabled} placeholder={holdV2 ? undefined : 'Something only you would say…'} />
    {holdV2 && <span className={styles.hint} id={`${id}-letter-hint`}>{holdFormCopy.letterHint}</span>}
    <span id={`${id}-message-count`} className={styles.counter}>{(data.message || '').length.toLocaleString()} / {messageLimit.toLocaleString()}</span>
  </label>;
  const finalMessageLabel = holdV2 ? holdFormCopy.hugMessageLabel : 'Message after they tap Yes';
  const finalMessageField = <label>{finalMessageLabel} <span className={styles.optional}>(optional)</span>
    <textarea aria-label={`${finalMessageLabel} (optional)`} aria-describedby={`${id}-final-message-hint`} rows={3} maxLength={1000} value={data.final_message || ''} onChange={event => setData(previous => ({ ...previous, final_message: event.target.value }))} disabled={fieldDisabled} />
    <span className={styles.fieldMeta}><span id={`${id}-final-message-hint`}>{holdV2 ? holdFormCopy.hugMessageHint : 'Shown below the celebration heading.'}</span><span>{(data.final_message || '').length.toLocaleString()} / 1,000</span></span>
  </label>;
  const pinLabel = holdV2 ? `${holdFormCopy.pinLabel} (optional)` : 'Optional gift PIN';
  const pinField = <label className={styles.pin}>{pinLabel}
    <input aria-label={pinLabel} type="password" autoComplete="new-password" inputMode="numeric" pattern={giftPinPattern} minLength={giftPinLength} maxLength={giftPinLength} value={pin} onChange={event => setPin(event.target.value)} disabled={Boolean(pending)} placeholder={holdV2 ? undefined : '4 digits'} aria-describedby={`${id}-pin-hint`} />
    <span className={styles.hint} id={`${id}-pin-hint`}>{holdV2 && `${holdFormCopy.pinHint} `}Leave blank to keep your current PIN.</span>
  </label>;
  return <div className={styles.editor}>
    {record && <>
      {locked && <p className={styles.notice}>Content locked {new Date(record.personalization.locked_at!).toLocaleString()}. Your words and files are preserved for this order.</p>}
      <form className={styles.form} onSubmit={save} aria-label={template ? `${template} personalization` : 'Gift personalization'}>
        {holdV2 && <section className={styles.section} aria-labelledby={`${id}-names`}>
          <div className={styles.sectionHeading}><h4 id={`${id}-names`}>{holdFormSections.names.title}</h4><p>{holdFormCopy.namesHint}</p></div>
          <div className={styles.names}>{senderField}{recipientField}</div>
        </section>}
        {!warmV2 && !holdV2 && <section className={styles.section} aria-labelledby={`${id}-words`}>
          <div className={styles.sectionHeading}><h4 id={`${id}-words`}>Your words</h4><p>{template ? 'Fields are required unless marked optional.' : 'Add the details you’d like to include.'}</p></div>
          <div className={styles.names}>{recipientField}{senderField}</div>
          {nightSky && <label>Our Story<textarea aria-required="true" aria-describedby={`${id}-story-count`} rows={5}
            value={data.story || ''} onChange={event => setData(previous => ({ ...previous, story: limitNightSkyStory(event.target.value) }))}
            disabled={locked || Boolean(pending)} /><span id={`${id}-story-count`} className={styles.counter}>{Array.from(data.story || '').length.toLocaleString()} / {nightSkyLimits.story.toLocaleString()}</span></label>}
          {!nightSky && !promisesV2 && messageField}
          {promisesV2 && <section className={styles.stack} aria-label="Your five promises"><div className={styles.subheading}><h4>Your five promises</h4><p>Each promise goes with the photo in the same numbered slot.</p></div>{emptySlots(5).map((_, index) => <label key={index}>Promise {index + 1}<textarea aria-label={`Promise ${index + 1}`} aria-required="true" rows={3} maxLength={1000} value={data.promises?.[index] || ''} onChange={event => setData(previous => ({ ...previous, promises: emptySlots(5).map((_, slot) => slot === index ? event.target.value : previous.promises?.[slot] || '') }))} disabled={locked || Boolean(pending)} placeholder="I promise…" /><span className={styles.counter}>{(data.promises?.[index] || '').length.toLocaleString()} / 1,000</span></label>)}</section>}
          {melodyV2 && <label>Instagram reply username <span className={styles.optional}>(optional)</span><input aria-label="Instagram reply username (optional)" aria-describedby={`${id}-instagram-hint`} aria-invalid={Boolean(data.instagram && !/^[A-Za-z0-9._]+$/.test(data.instagram))} maxLength={30} value={data.instagram || ''} onChange={event => setData(previous => ({ ...previous, instagram: event.target.value }))} disabled={locked || Boolean(pending)} autoCapitalize="none" spellCheck={false} placeholder="reply.username" /><span id={`${id}-instagram-hint`} className={styles.hint}>Enter the username that should receive their reply, without @ or a link.</span>{data.instagram && !/^[A-Za-z0-9._]+$/.test(data.instagram) && <span className={styles.error}>Use letters, numbers, periods or underscores.</span>}</label>}
          {valentineV2 && <>
            <section className={styles.stack} aria-label="Your timeline">
              <div className={styles.subheading}><h4>Your timeline</h4><p>Your first meeting date starts the live counter in the gift.</p></div>
              {valentineMilestones.map(({ date, note, label, prompt }) => <div key={date}>
                <label>{label}<input aria-required="true" type="date" min="0001-01-01" max="9999-12-31" value={data[date] || ''} onChange={event => setData(previous => ({ ...previous, [date]: event.target.value }))} disabled={locked || Boolean(pending)} /></label>
                <OptionalValentineFields label="Add a note" filled={Boolean(data[note])}>
                  <label>{label} note <span className={styles.hint}>{prompt}</span>
                    <textarea rows={2} maxLength={valentineLimits.note} value={data[note] || ''} disabled={locked || Boolean(pending)} onChange={event => setData(previous => ({ ...previous, [note]: event.target.value }))} />
                  </label>
                </OptionalValentineFields>
              </div>)}
            </section>
            <label>Message under the scratch card<textarea aria-label="Message under the scratch card" aria-required="true" rows={3} maxLength={1000} value={data.promise || ''} onChange={event => setData(previous => ({ ...previous, promise: event.target.value }))} disabled={locked || Boolean(pending)} /></label>
            <section className={styles.stack} aria-label="Your bucket list">
              <div className={styles.subheading}><h4>Your bucket list</h4><p>The gift shows only the items you fill in.</p></div>
              <label>Item 1<input aria-label="Item 1" aria-required="true" maxLength={valentineLimits.bucketItem} value={data.bucket_list || ''} onChange={event => setData(previous => ({ ...previous, bucket_list: event.target.value }))} disabled={locked || Boolean(pending)} placeholder="Watch the sunrise together" /></label>
              <OptionalValentineFields label="Add more items" filled={Boolean(data.bucket_list_extra?.some(Boolean))}>
                {['Try a new café', 'Make a playlist together'].map((placeholder, index) => <label key={index}>
                  Item {index + 2} <span className={styles.optional}>(optional)</span>
                  <input maxLength={valentineLimits.bucketItem} placeholder={placeholder} value={data.bucket_list_extra?.[index] || ''} disabled={locked || Boolean(pending)} onChange={event => setData(previous => ({ ...previous, bucket_list_extra: Array.from({ length: valentineLimits.extraItems }, (_, slot) => slot === index ? event.target.value : previous.bucket_list_extra?.[slot] || '') }))} />
                </label>)}
              </OptionalValentineFields>
            </section>
          </>}
          {valentineV2 && finalMessageField}
        </section>}
        {nightSky && <section className={styles.section} aria-labelledby={`${id}-special-dates`}>
          <div className={styles.sectionHeading}><h4 id={`${id}-special-dates`}>Special dates <span className={styles.optional}>(optional)</span></h4><p>Add up to twelve dates in the order you want them to appear.</p></div>
          <SpecialDatesFields dates={data.dates || []} onChange={dates => setData(previous => ({ ...previous, dates }))}
            locked={locked} disabled={locked || Boolean(pending)} className={styles.dates} buttonClass={styles.textButton} />
        </section>}
        {template ? <>
          {photoCount > 0 && <section className={styles.section} aria-labelledby={`${id}-photos`}>
          <div className={styles.sectionHeading}><h4 id={`${id}-photos`}>{holdV2 ? holdFormSections.photos.title : nightSky ? 'Memory photos' : 'Your five photo memories'}</h4><p>{holdV2 ? holdFormCopy.photosHint : nightSky ? 'Add one to eight photos. They appear in the order you upload them.' : warmV2 ? 'Just your photos. The words and music are already included.' : 'Add different photos in the order you’d like them to appear.'}</p><p>JPG, PNG or WebP · 10 MB each</p></div>
            <div className={styles.mediaSlots}>{(nightSky && !locked && photoSlots.length < photoCount ? [...photoSlots, ''] : photoSlots).map((photoId, index) => {
              const file = photoFiles.find(item => item.id === photoId), number = index + 1;
              return <fieldset className={styles.mediaSlot} key={index}><legend>Photo {number}</legend><div className={styles.slotBody}>
                <p className={styles.filename} title={file?.filename}>{file ? file.filename : 'No photo selected'}</p>
                {!locked && <>
                  <FilePicker label={`Upload photo ${number}`} caption={file ? 'Replace' : 'Add photo'} accept={photoTypes} disabled={Boolean(pending)} onFile={file => void upload(file, index)} />
                  {!nightSky && photoFiles.length > 0 && <label className={styles.libraryChoice}><span className={styles.srOnly}>Choose photo {number}</span><select aria-label={`Choose photo ${number}`} value={photoId} disabled={Boolean(pending)} onChange={event => void selectPhotos(photoSlots.map((value, slot) => slot === index ? event.target.value : value), `Photo ${number} selected.`)}><option value="">Choose an uploaded photo</option>{photoFiles.filter(item => item.id === photoId || !photoSlots.includes(item.id)).map(item => <option key={item.id} value={item.id}>{item.id === photoId ? 'Choose another upload' : item.filename}</option>)}</select></label>}
                  {file && <div className={styles.actions}>
                    {!nightSky && index > 0 && <button className={styles.iconButton} type="button" title="Move earlier" aria-label={`Move photo ${number} earlier`} disabled={Boolean(pending)} onClick={() => { const next = [...photoSlots]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; void selectPhotos(next, 'Photo order updated.'); }}>↑</button>}
                    {!nightSky && index < photoCount - 1 && <button className={styles.iconButton} type="button" title="Move later" aria-label={`Move photo ${number} later`} disabled={Boolean(pending)} onClick={() => { const next = [...photoSlots]; [next[index + 1], next[index]] = [next[index], next[index + 1]]; void selectPhotos(next, 'Photo order updated.'); }}>↓</button>}
                    <button className={styles.iconButton} type="button" title="Remove photo" aria-label={`Remove photo ${number}`} disabled={Boolean(pending)} onClick={() => void selectPhotos(photoSlots.map((value, slot) => slot === index ? '' : value), `Photo ${number} removed from the draft. Its private upload can be selected again.`)}>×</button>
                  </div>}
                </>}
              </div></fieldset>;
            })}</div>
            {!locked && <p className={styles.hint}>{photoSlots.filter(Boolean).length} of {photoCount} photos selected.{!nightSky && " Replacing or removing a photo keeps the other slots in place."}</p>}
          </section>}
          {melodyV2 && <section className={styles.section} aria-labelledby={`${id}-music`}>
            <div className={styles.sectionHeading}><h4 id={`${id}-music`}>Your music <span className={styles.optional}>(optional)</span></h4><p>Up to two songs, in the order they should play. {musicFileHint}</p></div>
            <div className={styles.mediaSlots}>{musicSlots.map((musicId, index) => {
              const file = musicFiles.find(item => item.id === musicId), number = index + 1;
              return <fieldset className={styles.mediaSlot} key={index}><legend>Music {number}</legend><div className={styles.slotBody}>
                <p className={styles.filename} title={file?.filename}>{file?.filename || 'No music selected'}</p>
                {!locked && <>
                  <FilePicker label={`Upload music ${number}`} caption={file ? 'Replace' : 'Add music'} accept={musicFileAccept} disabled={Boolean(pending)} onFile={file => void upload(file, undefined, index)} />
                  {musicFiles.length > 0 && <label className={styles.libraryChoice}><span className={styles.srOnly}>Choose music {number}</span><select aria-label={`Choose music ${number}`} value={musicId} disabled={Boolean(pending)} onChange={event => {
                    const selection = event.target.value;
                    void selectMusic(musicSlots.map((value, slot) => slot === index ? selection : value),
                      selection ? `Music ${number} selected.` : 'Music removed from this draft.', selection ? false : undefined);
                  }}><option value="">Choose an uploaded song</option>{musicFiles.filter(item => item.id === musicId || !musicSlots.includes(item.id)).map(item => <option key={item.id} value={item.id}>{item.id === musicId ? 'Choose another upload' : item.filename}</option>)}</select></label>}
                  {file && <div className={styles.actions}>
                    <button className={styles.iconButton} type="button" title={index ? 'Move earlier' : 'Move later'} aria-label={`Move music ${number} ${index ? 'earlier' : 'later'}`} disabled={Boolean(pending)} onClick={() => void selectMusic([...musicSlots].reverse(), 'Music order updated.')}>{index ? '↑' : '↓'}</button>
                    <button className={styles.iconButton} type="button" title="Remove music" aria-label={`Remove music ${number}`} disabled={Boolean(pending)} onClick={() => void selectMusic(musicSlots.map((value, slot) => slot === index ? '' : value), `Music ${number} removed from the draft. Its private upload can be selected again.`)}>×</button>
                  </div>}
                </>}
              </div></fieldset>;
            })}</div>
            <div>
              <label className={styles.check}>
                <input type="checkbox" checked={useExistingSongs} disabled={locked || Boolean(pending)}
                  aria-describedby={musicChoiceHint ? `${id}-music-choice` : undefined}
                  onChange={event => { setData(withMelodyMusic(data, musicSlots, event.target.checked)); setNotice(''); }} />
                <span>Use existing songs</span>
              </label>
              {musicChoiceHint && <p id={`${id}-music-choice`} className={styles.hint}>{musicChoiceHint}</p>}
            </div>
          </section>}
          {!locked && unusedFiles.length > 0 && <details className={styles.library}><summary>Unused private uploads ({unusedFiles.length})</summary><p className={styles.hint}>Files you haven’t selected. Delete any you no longer need to make room for new uploads.</p><ul className={styles.files}>{unusedFiles.map(file => <li key={file.id}><span>{file.filename}<small>{(file.size_bytes / 1024 / 1024).toFixed(1)} MB</small></span><button className={styles.textButton} type="button" aria-label={`Delete unused ${file.filename}`} disabled={Boolean(pending)} onClick={() => void remove(file)}>Delete</button></li>)}</ul></details>}
        </> : <section className={styles.section} aria-label="Private files">
          <div className={styles.sectionHeading}><h4>Private files</h4><p>Photos or PDFs · 10 MB. Music · 20 MB. MP4 video · 30 MB.</p></div>
          {record.uploads.length ? <ul className={styles.files}>{record.uploads.map(file => <li key={file.id}><span>{file.filename}<small>{(file.size_bytes / 1024 / 1024).toFixed(1)} MB · {file.status}</small></span><div className={styles.actions}>{file.status === 'ready' && (downloads[file.id] ? <a className={styles.textButton} href={downloads[file.id]} target="_blank" rel="noreferrer">Open private file</a> : <button className={styles.textButton} type="button" disabled={Boolean(pending)} onClick={() => void prepareDownload(file)}>Prepare private link</button>)}{!locked && <button className={styles.textButton} type="button" disabled={Boolean(pending)} onClick={() => void remove(file)}>Remove file</button>}</div></li>)}</ul> : <p className={styles.hint}>No files uploaded.</p>}
          {!locked && <FilePicker label="Add a file" caption="Add a file" accept={uploadTypes} disabled={Boolean(pending)} onFile={file => void upload(file)} />}
        </section>}
        {holdV2 && <>
          <section className={styles.section} aria-labelledby={`${id}-words`}>
            <div className={styles.sectionHeading}><h4 id={`${id}-words`}>{holdFormSections.words.title}</h4></div>
            {messageField}
          </section>
          <section className={styles.section} aria-labelledby={`${id}-finishing`}>
            <div className={styles.sectionHeading}><h4 id={`${id}-finishing`}>{holdFormSections.finishing.title}</h4></div>
            {finalMessageField}
            {!locked && pinField}
          </section>
        </>}
        {!locked && <>
          {!holdV2 && pinField}
          <section className={styles.review} aria-labelledby={`${id}-review`}>
            <h4 id={`${id}-review`}>Ready when you are</h4>
            <label className={styles.check}><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} disabled={Boolean(pending)} /><span>I have checked my words and files. Lock this content for my order.</span></label>
            <div className={styles.reviewActions}><button className={styles.secondary} type="submit" disabled={Boolean(pending)}>{pending === 'save' ? <LoadingIndicator>Saving…</LoadingIndicator> : 'Save draft'}</button><button className={styles.button} type="button" disabled={!confirmed || Boolean(pending) || !canLock} onClick={() => void lock()}>{pending === 'lock' ? <LoadingIndicator>Locking…</LoadingIndicator> : 'Lock reviewed content'}</button></div>
            {template && !canLock && <p className={styles.hint}>{!nightSky && photoCount > 0 && !hasAllPhotos ? `Add all ${photoCount} photos${warmV2 ? '' : ' and complete your words'} before locking.` : 'Complete the required fields before locking. You can save a draft at any time.'}</p>}
            <p className={styles.hint}>Saving or locking doesn’t take payment, create your gift or start hosting.</p>
          </section>
        </>}
      </form>
    </>}
    <div className={styles.feedback}>
      {error && <p role="alert" className={styles.error}>{error}</p>}
      {!record && error && <button className={styles.secondary} type="button" onClick={() => setLoadAttempt(value => value + 1)}>Try again</button>}
      {notice && <p role="status" className={styles.success}>{notice}</p>}
      {pending && pending !== 'load' && <p className={styles.muted}><LoadingIndicator>{pending === 'prepare-music' ? 'Preparing your song…' : pending === 'upload' ? 'Uploading your private file…' : 'Saving your changes…'}</LoadingIndicator></p>}
    </div>
  </div>;
}
