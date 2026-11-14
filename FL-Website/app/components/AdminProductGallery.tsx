import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { backendRequest, type BackendProduct, type ProductImage } from '../lib/backend';
import { invalidateCatalog } from '../lib/useCatalog';
import styles from './AdminProductGallery.module.css';

type Upload = { id: string; signed_url: string };
type PendingUpload = { upload: Upload; file: File; uploaded: boolean };
type PendingDeletion = { id: string; filename: string };
const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
const sizeLimit = 5 * 1024 * 1024;

function Thumbnail({ image, index, count, disabled, onUpdate, onRemove }: {
  image: ProductImage; index: number; count: number; disabled: boolean;
  onUpdate: (alt: string, moveTo?: number) => void; onRemove: () => void;
}) {
  const [alt, setAlt] = useState(image.alt);
  const number = index + 1;
  return <li className={styles.thumbnail}>
    <div className={styles.preview}><img src={image.url} alt={image.alt || `Thumbnail ${number}`} width="128" height="128" />
      {index === 0 && <span className={styles.cover}>Cover</span>}
    </div>
    <div className={styles.details}>
      <label>Thumbnail {number} description<input value={alt} maxLength={300} disabled={disabled} onChange={event => setAlt(event.target.value)} /></label>
      <div className={styles.actions}>
        <button type="button" disabled={disabled || alt === image.alt} onClick={() => onUpdate(alt)}>Save description<span className="sr-only"> for thumbnail {number}</span></button>
        {index > 0 && <button type="button" disabled={disabled} aria-label={`Make thumbnail ${number} cover`} onClick={() => onUpdate(alt, 0)}>Make cover</button>}
        <button type="button" disabled={disabled || index === 0} aria-label={`Move thumbnail ${number} earlier`} onClick={() => onUpdate(alt, index - 1)}>Move earlier</button>
        <button type="button" disabled={disabled || index === count - 1} aria-label={`Move thumbnail ${number} later`} onClick={() => onUpdate(alt, index + 1)}>Move later</button>
        <button className={styles.remove} type="button" disabled={disabled} aria-label={`Remove thumbnail ${number}`} onClick={onRemove}>Remove</button>
      </div>
    </div>
  </li>;
}

