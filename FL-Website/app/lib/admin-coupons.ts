import { formatMoney, type BackendProduct } from './backend';

export const audiences = {
  everyone: 'All customers',
  first: 'First-time buyers',
  returning: 'Returning buyers',
  selected: 'Selected customers',
};
export const offers = { percent: 'Percentage off', amount: 'Amount off', price: 'Fixed selling price', free: 'Free gift' };
export const statuses = ['Active', 'Expiring soon', 'Scheduled', 'Fully redeemed', 'Remaining uses held', 'No eligible gifts', 'Expired', 'Paused', 'Archived'] as const;

export type Coupon = {
  id: string; code: string; campaign: string; notes: string; revision: number;
  product_id: string | null; product_title?: string | null; product_ids: string[]; categories: string[];
  discount_kind: 'percent' | 'amount' | 'price'; discount_bps: number | null; value_minor: number | null;
  minimum_minor: number; cap_minor: number | null; audience: keyof typeof audiences; customer_emails: string[];
  redemption_limit: number | null; account_limit: number | null; active: boolean; archived: boolean;
  created_at: string; starts_at: string | null; ends_at: string | null;
  has_eligible_gift: boolean; completed: number; pending: number; available: number | null; needs_attention: number;
};

export type Draft = {
  code: string; campaign: string; notes: string; kind: keyof typeof offers; value: string;
  minimum: string; cap: string; scope: 'all' | 'gifts' | 'categories'; ids: string[]; categories: string[];
  audience: keyof typeof audiences; emails: string; total: string; perAccount: string;
  unlimited: boolean; unlimitedAccount: boolean; start: string; end: string;
};

export const money = (amount: number) => formatMoney(amount, 'INR');
export const count = (amount: number | null) => amount == null ? 'Unlimited' : amount.toLocaleString('en-IN');
const dates = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
});
export const dateLabel = (date: string) => dates.format(new Date(date));
export const istInput = (date?: string | null) => date ? new Date(Date.parse(date) + 330 * 60000).toISOString().slice(0, 16) : '';
function fromIST(input: string) {
  const timestamp = Date.parse(input + '+05:30');
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : null;
}

export function statusOf(c: Coupon, now: number): typeof statuses[number] {
  if (c.archived) return 'Archived';
  if (!c.active) return 'Paused';
  if (c.ends_at && Date.parse(c.ends_at) <= now) return 'Expired';
  if (c.starts_at && Date.parse(c.starts_at) > now) return 'Scheduled';
  if (c.available === 0) return c.pending ? 'Remaining uses held' : 'Fully redeemed';
  if (c.has_eligible_gift === false) return 'No eligible gifts';
  if (c.ends_at && Date.parse(c.ends_at) <= now + 72 * 3600000) return 'Expiring soon';
  return 'Active';
}

export function offerName(c: Coupon) {
  if (c.discount_kind === 'price') return `Pay ${money(c.value_minor!)}`;
  if (c.discount_kind === 'amount') return `${money(c.value_minor!)} off`;
  return `${Number(c.discount_bps) / 100}% off${c.cap_minor ? ' up to ' + money(c.cap_minor) : ''}`;
}

export function draftFor(c?: Coupon, duplicate = false): Draft {
  const kind = c?.discount_bps === 10000 && !c.cap_minor ? 'free' : c?.discount_kind || 'percent';
  return {
    code: duplicate ? '' : c?.code || '', campaign: c?.campaign || '', notes: c?.notes || '',
    kind, value: c && kind !== 'free' ? String((c.value_minor || c.discount_bps || 0) / 100) : '',
    minimum: c?.minimum_minor ? String(c.minimum_minor / 100) : '', cap: c?.cap_minor ? String(c.cap_minor / 100) : '',
    scope: c?.product_id || c?.product_ids?.length ? 'gifts' : c?.categories?.length ? 'categories' : 'all',
    ids: c?.product_id ? [c.product_id] : c?.product_ids || [], categories: c?.categories || [],
    audience: c?.audience || 'everyone', emails: c?.customer_emails?.join(', ') || '',
    total: c?.redemption_limit?.toString() || '', perAccount: c?.account_limit?.toString() || '1',
    unlimited: c?.redemption_limit === null, unlimitedAccount: c?.account_limit === null,
    start: duplicate ? '' : istInput(c?.starts_at), end: duplicate ? '' : istInput(c?.ends_at),
  };
}

