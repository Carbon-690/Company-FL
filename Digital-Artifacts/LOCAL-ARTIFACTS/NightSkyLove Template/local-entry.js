import { applyGiftStyles, startGift } from './gift.js';
import { localGift, localPin } from './local-gift-data.js';

function openLocalGift() {
    applyGiftStyles();

    const lock = document.getElementById('pin-lock');
    const form = document.getElementById('pin-form');
    const input = document.getElementById('pin-input');
    const error = document.getElementById('pin-error');
    const scene = document.getElementById('scene');
    const circle = document.getElementById('circle-container');

    if (localPin === null) {
        lock.hidden = true;
        startGift(localGift);
        return;
    }

    const correctPin = String(localPin ?? '');
    if (!/^\d{4}$/.test(correctPin)) {
        error.textContent = 'This gift can’t be opened right now.';
        input.disabled = true;
        form.querySelector('button').disabled = true;
        return;
    }

    input.addEventListener('input', () => {
        input.value = input.value.replace(/\D/g, '');
        input.removeAttribute('aria-invalid');
        error.textContent = '';
    });

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (lock.inert) return;

        if (input.value === correctPin) {
            input.value = '';
            lock.inert = true;
            scene.inert = true;
            startGift(localGift);

            if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
                const fade = lock.animate({ opacity: [1, 0] }, {
                    duration: 600,
                    easing: 'ease-in-out',
                    fill: 'forwards'
                });
                // Finish the handoff even if the fade is canceled.
                await fade.finished.catch(() => {});
            }

            lock.hidden = true;
            scene.inert = false;
            circle.focus({ preventScroll: true });
            return;
        }

        if (input.value.length === 4) {
            error.textContent = 'That PIN doesn’t match. Try again.';
            input.value = '';
        } else {
            error.textContent = 'Please enter all four digits.';
        }
        input.setAttribute('aria-invalid', 'true');
        input.focus();
    });
}

openLocalGift();