export function AdminProductGallery({ product, disabled = false, onSave, onBusyChange }: {
  product: BackendProduct; disabled?: boolean; onSave: (product: BackendProduct) => void; onBusyChange: (busy: boolean) => void;
}) {
  const images = product.gallery || [];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [unfinished, setUnfinished] = useState<PendingUpload | null>(null);
  const [deletions, setDeletions] = useState<PendingDeletion[]>([]);
  const lock = useRef(false);

  useEffect(() => {
    let active = true;
    void backendRequest<{ deletions: PendingDeletion[] }>('admin.catalog.media.pending', { product_id: product.id })
      .then(result => { if (active) setDeletions(result.deletions); })
      .catch(() => { if (active) setError('Stored-file cleanup status could not be checked. Reload this editor to try again.'); });
    return () => { active = false; };
  }, [product.id]);

  function saved(result: { product: BackendProduct }) { invalidateCatalog(); onSave(result.product); }
  async function run(operation: () => Promise<void>) {
    if (lock.current || disabled) return;
    lock.current = true; setBusy(true); onBusyChange(true); setError(''); setNotice('');
    try { await operation(); }
    catch (failure) { setNotice(''); setError(failure instanceof Error ? failure.message : 'The thumbnails could not be saved. Please try again.'); }
    finally {
      try { const result = await backendRequest<{ deletions: PendingDeletion[] }>('admin.catalog.media.pending', { product_id: product.id }); setDeletions(result.deletions); } catch { /* Keep existing retry controls if the status check fails. */ }
      lock.current = false; setBusy(false); onBusyChange(false);
    }
  }
  async function finishUpload(pending: PendingUpload) {
    if (!pending.uploaded) {
      const response = await fetch(pending.upload.signed_url, {
        method: 'PUT', headers: { 'content-type': pending.file.type }, body: pending.file,
        credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(60000),
      });
      // A retry may find the immutable file already stored after a lost response.
      if (!response.ok && response.status !== 409) {
        const result = await response.json().catch(() => null);
        const duplicate = response.status === 400 && (result?.error === 'Duplicate' || result?.code === 'ResourceAlreadyExists' || /already exists/i.test(String(result?.message || '')));
        if (!duplicate) throw new Error('The image could not be uploaded. Retry the upload when your connection is ready.');
      }
      pending.uploaded = true;
    }
    saved(await backendRequest<{ product: BackendProduct }>('admin.catalog.media.complete', { product_id: product.id, upload_id: pending.upload.id }));
    setUnfinished(null);
  }
  function upload(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length) return;
    setError(''); setNotice('');
    if (images.length + files.length > 10) { setError('Each product can have up to 10 thumbnails. Remove an image before adding more.'); return; }
    if (files.some(file => !allowedTypes.has(file.type) || file.size < 1 || file.size > sizeLimit)) {
      setError('Choose JPEG, PNG or WebP images, up to 5 MB each.'); return;
    }
    void run(async () => {
      for (const [index, file] of files.entries()) {
        setNotice(`Uploading image ${index + 1} of ${files.length}…`);
        const { upload: destination } = await backendRequest<{ upload: Upload }>('admin.catalog.media.prepare', { product_id: product.id, filename: file.name, content_type: file.type, size_bytes: file.size });
        const pending = { upload: destination, file, uploaded: false };
        setUnfinished(pending);
        await finishUpload(pending);
      }
      setNotice(`${files.length === 1 ? 'Thumbnail' : 'Thumbnails'} uploaded and saved.`);
    });
  }
  function update(index: number, alt: string, moveTo = index) {
    void run(async () => {
      const ordered = images.map(image => ({ id: image.id, alt: image.alt }));
      const [image] = ordered.splice(index, 1);
      ordered.splice(moveTo, 0, { ...image, alt: alt.trim() });
      saved(await backendRequest<{ product: BackendProduct }>('admin.catalog.media.update', { product_id: product.id, images: ordered }));
      setNotice('Thumbnails saved. The first image is the cover.');
    });
  }
  const unavailable = busy || disabled || Boolean(unfinished);
  return <section className={styles.gallery} aria-labelledby={`product-thumbnails-${product.id}`} aria-busy={busy}>
    <div className={styles.heading}><div><h3 id={`product-thumbnails-${product.id}`}>Product thumbnails</h3>
      <p>Upload images for this gift. The first image is the cover. Changes save automatically.</p></div><span className={styles.count}>{images.length} / 10</span></div>
    <div className={styles.upload}>
      <label htmlFor={`thumbnail-upload-${product.id}`}>Upload thumbnails</label>
      <input id={`thumbnail-upload-${product.id}`} type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={unavailable || images.length >= 10} onChange={upload} />
      <p>JPEG, PNG or WebP · up to 5 MB each · stored securely on the server</p>
    </div>
    {images.length ? <ol className={styles.list}>{images.map((image, index) => <Thumbnail key={`${image.id}:${image.alt}`} image={image} index={index} count={images.length} disabled={unavailable} onUpdate={(alt, moveTo) => update(index, alt, moveTo)} onRemove={() => { void run(async () => {
      saved(await backendRequest<{ product: BackendProduct }>('admin.catalog.media.delete', { product_id: product.id, upload_id: image.id }));
      setNotice('Thumbnail removed.');
    }); }} />)}</ol> : <p className={styles.empty}>No thumbnails yet. Upload an image to give this gift a cover.</p>}
    {unfinished && !busy && <div className={styles.recovery}><p>An upload is unfinished. Retry it, or discard it before choosing more images.</p>
      <button type="button" disabled={disabled} onClick={() => { void run(async () => { await finishUpload(unfinished); setNotice('Thumbnail uploaded and saved. Select any remaining images to upload them.'); }); }}>Retry upload</button>
      <button type="button" disabled={disabled} onClick={() => { void run(async () => { saved(await backendRequest<{ product: BackendProduct }>('admin.catalog.media.delete', { product_id: product.id, upload_id: unfinished.upload.id })); setUnfinished(null); setNotice('Unfinished upload discarded.'); }); }}>Discard unfinished upload</button>
    </div>}
    {deletions.length > 0 && <div className={styles.recovery}><p>These images are hidden from the gallery. Retry removal to finish deleting their stored files.</p>
      {deletions.map(item => <button key={item.id} type="button" disabled={busy || disabled} onClick={() => { void run(async () => {
        saved(await backendRequest<{ product: BackendProduct }>('admin.catalog.media.delete', { product_id: product.id, upload_id: item.id }));
        setDeletions(previous => previous.filter(image => image.id !== item.id)); setNotice('Stored image removed.');
      }); }}>Retry removal: {item.filename}</button>)}
    </div>}
    {error && <p role="alert" className={styles.error}>{error}</p>}
    {notice && <p role="status" className={styles.notice}>{notice}</p>}
  </section>;
}
