import type { ProductLabel } from '../data/product-labels';

export type ProductImage = { id: string; url: string; alt: string; width?: number; thumbnail?: { url: string; width: number } };
export type BackendProduct = {
  id: string; slug: string; title: string; kind: 'paid' | 'free';
  price_minor: number | null; currency: string | null; published: boolean; template_key: string;
  tagline?: string; head_description?: string; sub_description?: string; personalization_description?: string;
  image_url?: string; image_alt?: string; demo_url?: string; feature_badges?: { label: string; icon: string }[];
  search_keywords?: string; categories?: string[]; detail_steps?: { title: string; description: string }[];
  hosting_months?: number; template_version?: number;
  catalog_label?: ProductLabel | null;
  position?: number; // Admin only
  cover_image?: ProductImage | null;
};
export type DeliveryStatus = {
  channel: 'email' | 'whatsapp'; status: string; destination_masked?: string;
  job_id?: string; accepted_at?: string | null; delivered_at?: string | null; failed_at?: string | null;
  delivery_mode?: 'manual_whatsapp'; manual_sent_at?: string | null;
};
export type DeliveryResend = {
  limit: number; used: number; remaining: number; timezone: string;
  reset_at: string; cooldown_until: string | null; available_at: string; server_now: string;
};
export type CouponQuote = {
  code: string; discount_bps: number; original_amount_minor: number; discount_minor: number; amount_minor: number; currency: 'INR';
};
export type CouponCheckoutState = 'open' | 'pending' | 'expired' | 'confirmed' | 'needs_attention';
export type CouponCheckoutStatus = {
  state: CouponCheckoutState | 'none'; coupon?: CouponQuote; expires_at?: string; checkout_url?: string;
};
export type OrderSummary = {
  id: string; reference: string; product_id: string | null; product_title: string;
  kind: string; status: string; amount_minor: number | null; currency: string | null;
  created_at: string; paid_at: string | null; ready_at: string | null;
  delivered_at: string | null; expires_at: string | null; artifact_url?: string | null; role?: string;
  fulfilment_status?: string; hosting_active?: boolean; artifact_available?: boolean; released_at?: string | null;
  retention_until?: string | null; content_deleted_at?: string | null; can_manage?: boolean;
  personalization_locked_at?: string | null; hosting_value?: number; hosting_unit?: 'hours' | 'months';
  hosting_months?: number | null; hosting_hours?: number | null;
  template_key?: string; template_version?: number;
  source?: 'standard' | 'custom'; payment_mode?: 'test' | 'live';
  delivery?: { email?: string; whatsapp?: string };
  delivery_revision?: number; delivery_status?: DeliveryStatus[];
  delivery_resend?: DeliveryResend;
  coupon?: CouponQuote | null; coupon_state?: CouponCheckoutState | null;
  coupon_confirmed_at?: string | null; coupon_expires_at?: string | null;
};
export type PersonalizationData = import('../../supabase/functions/foreverlink-api/story-gifts').StoryWriting & {
  heading?: string; days_until?: string; days_together?: string; album?: string[]; attachment?: string;
  recipient?: string; sender?: string; message?: string; final_message?: string;
  photos?: string[]; videos?: string[]; music?: string | string[] | null; document?: string | null;
  messages?: string[]; times?: string[]; captions?: string[];
  instagram?: string; use_existing_songs?: boolean;
  story?: string;
  first_meeting?: string; first_date?: string; proposal_date?: string; bucket_list?: string;
  first_meeting_note?: string; first_date_note?: string; proposal_note?: string; bucket_list_extra?: string[];
};
export type PrivateUpload = { id: string; filename: string; content_type: string; size_bytes: number; status: string };
export type PersonalizationRecord = { template_key?: string; template_version?: number; personalization: { data: PersonalizationData; schema_version: number; locked_at: string | null; submitted_at: string | null }; uploads: PrivateUpload[] };
export type GiftPreparation = { prepared: boolean; released?: boolean; viewable?: boolean };
export type GiftAccessLink = { url: string; preview?: boolean; expires_at?: string };
export type PaymentSummary = {
  id: string; order_id: string; amount_minor: number; currency: string;
  status: string; purpose: string; created_at?: string; provider_order_id?: string | null;
  provider_mode?: 'test' | 'live'; setup_state?: 'creating' | 'ready' | 'unknown' | 'failed';
  paid_at?: string | null; captured_at?: string | null;
  receipt_reference?: string | null; provider_payment_id?: string | null;
};
export type CustomTicket = {
  id: string; reference: string; status: string; created_at: string;
  scope: string | null; revision_terms: string | null; amount_minor: number | null; currency: string | null;
  order_id: string | null; design_started_at: string | null; approval_recorded_at: string | null;
  released_at: string | null; cancellation_requested_at: string | null;
  refund_entitlement: string | number | null; artifact_url?: string | null;
  notification_channels?: ('email' | 'whatsapp')[] | null;
  notification_delivery?: { email?: string; whatsapp?: string } | null;
  brief?: string; quote_version?: number; quote_accepted_version?: number | null; quote_accepted_at?: string | null; customer_approved_at?: string | null; hosting_months?: number;
};
export type Catalog = { products: BackendProduct[]; capabilities: {
  payments_enabled: boolean; guest_checkout_enabled: boolean; free_claims_enabled: boolean; artifacts_enabled: boolean;
  payments_mode?: 'test' | 'live';
  coupons_enabled?: boolean;
  delivery_channels?: { email: boolean; whatsapp: boolean };
} };
export type AccountRecords = { orders: OrderSummary[]; payments: PaymentSummary[]; tickets: CustomTicket[] };

