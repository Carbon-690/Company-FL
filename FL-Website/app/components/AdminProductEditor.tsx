import { LoadingIndicator } from './LoadingSkeleton';
import { useState, type FormEvent } from 'react';
import { backendRequest, formatMoney, type BackendProduct } from '../lib/backend';
import { invalidateCatalog } from '../lib/useCatalog';
import { productLabelOptions, type ProductLabel } from '../data/product-labels';
import styles from '../styles/backend.module.css';
import ui from './AdminWorkspace.module.css';
import { AdminProductCover } from './AdminProductCover';

const publicFields = ['title','slug','tagline','sub_description','personalization_description','demo_url','template_key'] as const;
const labels: Record<typeof publicFields[number], string> = { title: 'Gift title', slug: 'URL slug', tagline: 'Card tagline', sub_description: 'Full description', personalization_description: 'Personalization description', demo_url: 'Demo preview URL', template_key: 'Template key' };
function valuesFor(product: BackendProduct) { return Object.fromEntries(publicFields.map(field => [field, product[field] || ''])) as Record<typeof publicFields[number], string>; }
export function AdminProductEditor({ product, onSave, onRemove }: { product: BackendProduct; onSave: (product: BackendProduct) => void; onRemove: (id: string) => void }) {
  const [values, setValues] = useState(() => valuesFor(product));
  const [price, setPrice] = useState(String((product.price_minor || 0) / 100));
  const [hosting, setHosting] = useState(String(product.hosting_months || 6));
  const [position, setPosition] = useState<string>();
  const [version, setVersion] = useState(String(product.template_version || 1));
  const [badges, setBadges] = useState(JSON.stringify(product.feature_badges || [], null, 2));
  const [steps, setSteps] = useState(JSON.stringify(product.detail_steps || [], null, 2));
  const [keywords, setKeywords] = useState(product.search_keywords || '');
  const [categories, setCategories] = useState((product.categories || []).join(', '));
  const [catalogLabel, setCatalogLabel] = useState<ProductLabel | ''>(product.catalog_label || '');
  const [mediaPending, setMediaPending] = useState(false);
  const [published, setPublished] = useState(product.published), [saving, setPending] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const [confirmRemoval, setConfirmRemoval] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState('');
  const pending = saving || removing;
  async function remove() {
    if (pending || mediaPending) return;
    setRemoving(true); setRemoveError('');
    try {
      const result = await backendRequest<{ removed: boolean; product_id: string }>('admin.catalog.remove', { product_id: product.id });
      if (!result.removed || result.product_id !== product.id) throw new Error('This gift could not be removed. Please refresh and try again.');
      invalidateCatalog(); onRemove(product.id);
    } catch (failure) { setRemoveError(failure instanceof Error ? failure.message : 'This gift could not be removed.'); }
    finally { setRemoving(false); }
  }
  async function save(event: FormEvent) {
    event.preventDefault(); if (pending || mediaPending) return; setPending(true); setError(''); setNotice('');
    try {
      if (!/^\d+(\.\d{1,2})?$/.test(price)) throw new Error('Enter an INR price with at most two decimal places. Zero means free.');
      const [rupees, paise=''] = price.split('.'), amount = Number(rupees) * 100 + Number(paise.padEnd(2,'0'));
      if (!Number.isSafeInteger(amount) || amount < 0) throw new Error('Enter a valid non-negative INR price.');
      let feature_badges: unknown, detail_steps: unknown;
      try { feature_badges = JSON.parse(badges); detail_steps = JSON.parse(steps); } catch { throw new Error('Feature badges and steps must contain valid JSON arrays.'); }
      if (!Array.isArray(feature_badges) || !Array.isArray(detail_steps)) throw new Error('Feature badges and steps must be JSON arrays.');
      const result = await backendRequest<{ product: BackendProduct }>('admin.catalog.update', { product_id: product.id, ...(position !== undefined && { position: Number(position) }), ...Object.fromEntries(Object.entries(values).map(([key,value]) => [key, value.trim()])), catalog_label: catalogLabel || null, price_minor: amount, currency: 'INR', published, hosting_months: Number(hosting), template_version: Number(version), feature_badges, detail_steps, search_keywords: keywords.trim(), categories: categories.split(',').map(item => item.trim()).filter(Boolean) });
      if (result.product.position !== undefined) setPosition(undefined);
      invalidateCatalog(); onSave(result.product); setNotice('Product saved. Existing orders keep their saved price, template and hosting period.');
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'This product could not be saved.'); }
    finally { setPending(false); }
  }
  const field = (name: typeof publicFields[number]) => <label key={name}>{labels[name]}{['sub_description','personalization_description'].includes(name) ? <textarea rows={3} maxLength={10000} value={values[name]} disabled={pending} onChange={event => setValues(previous => ({ ...previous, [name]: event.target.value }))} /> : <input value={values[name]} required={['title','slug','template_key'].includes(name)} maxLength={name === 'demo_url' ? 2048 : 500} disabled={pending} onChange={event => setValues(previous => ({ ...previous, [name]: event.target.value }))} />}</label>;
  return <article className={styles.record} aria-label={product.title}>
    <header className={ui.recordHeader}>
      <div><span className={ui.reference}>{product.id}</span>
        <h2 className={ui.editorTitle}>{product.title}</h2>
        <span className={`${ui.badge} ${product.published ? ui.success : ui.neutral}`}>{product.published ? 'Published' : 'Draft'}</span>
      </div>
      <strong>{product.price_minor === 0 ? 'Free gift' : formatMoney(product.price_minor, product.currency)}</strong>
    </header>
    <AdminProductCover key={product.id} product={product} disabled={pending} onSave={onSave} onBusyChange={setMediaPending} />
    <form className={`${styles.form} ${ui.productForm}`} onSubmit={save} onChange={() => setNotice('')}>
      <fieldset className={ui.formGroup}><legend>Gift essentials</legend><div className={ui.formGrid}>
        {(['title', 'slug', 'tagline'] as const).map(field)}
        <label>Gift label<select value={catalogLabel} disabled={pending} aria-describedby="gift-label-help" onChange={event => setCatalogLabel(event.target.value as ProductLabel | '')}>
          <option value="">No label</option>{productLabelOptions.map(label => <option key={label} value={label}>{label}</option>)}
        </select></label>
        {field('demo_url')}
        <label>Store position (lower appears first)<input type="number" min={0} max={2147483647} step={1}
          value={position ?? product.position ?? ''} required={position !== undefined}
          onChange={event => setPosition(event.target.value)} disabled={pending} /></label>
      </div><p id="gift-label-help" className={styles.muted}>Shown on gift cards and the gift page. Choose “No label” to hide it. This does not change the price.</p></fieldset>
      <fieldset className={ui.formGroup}><legend>Price &amp; hosting</legend><div className={ui.formGrid}>
        <label>Price (INR; 0 means free)<input inputMode="decimal" required value={price} onChange={event => setPrice(event.target.value)} disabled={pending} /></label>
        <label>Paid hosting (calendar months)<input type="number" min={1} max={120} required value={hosting} onChange={event => setHosting(event.target.value)} disabled={pending} /></label>
      </div><p className={styles.muted}>Every free gift has exactly 24 hours of hosting from release. These settings apply to future orders.</p></fieldset>
      <details className={ui.formDisclosure}><summary>Story &amp; page content</summary><div className={ui.formStack}>{(['sub_description', 'personalization_description'] as const).map(field)}</div></details>
      <details className={ui.formDisclosure}><summary>Advanced catalogue settings</summary><div className={ui.formStack}>
        {field('template_key')}
        <label>Template version<input type="number" min={1} max={1000} value={version} onChange={event => setVersion(event.target.value)} required disabled={pending} /></label>
        <label>Search keywords<input value={keywords} onChange={event => setKeywords(event.target.value)} disabled={pending} /></label>
        <label>Categories, separated by commas<input value={categories} onChange={event => setCategories(event.target.value)} disabled={pending} /></label>
        <label>Feature badges (JSON array of label and icon)<textarea rows={5} value={badges} onChange={event => setBadges(event.target.value)} disabled={pending} spellCheck={false} /></label>
        <label>Detail steps (JSON array of title and description)<textarea rows={5} value={steps} onChange={event => setSteps(event.target.value)} disabled={pending} spellCheck={false} /></label>
      </div></details>
      <div className={ui.saveBar}><label className={styles.check}><input type="checkbox" checked={published} onChange={event => setPublished(event.target.checked)} disabled={pending} />Published</label><button className={styles.button} type="submit" disabled={pending || mediaPending}>{saving ? <LoadingIndicator>Saving…</LoadingIndicator> : 'Save product'}</button></div>
    </form>{error && <p role="alert" className={styles.error}>{error}</p>}{notice && <p role="status" className={styles.success}>{notice}</p>}
    <section className={ui.removal} aria-labelledby="remove-gift-title"><h3 id="remove-gift-title">Remove this gift</h3>
      {confirmRemoval ? <>
        <p>Remove “{product.title}” from the catalogue and storefront? Existing orders and delivered gifts will be preserved. Unsaved changes will be discarded.</p>
        {removeError && <p role="alert" className={styles.error}>{removeError}</p>}
        <div className={ui.formActions}><button className={ui.secondary} type="button" disabled={pending} onClick={() => { setConfirmRemoval(false); setRemoveError(''); }}>Keep gift</button><button className={ui.dangerButton} type="button" disabled={pending || mediaPending} onClick={remove}>{removing ? <LoadingIndicator>Removing…</LoadingIndicator> : 'Confirm removal'}</button></div>
      </> : <><p>Take this gift out of the catalogue and stop new purchases.</p><button className={ui.dangerButton} type="button" disabled={pending || mediaPending} onClick={() => setConfirmRemoval(true)}>Remove gift</button></>}
    </section>
  </article>;
}