function hundredths(input: string) {
  return /^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(input.trim()) ? Math.round(Number(input) * 100) : NaN;
}
const positive = (value: number) => Number.isInteger(value) && value >= 1 && value <= 2147483647;
const validLimit = (input: string) => /^\d+$/.test(input.trim()) && positive(Number(input));

export function evaluateOffer(d: Draft, products: BackendProduct[], existing?: Coupon) {
  const code = d.code.trim().replace(/[a-z]/g, letter => letter.toUpperCase());
  const percent = d.kind === 'percent' || d.kind === 'free';
  const value = d.kind === 'free' ? 10000 : hundredths(d.value);
  const cap = d.kind === 'percent' && d.cap ? hundredths(d.cap) : null;
  const minimum = d.minimum ? hundredths(d.minimum) : 0;
  const emails = d.audience === 'selected' ? [...new Set(d.emails.toLowerCase().split(/[,;\s]+/).filter(Boolean))] : [];
  const ids = d.scope === 'gifts' ? d.ids : [];
  const categories = d.scope === 'categories' ? d.categories : [];
  const matched = products.filter(p => d.scope === 'all' || ids.includes(p.id) || categories.some(cat => p.categories?.includes(cat)));
  const prices = matched.filter(p => p.price_minor! >= minimum).map(p => {
    const base = p.price_minor!;
    const discount = percent ? Math.min(Math.floor(base * value / 10000), cap ?? Infinity)
      : d.kind === 'amount' ? value : base - value;
    const total = base - discount;
    return { title: p.title, id: p.id, base, discount, total,
      valid: discount > 0 && (total >= 100 || (percent && value === 10000 && total === 0)) };
  });
  const payload = {
    code, campaign: d.campaign.trim(), notes: d.notes.trim(),
    discount_kind: percent ? 'percent' : d.kind, discount_bps: percent ? value : null,
    value_minor: percent ? null : value, minimum_minor: minimum, cap_minor: cap,
    product_id: ids.length === 1 ? ids[0] : null, product_ids: ids.length > 1 ? ids : [], categories,
    audience: d.audience, customer_emails: emails,
    redemption_limit: d.unlimited ? null : Number(d.total), account_limit: d.audience === 'first' ? 1 : d.unlimitedAccount ? null : Number(d.perAccount),
    starts_at: fromIST(d.start), ends_at: fromIST(d.end),
  };
  function validate() {
    if (!/^[A-Z0-9][A-Z0-9_-]{0,39}$/.test(code)) return 'Start the code with a letter or number. Use up to 40 letters, numbers, hyphens or underscores.';
    if (percent && (!positive(value) || value > 10000)) return 'Enter a percentage from 0.01 to 100 with up to two decimal places.';
    if (!positive(value) || (cap !== null && !positive(cap)) || (minimum !== 0 && !positive(minimum)))
      return 'Enter positive rupee amounts with up to two decimal places.';
    if (ids.length > 250 || categories.length > 250) return 'Choose up to 250 gifts or categories.';
    if (d.scope === 'gifts' && (!ids.length || ids.length !== matched.length)) return 'Select at least one published paid gift and remove unavailable gifts.';
    if (d.scope === 'categories' && (!categories.length || categories.some(cat => !matched.some(p => p.categories?.includes(cat)))))
      return 'Choose at least one available category and remove unavailable selections.';
    if (!prices.length) return 'No eligible gifts match these rules. Check the minimum price and gift selection.';
    if (prices.some(p => !p.valid)) return 'Each gift must cost less than its original price and at least ₹1. Choose Free gift for full coverage, or adjust the minimum price.';
    if (d.audience === 'selected' && (!emails.length || emails.length > 250 || emails.some(e => e.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e))))
      return 'Enter up to 250 valid customer email addresses.';
    if ((!d.unlimited && !validLimit(d.total)) || (d.audience !== 'first' && !d.unlimitedAccount && !validLimit(d.perAccount)))
      return 'Enter a positive whole number for each limit, or choose Unlimited.';
    if (existing && payload.redemption_limit !== null && payload.redemption_limit < existing.completed + existing.pending)
      return 'The total limit must cover all completed and pending uses.';
    if ((d.start && !payload.starts_at) || (d.end && !payload.ends_at)) return 'Choose a valid date and time.';
    if (d.end && (d.end <= d.start || Date.parse(payload.ends_at!) <= Date.now())) return 'Choose an end time after the start and in the future.';
    return '';
  }
  return { payload, prices, error: validate(), maxSaving: Math.max(0, ...prices.map(p => p.discount)) };
}
