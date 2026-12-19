import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import type { Database } from '../lib/database.types';
import { normalizeProfileInput, type Profile } from '../lib/profile';
import { isAvatarId } from '../lib/avatars';
import { signInReturn } from './sign-in-return';

const configured = Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.startsWith('sb_publishable_'));
let clientPromise: Promise<SupabaseClient<Database>> | undefined;
function getClient() {
  if (!configured || typeof window === 'undefined') throw new Error('Sign-in is being set up. Please try again later.');
  return clientPromise ??= import('../lib/supabase.client').then(module => module.supabase);
}
const exchanges = new Map<string, Promise<void>>();
const confirmedUser = (user: User | null) => user?.email && user.email_confirmed_at && !user.is_anonymous ? user : null;

function authFailure(error: { code?: string; status?: number }, fallback: string): Error {
  if (error.code === 'otp_expired' || error.code === 'otp_disabled') return new Error('That code is invalid or has expired. Try again or request a new code.');
  if (error.status === 429 || error.code?.includes('rate_limit')) return new Error('Too many attempts. Please wait a little before trying again.');
  if (error.code === 'email_address_not_authorized') return new Error('Email sign-in is still being set up. Please contact Forever Link support.');
  return new Error(fallback);
}

type ProfileEdit = Parameters<typeof normalizeProfileInput>[0] | { avatarId: number };

