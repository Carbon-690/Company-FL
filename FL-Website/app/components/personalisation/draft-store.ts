import { isStoryGift } from '../../lib/personalization';
import type { BackendProduct, OrderSummary, PaymentSummary } from '../../lib/backend';
import { nightSkyLimits, valentineLimits, valentineMilestones } from '../../lib/personalization';
import { createDraft, gifts, type Draft, type GiftKey } from './model';

export type JourneySession = {
  version: 1;
  draft: Draft;
  files: Record<string, File>;
  order: OrderSummary | null;
  guestToken: string;
  requestKey: string;
  step: 'personalisation' | 'delivery' | 'payment' | 'success' | 'tracking' | 'drafts';
  payment: PaymentSummary | null;
  paymentNeedsCheck: boolean;
  createdAt: string;
  ownerUserId?: string | null;
  couponCode?: string;
};

const databaseName = 'foreverlink-personalisation-v1';
const storageError = () => new Error('Your browser could not save your gift draft. Allow storage for this site and check that your device has free space, then try again.');

export function newJourneySession(product: BackendProduct): JourneySession {
  if (!gifts.some(gift => gift.key === product.template_key)) throw new Error('Personalisation is not available for this gift yet.');
  const guestToken = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
  return {
    version: 1, draft: createDraft(product.template_key as GiftKey, product.kind), files: {}, order: null,
    guestToken, requestKey: crypto.randomUUID(), step: 'personalisation', payment: null,
    paymentNeedsCheck: false, createdAt: new Date().toISOString(),
  };
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(storageError()); return; }
    const request = indexedDB.open(databaseName, 1);
    let blocked = false;
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains('drafts')) request.result.createObjectStore('drafts');
    };
    request.onerror = () => reject(storageError());
    request.onblocked = () => { blocked = true; reject(storageError()); };
    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => database.close();
      if (blocked) database.close();
      else resolve(database);
    };
  });
}

async function useDraftStore<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  let database: IDBDatabase | undefined;
  try {
    database = await openDatabase();
    return await new Promise<T>((resolve, reject) => {
      const transaction = database!.transaction('drafts', mode);
      const request = operation(transaction.objectStore('drafts'));
      let result: T;
      request.onsuccess = () => { result = request.result; };
      request.onerror = () => reject(storageError());
      transaction.onabort = () => reject(storageError());
      transaction.onerror = () => reject(storageError());
      transaction.oncomplete = () => resolve(result);
    });
  } catch {
    throw storageError();
  } finally {
    database?.close();
  }
}

const object = (value: unknown): value is Record<string, unknown> => Boolean(value && typeof value === 'object' && !Array.isArray(value));
const strings = (value: unknown, maxItems: number) => Array.isArray(value) && value.length <= maxItems && value.every(item => typeof item === 'string');
const nullableString = (value: unknown) => value === null || typeof value === 'string';

function validWriting(value: unknown) {
  if (!object(value)) return false;
  return Object.entries(value).every(([key, v]) => {
    if (key === 'pose_photos') return strings(v, 4) && Array.isArray(v) && v.length === 4;
    if (key === 'questions') return Array.isArray(v) && v.length <= 20 && v.every(q =>
      object(q) && strings(q.choices, 6) && ['question', 'answer', 'dare'].every(k => typeof q[k] === 'string')
      && (q.reaction === undefined || typeof q.reaction === 'string'));
    if (['dates', 'occasions', 'letters', 'postscripts', 'reasons', 'responses', 'answers',
      'notes', 'plan_titles', 'plan_details', 'stat_values', 'stat_labels', 'stat_notes', 'titles', 'months', 'promises'].includes(key))
      return strings(v, 6);
    return typeof v === 'string';
  });
}

