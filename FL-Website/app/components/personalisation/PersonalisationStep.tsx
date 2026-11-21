import { LoadingIndicator } from '../LoadingSkeleton';
import { cloneElement, isValidElement, useId, useState, type ChangeEvent, type ReactElement, type ReactNode } from 'react';
import { musicFileAccept } from '../../lib/music-preparation';
import { giftPinLength, giftPinPattern, limitNightSkyStory, nightSkyLimits } from '../../lib/personalization';
import { gifts, messageCharacterLimit, type Draft } from './model';
import { SpecialDatesFields } from '../SpecialDatesFields';
import { Icon } from './icons';


export type PersonalisationStepProps = { draft: Draft; onChange: (draft: Draft) => void; errors: Record<string, string>; locked: boolean; onPhoto: (file: File, index: number) => Promise<void>; onMusic: (file: File, index: number) => Promise<void>; photoUrls: Record<string, string>; musicUrls?: Record<string, string>; busyMedia: boolean };
function ErrorText({ field, errors }: { field: string; errors: Record<string, string> }) {
  return errors[field] ? <span id={`error-${field}`} className="field-error" role="alert">{errors[field]}</span> : null;
}
async function readPickedPhoto(file: File): Promise<File> {
  // Read gallery bytes before size/lastModified: Android picker metadata can
  // change between reads and invalidate file-backed blob URLs (crbug 40123366).
  const reader = file.stream().getReader();
  const parts: BlobPart[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 10 * 1024 * 1024) throw new Error('Choose a photo smaller than 10 MB.');
      parts.push(value);
    }
    return new File(parts, file.name, { type: file.type, lastModified: file.lastModified });
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
export function Field({ label, name, errors, children, optional = false, hint }: { label: string; name: string; errors: Record<string, string>; children: ReactNode; optional?: boolean; hint?: string }) {
  const labelId = useId();
  const descriptions = [hint ? `${labelId}-hint` : '', errors[name] ? `error-${name}` : ''].filter(Boolean).join(' ');
  const control = isValidElement(children) ? cloneElement(children as ReactElement<Record<string, unknown>>, { 'aria-labelledby': labelId, 'aria-describedby': descriptions || undefined }) : children;
  return <label className="field"><span className="field-label" id={labelId}>{label}{optional && <span className="optional">Optional</span>}</span>{control}{hint && <span id={`${labelId}-hint`} className="field-hint">{hint}</span>}<ErrorText field={name} errors={errors} /></label>;
}
export function PersonalisationStep({ draft, onChange, errors, locked, onPhoto, onMusic, photoUrls, musicUrls = {}, busyMedia }: PersonalisationStepProps) {
  const gift = gifts.find(g => g.key === draft.giftKey)!;
  const messageLabel = draft.giftKey === 'hold-me-close' ? 'Your letter' : draft.giftKey === 'melody-secret' ? 'Proposal message' : 'Your message';
  const messageLimit = messageCharacterLimit(draft.giftKey);
  const nightSky = draft.giftKey === 'night-sky-love';
  const photoSlots = nightSky ? Math.min(gift.photoCount, draft.photos.length + (locked ? 0 : 1)) : gift.photoCount;
  const [photoError, setPhotoError] = useState('');
  const [busyPhoto, setBusyPhoto] = useState<number | null>(null);
  const patch = <K extends keyof Draft>(key: K, value: Draft[K]) => onChange({ ...draft, [key]: value });
  const invalid = (name: string) => ({ 'aria-invalid': Boolean(errors[name]), 'aria-describedby': errors[name] ? `error-${name}` : undefined });
  async function choosePhoto(event: ChangeEvent<HTMLInputElement>, index: number) {
    const input = event.currentTarget, file = input.files?.[0]; if (!file || locked || busyMedia) { input.value = ''; return; }
    setPhotoError(''); setBusyPhoto(index);
    try {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Choose a JPG, PNG or WebP photo.');
      await onPhoto(await readPickedPhoto(file), index);
    } catch (error) { setPhotoError(error instanceof Error ? error.message : 'This photo could not be uploaded. Please try another.'); }
    finally { input.value = ''; setBusyPhoto(null); }
  }
  function movePhoto(index: number, delta: number) {
    const photos = Array.from({ length: gift.photoCount }, (_, i) => draft.photos[i] || '');
    [photos[index], photos[index + delta]] = [photos[index + delta], photos[index]];
    patch('photos', photos);
  }
  async function chooseMusic(event: ChangeEvent<HTMLInputElement>, index: number) {
    const file = event.target.files?.[0]; event.target.value = ''; if (!file || locked || busyMedia) return;
    setPhotoError('');
    try {
      await onMusic(file, index);
    } catch (error) { setPhotoError(error instanceof Error ? error.message : 'This song could not be uploaded. Please try another.'); }
  }
  function removeMusic(index: number) {
    onChange({ ...draft, musicIds: draft.musicIds.filter((_, i) => i !== index), musicNames: draft.musicNames.filter((_, i) => i !== index) });
  }
  function moveMusic(index: number, delta: number) {
    const musicIds = [...draft.musicIds], musicNames = [...draft.musicNames];
    [musicIds[index], musicIds[index + delta]] = [musicIds[index + delta], musicIds[index]];
    [musicNames[index], musicNames[index + delta]] = [musicNames[index + delta], musicNames[index]];
    onChange({ ...draft, musicIds, musicNames });
  }
  return <div className="personalisation-fields">
    {locked && <div className="notice"><Icon name="lock" /><p>Your personalisation is finalised for this order. You can review it here while you complete payment.</p></div>}
    {draft.giftKey !== 'warm-of-kiss' && <section className="form-section">
      <h2>The {gift.hasSender ? 'two of you' : 'person it’s for'}</h2>
      <div className={gift.hasSender ? 'field-pair' : ''}>
        <Field label={nightSky ? "Recipient’s name" : "Their name"} name="recipient" errors={errors}><input id="recipient" aria-required={nightSky || undefined} maxLength={120} autoComplete="off" value={draft.recipient} placeholder="Someone special" disabled={locked} onChange={e => patch('recipient', e.target.value)} {...invalid('recipient')} /></Field>
        {gift.hasSender && <Field label="Your name" name="sender" errors={errors}><input id="sender" maxLength={120} autoComplete="off" value={draft.sender} placeholder="Who it’s from" disabled={locked} onChange={e => patch('sender', e.target.value)} {...invalid('sender')} /></Field>}
      </div>
    </section>}
    {nightSky && <section className="form-section">
      <Field label="Our Story" name="story" errors={errors}>
        <textarea id="story" rows={7} aria-required="true" value={draft.story || ''} disabled={locked}
          onChange={e => patch('story', limitNightSkyStory(e.target.value))} {...invalid('story')} />
      </Field>
      <p className="field-hint">{Array.from(draft.story || '').length.toLocaleString()} / {nightSkyLimits.story.toLocaleString()}</p>
    </section>}
    {gift.hasLetter && <section className="form-section letter-section">
      <h2>A little love, in your words</h2>
      <Field label={messageLabel} name="message" errors={errors}>
        <textarea id="message" rows={7} maxLength={messageLimit} value={draft.message} placeholder="Start with a little thing you love about them…" disabled={locked} onChange={e => patch('message', e.target.value)} {...invalid('message')} />
      </Field>
      <div className="field-meta"><span>It doesn’t have to be perfect. It just has to be yours.</span><span>{draft.message.length.toLocaleString()} / {messageLimit.toLocaleString()}</span></div>
    </section>}
    {draft.giftKey === 'promises-i-made' && <section className="form-section"><h2>Five promises, just for them</h2><p className="section-description">Each promise appears beside the photo with the same number.</p><div className="promise-fields">{Array.from({ length: 5 }, (_, index) => <Field key={index} label={`Promise ${index + 1}`} name={`promises.${index}`} errors={errors}><textarea rows={2} maxLength={1000} disabled={locked} value={draft.promises[index] || ''} placeholder="I promise…" onChange={e => patch('promises', Array.from({ length: 5 }, (_, i) => i === index ? e.target.value : draft.promises[i] || ''))} {...invalid(`promises.${index}`)} /></Field>)}</div></section>}
    {draft.giftKey === 'valentine-edition' && <section className="form-section"><h2>Your story, so far</h2><div className="date-fields">{([['meeting', 'First meeting'], ['date', 'First date'], ['proposal', 'Proposal day']] as const).map(([key, label]) => <Field key={key} label={label} name={`dates.${key}`} errors={errors}><input type="date" value={draft.dates[key]} disabled={locked} onChange={e => patch('dates', { ...draft.dates, [key]: e.target.value })} {...invalid(`dates.${key}`)} /></Field>)}</div><Field label="A promise for your next chapter" name="promise" errors={errors}><textarea rows={2} maxLength={1000} value={draft.promise} disabled={locked} onChange={e => patch('promise', e.target.value)} {...invalid('promise')} /></Field><Field label="Your together bucket list" name="bucketList" errors={errors}><textarea rows={3} maxLength={2000} value={draft.bucketList} disabled={locked} onChange={e => patch('bucketList', e.target.value)} {...invalid('bucketList')} /></Field></section>}
    {gift.photoCount > 0 && <section className="form-section photo-section" id="photos-section">
      <div className="section-title-line"><h2>{nightSky ? 'Memory photos' : 'Your photo memories'}</h2><span>{draft.photos.filter(Boolean).length} / {gift.photoCount}</span></div>
      <p className="section-description">{nightSky ? 'Add one to eight photos. They appear in the order you upload them.' : gift.photoCount === 3 ? 'Three little moments. In the order you want to remember them.' : 'Five favourite moments. In the order you want to remember them.'}</p>
      <div className={`photo-grid count-${gift.photoCount}`}>{Array.from({ length: photoSlots }, (_, index) => <div className="photo-slot" key={index}>
        <div className={`photo-frame ${draft.photos[index] ? 'has-photo' : ''}`} aria-busy={busyPhoto === index}>
          {draft.photos[index] ? photoUrls[draft.photos[index]] ? <img key={draft.photos[index]} className="memory-image" src={photoUrls[draft.photos[index]]} alt={`Memory ${index + 1}`} decoding="async" /> : <div className="empty-photo"><Icon name="image" size={26} /><span>Photo saved privately</span></div> : <div className="empty-photo"><Icon name="image" size={26} /><span>Add a memory</span></div>}
          <span className="photo-number">{index + 1}</span>
          {!locked && draft.photos[index] && <button type="button" className="photo-remove" disabled={busyMedia} aria-label={`Remove photo ${index + 1}`} onClick={() => patch('photos', nightSky ? draft.photos.filter((_, i) => i !== index) : draft.photos.map((p, i) => i === index ? '' : p))}><Icon name="close" size={13} /></button>}
        </div>
        {!locked && <label className="photo-choose"><Icon name={draft.photos[index] ? 'replace' : 'plus'} size={15} /><span>{busyPhoto === index ? <LoadingIndicator>Preparing…</LoadingIndicator> : draft.photos[index] ? 'Replace' : 'Add photo'}</span><input className="sr-only" aria-label={`Choose photo ${index + 1}`} type="file" accept="image/jpeg,image/png,image/webp" disabled={busyMedia || busyPhoto !== null} onChange={e => void choosePhoto(e, index)} /></label>}
        {!nightSky && !locked && draft.photos[index] && <div className="photo-order"><button type="button" disabled={busyMedia || index === 0} aria-label={`Move photo ${index + 1} earlier`} onClick={() => movePhoto(index, -1)}><Icon name="back" size={13} /></button><span>Reorder</span><button type="button" disabled={busyMedia || index === gift.photoCount - 1} aria-label={`Move photo ${index + 1} later`} onClick={() => movePhoto(index, 1)}><Icon name="arrow" size={13} /></button></div>}
      </div>)}</div>
      <ErrorText field="photos" errors={errors} />
      <p className="field-hint">JPG, PNG or WebP · Up to 10 MB each · Your photos are stored privately.</p>
    </section>}
    {nightSky && <section className="form-section">
      <h2>Special dates <span className="optional">Optional</span></h2>
      <p className="section-description">Add up to twelve dates in the order you want them to appear.</p>
      <SpecialDatesFields dates={draft.specialDates || []} onChange={dates => patch('specialDates', dates)}
        locked={locked} disabled={locked} className="date-fields" labelClass="field" buttonClass="quiet-button" />
      <ErrorText field="specialDates" errors={errors} />
    </section>}
    {gift.musicCount > 0 && <section className="form-section"><h2>A song that feels like you <span className="optional">Optional</span></h2><p className="section-description">{gift.musicCount === 1 ? 'One song, if you’d like.' : 'Up to two songs, in the order they should play.'}</p>{Array.from({ length: gift.musicCount }, (_, index) => <div className="music-slot" key={index}><div className="music-row"><Icon name="music" /><div><strong>{draft.musicNames[index] || `Song ${index + 1}`}</strong><span>MP3 or M4A · Up to 20 MB</span></div>{!locked && <label className="text-button music-choose">{draft.musicNames[index] ? 'Replace' : 'Choose file'}<input aria-label={`Choose song ${index + 1}`} className="sr-only" type="file" accept={musicFileAccept} disabled={busyMedia} onChange={e => void chooseMusic(e, index)} /></label>}</div>{draft.musicIds[index] && musicUrls[draft.musicIds[index]] && <audio controls preload="none" src={musicUrls[draft.musicIds[index]]} className="audio-preview" aria-label={`Selected song ${index + 1} preview`} />}{!locked && draft.musicIds[index] && <div className="music-actions"><button type="button" className="quiet-button" disabled={busyMedia} aria-label={`Remove song ${index + 1}`} onClick={() => removeMusic(index)}><Icon name="trash" size={14} />Remove</button>{gift.musicCount > 1 && <><button type="button" className="quiet-button" disabled={busyMedia || index === 0} aria-label={`Move song ${index + 1} earlier`} onClick={() => moveMusic(index, -1)}><Icon name="back" size={14} />Earlier</button><button type="button" className="quiet-button" disabled={busyMedia || index >= draft.musicIds.length - 1} aria-label={`Move song ${index + 1} later`} onClick={() => moveMusic(index, 1)}>Later<Icon name="arrow" size={14} /></button></>}</div>}</div>)}<ErrorText field="musicNames" errors={errors} /><p className="field-hint">Your songs are stored privately with your gift.</p></section>}
    {!nightSky && <div className="form-section optional-fields">
      {(draft.giftKey === 'hold-me-close' || draft.giftKey === 'valentine-edition') && <Field label="One last little message" name="finalMessage" errors={errors} optional><textarea rows={2} maxLength={1000} value={draft.finalMessage} disabled={locked} placeholder="Until our next adventure…" onChange={e => patch('finalMessage', e.target.value)} {...invalid('finalMessage')} /></Field>}
      {draft.giftKey === 'melody-secret' && <Field label="Instagram reply username" name="instagram" errors={errors} optional hint="Enter the username that should receive their reply, without @ or a link."><input value={draft.instagram} maxLength={30} disabled={locked} placeholder="reply.username" onChange={e => patch('instagram', e.target.value)} {...invalid('instagram')} /></Field>}
      <Field label="Gift PIN" name="pin" errors={errors} optional hint="Use 4 digits. Your PIN is protected and cannot be read back after saving."><input type="password" autoComplete="new-password" inputMode="numeric" pattern={giftPinPattern} minLength={giftPinLength} maxLength={giftPinLength} value={draft.pin} disabled={locked} placeholder="4 digits" onChange={e => patch('pin', e.target.value)} {...invalid('pin')} /></Field>
    </div>}
    {photoError && <div className="notice error-notice" role="alert"><Icon name="image" /><p>{photoError}</p><button type="button" className="icon-button" aria-label="Dismiss file error" onClick={() => setPhotoError('')}><Icon name="close" size={16} /></button></div>}
  </div>;
}
