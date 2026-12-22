import stories from '../data/story-gifts.json';
import { LoadingIndicator } from './LoadingSkeleton';
import { useState, type FormEvent } from 'react';
import { backendRequest, type BackendProduct } from '../lib/backend';
import miles from '../data/miles-apart.json';
import evening from '../data/our-evening.json';
import demos from '../data/store-demos.json' with { type: 'json' };
import { invalidateCatalog } from '../lib/useCatalog';
import styles from '../styles/backend.module.css';
import ui from './AdminWorkspace.module.css';

const templates = [
  ...Object.entries(stories).map(([key, gift]) => [key, gift.title] as const),
  ['hold-me-close', 'Hold Me Close'],
  ['valentine-edition', 'Valentine Edition'],
  ['melody-secret', 'Melody Secret'],
  ['warm-of-kiss', 'Warm of Kiss'],
  ['night-sky-love', 'Constellation Love'],
  ['miles-apart', miles.title],
  ['our-evening', evening.title],
  ['promises-i-made', 'Promises I Made'],
] as const;
const slugFor = (title: string) => title.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 100).replace(/-$/g, '');

export function AdminProductCreator({ onCreate, onCancel }: { onCreate: (product: BackendProduct) => void; onCancel: () => void }) {
  const [template, setTemplate] = useState('');
  const preset = Object.hasOwn(stories, template) ? stories[template as keyof typeof stories] : template === 'miles-apart' ? miles : template === 'our-evening' ? evening : undefined;
  const [enteredTitle, setTitle] = useState<string>();
  const [enteredSlug, setSlug] = useState<string>();
  const [enteredPrice, setPrice] = useState<string>();
  const [enteredHosting, setHosting] = useState<string>();
  const hosting = enteredHosting ?? String(preset?.hosting_months ?? 6);
  const [enteredTagline, setTagline] = useState<string>();
  const title = enteredTitle ?? preset?.title ?? '';
  const slug = enteredSlug ?? (title === preset?.title ? preset.slug : slugFor(title));
  const price = enteredPrice ?? String((preset?.price_minor ?? 0) / 100);
  const tagline = enteredTagline ?? preset?.tagline ?? '';
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function create(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    setPending(true); setError('');
    try {
      if (!/^\d+(\.\d{1,2})?$/.test(price)) throw new Error('Enter an INR price with at most two decimal places. Zero means free.');
      const [rupees, paise = ''] = price.split('.');
      const amount = Number(rupees) * 100 + Number(paise.padEnd(2, '0'));
      if (!Number.isSafeInteger(amount) || amount < 0) throw new Error('Enter a valid non-negative INR price.');
      const result = await backendRequest<{ product: BackendProduct }>('admin.catalog.create', {
        ...(preset && { ...preset, demo_url: demos[template as keyof typeof demos] }),
        title: title.trim(), slug: slug.trim(), template_key: template, template_version: 2,
        price_minor: amount, currency: 'INR', hosting_months: Number(hosting), tagline: tagline.trim(),
      });
      invalidateCatalog(); onCreate(result.product);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'This gift could not be added.');
    } finally { setPending(false); }
  }

  return <article className={styles.record} aria-label="New gift">
    <h2 className={ui.editorTitle}>Add gift</h2>
    <p className={styles.muted}>Create a draft, then add a cover image and page content before publishing it.</p>
    <form className={`${styles.form} ${ui.productForm}`} aria-label="Add gift" onSubmit={create}>
      <fieldset className={ui.formGroup} disabled={pending}><legend>Gift essentials</legend><div className={ui.formGrid}>
        <label>Gift title<input autoFocus required maxLength={140} value={title} onChange={event => setTitle(event.target.value)} /></label>
        <label>URL slug<input required maxLength={100} pattern="[a-z0-9]+(-[a-z0-9]+)*" title="Use lowercase letters, numbers and single hyphens between words." value={slug} onChange={event => setSlug(event.target.value)} /></label>
        <label>Personalization template<select required value={template} onChange={event => setTemplate(event.target.value)} aria-describedby="new-gift-template-help">
          <option value="" disabled>Choose a template</option>{templates.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
        <label>Card tagline<input maxLength={500} value={tagline} onChange={event => setTagline(event.target.value)} /></label>
      </div><p id="new-gift-template-help" className={styles.muted}>{preset ? 'This draft includes the ' + preset.title + ' description, preview, badges, search terms and categories. Add a cover before publishing.' : 'The template determines the personalization fields and gift experience. A new gift design needs its own integrated template.'}</p></fieldset>
      <fieldset className={ui.formGroup} disabled={pending}><legend>Price &amp; hosting</legend><div className={ui.formGrid}>
        <label>Price (INR; 0 means free)<input inputMode="decimal" required value={price} onChange={event => setPrice(event.target.value)} /></label>
        <label>Paid hosting (calendar months)<input type="number" min={1} max={120} required value={hosting} onChange={event => setHosting(event.target.value)} /></label>
      </div><p className={styles.muted}>Free gifts have exactly 24 hours of hosting from release.</p></fieldset>
      {error && <p role="alert" className={styles.error}>{error}</p>}
      <div className={ui.formActions}><button className={ui.secondary} type="button" disabled={pending} onClick={onCancel}>Cancel</button><button className={styles.button} type="submit" disabled={pending}>{pending ? <LoadingIndicator>Creating…</LoadingIndicator> : 'Create draft gift'}</button></div>
    </form>
  </article>;
}
