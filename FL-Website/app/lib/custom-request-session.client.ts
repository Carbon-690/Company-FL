import { backendRequest, type CustomTicket } from './backend';

export const customRequestTermsVersion = '2026-11-16';
const consultationBrief = 'Custom gift consultation on WhatsApp. Scope and details to be discussed.';
export type CustomRequestSession = { requestKey: string; reference?: string; ticketId?: string; username?: string };
type TicketResult = { ticket: CustomTicket; username: string | null };
const sessions = new Map<string, CustomRequestSession>();
const pending = new Map<string, Promise<CustomRequestSession>>();
const storageKey = (userId: string) => `foreverlink:custom-request:v1:${userId}`;

export function getCustomRequestSession(userId: string): CustomRequestSession | null {
  if (sessions.has(userId)) return sessions.get(userId)!;
  try {
    const value = JSON.parse(window.sessionStorage.getItem(storageKey(userId)) || 'null');
    if (value && typeof value.requestKey === 'string' && /^[a-f0-9-]{36}$/i.test(value.requestKey)
      && (value.reference === undefined || (typeof value.reference === 'string' && /^FL-C-[A-Z0-9-]{1,100}$/i.test(value.reference)))
      && (value.ticketId === undefined || typeof value.ticketId === 'string')
      && (value.username === undefined || (typeof value.username === 'string' && value.username.length <= 100))) {
      sessions.set(userId, value);
      return value;
    }
  } catch { /* The account remains the durable source when storage is unavailable. */ }
  return null;
}
function saveSession(userId: string, session: CustomRequestSession) {
  sessions.set(userId, session);
  try { window.sessionStorage.setItem(storageKey(userId), JSON.stringify(session)); }
  catch { /* Keep the request reusable in memory for this page. */ }
}
export function pendingCustomRequest(userId: string) { return pending.get(userId); }

/** A dismissed dialog may finish saving, but only a visible dialog can navigate. */
export function saveCustomRequest(userId: string): Promise<CustomRequestSession> {
  const inFlight = pending.get(userId);
  if (inFlight) return inFlight;
  const session = getCustomRequestSession(userId) ?? { requestKey: crypto.randomUUID() };
  if (session.reference) return Promise.resolve(session);
  saveSession(userId, session);
  const request = backendRequest<TicketResult>('custom.create', {
    request_key: session.requestKey, terms_version: customRequestTermsVersion, accepted: true, brief: consultationBrief,
  }, { expectedUserId: userId }).then(result => {
    const saved = { requestKey: session.requestKey, reference: result.ticket.reference, ticketId: result.ticket.id, username: result.username || '' };
    saveSession(userId, saved);
    return saved;
  }).finally(() => { pending.delete(userId); });
  pending.set(userId, request);
  return request;
}
export function clearCustomRequestSession(userId: string) {
  if (pending.has(userId)) return;
  sessions.delete(userId);
  try { window.sessionStorage.removeItem(storageKey(userId)); } catch { /* Memory is cleared too. */ }
}