function validDraft(value: unknown): value is Draft {
  if (!object(value) || !['paid', 'free'].includes(String(value.kind))) return false;
  const gift = gifts.find(gift => gift.key === value.giftKey);
  if (!gift) return false;
  if (isStoryGift(gift.key) && (
    (value.writing !== undefined && !validWriting(value.writing)) ||
    !strings(value.captions, gift.photoCount) || !strings(value.notes, 6) || !strings(value.messages, 1) ||
    !strings(value.musicIds, gift.musicCount) || !strings(value.photos, gift.photoCount) ||
    (value.sampleFields !== undefined && !strings(value.sampleFields, 240))
  )) return false;
  if (gift.key === 'miles-apart' && (
    !strings(value.captions, 5) || !strings(value.notes, 5) || !strings(value.musicIds, 1) ||
    (value.sampleFields !== undefined && !strings(value.sampleFields, 24)) ||
    ['heading', 'daysUntil', 'daysTogether', 'attachment', 'attachmentName', 'attachmentType']
      .some(key => value[key] !== undefined && typeof value[key] !== 'string')
  )) return false;
  if (gift.key === 'our-evening' && (
    !strings(value.messages, 5) || !strings(value.captions, 3) || !strings(value.notes, 3) ||
    !strings(value.photos, 3) || !strings(value.promises, 3) ||
    (value.sampleFields !== undefined && !strings(value.sampleFields, 23)) ||
    (value.sampleOrder !== undefined && (!Array.isArray(value.sampleOrder) || value.sampleOrder.length !== 3 ||
      new Set(value.sampleOrder).size !== 3 || value.sampleOrder.some(index => ![0, 1, 2].includes(index))))
  )) return false;
  if (gift.key === 'night-sky-love' && (typeof value.story !== 'string' || !strings(value.specialDates, nightSkyLimits.dates))) return false;
  if (gift.key === 'valentine-edition' && (
    (value.valentineNotes !== undefined && !strings(value.valentineNotes, valentineMilestones.length)) ||
    (value.bucketListExtra !== undefined && !strings(value.bucketListExtra, valentineLimits.extraItems))
  )) return false;
  if (!['recipient', 'sender', 'message', 'promise', 'bucketList', 'finalMessage', 'instagram', 'pin'].every(key => typeof value[key] === 'string')) return false;
  if (!strings(value.promises, 5) || !strings(value.photos, Math.max(5, gift.photoCount)) || !strings(value.musicIds, 2) || !strings(value.musicNames, 2)) return false;
  if (value.useExistingSongs !== undefined && typeof value.useExistingSongs !== 'boolean') return false;
  if (!object(value.dates) || !['meeting', 'date', 'proposal'].every(key => typeof value.dates === 'object' && value.dates !== null && typeof (value.dates as Record<string, unknown>)[key] === 'string')) return false;
  if (!object(value.delivery)) return false;
  return typeof value.delivery.emailEnabled === 'boolean' && typeof value.delivery.whatsappEnabled === 'boolean' && typeof value.delivery.email === 'string' && typeof value.delivery.whatsapp === 'string';
}

function validOrder(value: unknown): value is OrderSummary | null {
  if (value === null) return true;
  if (!object(value) || !['id', 'reference', 'product_title', 'kind', 'status', 'created_at'].every(key => typeof value[key] === 'string')) return false;
  if (!nullableString(value.product_id) || !nullableString(value.currency) || !(value.amount_minor === null || typeof value.amount_minor === 'number' && Number.isFinite(value.amount_minor))) return false;
  return ['paid_at', 'ready_at', 'delivered_at', 'expires_at'].every(key => nullableString(value[key]));
}

function validPayment(value: unknown, order: OrderSummary | null): value is PaymentSummary | null {
  if (value === null) return true;
  if (!object(value) || !order || value.order_id !== order.id) return false;
  return ['id', 'order_id', 'currency', 'status', 'purpose'].every(key => typeof value[key] === 'string') && typeof value.amount_minor === 'number' && Number.isFinite(value.amount_minor);
}

