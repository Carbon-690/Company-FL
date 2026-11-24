import { sceneSettings } from './scene-settings.js';

export function createEnvelope({ envelope, letter, onComplete, gesture, lifecycle }) {
    const { setTimeout, requestAnimationFrame } = lifecycle;
    const settings = sceneSettings.envelope;
    const scene = document.getElementById('scene');
    const wrapper = document.getElementById('envelope-wrapper');
    const card = document.getElementById('envelope-card');
    const waxSeal = document.getElementById('wax-seal');
    let isOpened = false;
    let isSkyOpening = false;
    let isFlipped = false;
    let hasViewedBack = false;

    function guideEnvelope(immediate = false) {
        const mode = isFlipped ? 'swipe-right' : hasViewedBack ? 'tap' : 'swipe-left';
        const target = mode === 'tap' ? waxSeal : wrapper;
        if (immediate) gesture.show(mode, target);
        else gesture.schedule(mode, target, isFlipped ? 10000 : undefined);
    }

    function init() {
        const content = {
            'env-scribble': envelope.inscription,
            'env-recipient': envelope.recipient,
            'env-address-title': envelope.addressTitle,
            'env-address-body': envelope.address,
            'env-sender': envelope.sender,
        };
        for (const [id, text] of Object.entries(content)) {
            document.getElementById(id).textContent = text ?? '';
        }

        const front = card.querySelector('.env-front');
        const back = card.querySelector('.env-back');
        let dragPointerId = null;
        let startX = 0;
        let startY = 0;
        let currentDragX = 0;
        let hasCapturedPointer = false;

        const isSettled = () => scene.classList.contains('envelope-settled');

        const settleFace = () => {
            card.style.transition = '';
            card.style.transform = `rotateY(${isFlipped ? -180 : 0}deg)`;
            if (isFlipped && front.contains(document.activeElement)) wrapper.focus({ preventScroll: true });
            front.inert = isFlipped;
            back.inert = !isFlipped;
            if (isFlipped) {
                wrapper.setAttribute('aria-label', 'Back of the envelope. Swipe right or press an arrow key to return.');
            } else if (hasViewedBack) {
                wrapper.setAttribute('aria-label', 'Envelope. Activate the wax seal to open the letter.');
            }
        };

        const handleWaxSealActivation = () => {
            if (isOpened || !isSettled()) return;
            if (!isFlipped && hasViewedBack) openEnvelope();
            else guideEnvelope(true);
        };

        wrapper.addEventListener('pointerdown', (e) => {
            if (!isSettled() || isOpened || !e.isPrimary || e.button !== 0 || dragPointerId !== null) return;
            dragPointerId = e.pointerId;
            startX = e.clientX;
            startY = e.clientY;
            currentDragX = 0;
            hasCapturedPointer = false;
            gesture.hide();
            card.style.transition = 'none';
        });

        lifecycle.listen(window, 'pointermove', (e) => {
            if (e.pointerId !== dragPointerId || isOpened) return;
            currentDragX = e.clientX - startX;
            if (Math.abs(currentDragX) > 5) {
                if (!hasCapturedPointer) {
                    try {
                        if (wrapper.setPointerCapture) {
                            wrapper.setPointerCapture(e.pointerId);
                            hasCapturedPointer = true;
                        }
                    } catch (err) {}
                }
            }
            const rotation = (isFlipped ? -180 : 0) + (currentDragX * 0.4);
            card.style.transform = `rotateY(${rotation}deg)`;
        });

        const endDrag = (e) => {
            if (e.pointerId !== dragPointerId) return;
            dragPointerId = null;
            if (hasCapturedPointer && e && e.pointerId) {
                try {
                    if (wrapper.hasPointerCapture && wrapper.hasPointerCapture(e.pointerId)) {
                        wrapper.releasePointerCapture(e.pointerId);
                    }
                } catch (err) {}
                hasCapturedPointer = false;
            }
            if (isOpened) return;
            if (e.type === 'pointercancel') {
                settleFace();
                guideEnvelope();
                return;
            }

            // Some touch sequences emit a release on the seal without a click after a swipe.
            const tappedSeal = e.pointerType === 'touch' && waxSeal.contains(e.target)
                && Math.hypot(e.clientX - startX, e.clientY - startY) < 10;
            if (tappedSeal) {
                settleFace();
                handleWaxSealActivation();
                return;
            }

            const distanceInDirection = isFlipped ? currentDragX : -currentDragX;
            if (distanceInDirection > settings.flipThreshold) {
                isFlipped = !isFlipped;
                if (isFlipped) hasViewedBack = true;
            }
            settleFace();
            guideEnvelope(distanceInDirection < -20);
        };

        lifecycle.listen(window, 'pointerup', endDrag);
        lifecycle.listen(window, 'pointercancel', endDrag);

        wrapper.addEventListener('keydown', (e) => {
            if (isOpened || !isSettled() || e.repeat) return;
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || (e.key === ' ' && e.target === wrapper)) {
                e.preventDefault();
                isFlipped = !isFlipped;
                if (isFlipped) hasViewedBack = true;
                settleFace();
                guideEnvelope();
            }
        });

        if (waxSeal) {
            waxSeal.addEventListener('click', (e) => {
                if (isOpened || !isSettled()) return;
                if (e.detail === 0 || Math.abs(currentDragX) < 10) {
                    handleWaxSealActivation();
                }
            });
            waxSeal.addEventListener('keydown', (e) => {
                if (isOpened || !isSettled() || e.repeat) return;
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleWaxSealActivation();
                }
            });
        }
    }

    function show() {
        setTimeout(() => scene.classList.add('envelope-revealing'), settings.delay);
        setTimeout(() => {
            scene.classList.replace('envelope-revealing', 'envelope-settled');
            wrapper.inert = false;
            wrapper.focus({ preventScroll: true });
            guideEnvelope();
        }, settings.delay + settings.duration);
    }

    function openEnvelope() {
        isOpened = true;
        gesture.hide();
        wrapper.tabIndex = -1;
        wrapper.setAttribute('aria-label', 'Cosmic letter');
        waxSeal.inert = true;

        card.classList.add('opened');
        setTimeout(() => { wrapper.classList.add('reading-mode'); }, 300);
        setTimeout(revealNote, 800);
    }

    function revealNote() {
        const container = document.getElementById('notes-container');
        if (!letter) {
            openSky();
            return;
        }

        const noteEl = document.createElement('div');
        noteEl.className = 'love-note';

        noteEl.innerHTML = `
            <div class="note-moonlight-wash"></div>
            <div class="note-content-inner night-sky-layout" tabindex="0" role="region" aria-label="Letter" aria-description="Scroll down to continue.">
                <div class="note-greeting"></div>
                <div class="note-body poetic-body"></div>
                <button class="night-sky-cta" type="button"></button>
            </div>
        `;

        noteEl.querySelector('.note-greeting').textContent = letter.greeting ?? '';
        noteEl.querySelector('.note-body').textContent = letter.message ?? '';
        const content = noteEl.querySelector('.night-sky-layout');
        const button = noteEl.querySelector('.night-sky-cta');
        button.textContent = letter.cta || 'Open Night Sky';
        button.addEventListener('click', openSky);
        container.replaceChildren(noteEl);

        lifecycle.listen(noteEl, 'animationend', gesture.updatePosition, { once: true });
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                noteEl.classList.add('revealed');
                content.focus({ preventScroll: true });
                guideLetter(content, button);
            });
        });
    }

    function guideLetter(content, button) {
        let pointerId = null;
        let hasScrolled = false;

        const showHint = () => {
            if (!isSkyOpening && !hasScrolled && content.scrollTop <= 0) {
                gesture.show('scroll-down', content);
            }
        };

        lifecycle.listen(content, 'scroll', () => {
            if (isSkyOpening || hasScrolled || content.scrollTop <= 0) return;
            hasScrolled = true;
            gesture.hide();
        }, { passive: true });

        lifecycle.listen(content, 'pointerdown', event => {
            if (event.isPrimary && event.button === 0 && !button.contains(event.target)) {
                pointerId = event.pointerId;
            }
        });

        lifecycle.listen(window, 'pointerup', event => {
            if (event.pointerId !== pointerId) return;
            pointerId = null;
            if (!button.contains(event.target)) showHint();
        });

        lifecycle.listen(window, 'pointercancel', event => {
            if (event.pointerId !== pointerId) return;
            pointerId = null;
            // Native touch scrolling can cancel the pointer before the letter moves.
            requestAnimationFrame(() => requestAnimationFrame(showHint));
        });

        gesture.schedule('scroll-down', content, 6000);
    }

    function openSky() {
        if (isSkyOpening) return;
        isSkyOpening = true;
        gesture.hide();

        const currentNote = document.querySelector('.love-note');
        if (currentNote) {
            currentNote.classList.add('dismissed');
            currentNote.inert = true;
        }

        setTimeout(() => {
            wrapper.classList.add('dissolve-envelope');

            setTimeout(() => {
                wrapper.style.display = 'none';
                scene.classList.remove('envelope-settled', 'envelope-revealing', 'reading-mode');
                onComplete();
            }, 1200);
        }, 600);
    }

    return { init, show };
}