export function formatMoney(amount: number | null | undefined, currency: string | null | undefined) {
  if (amount == null || !currency) return 'Price to be agreed';
  try { return new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: amount % 100 ? 2 : 0 }).format(amount / 100); }
  catch { return `${(amount / 100).toFixed(2)} ${currency}`; }
}
export function statusLabel(value: string) {
  return value.toLowerCase().replaceAll('_', ' ').replace(/^\w/, letter => letter.toUpperCase());
}

let clientPromise: Promise<typeof import('./supabase.client')> | undefined;
const getClient = () => clientPromise ??= import('./supabase.client');

function guestCapability() {
  const key = 'foreverlink-checkout-capability-v1';
  let value = window.localStorage.getItem(key);
  if (!value || !/^[a-f0-9]{64}$/.test(value)) {
    value = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
    window.localStorage.setItem(key, value);
  }
  return value;
}

export type BackendRequestOptions = { guestToken?: string; expectedUserId?: string };
export async function backendRequest<T>(action: string, payload: Record<string, unknown> = {}, options: BackendRequestOptions = {}): Promise<T> {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key || typeof window === 'undefined') throw new Error('This service is being set up. Please try again later.');
  const { supabase } = await getClient();
  const { data, error } = await supabase.auth.getSession();
  if (error) throw new Error('Your session could not be checked. Please sign in again.');
  if (options.expectedUserId && data.session?.user.id !== options.expectedUserId) throw new Error('Your account changed. Please start the request again.');
  const headers: Record<string, string> = { apikey: key, 'content-type': 'application/json' };
  if (data.session?.access_token) headers.authorization = `Bearer ${data.session.access_token}`;
  if (options.guestToken) {
    if (!/^[a-f0-9]{64}$/.test(options.guestToken)) throw new Error('This private order access key is invalid.');
    headers['x-fl-guest-token'] = options.guestToken;
  } else if (['checkout.create', 'checkout.status', 'support.create'].includes(action)) {
    try { headers['x-fl-guest-token'] = guestCapability(); }
    catch { throw new Error('Allow storage for this site before continuing.'); }
  }
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 30_000);
  try {
    const response = await fetch(`${url.replace(/\/$/, '')}/functions/v1/foreverlink-api`, {
      method: 'POST', headers, body: JSON.stringify({ action, payload }), signal: controller.signal,
      credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer',
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || result?.error || !result || !('data' in result)) {
      throw new Error(result?.error?.message || (response.status === 401 ? 'Please sign in again to continue.' : 'This request could not be completed. Please try again.'));
    }
    return result.data as T;
  } catch (failure) {
    if (failure instanceof DOMException && failure.name === 'AbortError') throw new Error('The request timed out. Check your account before trying again.');
    if (failure instanceof TypeError) throw new Error('Could not connect. Check your connection and try again.');
    throw failure;
  } finally { window.clearTimeout(timeout); }
}