function validSession(value: unknown): value is JourneySession {
  if (!object(value) || value.version !== 1 || !validDraft(value.draft) || !validOrder(value.order) || !validPayment(value.payment, value.order)) return false;
  if (typeof value.guestToken !== 'string' || !/^[a-f0-9]{64}$/.test(value.guestToken) || typeof value.requestKey !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value.requestKey)) return false;
  if (!['personalisation', 'delivery', 'payment', 'success', 'tracking', 'drafts'].includes(String(value.step)) || typeof value.paymentNeedsCheck !== 'boolean' || typeof value.createdAt !== 'string' || Number.isNaN(Date.parse(value.createdAt))) return false;
  if (value.order && (value.order.kind !== value.draft.kind || value.order.template_key && value.order.template_key !== value.draft.giftKey)) return false;
  if (value.couponCode !== undefined && (typeof value.couponCode !== 'string' || !/^[A-Z0-9][A-Z0-9_-]{0,39}$/.test(value.couponCode))) return false;
  if (!object(value.files)) return false;
  return Object.values(value.files).every(file => typeof File !== 'undefined' && file instanceof File);
}

function restoreJourneySession(session: JourneySession): JourneySession {
  // A PIN is only held in the active page, including when reading an older draft.
  const draft = { ...session.draft, pin: '' };
  if (draft.giftKey !== 'hold-me-close' || !draft.musicIds.length) return { ...session, draft };
  const files = { ...session.files };
  for (const id of draft.musicIds) delete files[id];
  return { ...session, files, draft: { ...draft, musicIds: [], musicNames: [] } };
}

export async function loadJourneySession(slug: string): Promise<JourneySession | null> {
  const value: unknown = await useDraftStore('readonly', store => store.get(slug));
  return validSession(value) ? restoreJourneySession(value) : null;
}

export const archivedOrderKey = (orderId: string) => `order:${orderId}`;

export async function saveJourneySession(slug: string, session: JourneySession): Promise<void> {
  const value = { ...session, draft: { ...session.draft, pin: '' } };
  if (session.order && (session.step === 'success' || session.step === 'tracking') && !slug.includes(':')) {
    // A confirmation can keep polling in another tab after a new gift is started.
    // Check ownership of the draft slot and write in the same transaction.
    const archive = archivedOrderKey(session.order.id);
    await useDraftStore('readwrite', store => {
      const request = store.get(slug);
      request.addEventListener('success', () => {
        const current = request.result;
        store.put(value, current && current.requestKey !== session.requestKey ? archive : slug);
      });
      return request;
    });
    return;
  }
  await useDraftStore('readwrite', store => store.put(value, slug));
}

export async function deleteJourneySession(slug: string): Promise<void> {
  await useDraftStore('readwrite', store => store.delete(slug));
}

export async function preserveJourneySession(key: string, session: JourneySession): Promise<void> {
  const archivedKey = `${key.split(':')[0]}:${session.requestKey}`;
  if (key === archivedKey) return;
  await useDraftStore('readwrite', store => {
    const request = store.get(key);
    request.addEventListener('success', () => {
      const saved: unknown = request.result;
      if (!validSession(saved) || saved.requestKey !== session.requestKey) return;
      store.put({ ...saved, draft: { ...saved.draft, pin: '' } }, archivedKey);
      store.delete(key);
    });
    return request;
  });
}

export type SavedJourneyDraft = { key: string; slug: string; session: JourneySession };

export async function listJourneyDrafts(userId: string): Promise<SavedJourneyDraft[]> {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const drafts: SavedJourneyDraft[] = [];
      const transaction = database.transaction('drafts', 'readonly');
      const cursor = transaction.objectStore('drafts').openCursor();
      cursor.onsuccess = () => {
        const entry = cursor.result;
        if (!entry) return;
        const value: unknown = entry.value;
        if (typeof entry.key === 'string' && validSession(value) && (!value.ownerUserId || value.ownerUserId === userId)
          && !value.order?.paid_at && !value.order?.coupon_confirmed_at && !value.order?.released_at && value.payment?.status !== 'captured'
          && !/cancel|refund|delet/i.test(`${value.order?.status || ''} ${value.order?.fulfilment_status || ''}`)) {
          drafts.push({ key: entry.key, slug: entry.key.split(':')[0], session: restoreJourneySession(value) });
        }
        entry.continue();
      };
      transaction.oncomplete = () => resolve(drafts);
      transaction.onerror = () => reject(storageError());
      transaction.onabort = () => reject(storageError());
    });
  } finally { database.close(); }
}
