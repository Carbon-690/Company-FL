import type { BackendProduct, CustomTicket, OrderSummary, PaymentSummary } from './backend';

export type SupportRequest = { id: string; reference: string; subject: string; message: string; status: string; email?: string | null; order_reference?: string | null; created_at?: string };
export type AdminJob = { id: string; kind?: string; status: string; last_error?: string | null; attempts?: number };
export type AdminOverview = { products: BackendProduct[]; orders: OrderSummary[]; tickets: CustomTicket[]; support_requests: SupportRequest[]; jobs: AdminJob[]; payments: PaymentSummary[]; settings: Record<string, unknown> };

export function adminDate(value?: string | null) {
  if (!value || Number.isNaN(Date.parse(value))) return '—';
  return new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function adminDateTime(value?: string | null) {
  if (!value || Number.isNaN(Date.parse(value))) return '—';
  return new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZoneName: 'short' });
}

export function adminStatusTone(status: string) {
  if (/fail|cancel|reject|error/i.test(status)) return 'danger';
  if (/released|delivered|resolved|closed|succeeded|completed|captured/i.test(status)) return 'success';
  if (/prepar|pending|progress|request|submitted|authorized/i.test(status)) return 'pending';
  return 'neutral';
}
