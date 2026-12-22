import { useEffect, useRef, useState, type FormEvent } from 'react';
import { audiences, dateLabel, draftFor, evaluateOffer, money, offers, type Coupon, type Draft } from '../lib/admin-coupons';
import { backendRequest, type BackendProduct } from '../lib/backend';
import { Icon } from './personalisation/icons';
import ui from './AdminPanels.module.css';
import s from './AdminCoupons.module.css';

type Props = {
  products: BackendProduct[];
  original?: Coupon;
  duplicate?: boolean;
  onClose: (message?: string) => void;
};

function generateCode() {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(10)), n => letters[n % letters.length]).join('');
}

function toggle(items: string[], item: string) {
  return items.includes(item) ? items.filter(entry => entry !== item) : [...items, item];
}

export function CouponEditor({ products, original, duplicate, onClose }: Props) {
  const editing = duplicate ? undefined : original;
  const [d, setDraft] = useState(() => draftFor(original, duplicate));
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState('');
  const title = useRef<HTMLHeadingElement>(null);
  const alert = useRef<HTMLParagraphElement>(null);
  const { prices, payload, maxSaving } = evaluateOffer(d, products, editing);
  const categories = [...new Set(products.flatMap(p => p.categories || []))].sort();
  const choices = d.scope === 'gifts' ? products.map(p => [p.id, p.title]) : categories.map(cat => [cat, cat]);
  const selection = d.scope === 'gifts' ? 'ids' : 'categories';
  const selected = d[selection];
  const available = choices.filter(([, label]) => label.toLowerCase().includes(query.toLowerCase()));
  const missing = selected.filter(value => !choices.some(([key]) => key === value));
  const validPrices = prices.length > 0 && prices.every(item => item.valid);
  const fullyCovered = validPrices && prices.every(item => item.total === 0);

  useEffect(() => {
    title.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);
  useEffect(() => {
    if (message) alert.current?.focus();
  }, [message]);

  function update(patch: Partial<Draft>) {
    setMessage('');
    setDraft({ ...d, ...patch });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    const { error, payload } = evaluateOffer(d, products, editing);
    if (error) { setMessage(error); alert.current?.focus(); return; }
    setSaving(true);
    setMessage('');
    try {
      if (editing) await backendRequest('admin.coupons.update', { ...payload, coupon_id: editing.id, revision: editing.revision });
      else await backendRequest('admin.coupons.create', payload);
      onClose(`Coupon ${payload.code} ${editing ? 'updated' : 'created'}.`);
    } catch (failure) {
      setMessage(failure instanceof Error ? failure.message : 'Could not save this coupon. Try again.');
      setSaving(false);
    }
  }

  return <form onSubmit={submit} className={s.editor}>
    <div className={s.bar}>
      <h2 ref={title} tabIndex={-1}>{editing ? 'Edit coupon' : duplicate ? 'Duplicate coupon' : 'Create a coupon'}</h2>
      <button type="button" className={ui.textButton} onClick={() => onClose()} disabled={saving}><Icon name="back" size={16} /> All coupons</button>
    </div>
    <fieldset className={s.formFields} disabled={saving}>
      <div className={s.fields}>
        <section>
          <h3>Coupon details</h3>
          <div className={s.pair}>
            <label>Coupon code
              <input autoComplete="off" spellCheck={false} className={s.codeInput} maxLength={40} readOnly={!!editing} value={d.code} placeholder="e.g. LOVE20" onChange={e => update({ code: e.target.value })} />
            </label>
            {!editing && <button type="button" className={ui.secondary} onClick={() => update({ code: generateCode() })}>Generate code</button>}
          </div>
          {editing && <p className={ui.meta}>The code stays the same. Existing checkouts keep their original price.</p>}
          <label>Campaign name (optional)<input value={d.campaign} maxLength={100} onChange={e => update({ campaign: e.target.value })} /></label>
          <details><summary>Internal notes</summary>
            <textarea aria-label="Internal notes" rows={3} maxLength={500} value={d.notes} onChange={e => update({ notes: e.target.value })} />
          </details>
        </section>
        <section>
          <h3>Discount</h3>
          <div className={s.grid}>
            <label>Discount type<select value={d.kind} onChange={e => update({ kind: e.target.value as Draft['kind'], value: '', cap: '' })}>
              {Object.entries(offers).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select></label>
            {d.kind !== 'free' && <label>{d.kind === 'percent' ? 'Discount percentage' : d.kind === 'amount' ? 'Discount amount (₹)' : 'Selling price (₹)'}
              <input value={d.value} inputMode="decimal" onChange={e => update({ value: e.target.value })} />
            </label>}
            <label>Minimum gift price (₹)<input placeholder="No minimum" inputMode="decimal" value={d.minimum} onChange={e => update({ minimum: e.target.value })} /></label>
            {d.kind === 'percent' && <label>Maximum discount (₹)<input placeholder="No cap" inputMode="decimal" value={d.cap} onChange={e => update({ cap: e.target.value })} /></label>}
          </div>
        </section>
        <section>
          <h3>Eligibility</h3>
          <label>Applies to<select value={d.scope} onChange={e => { setQuery(''); update({ scope: e.target.value as Draft['scope'] }); }}>
            <option value="all">All eligible gifts</option><option value="gifts">Selected gifts</option><option value="categories">Selected categories</option>
          </select></label>
          {d.scope !== 'gifts' && <p className={ui.meta}>{d.scope === 'all' ? 'Includes current and future eligible paid gifts.' : 'Includes current and future gifts in any selected category.'}</p>}
          {d.scope !== 'all' && <div>
            {choices.length > 6 && <input type="search" aria-label="Search eligible items" placeholder="Search" value={query} onChange={e => setQuery(e.target.value)} />}
            <div className={s.selection}>
              {missing.map(key => <label key={key}><input type="checkbox" checked onChange={() => update({ [selection]: toggle(selected, key) })} />{key} (unavailable)</label>)}
              {available.map(([key, label]) => <label key={key}><input type="checkbox" checked={selected.includes(key)}
                onChange={() => update({ [selection]: toggle(selected, key) })} />{label}</label>)}
              {!available.length && <p>No matches</p>}
            </div>
            <p className={ui.meta}>{selected.length} selected</p>
          </div>}
          <label>Customer eligibility<select value={d.audience} onChange={e => update({ audience: e.target.value as Draft['audience'] })}>
            {Object.entries(audiences).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select></label>
          {d.audience === 'selected' && <label>Customer account emails
            <textarea rows={3} value={d.emails} placeholder="Separate addresses with commas" onChange={e => update({ emails: e.target.value })} />
            <span className={ui.meta}>Only verified accounts with these email addresses can redeem this code.</span>
          </label>}
          {['first','returning'].includes(d.audience) && <p className={ui.meta}>Based on confirmed purchases of paid Store gifts, including gifts fully covered by a coupon.</p>}
        </section>
        <section>
          <h3>Usage &amp; schedule</h3>
          <div className={s.grid}>
            {(['total','perAccount'] as const).map(key => {
              if (key === 'perAccount' && d.audience === 'first') return <p key={key} className={ui.meta}>First-time buyers can use this offer once.</p>;
              const flag = key === 'total' ? 'unlimited' : 'unlimitedAccount';
              const label = key === 'total' ? 'Total uses' : 'Uses per account';
              return <div key={key}>
                <label>{label}<input inputMode="numeric" value={d[flag] ? '' : d[key]} placeholder={d[flag] ? 'Unlimited' : 'e.g. 50'} disabled={d[flag]}
                  onChange={e => update({ [key]: e.target.value })} /></label>
                <label className={s.checkbox}><input type="checkbox" checked={d[flag]} aria-label={`Unlimited ${label.toLowerCase()}`}
                  onChange={e => update({ [flag]: e.target.checked })} />Unlimited</label>
              </div>;
            })}
          </div>
          <label>Starts (IST)<input type="datetime-local" value={d.start} onChange={e => update({ start: e.target.value })} /></label>
          <label>Ends (IST)<input type="datetime-local" value={d.end} onChange={e => update({ end: e.target.value })} /></label>
          <p className={ui.meta}>Leave the start blank to begin immediately. Leave the end blank for no expiry. Offers stop at the exact end time.</p>
        </section>
      </div>
      <aside className={s.review} aria-label="Offer preview">
        <div className={s.stub}>
          <p className={ui.eyebrow}>Offer preview</p>
          <h3>{payload.code || 'Your code'}</h3>
          <p>{audiences[d.audience]}</p>
          {payload.customer_emails.length === 1 && <strong>{payload.customer_emails[0]}</strong>}
          {payload.customer_emails.length > 1 && <details>
            <summary>Review {payload.customer_emails.length} emails</summary>
            <div className={s.addresses}>{payload.customer_emails.map(address => <p key={address}>{address}</p>)}</div>
          </details>}
          <p>{d.scope === 'all' ? 'All eligible gifts' : d.scope === 'categories' ? d.categories.join(', ') : `${d.ids.length} selected gifts`}</p>
        </div>
        <div className={s.summary}>
          <div className={ui.meta}>
            <p>{payload.starts_at ? `Starts ${dateLabel(payload.starts_at)} IST` : 'Starts immediately'}</p>
            <p>{payload.ends_at ? `Ends ${dateLabel(payload.ends_at)} IST` : 'No expiry'}</p>
          </div>
          <p>{d.unlimited ? 'Unlimited uses' : (d.total || '—') + ' total uses'} · {d.audience === 'first' ? '1' : d.unlimitedAccount ? 'Unlimited' : d.perAccount || '—'} per account</p>
          {payload.minimum_minor > 0 && <p>Minimum price {money(payload.minimum_minor)}</p>}
          {!!payload.cap_minor && <p>Maximum discount {money(payload.cap_minor)}</p>}
          <div className={s.prices}>
            {prices.map(p => <div key={p.id}>
              <span>{p.title}</span><span><s>{money(p.base)}</s> <b>{p.valid ? money(p.total) : '—'}</b></span>
            </div>)}
          </div>
          <div role="status">
            {validPrices ? <>
              <p>Buyers save up to <strong>{money(maxSaving)}</strong> per gift</p>
              {!d.unlimited && Number.isSafeInteger(maxSaving * Number(d.total)) && Number(d.total) > 0 &&
                <p className={ui.meta}>Up to {money(maxSaving * Number(d.total))} off across all uses at current prices.</p>}
              {fullyCovered && <p className={ui.failureNote}>Buyers pay ₹0. Full coverage requires live checkout.</p>}
            </> : <p className={ui.meta}>{!prices.length ? 'No matching gifts.' : !d.value && d.kind !== 'free' ? 'Enter the discount to see final prices.' : 'Check the prices marked with a dash. Paid totals must be at least ₹1 and below the original price.'}</p>}
          </div>
          {editing && !editing.active && <p>This coupon will stay paused.</p>}
          {message && <p role="alert" tabIndex={-1} ref={alert} className={ui.error}>{message}</p>}
          <button type="submit" className={ui.button}>{saving ? 'Saving…' : editing ? 'Save changes' : payload.starts_at && Date.parse(payload.starts_at) > Date.now() ? 'Schedule coupon' : 'Create coupon'}</button>
          <button type="button" className={ui.textButton} onClick={() => onClose()}>Cancel</button>
        </div>
      </aside>
    </fieldset>
  </form>;
}
