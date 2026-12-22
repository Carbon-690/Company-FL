import { LoadingIndicator } from '../LoadingSkeleton';
import { cloneElement, isValidElement, useId, useState, type ChangeEvent, type ReactElement, type ReactNode } from 'react';
import { musicFileAccept, musicFileHint } from '../../lib/music-preparation';
import { giftPinLength, giftPinPattern, limitNightSkyStory, nightSkyLimits, valentineLimits, valentineMilestones } from '../../lib/personalization';
import { gifts, messageCharacterLimit, usesExistingSongs, type Draft } from './model';
import { holdFormCopy, holdFormSections } from './hold-form-copy';
import { SpecialDatesFields } from '../SpecialDatesFields';
import { OptionalValentineFields } from '../OptionalValentineFields';
import { Icon } from './icons';


export type PersonalisationStepProps = { draft: Draft; onChange: (draft: Draft) => void; errors: Record<string, string>; locked: boolean; onPhoto: (file: File, index: number) => Promise<void>; onMusic: (file: File, index: number) => Promise<void>; photoUrls: Record<string, string>; musicUrls?: Record<string, string>; busyMedia: boolean; onPreviewPhoto?: (index: number) => void };
export function ErrorText({ field, message }: { field: string; message?: string }) {
  return message ? <span id={`error-${field}`} className="field-error" role="alert">{message}</span> : null;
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
export function Field({ label, name, errors, children, optional = false, required = false, hint }: { label: string; name: string; errors: Record<string, string>; children: ReactNode; optional?: boolean; required?: boolean; hint?: string }) {
  const labelId = useId();
  const error = errors[name];
  const hintId = hint && !error ? `${labelId}-hint` : undefined;
  const control = isValidElement(children) ? cloneElement(children as ReactElement<Record<string, unknown>>, {
    'aria-labelledby': labelId, 'aria-describedby': error ? `error-${name}` : hintId, ...(required && { 'aria-required': true }),
  }) : children;
  return <label className="field">
    <span className="field-label" id={required ? undefined : labelId}>
      {required ? <span><span id={labelId}>{label}</span><span className="required-mark" aria-hidden="true"> *</span></span> : label}
      {optional && <span className="optional">Optional</span>}
    </span>
    {control}
    <ErrorText field={name} message={error} />
    {hintId && <span id={hintId} className="field-hint">{hint}</span>}
  </label>;
}

const valentineFormSections = {
  names: { id: 'valentine-names', title: 'Your names' },
  timeline: { id: 'valentine-timeline', title: 'Your timeline' },
  photos: { id: 'photos-section', title: 'Your photos' },
  words: { id: 'valentine-words', title: 'Your words' },
  finishing: { id: 'valentine-finishing', title: 'Finishing touches' },
};

function sectionAttributes({ id, title }: { id: string; title: string }) {
  return { id, tabIndex: -1, 'aria-label': title };
}

const extraSections = {
  story: { id: 'sky-story', title: 'Your story' },
  dates: { id: 'sky-dates', title: 'Special dates' },
  music: { id: 'melody-music', title: 'Music' },
};

export function FormSectionNavigation({ giftKey }: Pick<Draft, 'giftKey'>) {
  const { names, photos, words, finishing } = holdFormSections;
  const sections = giftKey === 'valentine-edition' ? Object.values(valentineFormSections)
    : giftKey === 'melody-secret' ? [names, words, extraSections.music, finishing]
    : giftKey === 'warm-of-kiss' ? [photos, finishing]
    : giftKey === 'night-sky-love' ? [names, extraSections.story, photos, extraSections.dates, finishing]
    : giftKey === 'promises-i-made' ? [names, { ...photos, title: 'Promises and photos' }, finishing]
    : Object.values(holdFormSections);
  return <nav className="form-section-navigation" aria-label="On this page">
    <h2>On this page</h2>
    <ul>
      {sections.map(({ id, title }) => <li key={id}>
        <a href={`#${id}`} onClick={event => {
          const section = document.getElementById(id);
          if (!section) return;
          event.preventDefault();
          section.focus({ preventScroll: true });
          section.scrollIntoView({ block: 'start' });
        }}>{title}</a>
      </li>)}
    </ul>
  </nav>;
}
export function PersonalisationStep({ draft, onChange, errors, locked, onPhoto, onMusic, photoUrls, musicUrls = {}, busyMedia, onPreviewPhoto }: PersonalisationStepProps) {
  const gift = gifts.find(g => g.key === draft.giftKey)!;
  const valentine = draft.giftKey === 'valentine-edition';
  const hold = draft.giftKey === 'hold-me-close';
  const promises = draft.giftKey === 'promises-i-made';
  const sections = valentine ? valentineFormSections : hold ? holdFormSections : undefined;
  const messageLabel = hold ? holdFormCopy.letterLabel : valentine ? 'Letter inside the envelope' : draft.giftKey === 'melody-secret' ? 'Proposal message' : 'Your message';
  const messageLimit = messageCharacterLimit(draft.giftKey);
  const nightSky = draft.giftKey === 'night-sky-love';
  const existingSongs = usesExistingSongs(draft);
  const photoSlots = nightSky ? Math.min(gift.photoCount, draft.photos.length + (locked ? 0 : 1)) : gift.photoCount;
  const [fileError, setFileError] = useState<{ kind: 'photo' | 'music'; index: number; message: string } | null>(null);
  const [busyPhoto, setBusyPhoto] = useState<number | null>(null);
  const patch = <K extends keyof Draft>(key: K, value: Draft[K]) => onChange({ ...draft, [key]: value });
  const invalid = (name: string) => ({ 'aria-invalid': Boolean(errors[name]), 'aria-describedby': errors[name] ? `error-${name}` : undefined });
  async function choosePhoto(event: ChangeEvent<HTMLInputElement>, index: number) {
    const input = event.currentTarget, file = input.files?.[0]; if (!file || locked || busyMedia) { input.value = ''; return; }
    setFileError(null); setBusyPhoto(index);
    try {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Choose a JPG, PNG or WebP photo.');
      await onPhoto(await readPickedPhoto(file), index);
    } catch (error) {
      setFileError({ kind: 'photo', index, message: error instanceof Error ? error.message : 'This photo could not be uploaded. Please try another.' });
    }
    finally { input.value = ''; setBusyPhoto(null); }
  }
  function movePhoto(index: number, delta: number) {
    const photos = Array.from({ length: gift.photoCount }, (_, i) => draft.photos[i] || '');
    [photos[index], photos[index + delta]] = [photos[index + delta], photos[index]];
    patch('photos', photos);
    onPreviewPhoto?.(index + delta);
  }
  async function chooseMusic(event: ChangeEvent<HTMLInputElement>, index: number) {
    const file = event.target.files?.[0]; event.target.value = ''; if (!file || locked || busyMedia) return;
    setFileError(null);
    try {
      await onMusic(file, index);
    } catch (error) {
      setFileError({ kind: 'music', index, message: error instanceof Error ? error.message : 'This song could not be uploaded. Please try another.' });
    }
  }
  function removeMusic(index: number) {
    const musicIds = draft.musicIds.filter((_, i) => i !== index);
    onChange({
      ...draft,
      musicIds,
      musicNames: draft.musicNames.filter((_, i) => i !== index),
      useExistingSongs: existingSongs || !musicIds.some(Boolean),
    });
  }
  function moveMusic(index: number, delta: number) {
    const musicIds = [...draft.musicIds], musicNames = [...draft.musicNames];
    [musicIds[index], musicIds[index + delta]] = [musicIds[index + delta], musicIds[index]];
    [musicNames[index], musicNames[index + delta]] = [musicNames[index + delta], musicNames[index]];
    onChange({ ...draft, musicIds, musicNames });
  }
  const recipient = <Field label={nightSky ? 'Recipient’s name' : 'Their name'} name="recipient" errors={errors} required={Boolean(sections)}>
    <input id="recipient" aria-required={nightSky || undefined} maxLength={120} autoComplete="off" value={draft.recipient} placeholder={valentine || hold ? undefined : 'Someone special'} disabled={locked} onChange={e => patch('recipient', e.target.value)} {...invalid('recipient')} />
  </Field>;
  const sender = gift.hasSender && <Field label="Your name" name="sender" errors={errors} required={Boolean(sections)}>
    <input id="sender" maxLength={120} autoComplete="off" value={draft.sender} placeholder={valentine || hold ? undefined : 'Who it’s from'} disabled={locked} onChange={e => patch('sender', e.target.value)} {...invalid('sender')} />
  </Field>;
  const letter = <Field label={messageLabel} name="message" errors={errors} required={Boolean(sections)} hint={hold ? holdFormCopy.letterHint : undefined}>
    <textarea id="message" rows={valentine || hold ? 5 : 7} maxLength={messageLimit} value={draft.message} placeholder={valentine || hold ? undefined : 'Start with a little thing you love about them…'} disabled={locked} onChange={e => patch('message', e.target.value)} {...invalid('message')} />
  </Field>;
  const photoErrorIndex = Math.max(0, Array.from({ length: photoSlots }, (_, index) => draft.photos[index]).findIndex(photo => !photo));
  const photoCount = draft.photos.filter(Boolean).length;
  const photoGroupError = fileError?.kind === 'photo' && fileError.index === photoErrorIndex ? undefined : errors.photos;
  const musicFileError = fileError?.kind === 'music' ? fileError : undefined;
  function renderPhotoSlot(index: number) {
    const photo = draft.photos[index];
    const photoFileError = fileError?.kind === 'photo' && fileError.index === index ? fileError.message : undefined;
    const photoDescription = photoFileError ? `error-photo-${index}` : index === photoErrorIndex && photoGroupError ? 'error-photos' : undefined;
    return <div className="photo-slot" key={index}>
      <div className={`photo-frame ${photo ? 'has-photo' : ''}`} aria-busy={busyPhoto === index}>
        {photo ? photoUrls[photo] ? <img key={photo} className="memory-image" src={photoUrls[photo]} alt={`Memory ${index + 1}`} decoding="async" /> : <div className="empty-photo"><Icon name="image" size={26} /><span>Photo saved privately</span></div> : <div className="empty-photo"><Icon name={valentine ? 'plus' : 'image'} size={26} />{!sections && !promises && <span>Add a memory</span>}</div>}
        {!promises && <span className="photo-number">{index + 1}</span>}
        {!locked && photo && <button type="button" className="photo-remove" disabled={busyMedia} aria-label={`Remove photo ${index + 1}`} onClick={() => patch('photos', nightSky ? draft.photos.filter((_, i) => i !== index) : draft.photos.map((p, i) => i === index ? '' : p))}><Icon name="close" size={13} /></button>}
      </div>
      {!locked && <label className="photo-choose">
        <Icon name={photo ? 'replace' : 'plus'} size={15} />
        <span>{busyPhoto === index ? <LoadingIndicator>Preparing…</LoadingIndicator> : photo ? 'Replace' : 'Add photo'}</span>
        <input className="sr-only" aria-label={`Choose photo ${index + 1}`} aria-invalid={Boolean(photoDescription)} aria-describedby={photoDescription}
          type="file" accept="image/jpeg,image/png,image/webp" disabled={busyMedia || busyPhoto !== null} onChange={e => void choosePhoto(e, index)} />
      </label>}
      <ErrorText field={`photo-${index}`} message={photoFileError} />
      {!nightSky && !promises && !locked && photo && <div className="photo-order"><button type="button" disabled={busyMedia || index === 0} aria-label={`Move photo ${index + 1} earlier`} onClick={() => movePhoto(index, -1)}><Icon name="back" size={13} /></button><span>Reorder</span><button type="button" disabled={busyMedia || index === gift.photoCount - 1} aria-label={`Move photo ${index + 1} later`} onClick={() => movePhoto(index, 1)}><Icon name="arrow" size={13} /></button></div>}
    </div>;
  }

  return <div className={`personalisation-fields${valentine ? ' valentine-fields' : ''}${hold ? ' hold-fields' : ''}`}>
    {locked && <div className="notice"><Icon name="lock" /><p>Your personalisation is finalised for this order. You can review it here while you complete payment.</p></div>}
    {draft.giftKey !== 'warm-of-kiss' && <section className="form-section" {...sectionAttributes((sections ?? holdFormSections).names)}>
      <h2>{sections?.names.title ?? (gift.hasSender ? 'The two of you' : 'The person it’s for')}</h2>
      {(valentine || hold) && <p className="section-description">{hold ? holdFormCopy.namesHint : 'These appear together on the opening screen.'}</p>}
      <div className={gift.hasSender ? 'field-pair' : ''}>
        {valentine || hold ? <>{sender}{recipient}</> : <>{recipient}{sender}</>}
      </div>
    </section>}
    {nightSky && <section className="form-section" {...sectionAttributes(extraSections.story)}>
      <Field label="Our Story" name="story" errors={errors}>
        <textarea id="story" rows={7} aria-required="true" value={draft.story || ''} disabled={locked}
          onChange={e => patch('story', limitNightSkyStory(e.target.value))} {...invalid('story')} />
      </Field>
      <p className="field-hint">{Array.from(draft.story || '').length.toLocaleString()} / {nightSkyLimits.story.toLocaleString()}</p>
    </section>}
    {gift.hasLetter && !valentine && !hold && <section className="form-section letter-section" {...sectionAttributes(holdFormSections.words)}>
      <h2>A little love, in your words</h2>
      {letter}
      <div className="field-meta"><span>It doesn’t have to be perfect. It just has to be yours.</span><span>{draft.message.length.toLocaleString()} / {messageLimit.toLocaleString()}</span></div>
    </section>}
    {valentine && <section className="form-section" {...sectionAttributes(valentineFormSections.timeline)}>
      <h2>{valentineFormSections.timeline.title}</h2>
      <p className="section-description">Your first meeting date starts the live counter in the gift.</p>
      <div className="valentine-milestones">
        {valentineMilestones.map(({ key, label, prompt }, index) => {
          const note = draft.valentineNotes?.[index] || '';
          const noteField = `valentineNotes.${index}`;
          return <fieldset key={key} className="valentine-milestone" aria-label={`${label} milestone`}>
            <Field label={label} name={`dates.${key}`} errors={errors} required>
              <input type="date" min="0001-01-01" max="9999-12-31" value={draft.dates[key]} disabled={locked} onChange={e => patch('dates', { ...draft.dates, [key]: e.target.value })} {...invalid(`dates.${key}`)} />
            </Field>
            <OptionalValentineFields label="Add a note" filled={Boolean(note)} showError={Boolean(errors[noteField])}>
              <Field label={`${label} note`} name={noteField} errors={errors} hint={prompt}>
                <textarea rows={2} maxLength={valentineLimits.note} value={note} disabled={locked} onChange={e => patch('valentineNotes', valentineMilestones.map((_, slot) => slot === index ? e.target.value : draft.valentineNotes?.[slot] || ''))} {...invalid(noteField)} />
              </Field>
            </OptionalValentineFields>
          </fieldset>;
        })}
      </div>
      <p className="field-hint">Each note appears below its date. If you skip one, the gift uses the template description.</p>
    </section>}
    {gift.photoCount > 0 && <section className="form-section photo-section" {...(sections ? sectionAttributes(sections.photos) : sectionAttributes(holdFormSections.photos))}>
      <div className="section-title-line">
        <h2>{sections?.photos.title ?? (promises ? 'Promises and photos' : nightSky ? 'Memory photos' : 'Your photo memories')}{sections && <span className="required-mark" aria-hidden="true"> *</span>}</h2>
        <span role={sections || promises ? 'status' : undefined}>{promises ? `${photoCount} of ${gift.photoCount} photos added` : sections ? `${photoCount} of ${gift.photoCount} added` : `${photoCount} / ${gift.photoCount}`}</span>
      </div>
      <p className="section-description">{promises ? 'Add a different photo to go with each promise.' : hold ? holdFormCopy.photosHint : valentine ? 'Choose five different photos in the order you want them to appear.' : nightSky ? 'Add one to eight photos. They appear in the order you upload them.' : 'Five favourite moments. In the order you want to remember them.'}</p>
      <div className={promises ? 'promise-fields' : `photo-grid count-${gift.photoCount}`}>
        {Array.from({ length: photoSlots }, (_, index) => {
          if (!promises) return renderPhotoSlot(index);
          const field = `promises.${index}`;
          return <div key={index} className="promise-photo-pair" role="group" aria-label={`Promise and photo ${index + 1}`}>
            <Field label={`Promise ${index + 1}`} name={field} errors={errors}>
              <textarea rows={3} maxLength={1000} disabled={locked} onFocus={() => onPreviewPhoto?.(index)} value={draft.promises[index] || ''} placeholder="I promise…"
                onChange={e => patch('promises', Array.from({ length: photoSlots }, (_, i) => i === index ? e.target.value : draft.promises[i] || ''))} {...invalid(field)} />
            </Field>
            {renderPhotoSlot(index)}
          </div>;
        })}
      </div>
      <ErrorText field="photos" message={photoGroupError} />
      <p className="field-hint">JPG, PNG or WebP · Up to 10 MB each · Your photos are stored privately.</p>
    </section>}
    {hold && <section className="form-section hold-words" {...sectionAttributes(holdFormSections.words)}>
      <h2>{holdFormSections.words.title}</h2>
      {letter}
      <p className="hold-character-count">{draft.message.length.toLocaleString()} / {messageLimit.toLocaleString()}</p>
    </section>}
    {valentine && <section className="form-section valentine-words" {...sectionAttributes(valentineFormSections.words)}>
      <h2>{valentineFormSections.words.title}</h2>
      {letter}
      <Field label="Message under the scratch card" name="promise" errors={errors} required hint="Write a promise or a little surprise for them to uncover.">
        <textarea rows={2} maxLength={1000} value={draft.promise} disabled={locked} onChange={e => patch('promise', e.target.value)} {...invalid('promise')} />
      </Field>
      <fieldset className="valentine-bucket">
        <legend>Your bucket list</legend>
        <p className="field-hint">Add one to three things you’d love to do together. The gift shows only the items you fill in.</p>
        <Field label="Item 1" name="bucketList" errors={errors} required>
          <input maxLength={valentineLimits.bucketItem} placeholder="Watch the sunrise together" value={draft.bucketList} disabled={locked} onChange={e => patch('bucketList', e.target.value)} {...invalid('bucketList')} />
        </Field>
        <OptionalValentineFields label="Add more items" filled={Boolean(draft.bucketListExtra?.some(Boolean))} showError={Boolean(errors['bucketListExtra.0'] || errors['bucketListExtra.1'])}>
          {['Try a new café', 'Make a playlist together'].map((placeholder, index) => {
            const field = `bucketListExtra.${index}`;
            return <Field key={index} label={`Item ${index + 2}`} name={field} errors={errors} optional>
              <input maxLength={valentineLimits.bucketItem} placeholder={placeholder} value={draft.bucketListExtra?.[index] || ''} disabled={locked} onChange={e => patch('bucketListExtra', Array.from({ length: valentineLimits.extraItems }, (_, slot) => slot === index ? e.target.value : draft.bucketListExtra?.[slot] || ''))} {...invalid(field)} />
            </Field>;
          })}
        </OptionalValentineFields>
      </fieldset>
    </section>}
    {nightSky && <section className="form-section" {...sectionAttributes(extraSections.dates)}>
      <h2>Special dates <span className="optional">Optional</span></h2>
      <p className="section-description">Add up to twelve dates in the order you want them to appear.</p>
      <div className="special-dates" role="group" aria-label="Special dates" tabIndex={errors.specialDates ? -1 : undefined} {...invalid('specialDates')}>
        <SpecialDatesFields dates={draft.specialDates || []} onChange={dates => patch('specialDates', dates)}
          locked={locked} disabled={locked} className="date-fields" labelClass="field" buttonClass="quiet-button" />
        <ErrorText field="specialDates" message={errors.specialDates} />
      </div>
    </section>}
    {gift.musicCount > 0 && <section className="form-section" {...sectionAttributes(extraSections.music)}>
      <h2>A song that feels like you <span className="optional">Optional</span></h2>
      <p className="section-description">Add up to two songs in play order. {musicFileHint}</p>
      {Array.from({ length: gift.musicCount }, (_, index) => <div className="music-slot" key={index}>
        <div className="music-row">
          <Icon name="music" />
          <div><strong>{draft.musicNames[index] || `Song ${index + 1}`}</strong></div>
          {!locked && <label className="text-button music-choose">{draft.musicNames[index] ? 'Replace' : 'Choose file'}
            <input aria-label={`Choose song ${index + 1}`} className="sr-only" type="file" accept={musicFileAccept}
              aria-invalid={musicFileError?.index === index}
              aria-describedby={musicFileError?.index === index ? `error-music-${index}` : undefined}
              disabled={busyMedia} onChange={e => void chooseMusic(e, index)} />
          </label>}
        </div>
        <ErrorText field={`music-${index}`} message={musicFileError?.index === index ? musicFileError.message : undefined} />
        {draft.musicIds[index] && musicUrls[draft.musicIds[index]] && <audio controls preload="none" src={musicUrls[draft.musicIds[index]]}
          className="audio-preview" aria-label={`Selected song ${index + 1} preview`} />}
        {!locked && draft.musicIds[index] && <div className="music-actions">
          <button type="button" className="quiet-button" disabled={busyMedia} aria-label={`Remove song ${index + 1}`}
            onClick={() => removeMusic(index)}><Icon name="trash" size={14} />Remove</button>
          {gift.musicCount > 1 && <>
            <button type="button" className="quiet-button" disabled={busyMedia || index === 0} aria-label={`Move song ${index + 1} earlier`}
              onClick={() => moveMusic(index, -1)}><Icon name="back" size={14} />Earlier</button>
            <button type="button" className="quiet-button" disabled={busyMedia || index >= draft.musicIds.length - 1}
              aria-label={`Move song ${index + 1} later`} onClick={() => moveMusic(index, 1)}><Icon name="chevron" size={14} />Later</button>
          </>}
        </div>}
      </div>)}
      <label className="music-choice">
        <input type="checkbox" checked={existingSongs} disabled={locked || busyMedia}
          onChange={event => {
            if (event.target.checked && musicFileError) setFileError(null);
            patch('useExistingSongs', event.target.checked);
          }}
          {...invalid('musicNames')} />
        Use existing songs
      </label>
      <ErrorText field="musicNames" message={errors.musicNames} />
      {existingSongs && draft.musicIds.some(Boolean) &&
        <p className="field-hint">Your custom songs are saved in this draft. Uncheck this option to use them.</p>}
    </section>}
    <section className="form-section optional-fields" {...sectionAttributes((sections ?? holdFormSections).finishing)}>
      {sections && <h2>{sections.finishing.title}</h2>}
      {(hold || valentine) && <Field label={hold ? holdFormCopy.hugMessageLabel : 'Message after they tap Yes'} name="finalMessage" errors={errors} optional hint={hold ? holdFormCopy.hugMessageHint : 'This appears below the celebration heading. Leave it blank to use the default message.'}>
        <textarea rows={2} maxLength={1000} value={draft.finalMessage} disabled={locked} onChange={e => patch('finalMessage', e.target.value)} {...invalid('finalMessage')} />
      </Field>}
      {draft.giftKey === 'melody-secret' && <Field label="Instagram reply username" name="instagram" errors={errors} optional hint="Enter the username that should receive their reply, without @ or a link."><input value={draft.instagram} maxLength={30} disabled={locked} placeholder="reply.username" onChange={e => patch('instagram', e.target.value)} {...invalid('instagram')} /></Field>}
      <Field label={hold ? holdFormCopy.pinLabel : valentine ? '4-digit gift PIN' : 'Gift PIN'} name="pin" errors={errors} optional hint={nightSky ? 'Use 4 digits and share the PIN separately with the recipient.' : hold || valentine ? holdFormCopy.pinHint : 'Use 4 digits. Your PIN is protected and cannot be read back after saving.'}>
        <input id={hold ? 'hold-gift-pin' : undefined} type="password" autoComplete="new-password" inputMode="numeric" pattern={giftPinPattern} minLength={giftPinLength} maxLength={giftPinLength} value={draft.pin} disabled={locked} placeholder={valentine || hold ? undefined : '4 digits'} onChange={e => patch('pin', e.target.value)} {...invalid('pin')} />
      </Field>
    </section>
  </div>;
}
