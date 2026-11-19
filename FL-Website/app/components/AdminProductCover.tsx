import { LoadingIndicator } from './LoadingSkeleton';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { backendRequest, type BackendProduct, type ProductImage } from '../lib/backend';
import { convertImage } from '../lib/image-conversion';
import { invalidateCatalog } from '../lib/useCatalog';
import styles from './AdminProductCover.module.css';

type Upload = { id: string; signed_url: string };
type CoverDestinations = { upload: Upload; thumbnail?: Upload };
type UploadPart = { destination: Upload; file: File; uploaded: boolean };
type PendingUpload = { id: string; parts: UploadPart[] };
type PendingDeletion = { id: string; filename: string; retired_at?: string };
type CleanupStatus = { deletions: PendingDeletion[]; pending_upload?: PendingDeletion | null };
const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
const sizeLimit = 5 * 1024 * 1024;

function CoverImage({ image, disabled, onUpdate, onRemove }: {
  image: ProductImage; disabled: boolean; onUpdate: (alt: string) => void; onRemove: () => void;
}) {
  const [alt, setAlt] = useState(image.alt);
  return <div className={styles.image}>
    <div className={styles.preview}><img src={image.thumbnail?.url || image.url} alt={image.alt || 'Product cover'} width="128" height="128" /></div>
    <div className={styles.details}>
      <label>Cover image description<input value={alt} maxLength={300} disabled={disabled} onChange={event => setAlt(event.target.value)} /></label>
      <div className={styles.actions}>
        <button type="button" disabled={disabled || alt === image.alt} onClick={() => onUpdate(alt)}>Save description</button>
        <button className={styles.remove} type="button" disabled={disabled} onClick={onRemove}>Remove cover image</button>
      </div>
    </div>
  </div>;
}

