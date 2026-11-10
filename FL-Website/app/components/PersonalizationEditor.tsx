import { useEffect, useState, type FormEvent } from 'react';
import { backendRequest, type PersonalizationData as PersonalData, type PersonalizationRecord as RecordData, type PrivateUpload as Upload } from '../lib/backend';
import { musicContentTypes, photoContentTypes, personalizationPhotoCount, personalizationReadyToLock, personalizationTemplate } from '../lib/personalization';
import styles from '../styles/backend.module.css';

const failureMessage = (failure: unknown) => failure instanceof Error ? failure.message : 'Your personalization could not be saved. Please try again.';
const uploadTypes = 'image/jpeg,image/png,image/webp,audio/mpeg,audio/mp4,video/mp4,application/pdf';
const photoTypes = photoContentTypes.join(',');
const musicTypes = musicContentTypes.join(',');
const emptySlots = (count: number) => Array.from({ length: count }, () => '');

export function PersonalizationEditor({ orderId, onChanged, onLocked }: { orderId: string; onChanged?: () => void; onLocked?: () => void }) {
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
  useEffect(() => {
    let active = true;
    setPending('load'); setError(''); setRecord(null); setData({}); setPhotoSlots([]); setMusicSlots([]); setPin(''); setNotice(''); setConfirmed(false); setDownloads({});
    backendRequest<RecordData>('personalizations.get', { order_id: orderId }).then(result => {
      if (active) {
        const template = personalizationTemplate(result), content = result.personalization.data || {};
        setRecord(result); setData(content);
        setPhotoSlots(emptySlots(personalizationPhotoCount(template)).map((_, index) => content.photos?.[index] || ''));
        const selectedMusic = Array.isArray(content.music) ? content.music : [content.music || ''];
        setMusicSlots(emptySlots(template === 'melody-secret' ? 2 : template === 'hold-me-close' ? 1 : 0).map((_, index) => selectedMusic[index] || ''));
      }
    }).catch(failure => { if (active) setError(failureMessage(failure)); }).finally(() => { if (active) setPending(''); });
    return () => { active = false; };
  }, [orderId]);
  const locked = Boolean(record?.personalization.locked_at);
  const template = personalizationTemplate(record);
  const holdV2 = template === 'hold-me-close';
  const promisesV2 = template === 'promises-i-made';
  const warmV2 = template === 'warm-of-kiss';
  const melodyV2 = template === 'melody-secret';
  const valentineV2 = template === 'valentine-edition';
  const photoCount = personalizationPhotoCount(template);
  const photoFiles = record?.uploads.filter(file => file.status === 'ready' && photoTypes.split(',').includes(file.content_type)) || [];
  const musicFiles = record?.uploads.filter(file => file.status === 'ready' && musicTypes.split(',').includes(file.content_type)) || [];
  const selectedMusic = Array.isArray(data.music) ? data.music : data.music ? [data.music] : [];
  const unusedFiles = record?.uploads.filter(file => file.status === 'ready' && !(data.photos || []).includes(file.id) && !selectedMusic.includes(file.id)) || [];
  const hasAllPhotos = photoSlots.every(id => id && photoFiles.some(file => file.id === id)) && new Set(photoSlots).size === photoCount;
  const canLock = personalizationReadyToLock(template, data, photoSlots, musicSlots, record?.uploads || []);
  async function saveData(next = data) {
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
    if (template && !(photoSlot == null ? musicContentTypes : photoContentTypes).includes(file.type)) { setError(photoSlot == null ? 'Choose an MP3 or M4A music file.' : 'Choose a JPG, PNG or WebP photo.'); return; }
    if (template && file.size > (photoSlot == null ? 20 : 10) * 1024 * 1024) { setError(photoSlot == null ? 'Music must be 20 MB or smaller.' : 'Each photo must be 10 MB or smaller.'); return; }
    setPending('upload'); setError(''); setNotice('');
    try {
      const result = await backendRequest<{ upload: Upload & { signed_url: string; token?: string } }>('uploads.prepare', { order_id: orderId, filename: file.name, content_type: file.type, size_bytes: file.size });
      const response = await fetch(result.upload.signed_url, { method: 'PUT', headers: { 'content-type': file.type, 'x-upsert': 'false' }, body: file, credentials: 'omit', referrerPolicy: 'no-referrer' });
      if (!response.ok) throw new Error('This file could not be uploaded. Try again before locking your content.');
      await backendRequest('uploads.complete', { order_id: orderId, upload_id: result.upload.id });
      const id = result.upload.id;
      const nextSlots = photoSlot == null ? photoSlots : photoSlots.map((value, index) => index === photoSlot ? id : value);
      const nextMusicSlots = musicSlots.map((value, index) => index === musicSlot ? id : value);
      const next = template ? photoSlot == null ? { ...data, music: melodyV2 ? nextMusicSlots.filter(Boolean) : id } : { ...data, photos: nextSlots.filter(Boolean) } : file.type.startsWith('image/') ? { ...data, photos: [...(data.photos || []), id] } : file.type.startsWith('video/') ? { ...data, videos: [...(data.videos || []), id] } : file.type.startsWith('audio/') ? { ...data, music: id } : { ...data, document: id };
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
    try { await saveData(next); setData(next); setPhotoSlots(nextSlots); setNotice(message); }
    catch (failure) { setError(failureMessage(failure)); }
    finally { setPending(''); }
  }
  async function selectMusic(nextSlots: string[], message: string) {
    if (pending || locked) return;
    setPending('music'); setError(''); setNotice('');
    const next = { ...data, music: melodyV2 ? nextSlots.filter(Boolean) : nextSlots[0] || null };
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
  if (pending === 'load') return <p role="status" className={styles.muted}>Loading your private personalization…</p>;
  return <div>
    {record && <>
      {locked && <p className={styles.notice}>Content locked {new Date(record.personalization.locked_at!).toLocaleString()}. Your words and files are preserved for this order.</p>}
      <form className={styles.form} onSubmit={save} aria-label={template ? `${template} personalization` : 'Gift personalization'}>
        {!warmV2 && <label>Their name<input aria-label="Their name" maxLength={120} value={data.recipient || ''} onChange={event => setData(previous => ({ ...previous, recipient: event.target.value }))} disabled={locked || Boolean(pending)} />{template && <span className={styles.muted}>Required · up to 120 characters</span>}</label>}
        {(!template || holdV2 || valentineV2) && <label>Your name<input aria-label="Your name" maxLength={120} value={data.sender || ''} onChange={event => setData(previous => ({ ...previous, sender: event.target.value }))} disabled={locked || Boolean(pending)} />{template && <span className={styles.muted}>Required · up to 120 characters</span>}</label>}
        {!warmV2 && !promisesV2 && <label>{holdV2 ? 'Your letter' : 'Your message'}<textarea aria-label={holdV2 ? 'Your letter' : 'Your message'} rows={5} maxLength={10000} value={data.message || ''} onChange={event => setData(previous => ({ ...previous, message: event.target.value }))} disabled={locked || Boolean(pending)} />{template && <span className={styles.muted}>Required · up to 10,000 characters · {(data.message || '').length.toLocaleString()} used</span>}</label>}
        {promisesV2 && <section className={styles.stack} aria-label="Your five promises"><h4>Your five promises</h4><p className={styles.muted}>Each promise appears with the photo in the matching numbered slot.</p>{emptySlots(5).map((_, index) => <label key={index}>Promise {index + 1}<textarea aria-label={`Promise ${index + 1}`} rows={3} maxLength={1000} value={data.promises?.[index] || ''} onChange={event => setData(previous => ({ ...previous, promises: emptySlots(5).map((_, slot) => slot === index ? event.target.value : previous.promises?.[slot] || '') }))} disabled={locked || Boolean(pending)} /><span className={styles.muted}>Required · up to 1,000 characters</span></label>)}</section>}
        {melodyV2 && <label>Instagram username (optional)<input aria-label="Instagram username (optional)" maxLength={30} value={data.instagram || ''} onChange={event => setData(previous => ({ ...previous, instagram: event.target.value }))} disabled={locked || Boolean(pending)} autoCapitalize="none" spellCheck={false} /><span className={styles.muted}>Letters, numbers, periods and underscores only. Enter the username without @ or a link · up to 30 characters.</span>{data.instagram && !/^[A-Za-z0-9._]+$/.test(data.instagram) && <span className={styles.error}>Enter a username using letters, numbers, periods or underscores.</span>}</label>}
        {valentineV2 && <>
          <section className={styles.stack} aria-label="Your story dates"><h4>Your story dates</h4>{([['first_meeting', 'First meeting'], ['first_date', 'First date'], ['proposal_date', 'Proposal date']] as const).map(([field, label]) => <label key={field}>{label}<input aria-label={label} type="date" min="0001-01-01" max="9999-12-31" value={data[field] || ''} onChange={event => setData(previous => ({ ...previous, [field]: event.target.value }))} disabled={locked || Boolean(pending)} /><span className={styles.muted}>Required · choose a calendar date</span></label>)}</section>
          <label>Your promise<textarea aria-label="Your promise" rows={3} maxLength={1000} value={data.promise || ''} onChange={event => setData(previous => ({ ...previous, promise: event.target.value }))} disabled={locked || Boolean(pending)} /><span className={styles.muted}>Required · up to 1,000 characters</span></label>
          <label>Your bucket list<textarea aria-label="Your bucket list" rows={4} maxLength={2000} value={data.bucket_list || ''} onChange={event => setData(previous => ({ ...previous, bucket_list: event.target.value }))} disabled={locked || Boolean(pending)} /><span className={styles.muted}>Required · up to 2,000 characters</span></label>
        </>}
        {(holdV2 || valentineV2) && <label>Final message (optional)<textarea aria-label="Final message (optional)" rows={3} maxLength={1000} value={data.final_message || ''} onChange={event => setData(previous => ({ ...previous, final_message: event.target.value }))} disabled={locked || Boolean(pending)} /><span className={styles.muted}>Shown after the photos · up to 1,000 characters · {(data.final_message || '').length} used</span></label>}
        {!locked && <>
          <label>Optional gift PIN<input type="password" autoComplete="new-password" inputMode="numeric" pattern="[0-9]{6,12}" minLength={6} maxLength={12} value={pin} onChange={event => setPin(event.target.value)} disabled={Boolean(pending)} placeholder="6–12 digits; leave blank to keep current PIN" /></label>
          <button className={styles.secondary} type="submit" disabled={Boolean(pending)}>{pending === 'save' ? 'Saving…' : 'Save draft'}</button>
        </>}
      </form>
      {template ? <div className={styles.form}>
        {photoCount > 0 && <>
        <h4>Your {holdV2 ? 'three' : 'five'} photo memories</h4>
        <p className={styles.muted}>Choose exactly {holdV2 ? 'three' : 'five'} different photos in the order they should appear. JPG, PNG or WebP, up to 10 MB each. Removing a photo leaves its slot open so you can replace it.</p>
        <div className={styles.photoSlots}>{photoSlots.map((photoId, index) => {
          const file = photoFiles.find(item => item.id === photoId);
          const number = index + 1;
          return <fieldset className={styles.photoSlot} key={index}><legend>Photo {number}</legend>
            <p className={styles.muted}>{file ? file.filename : 'No photo selected'}</p>
            {!locked && <>
              <label>Choose photo {number}<select aria-label={`Choose photo ${number}`} value={photoId} disabled={Boolean(pending)} onChange={event => void selectPhotos(photoSlots.map((value, slot) => slot === index ? event.target.value : value), `Photo ${number} selected.`)}><option value="">Choose an uploaded photo</option>{photoFiles.filter(item => item.id === photoId || !photoSlots.includes(item.id)).map(item => <option key={item.id} value={item.id}>{item.filename}</option>)}</select></label>
              <label>Upload photo {number}<input aria-label={`Upload photo ${number}`} type="file" accept={photoTypes} disabled={Boolean(pending)} onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void upload(file, index); }} /></label>
              {file && <div className={styles.actions}>
                <button className={styles.secondary} type="button" aria-label={`Remove photo ${number}`} disabled={Boolean(pending)} onClick={() => void selectPhotos(photoSlots.map((value, slot) => slot === index ? '' : value), `Photo ${number} removed from the draft. Its private upload can be selected again.`)}>Remove</button>
                {index > 0 && <button className={styles.secondary} type="button" aria-label={`Move photo ${number} earlier`} disabled={Boolean(pending)} onClick={() => { const next = [...photoSlots]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; void selectPhotos(next, 'Photo order updated.'); }}>Move earlier</button>}
                {index < photoCount - 1 && <button className={styles.secondary} type="button" aria-label={`Move photo ${number} later`} disabled={Boolean(pending)} onClick={() => { const next = [...photoSlots]; [next[index + 1], next[index]] = [next[index], next[index + 1]]; void selectPhotos(next, 'Photo order updated.'); }}>Move later</button>}
              </div>}
            </>}
          </fieldset>;
        })}</div>
        </>}
        {warmV2 && <p className={styles.muted}>Your gift includes its original words and music. Only your five photos need personalizing.</p>}
        {holdV2 && <>
        <h4>Music (optional)</h4>
        <p className={styles.muted}>One MP3 or M4A file, up to 20 MB. Your gift also works without music.</p>
        {locked ? <p className={styles.muted}>{musicFiles.find(file => file.id === musicSlots[0])?.filename || 'No music selected'}</p> : <>
          <label>Choose music<select aria-label="Choose music" value={musicSlots[0] || ''} disabled={Boolean(pending)} onChange={event => void selectMusic([event.target.value], event.target.value ? 'Music selected for this draft.' : 'Music removed from this draft.')}><option value="">No music</option>{musicFiles.map(file => <option key={file.id} value={file.id}>{file.filename}</option>)}</select></label>
          <label>Upload music<input aria-label="Upload music" type="file" accept={musicTypes} disabled={Boolean(pending)} onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void upload(file); }} /></label>
          {musicSlots[0] && <button className={styles.secondary} type="button" disabled={Boolean(pending)} onClick={() => void selectMusic([''], 'Music removed from this draft.')}>Remove music</button>}
        </>}
        </>}
        {melodyV2 && <>
          <h4>Your music (optional)</h4>
          <p className={styles.muted}>Choose up to two different tracks in the order they should play. MP3 or M4A, up to 20 MB each. Your gift also works without uploaded music.</p>
          <div className={styles.photoSlots}>{musicSlots.map((musicId, index) => {
            const file = musicFiles.find(item => item.id === musicId), number = index + 1;
            return <fieldset className={styles.photoSlot} key={index}><legend>Music {number}</legend><p className={styles.muted}>{file?.filename || 'No music selected'}</p>{!locked && <>
              <label>Choose music {number}<select aria-label={`Choose music ${number}`} value={musicId} disabled={Boolean(pending)} onChange={event => void selectMusic(musicSlots.map((value, slot) => slot === index ? event.target.value : value), `Music ${number} selected.`)}><option value="">No music</option>{musicFiles.filter(item => item.id === musicId || !musicSlots.includes(item.id)).map(item => <option key={item.id} value={item.id}>{item.filename}</option>)}</select></label>
              <label>Upload music {number}<input aria-label={`Upload music ${number}`} type="file" accept={musicTypes} disabled={Boolean(pending)} onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void upload(file, undefined, index); }} /></label>
              {file && <div className={styles.actions}><button className={styles.secondary} type="button" aria-label={`Remove music ${number}`} disabled={Boolean(pending)} onClick={() => void selectMusic(musicSlots.map((value, slot) => slot === index ? '' : value), `Music ${number} removed from the draft. Its private upload can be selected again.`)}>Remove</button><button className={styles.secondary} type="button" aria-label={`Move music ${number} ${index ? 'earlier' : 'later'}`} disabled={Boolean(pending)} onClick={() => void selectMusic([...musicSlots].reverse(), 'Music order updated.')}>{index ? 'Move earlier' : 'Move later'}</button></div>}
            </>}</fieldset>;
          })}</div>
        </>}
        {!locked && unusedFiles.length > 0 && <details><summary>Unused private uploads ({unusedFiles.length})</summary><p className={styles.muted}>These files are not selected for your gift. Delete any you no longer need to free your draft’s upload allowance.</p><ul className={styles.files}>{unusedFiles.map(file => <li key={file.id}><span>{file.filename} · {(file.size_bytes / 1024 / 1024).toFixed(1)} MB</span><div className={styles.actions}><button className={styles.secondary} type="button" aria-label={`Delete unused ${file.filename}`} disabled={Boolean(pending)} onClick={() => void remove(file)}>Delete unused file</button></div></li>)}</ul></details>}
      </div> : <div className={styles.form}>
        <h4>Private files</h4>
        <p className={styles.muted}>Photos (JPG, PNG, WebP, up to 10 MB), music (MP3 or M4A, up to 20 MB), MP4 video (up to 30 MB), or a PDF (up to 10 MB). Template and total upload limits apply.</p>
        {record.uploads.length ? <ul className={styles.files}>{record.uploads.map(file => <li key={file.id}><span>{file.filename} · {(file.size_bytes / 1024 / 1024).toFixed(1)} MB · {file.status}</span><div className={styles.actions}>{file.status === 'ready' && (downloads[file.id] ? <a className={styles.secondary} href={downloads[file.id]} target="_blank" rel="noreferrer">Open private file</a> : <button className={styles.secondary} type="button" disabled={Boolean(pending)} onClick={() => void prepareDownload(file)}>Prepare private link</button>)}{!locked && <button className={styles.secondary} type="button" disabled={Boolean(pending)} onClick={() => void remove(file)}>Remove file</button>}</div></li>)}</ul> : <p className={styles.muted}>No files uploaded.</p>}
        {!locked && <label>Add a file<input aria-label="Add a file" type="file" accept={uploadTypes} disabled={Boolean(pending)} onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void upload(file); }} /></label>}
      </div>}
      {!locked && <div className={styles.form}><label className={styles.check}><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} disabled={Boolean(pending)} /><span>I have checked my words and files. Lock this content for my order.</span></label><button className={styles.button} type="button" disabled={!confirmed || Boolean(pending) || !canLock} onClick={() => void lock()}>{pending === 'lock' ? 'Locking…' : 'Lock reviewed content'}</button>{photoCount > 0 && !hasAllPhotos && <p className={styles.muted}>Fill all {holdV2 ? 'three' : 'five'} photo slots before locking your content.</p>}{template && !canLock && <p className={styles.muted}>Complete the required fields and review your selected files before locking.</p>}<p className={styles.muted}>Saving or locking your personalization does not collect payment or create a gift.</p></div>}
    </>}
    {error && <p role="alert" className={styles.error}>{error}</p>}{notice && <p role="status" className={styles.success}>{notice}</p>}{pending && pending !== 'load' && <p className={styles.muted} role="status">Working…</p>}
  </div>;
}