type AuthContextValue = {
  user: User | null; profile: Profile | null; loading: boolean; profileLoading: boolean;
  error: string | null; configured: boolean;
  sendEmailCode: (email: string) => Promise<void>;
  verifyEmailCode: (email: string, code: string) => Promise<void>;
  signInWithGoogle: (destination?: string) => Promise<void>;
  finishGoogleSignIn: (code: string) => Promise<void>;
  signOut: () => Promise<void>;
  saveProfile: (input: ProfileEdit) => Promise<void>;
  refreshProfile: () => Promise<void>;
};
const unavailable = async () => { throw new Error('Sign-in is being set up. Please try again later.'); };
const AuthContext = createContext<AuthContextValue>({ user: null, profile: null, loading: false, profileLoading: false, error: null, configured: false, sendEmailCode: unavailable, verifyEmailCode: unavailable, signInWithGoogle: unavailable, finishGoogleSignIn: unavailable, signOut: unavailable, saveProfile: unavailable, refreshProfile: unavailable });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(configured);
  const [profileLoading, setProfileLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const currentUserId = useRef<string | undefined>(undefined);
  currentUserId.current = user?.id;
  const profileRequest = useRef(0);

  useEffect(() => {
    if (!configured) return;
    let active = true;
    let unsubscribe: (() => void) | undefined;
    let authRevision = 0;
    void getClient().then(async client => {
      if (!active) return;
      const { data } = client.auth.onAuthStateChange((_event, session) => {
        if (!active) return;
        authRevision++;
        setUser(confirmedUser(session?.user ?? null));
        setLoading(false);
      });
      unsubscribe = () => data.subscription.unsubscribe();
      const { data: sessionData } = await client.auth.getSession();
      if (sessionData.session) {
        const revision = authRevision;
        const { data: validated, error: authError } = await client.auth.getUser();
        if (active && revision === authRevision) setUser(authError ? null : confirmedUser(validated.user));
      }
      if (active) setLoading(false);
    }).catch(() => { if (active) { setError('Your session couldn’t be restored. Please try signing in again.'); setLoading(false); } });
    return () => { active = false; unsubscribe?.(); };
  }, []);

  const refreshProfile = useCallback(async () => {
    const id = user?.id;
    const request = ++profileRequest.current;
    setError(null);
    if (!id) { setProfile(null); setProfileLoading(false); return; }
    setProfileLoading(true);
    try {
      const client = await getClient();
      const { data, error: failure } = await client.from('profiles').select('*').eq('id', id).single();
      if (failure || !data) throw new Error('Your details couldn’t be loaded. Please try again.');
      if (request === profileRequest.current && currentUserId.current === id) setProfile(data);
    } catch (failure) {
      if (request === profileRequest.current && currentUserId.current === id) {
        setProfile(null);
        setError('Your details couldn’t be loaded. Please try again.');
      }
      throw failure;
    } finally { if (request === profileRequest.current) setProfileLoading(false); }
  }, [user?.id]);

  useEffect(() => { void refreshProfile().catch(() => {}); }, [refreshProfile]);

  const sendEmailCode = useCallback(async (email: string) => {
    const address = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) || address.length > 254) throw new Error('Enter a valid email address.');
    const client = await getClient();
    const { error: failure } = await client.auth.signInWithOtp({ email: address, options: { shouldCreateUser: true } });
    if (failure) throw authFailure(failure, 'We couldn’t send your code. Please try again.');
  }, []);

  const verifyEmailCode = useCallback(async (email: string, code: string) => {
    if (!/^[0-9]{6,10}$/.test(code)) throw new Error('Enter the complete code from your email.');
    const client = await getClient();
    const { data, error: failure } = await client.auth.verifyOtp({ email: email.trim(), token: code, type: 'email' });
    if (failure) throw authFailure(failure, 'That code couldn’t be verified. Please try again.');
    const nextUser = confirmedUser(data.user);
    if (!data.session || !nextUser) throw new Error('Your email could not be verified. Please sign in again.');
    setUser(nextUser);
  }, []);

  const signInWithGoogle = useCallback(async (destination?: string) => {
    const client = await getClient();
    try {
      const { pathname, search, hash } = window.location;
      const returnTo = signInReturn(destination ?? pathname + search + hash);
      if (returnTo) window.sessionStorage.setItem('foreverlink:auth-return', returnTo);
      else window.sessionStorage.removeItem('foreverlink:auth-return');
    } catch { /* Sign-in can still proceed to the account when session storage is unavailable. */ }
    const { error: failure } = await client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}/auth/callback` } });
    if (failure) throw authFailure(failure, 'Google sign-in couldn’t start. Please try again.');
  }, []);

  const finishGoogleSignIn = useCallback((code: string) => {
    let exchange = exchanges.get(code);
    if (!exchange) {
      exchange = (async () => {
        const client = await getClient();
        const { data, error: failure } = await client.auth.exchangeCodeForSession(code);
        if (failure || !data.session || !confirmedUser(data.user)) throw new Error('Google sign-in couldn’t be completed. Please start again.');
        setUser(confirmedUser(data.user));
      })();
      // Retain only the current callback for replay protection across React remounts.
      exchanges.clear();
      exchanges.set(code, exchange);
    }
    return exchange;
  }, []);

  const saveProfile = useCallback(async (input: ProfileEdit) => {
    const id = user?.id;
    if (!id) throw new Error('Please sign in before saving your details.');
    if ('avatarId' in input && !isAvatarId(input.avatarId)) throw new Error('Choose a picture from the collection.');
    // A picture can be saved independently, even before choosing a username.
    const values = 'avatarId' in input ? { avatar_id: input.avatarId } : normalizeProfileInput(input);
    const client = await getClient();
    const { data, error: failure } = await client.from('profiles').update(values).eq('id', id).select('*').single();
    if ('avatarId' in input && (failure || data?.avatar_id !== input.avatarId)) {
      throw new Error('Your picture couldn’t be saved. Please try again.');
    }
    if (failure?.code === '23505') throw new Error('That username is already taken. Please choose another.');
    if (failure?.code === '23514') throw new Error('That username is unavailable or your details need checking. Please choose another username and check your contact number.');
    if (failure || !data) throw new Error('Your details couldn’t be saved. Please try again.');
    if (currentUserId.current === id) setProfile(data);
  }, [user?.id]);

  const signOut = useCallback(async () => {
    const client = await getClient();
    const { error: failure } = await client.auth.signOut({ scope: 'local' });
    if (failure) throw new Error('Sign-out failed. Please try again.');
    profileRequest.current++;
    setUser(null); setProfile(null); setError(null); setProfileLoading(false);
  }, []);

  return <AuthContext value={{ user, profile: profile?.id === user?.id ? profile : null, loading, profileLoading, error, configured, sendEmailCode, verifyEmailCode, signInWithGoogle, finishGoogleSignIn, signOut, saveProfile, refreshProfile }}>{children}</AuthContext>;
}

export const useAuth = () => useContext(AuthContext);