export function AdminProductCover({ product, disabled = false, onSave, onBusyChange }: {
  product: BackendProduct; disabled?: boolean; onSave: (product: BackendProduct) => void; onBusyChange: (busy: boolean) => void;
}) {
  const image = product.cover_image;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [unfinished, setUnfinished] = useState<PendingUpload | null>(null);
  const [remoteUpload, setRemoteUpload] = useState<PendingDeletion | null>(null);
  const [deletions, setDeletions] = useState<PendingDeletion[]>([]);
  const lock = useRef(false);

  useEffect(() => {
    let active = true;
    void backendRequest<CleanupStatus>('admin.catalog.media.pending', { product_id: product.id })
      .then(result => { if (active) { setDeletions(result.deletions); setRemoteUpload(result.pending_upload || null); } })
      .catch(() => { if (active) setError('Stored-file cleanup status could not be checked. Reload this editor to try again.'); });
    return () => { active = false; };
  }, [product.id]);

  function saved(result: { product: BackendProduct }) { invalidateCatalog(); onSave(result.product); }
  async function run(operation: () => Promise<void>) {
    if (lock.current || disabled) return;
    lock.current = true; setBusy(true); onBusyChange(true); setError(''); setNotice('');
    try { await operation(); }
    catch (failure) { setNotice(''); setError(failure instanceof Error ? failure.message : 'The cover image could not be saved. Please try again.'); }
    finally {
      try { const result = await backendRequest<CleanupStatus>('admin.catalog.media.pending', { product_id: product.id }); setDeletions(result.deletions); setRemoteUpload(result.pending_upload || null); } catch { /* Keep existing retry controls if the status check fails. */ }
      lock.current = false; setBusy(false); onBusyChange(false);
    }
  }
  async function finishUpload(pending: PendingUpload) {
    for (const part of pending.parts) {
      if (part.uploaded) continue;
      const response = await fetch(part.destination.signed_url, {
        method: 'PUT', headers: { 'content-type': part.file.type, 'x-upsert': 'false' }, body: part.file,
        credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(60000),
      });
      // A retry may find the immutable file already stored after a lost response.
      if (!response.ok && response.status !== 409) {
        const result = await response.json().catch(() => null);
        const duplicate = response.status === 400 && (result?.error === 'Duplicate' || result?.code === 'ResourceAlreadyExists' || /already exists/i.test(String(result?.message || '')));
        if (!duplicate) throw new Error('The image could not be uploaded. Retry the upload when your connection is ready.');
      }
      part.uploaded = true;
    }
    saved(await backendRequest<{ product: BackendProduct }>('admin.catalog.media.complete', { product_id: product.id, upload_id: pending.id }));
    setUnfinished(null);
  }
  function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError(''); setNotice('');
    if (!allowedTypes.has(file.type) || file.size < 1 || file.size > sizeLimit) {
      setError('Choose a JPEG, PNG or WebP image up to 5 MB.'); return;
    }
    void run(async () => {
      setNotice('Preparing cover image…');
      const { primary, thumbnail } = await convertImage(file, 'cover');
      const destinations = await backendRequest<CoverDestinations>('admin.catalog.media.prepare', {
        product_id: product.id, filename: primary.file.name, content_type: primary.file.type, size_bytes: primary.file.size, width: primary.width,
        ...(thumbnail ? { thumbnail: { width: thumbnail.width, size_bytes: thumbnail.file.size } } : {}),
      });
      const pending: PendingUpload = { id: destinations.upload.id, parts: [{ destination: destinations.upload, file: primary.file, uploaded: false }] };
      if (thumbnail) {
        if (!destinations.thumbnail) throw new Error('A storefront thumbnail could not be prepared. Discard the unfinished upload and try again.');
        pending.parts.push({ destination: destinations.thumbnail, file: thumbnail.file, uploaded: false });
      }
      setNotice('Uploading cover image…');
      setUnfinished(pending);
      await finishUpload(pending);
      setNotice('Cover image saved.');
    });
  }
  function update(alt: string) {
    if (!image) return;
    void run(async () => {
      saved(await backendRequest<{ product: BackendProduct }>('admin.catalog.media.update', { product_id: product.id, images: [{ id: image.id, alt: alt.trim() }] }));
      setNotice('Cover image description saved.');
    });
  }
  const unavailable = busy || disabled || Boolean(unfinished || remoteUpload);
  return <section className={styles.cover} aria-labelledby={`product-cover-${product.id}`} aria-busy={busy}>
    <div className={styles.heading}><h3 id={`product-cover-${product.id}`}>Product cover image</h3>
      <p>One cover image for this gift. Changes save automatically.</p></div>
    <div className={styles.upload}>
      <label htmlFor={`cover-upload-${product.id}`}>{image ? 'Replace cover image' : 'Upload cover image'}</label>
      <input id={`cover-upload-${product.id}`} type="file" accept="image/jpeg,image/png,image/webp" disabled={unavailable} onChange={upload} />
      <p>JPEG, PNG or WebP · up to 5 MB</p>
    </div>
    {image ? <CoverImage key={`${image.id}:${image.alt}`} image={image} disabled={unavailable} onUpdate={update} onRemove={() => { void run(async () => {
      saved(await backendRequest<{ product: BackendProduct }>('admin.catalog.media.delete', { product_id: product.id, upload_id: image.id }));
      setNotice('Cover image removed.');
    }); }} /> : <p className={styles.empty}>No cover image yet. Upload one for this gift.</p>}
    {unfinished && !busy && <div className={styles.recovery}><p>An upload is unfinished. Retry it, or discard it before choosing another cover.</p>
      <button type="button" disabled={disabled} onClick={() => { void run(async () => { await finishUpload(unfinished); setNotice('Cover image saved.'); }); }}>Retry upload</button>
      <button type="button" disabled={disabled} onClick={() => { void run(async () => { saved(await backendRequest<{ product: BackendProduct }>('admin.catalog.media.delete', { product_id: product.id, upload_id: unfinished.id })); setUnfinished(null); setNotice('Unfinished upload discarded.'); }); }}>Discard unfinished upload</button>
    </div>}
    {remoteUpload && !unfinished && <div className={styles.recovery}><p>An earlier cover upload is unfinished. Discard it before choosing another image.</p>
      <button type="button" disabled={busy || disabled} onClick={() => { void run(async () => {
        saved(await backendRequest<{ product: BackendProduct }>('admin.catalog.media.delete', { product_id: product.id, upload_id: remoteUpload.id }));
        setRemoteUpload(null); setNotice('Unfinished upload discarded.');
      }); }}>Discard unfinished upload: {remoteUpload.filename}</button>
    </div>}
    {deletions.length > 0 && <div className={styles.recovery}><p>{deletions.some(item => item.retired_at) ? 'Release the rebuilt website before removing retired covers.' : 'Retry removal to finish deleting stored files.'}</p>
      {deletions.map(item => <button key={item.id} type="button" disabled={busy || disabled} onClick={() => { void run(async () => {
        const action = item.retired_at ? 'admin.catalog.media.purge' : 'admin.catalog.media.delete';
        saved(await backendRequest<{ product: BackendProduct }>(action, { product_id: product.id, upload_id: item.id }));
        setDeletions(previous => previous.filter(image => image.id !== item.id)); setNotice('Stored image removed.');
      }); }}>{item.retired_at ? 'Remove stored file' : 'Retry removal'}: {item.filename}</button>)}
    </div>}
    {error && <p role="alert" className={styles.error}>{error}</p>}
    {busy ? <LoadingIndicator>{notice || 'Saving cover image…'}</LoadingIndicator> : notice && <p role="status" className={styles.notice}>{notice}</p>}
  </section>;
}
