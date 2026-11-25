// Shared recipient lifecycle, kept inside the deployment folder so Pages needs
// no build step. Other templates can reuse this module with their own adapter.
import { apiBase } from './runtime-config.js';

const rawCapability = /^[a-f0-9]{64}$/i;
const uploadId = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const trustedOrigin = 'https://wbmymigalgpaictdhxhq.supabase.co';
const trustedPath = '/functions/v1/foreverlink-api/gift';

export async function loadRecipientGift({ templateKey, templateVersion, hydrate, mountDemo }) {
    if (document.readyState === 'loading') await new Promise(resolve => document.addEventListener('DOMContentLoaded', resolve, { once: true }));
    const access = document.getElementById('access-screen');
    const heading = document.getElementById('access-heading');
    const message = document.getElementById('access-message');
    const form = document.getElementById('pin-form');
    const pin = document.getElementById('gift-pin');
    const pinError = document.getElementById('pin-error');
    const unlock = document.getElementById('unlock-btn');
    const retry = document.getElementById('retry-btn');
    const content = document.getElementById('gift-content');
    const demoLabel = document.getElementById('demo-label');
    let api;
    let generation = 0;
    let token;
    let session;
    let expiresAt = 0;
    let dispose;
    let expiryTimer;
    let validationTimer;
    let pending;
    let validating = false;

    function clearGift() {
        clearTimeout(expiryTimer);
        clearInterval(validationTimer);
        pending?.abort();
        pending = null;
        dispose?.();
        dispose = null;
        session = null;
        expiresAt = 0;
        content.hidden = true;
        if (demoLabel) demoLabel.hidden = true;
        document.title = 'Our Love Story · Valentine Edition';
        content.replaceChildren();
    }

    function showGift(mount) {
        dispose = mount();
        access.hidden = true;
        content.hidden = false;
    }

    function show(title, detail, { needsPin = false, canRetry = false, busy = false } = {}) {
        heading.textContent = title;
        message.textContent = detail;
        access.hidden = false;
        form.hidden = !needsPin;
        retry.hidden = !canRetry;
        unlock.disabled = busy;
        retry.disabled = busy;
        pin.disabled = busy;
        pinError.textContent = '';
        pin.removeAttribute('aria-invalid');
        if (needsPin && !busy) pin.focus();
    }

    function showPin(error) {
        show('A Little Secret', 'Use the four-digit PIN shared with you.', { needsPin: true });
        if (error) {
            pinError.textContent = error;
            pin.setAttribute('aria-invalid', 'true');
        }
    }

    function unavailable(detail = 'This gift is unavailable. Please ask the sender to check the link.') {
        generation++;
        clearGift();
        show('Gift unavailable', detail, { canRetry: true });
    }

    async function request(path, body) {
        const controller = new AbortController();
        pending = controller;
        const timeout = setTimeout(() => controller.abort(), 12000);
        try {
            const response = await fetch(`${api.href}${path}`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body), signal: controller.signal,
                cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
            });
            const result = await response.json();
            if (!response.ok || result.error) {
                const error = new Error('Gift request failed');
                error.code = result.error?.code || 'GIFT_UNAVAILABLE';
                throw error;
            }
            return result.data;
        } catch (error) {
            if (!error.code) error.code = 'NETWORK_ERROR';
            throw error;
        } finally {
            clearTimeout(timeout);
            if (pending === controller) pending = null;
        }
    }

    function validate(data, expectedSession) {
        if (!data || typeof data.session !== 'string' || !rawCapability.test(data.session) ||
            (expectedSession && data.session !== expectedSession) ||
            data.template_key !== templateKey || data.template_version !== templateVersion ||
            data.preview !== false || !data.payload) throw new Error('Invalid gift');
        const expiry = Date.parse(data.expires_at);
        if (!Number.isFinite(expiry) || expiry <= Date.now() || expiry > Date.now() + 16 * 60 * 1000) throw new Error('Invalid gift expiry');
        return expiry;
    }

    function mediaUrl(media, currentSession) {
        if (!media || typeof media.id !== 'string' || !uploadId.test(media.id) || typeof media.url !== 'string') throw new Error('Invalid media');
        const url = new URL(media.url);
        if (url.origin !== api.origin || url.username || url.password || url.hash ||
            url.pathname !== `${api.pathname}/media/${media.id}` ||
            [...url.searchParams.keys()].length !== 1 || url.searchParams.get('session') !== currentSession) throw new Error('Invalid media');
        return url.href;
    }

    function scheduleExpiry() {
        clearTimeout(expiryTimer);
        expiryTimer = setTimeout(() => unavailable('This viewing session has expired. Open the gift again to continue.'), Math.max(0, expiresAt - Date.now()));
    }

    async function validateSession() {
        if (!session || validating || document.visibilityState === 'hidden') return;
        if (Date.now() >= expiresAt) return unavailable('This viewing session has expired. Open the gift again to continue.');
        validating = true;
        const current = generation;
        const currentSession = session;
        try {
            const data = await request('/session', { session: currentSession });
            if (current !== generation) return;
            expiresAt = validate(data, currentSession);
            scheduleExpiry();
        } catch (error) {
            if (current !== generation) return;
            unavailable(error.code === 'NETWORK_ERROR'
                ? 'We could not check access to this gift. Check your connection and try again.'
                : undefined);
        } finally { validating = false; }
    }

    async function openGift(enteredPin) {
        const current = ++generation;
        clearGift();
        show('Opening your gift…', 'Checking your private gift link.', { busy: true });
        try {
            const data = await request('/open', {
                token, ...(enteredPin ? { pin: enteredPin } : {}),
                template_key: templateKey, template_version: templateVersion,
            });
            if (current !== generation) return;
            if (data?.pin_required === true) {
                showPin();
                return;
            }
            expiresAt = validate(data);
            // Hydrate synchronously only after the entire adapter validates.
            showGift(() => hydrate(data.payload, media => mediaUrl(media, data.session)));
            session = data.session;
            if (enteredPin) content.querySelector('#start-journey-btn')?.focus({ preventScroll: true });
            scheduleExpiry();
            validationTimer = setInterval(validateSession, 60000);
        } catch (error) {
            if (current !== generation) return;
            clearGift();
            if (['PIN_INVALID', 'INVALID_PIN', 'PIN_REQUIRED'].includes(error.code)) {
                showPin('Incorrect PIN. Try again.');
            } else if (error.code === 'TOO_MANY_ATTEMPTS') {
                show('Too many attempts', 'Please wait before trying to open the gift again.', { canRetry: true });
            } else if (error.code === 'NETWORK_ERROR') {
                show('Unable to open your gift', 'Check your connection and try again.', { canRetry: true });
            } else {
                show('Gift unavailable', 'This gift is unavailable. Please ask the sender to check the link.', { canRetry: true });
            }
        }
    }

    function begin() {
        generation++;
        clearGift();
        pin.value = '';
        token = null;
        if (demoLabel && !location.href.includes('#')) {
            try {
                showGift(mountDemo);
                demoLabel.hidden = false;
            } catch {
                unavailable('The demo could not be opened. Try again.');
            }
            return;
        }
        const match = /^#gift=([a-f0-9]{64}|[a-z0-9]{6})$/i.exec(location.hash);
        if (!match || (match[1].length === 6 && match[1].replace(/[a-z]/gi, '').length !== 2)) {
            show('Gift unavailable', 'Open the complete gift link shared by the sender.');
            return;
        }
        if (!api) return unavailable();
        token = match[1];
        openGift();
    }

    pin.addEventListener('input', () => {
        pinError.textContent = '';
        pin.removeAttribute('aria-invalid');
    });
    form.addEventListener('submit', event => {
        event.preventDefault();
        if (!token || unlock.disabled) return;
        if (!pin.validity.valid) {
            showPin('Enter four digits.');
            pin.select();
            return;
        }
        const enteredPin = pin.value;
        pin.value = '';
        openGift(enteredPin);
    });
    retry.addEventListener('click', () => { if (!retry.disabled) begin(); });
    document.addEventListener('visibilitychange', validateSession);
    window.addEventListener('hashchange', begin);
    window.addEventListener('pagehide', () => { generation++; clearGift(); });
    window.addEventListener('pageshow', event => { if (event.persisted) begin(); });
    try {
        const configuredApi = new URL(apiBase);
        if (configuredApi.origin === trustedOrigin && configuredApi.pathname === trustedPath &&
            !configuredApi.search && !configuredApi.hash && !configuredApi.username && !configuredApi.password) {
            api = configuredApi;
        }
    } catch {
        // The bundled demo also works without a configured recipient API.
    }
    begin();
}
