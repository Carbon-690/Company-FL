import { useCallback, useEffect, useRef, useState } from 'react';
import { createDraft, gifts, type Draft } from './samples';

export type Session = {
  draft: Draft;
  locked: boolean;
  completed: boolean;
  payment: 'idle' | 'pending' | 'failed' | 'paid';
  stage: 'preparing' | 'ready' | 'sent';
  accountLinked: boolean;
  reference: string;
  createdAt: string;
};
const KEY = 'foreverlink:personalisation-playground:v1';
export function newSession(draft = createDraft('hold-me-close', 'paid', true)): Session {
  return { draft, locked: false, completed: false, payment: 'idle', stage: 'preparing', accountLinked: false, reference: `DEMO-${crypto.randomUUID().slice(0, 8).toUpperCase()}`, createdAt: new Date().toISOString() };
}
function readSession(): Session {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (value?.version === 1 && gifts.some(g => g.key === value.session?.draft?.giftKey) && ['paid', 'free'].includes(value.session.draft.kind) && Array.isArray(value.session.draft.photos) && value.session.draft.delivery && value.session.draft.dates) {
      return { ...value.session, draft: { ...value.session.draft, pin: '' } };
    }
  } catch { /* An unavailable or old local draft starts a fresh sample. */ }
  return newSession();
}
export function useLocalSession() {
  const [session, setSession] = useState<Session>(readSession);
  const latest = useRef(session);
  latest.current = session;
  const [saveStatus, setSaveStatus] = useState<'saving' | 'saved' | 'error'>('saving');
  const saveNow = useCallback(() => {
    try {
      const current = latest.current;
      localStorage.setItem(KEY, JSON.stringify({ version: 1, session: { ...current, draft: { ...current.draft, pin: '' } } }));
      setSaveStatus('saved');
      return true;
    } catch { setSaveStatus('error'); return false; }
  }, []);
  useEffect(() => {
    setSaveStatus('saving');
    const timer = window.setTimeout(saveNow, 400);
    return () => window.clearTimeout(timer);
  }, [session, saveNow]);
  useEffect(() => {
    const flush = () => { saveNow(); };
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, [saveNow]);
  return { session, setSession, saveStatus, saveNow };
}
export type Route = 'personalisation' | 'delivery' | 'payment' | 'success' | 'drafts' | 'gift' | 'tracking' | 'account';
const routes: Route[] = ['personalisation', 'delivery', 'payment', 'success', 'drafts', 'gift', 'tracking', 'account'];
function currentRoute(): Route {
  const key = location.hash.replace(/^#\/?/, '') as Route;
  return routes.includes(key) ? key : 'personalisation';
}
export function useRoute() {
  const [route, setRoute] = useState<Route>(currentRoute);
  useEffect(() => {
    const change = () => setRoute(currentRoute());
    window.addEventListener('hashchange', change);
    return () => window.removeEventListener('hashchange', change);
  }, []);
  const navigate = useCallback((next: Route) => {
    if (currentRoute() === next) setRoute(next);
    else location.hash = `/${next}`;
  }, []);
  return { route, navigate };
}
