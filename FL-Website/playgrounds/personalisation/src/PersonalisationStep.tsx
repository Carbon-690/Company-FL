import { cloneElement, isValidElement, useEffect, useId, useRef, useState, type ChangeEvent, type ReactElement, type ReactNode } from 'react';
import { gifts, type Draft } from './samples';
import { Icon } from './icons';
import { MemoryImage } from './MemoryImage';

type Props = { draft: Draft; onChange: (draft: Draft) => void; errors: Record<string, string>; locked: boolean };
function ErrorText({ field, errors }: { field: string; errors: Record<string, string> }) {
  return errors[field] ? <span id={`error-${field}`} className="field-error" role="alert">{errors[field]}</span> : null;
}
export function Field({ label, name, errors, children, optional = false, hint }: { label: string; name: string; errors: Record<string, string>; children: ReactNode; optional?: boolean; hint?: string }) {
  const labelId = useId();
  const descriptions = [hint ? `${labelId}-hint` : '', errors[name] ? `error-${name}` : ''].filter(Boolean).join(' ');
  const control = isValidElement(children) ? cloneElement(children as ReactElement<Record<string, unknown>>, { 'aria-labelledby': labelId, 'aria-describedby': descriptions || undefined }) : children;
  return <label className="field"><span className="field-label" id={labelId}>{label}{optional && <span className="optional">Optional</span>}</span>{control}{hint && <span id={`${labelId}-hint`} className="field-hint">{hint}</span>}<ErrorText field={name} errors={errors} /></label>;
}
async function localPhoto(file: File): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Choose a JPG, PNG or WebP photo.');
  if (file.size > 10 * 1024 * 1024) throw new Error('Choose a photo smaller than 10 MB.');
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const scale = Math.min(1, 1000 / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(img.width * scale)); canvas.height = Math.max(1, Math.round(img.height * scale));
    const context = canvas.getContext('2d'); if (!context) throw new Error('This browser could not prepare your photo.');
    context.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.8);
  } finally { URL.revokeObjectURL(url); }
}
export function PersonalisationStep({ draft, onChange, errors, locked }: Props) {
  const gift = gifts.find(g => g.key === draft.giftKey)!;
  const pairsPromisesAndPhotos = draft.giftKey === 'promises-i-made';
  const [photoError, setPhotoError] = useState('');
  const [busyPhoto, setBusyPhoto] = useState<number | null>(null);
  const [musicUrl, setMusicUrl] = useState('');
  const lastMusicUrl = useRef('');
  const latestDraft = useRef(draft); latestDraft.current = draft;
  const active = useRef(true);
  useEffect(() => () => { active.current = false; if (lastMusicUrl.current) URL.revokeObjectURL(lastMusicUrl.current); }, []);
  const patch = <K extends keyof Draft>(key: K, value: Draft[K]) => onChange({ ...draft, [key]: value });
  const invalid = (name: string) => ({ 'aria-invalid': Boolean(errors[name]), 'aria-describedby': errors[name] ? `error-${name}` : undefined });
  async function choosePhoto(event: ChangeEvent<HTMLInputElement>, index: number) {
    const file = event.target.files?.[0]; event.target.value = ''; if (!file) return;
    setPhotoError(''); setBusyPhoto(index);
    try {
      const source = await localPhoto(file);
      if (!active.current) return;
      const current = latestDraft.current;
      const photos = Array.from({ length: gift.photoCount }, (_, i) => i === index ? source : current.photos[i] || '');
      onChange({ ...current, photos });
    } catch (error) { setPhotoError(error instanceof Error ? error.message : 'This photo could not be opened. Please try another.'); }
    finally { setBusyPhoto(null); }
  }
  function movePhoto(index: number, delta: number) {
    const photos = Array.from({ length: gift.photoCount }, (_, i) => draft.photos[i] || '');
    [photos[index], photos[index + delta]] = [photos[index + delta], photos[index]];
    patch('photos', photos);
  }
  function chooseMusic(event: ChangeEvent<HTMLInputElement>, index: number) {
    const file = event.target.files?.[0]; event.target.value = ''; if (!file) return;
    if (!/\.(mp3|m4a)$/i.test(file.name) || file.size > 20 * 1024 * 1024) { setPhotoError('Choose an MP3 or M4A file smaller than 20 MB.'); return; }
    const names = [...draft.musicNames]; names[index] = file.name; patch('musicNames', names);
    if (lastMusicUrl.current) URL.revokeObjectURL(lastMusicUrl.current);
    const url = URL.createObjectURL(file); lastMusicUrl.current = url; setMusicUrl(url);
  }
  return <div className="personalisation-fields">
    {locked && <div className="notice"><Icon name="lock" /><p>Your personalisation is finalised for this order. You can review it here while you complete payment.</p></div>}
    {draft.giftKey !== 'warm-of-kiss' && <section className="form-section">
      <h2>The {gift.hasSender ? 'two of you' : 'person it’s for'}</h2>
      <div className={gift.hasSender ? 'field-pair' : ''}>
        <Field label="Their name" name="recipient" errors={errors}><input id="recipient" maxLength={120} autoComplete="off" value={draft.recipient} placeholder="Someone special" disabled={locked} onChange={e => patch('recipient', e.target.value)} {...invalid('recipient')} /></Field>
        {gift.hasSender && <Field label="Your name" name="sender" errors={errors}><input id="sender" maxLength={120} autoComplete="off" value={draft.sender} placeholder="Who it’s from" disabled={locked} onChange={e => patch('sender', e.target.value)} {...invalid('sender')} /></Field>}
      </div>
    </section>}
    {gift.hasLetter && <section className="form-section letter-section">
      <h2>A little love, in your words</h2>
      <Field label={draft.giftKey === 'hold-me-close' ? 'Your letter' : 'Your message'} name="message" errors={errors}>
        <textarea id="message" rows={7} maxLength={10000} value={draft.message} placeholder="Start with a little thing you love about them…" disabled={locked} onChange={e => patch('message', e.target.value)} {...invalid('message')} />
      </Field>
      <div className="field-meta"><span>It doesn’t have to be perfect. It just has to be yours.</span><span>{draft.message.length.toLocaleString()} / 10,000</span></div>
    </section>}
    {draft.giftKey === 'valentine-edition' && <section className="form-section"><h2>Your story, so far</h2><div className="date-fields">{([['meeting', 'First meeting'], ['date', 'First date'], ['proposal', 'Proposal day']] as const).map(([key, label]) => <Field key={key} label={label} name={`dates.${key}`} errors={errors}><input type="date" value={draft.dates[key]} disabled={locked} onChange={e => patch('dates', { ...draft.dates, [key]: e.target.value })} {...invalid(`dates.${key}`)} /></Field>)}</div><Field label="A promise for your next chapter" name="promise" errors={errors}><textarea rows={2} maxLength={1000} value={draft.promise} disabled={locked} onChange={e => patch('promise', e.target.value)} {...invalid('promise')} /></Field><Field label="Your together bucket list" name="bucketList" errors={errors}><textarea rows={3} maxLength={2000} value={draft.bucketList} disabled={locked} onChange={e => patch('bucketList', e.target.value)} {...invalid('bucketList')} /></Field></section>}
    {gift.photoCount > 0 && <section className="form-section photo-section" id="photos-section">
      <div className="section-title-line"><h2>{pairsPromisesAndPhotos ? 'Promises and photos' : 'Your photo memories'}</h2><span role={pairsPromisesAndPhotos ? 'status' : undefined}>{pairsPromisesAndPhotos ? `${draft.photos.filter(Boolean).length} of ${gift.photoCount} photos added` : `${draft.photos.filter(Boolean).length} / ${gift.photoCount}`}</span></div>
      <p className="section-description">{pairsPromisesAndPhotos
        ? 'Add a different photo to go with each promise.'
        : `${gift.photoCount === 3 ? 'Three little moments.' : 'Five favourite moments.'} In the order you want to remember them.`}</p>
      <div className={pairsPromisesAndPhotos ? 'promise-fields' : `photo-grid count-${gift.photoCount}`}>
        {Array.from({ length: gift.photoCount }, (_, index) => {
          const photo = <div className="photo-slot" key={index}>
            <div className={`photo-frame ${draft.photos[index] ? 'has-photo' : ''}`} aria-busy={busyPhoto === index}>
              {draft.photos[index] ? <MemoryImage src={draft.photos[index]} alt={`Memory ${index + 1}`} /> : <div className="empty-photo"><Icon name="image" size={26} />{!pairsPromisesAndPhotos && <span>Add a memory</span>}</div>}
              {!pairsPromisesAndPhotos && <span className="photo-number">{index + 1}</span>}
              {!locked && draft.photos[index] && <button type="button" className="photo-remove" aria-label={`Remove photo ${index + 1}`} onClick={() => patch('photos', draft.photos.map((p, i) => i === index ? '' : p))}><Icon name="close" size={13} /></button>}
            </div>
            {!locked && <label className="photo-choose"><Icon name={draft.photos[index] ? 'replace' : 'plus'} size={15} /><span>{busyPhoto === index ? 'Preparing…' : draft.photos[index] ? 'Replace' : 'Add photo'}</span><input className="sr-only" aria-label={`Choose photo ${index + 1}`} type="file" accept="image/jpeg,image/png,image/webp" disabled={busyPhoto !== null} onChange={e => void choosePhoto(e, index)} /></label>}
            {!pairsPromisesAndPhotos && !locked && draft.photos[index] && <div className="photo-order"><button type="button" disabled={index === 0} aria-label={`Move photo ${index + 1} earlier`} onClick={() => movePhoto(index, -1)}><Icon name="back" size={13} /></button><span>Reorder</span><button type="button" disabled={index === gift.photoCount - 1} aria-label={`Move photo ${index + 1} later`} onClick={() => movePhoto(index, 1)}><Icon name="arrow" size={13} /></button></div>}
          </div>;
          if (!pairsPromisesAndPhotos) return photo;

          const promiseField = `promises.${index}`;
          return <div className="promise-photo-pair" key={index} role="group" aria-label={`Promise and photo ${index + 1}`}>
            <Field label={`Promise ${index + 1}`} name={promiseField} errors={errors}>
              <textarea
                rows={3}
                maxLength={1000}
                disabled={locked}
                value={draft.promises[index] || ''}
                placeholder="I promise…"
                onChange={e => patch('promises', Array.from({ length: gift.photoCount }, (_, i) => i === index ? e.target.value : draft.promises[i] || ''))}
                {...invalid(promiseField)}
              />
            </Field>
            {photo}
          </div>;
        })}
      </div>
      <ErrorText field="photos" errors={errors} />
      <p className="field-hint">JPG, PNG or WebP · Up to 10 MB each · Files stay on this device.</p>
    </section>}
    {gift.musicCount > 0 && <section className="form-section"><h2>A song that feels like you <span className="optional">Optional</span></h2><p className="section-description">{gift.musicCount === 1 ? 'One song, if you’d like.' : 'Up to two songs, in the order they should play.'}</p>{Array.from({ length: gift.musicCount }, (_, index) => <div className="music-row" key={index}><Icon name="music" /><div><strong>{draft.musicNames[index] || `Song ${index + 1}`}</strong><span>MP3 or M4A · Up to 20 MB</span></div>{!locked && <label className="text-button music-choose">{draft.musicNames[index] ? 'Replace' : 'Choose file'}<input aria-label={`Choose song ${index + 1}`} className="sr-only" type="file" accept="audio/mpeg,audio/mp4,.mp3,.m4a" onChange={e => chooseMusic(e, index)} /></label>}</div>)}{musicUrl && <audio controls src={musicUrl} className="audio-preview" aria-label="Selected song preview" />}<p className="field-hint">A selected song can be previewed here. Its audio is not stored after a refresh.</p></section>}
    <section className="form-section finishing-section"><details open={Boolean(errors.pin)}><summary>Finishing touches <span>Optional</span><Icon name="plus" size={17} /></summary><div className="finishing-fields">
      {(draft.giftKey === 'hold-me-close' || draft.giftKey === 'valentine-edition') && <Field label="One last little message" name="finalMessage" errors={errors} optional><textarea rows={2} maxLength={1000} value={draft.finalMessage} disabled={locked} placeholder="Until our next adventure…" onChange={e => patch('finalMessage', e.target.value)} /></Field>}
      {draft.giftKey === 'melody-secret' && <Field label="Their Instagram username" name="instagram" errors={errors} optional hint="Without the @ or a link."><input value={draft.instagram} maxLength={30} disabled={locked} placeholder="their.username" onChange={e => patch('instagram', e.target.value)} /></Field>}
      <Field label="Gift PIN" name="pin" errors={errors} optional hint="6–12 digits. For this playground, the PIN clears on refresh."><input type="password" autoComplete="new-password" inputMode="numeric" value={draft.pin} maxLength={12} disabled={locked} placeholder="A little extra privacy" onChange={e => patch('pin', e.target.value)} {...invalid('pin')} /></Field>
    </div></details></section>
    {photoError && <div className="notice error-notice" role="alert"><Icon name="image" /><p>{photoError}</p><button type="button" className="icon-button" aria-label="Dismiss file error" onClick={() => setPhotoError('')}><Icon name="close" size={16} /></button></div>}
  </div>;
}
