const captions = ['💓', '👀', '💗', '💝', '💓', '✨', '💓', '❤️'];

export function createMemoryOrbitScene({ photos, prompt, onComplete, lifecycle }) {
    const { setTimeout, clearTimeout, requestAnimationFrame, cancelAnimationFrame } = lifecycle;
    const memories = photos.map((src, index) => ({ title: captions[index], src }));

    class MemoryOrbitController {
        constructor() {
            this.track = document.getElementById('orbitTrackS3');
            this.viewport = document.getElementById('orbitViewportS3');
            this.container = this.track.closest('.s3-container');
            this.captionEl = document.getElementById('orbitCaptionS3');
            this.progressEl = document.getElementById('orbitProgressS3');
            this.instructionEl = document.getElementById('swipeInstructionS3');
            
            this.lightbox = document.getElementById('lightboxS3');
            this.lightboxImage = document.getElementById('lightboxImageS3');
            this.lightboxCaption = document.getElementById('lightboxCaptionS3');

            this.cards = []; this.dots = []; this.total = memories.length;
            this.currentOffset = 0; this.targetOffset = 0;
            this.pointerId = null; this.startX = 0; this.startTargetOffset = 0;
            this.hasInteracted = false; this.rafId = null;
            this.hasMovedDrag = false;
            this.hasCapturedPointer = false;

            this._onPointerDown = this.onPointerDown.bind(this);
            this._onPointerMove = this.onPointerMove.bind(this);
            this._onPointerUp = this.onPointerUp.bind(this);
            this._onTrackClick = this.onTrackClick.bind(this);
            this._onTrackKeyDown = (e) => {
                if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) {
                    const card = e.target.closest('.s3-memory-card');
                    if (card) {
                        e.preventDefault();
                        this._onTrackClick(e);
                    }
                }
            };
            this._renderFrame = this.renderLoop.bind(this);
            this._onResize = this.requestRender.bind(this);
            this._onKeyDown = this.onKeyDown.bind(this);
            this._onCloseLightbox = this.closeLightbox.bind(this);
            this._onCloseLightboxKeyDown = (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    this.closeLightbox();
                }
            };
            this._lastFocusedElement = null;

            this.init();
        }

        init() {
            this.buildDOM();
            this.bindEvents();
            this.updateUI();
        }

        get activeIndex() {
            return ((Math.round(this.targetOffset) % this.total) + this.total) % this.total;
        }

        buildDOM() {
            this.track.innerHTML = '';
            this.progressEl.innerHTML = '';

            memories.forEach((mem, index) => {
                const card = document.createElement('div');
                card.className = 's3-memory-card'; card.dataset.index = index;
                card.tabIndex = -1;
                card.setAttribute('role', 'button');
                card.setAttribute('aria-label', `Memory ${index + 1}: ${mem.title}`);
                const art = document.createElement('div');
                art.className = 's3-photo-art';
                art.style.backgroundImage = `url(${JSON.stringify(mem.src)})`;
                const hint = document.createElement('div');
                hint.className = 's3-expand-hint';
                hint.innerHTML = `<svg viewBox="0 0 24 24"><path d="M15 3l2.3 2.3-2.89 2.87 1.42 1.42L18.7 6.7 21 9V3zM3 9l2.3-2.3 2.87 2.89 1.42-1.42L6.7 5.3 9 3H3zm6 12l-2.3-2.3 2.89-2.87-1.42-1.42L5.3 17.3 3 15v6zm12-6l-2.3 2.3-2.87-2.89-1.42 1.42 2.89 2.87L15 21h6z"/></svg>`;

                card.appendChild(art); card.appendChild(hint);
                this.track.appendChild(card); this.cards.push(card);

                const dot = document.createElement('div');
                dot.className = 's3-dot';
                this.progressEl.appendChild(dot); this.dots.push(dot);
            });
        }

        bindEvents() {
            this.viewport.addEventListener('pointerdown', this._onPointerDown);
            lifecycle.listen(window, 'pointermove', this._onPointerMove, { passive: false });
            lifecycle.listen(window, 'pointerup', this._onPointerUp);
            lifecycle.listen(window, 'pointercancel', this._onPointerUp);

            this.viewport.addEventListener('click', this._onTrackClick);
            this.track.addEventListener('keydown', this._onTrackKeyDown);
            lifecycle.listen(window, 'resize', this._onResize);

            lifecycle.listen(document, 'keydown', this._onKeyDown);

            const lbBackdrop = document.getElementById('lightboxBackdropS3');
            if (lbBackdrop) lbBackdrop.addEventListener('click', this._onCloseLightbox);

            const lbClose = document.getElementById('lightboxCloseS3');
            if (lbClose) {
                lbClose.addEventListener('click', this._onCloseLightbox);
                lbClose.addEventListener('keydown', this._onCloseLightboxKeyDown);
            }
        }

        onTrackClick(e) {
            if (e.type === 'click' && e.detail > 0 && this.hasMovedDrag) return;
            const card = e.target.closest('.s3-memory-card');
            if (!card) return;
            
            const index = parseInt(card.dataset.index, 10);
            if (index === this.activeIndex) {
                this.openLightbox(index);
            } else {
                let diff = index - this.activeIndex;
                if (diff > this.total / 2) diff -= this.total;
                if (diff < -this.total / 2) diff += this.total;
                this.targetOffset = Math.round(this.targetOffset) + diff;
                this.hideInstruction(); this.updateUI();
            }
        }

        onKeyDown(e) {
            if (this.lightbox && this.lightbox.classList.contains('active')) {
                if (e.key === 'Escape') {
                    e.preventDefault();
                    this.closeLightbox();
                    return;
                }
                if (e.key === 'Tab') {
                    const closeBtn = document.getElementById('lightboxCloseS3');
                    e.preventDefault();
                    closeBtn.focus({ preventScroll: true });
                }
                return;
            }
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                e.preventDefault();
                const focusOnCard = this.track.contains(document.activeElement);
                this.targetOffset = Math.round(this.targetOffset) + (e.key === 'ArrowLeft' ? -1 : 1);
                this.hideInstruction();
                this.updateUI();
                if (focusOnCard) this.cards[this.activeIndex].focus({ preventScroll: true });
            }
        }

        onPointerDown(e) {
            if (!e.isPrimary || e.button !== 0 || this.pointerId !== null) return;
            this.pointerId = e.pointerId;
            this.startX = e.clientX;
            this.startTargetOffset = this.targetOffset;
            this.hasMovedDrag = false;
            this.hasCapturedPointer = false;
        }

        onPointerMove(e) {
            if (e.pointerId !== this.pointerId) return;
            const deltaX = e.clientX - this.startX;
            if (Math.abs(deltaX) > 5) {
                this.hasMovedDrag = true;
                if (!this.hasCapturedPointer) {
                    try {
                        if (this.viewport.setPointerCapture) {
                            this.viewport.setPointerCapture(e.pointerId);
                            this.hasCapturedPointer = true;
                        }
                    } catch (err) {}
                }
            }
            if (!this.hasMovedDrag) return;
            e.preventDefault();
            const dragSensitivity = 0.016; 
            this.targetOffset = this.startTargetOffset - (deltaX * dragSensitivity);
            this.requestRender();
            if (Math.abs(deltaX) > 10) this.hideInstruction();
        }

        onPointerUp(e) {
            if (e.pointerId !== this.pointerId) return;
            this.pointerId = null;
            if (this.hasCapturedPointer) {
                try {
                    if (this.viewport.hasPointerCapture && this.viewport.hasPointerCapture(e.pointerId)) {
                        this.viewport.releasePointerCapture(e.pointerId);
                    }
                } catch (err) {}
                this.hasCapturedPointer = false;
            }
            if (this.hasMovedDrag) {
                this.targetOffset = Math.round(e.type === 'pointercancel' ? this.startTargetOffset : this.targetOffset);
                this.updateUI();
            }
        }

        hideInstruction() {
            if (!this.hasInteracted) { this.hasInteracted = true; this.instructionEl.classList.add('hidden'); }
        }

        updateUI() {
            const activeIndex = this.activeIndex;
            this.dots.forEach((dot, i) => { dot.classList.toggle('active', i === activeIndex); });
            this.cards.forEach((card, i) => { card.tabIndex = i === activeIndex ? 0 : -1; });
            this.requestRender();

            this.captionEl.style.opacity = 0; this.captionEl.style.transform = 'translateY(5px)';
            if (this._captionTimeout) clearTimeout(this._captionTimeout);
            this._captionTimeout = setTimeout(() => {
                this.captionEl.textContent = memories[activeIndex].title;
                this.captionEl.style.opacity = 1; this.captionEl.style.transform = 'translateY(0)';
            }, 150);
            this.progressEl.style.display = 'flex';
        }

        openLightbox(index) {
            this._lastFocusedElement = this.cards[index];
            const mem = memories[index];
            this.lightboxImage.src = mem.src;
            this.lightboxImage.alt = `Memory ${index + 1}`;
            this.lightboxCaption.textContent = mem.title;
            this.container.inert = true;
            this.lightbox.inert = false;
            this.lightbox.classList.add('active');
            const closeBtn = document.getElementById('lightboxCloseS3');
            closeBtn.focus({ preventScroll: true });
        }

        closeLightbox() { 
            if (!this.lightbox.classList.contains('active')) return;
            this.lightbox.classList.remove('active');
            this.lightbox.inert = true;
            this.container.inert = false;
            this._lastFocusedElement?.focus({ preventScroll: true });
            this._lastFocusedElement = null;
        }

        requestRender() {
            if (this.rafId === null) this.rafId = requestAnimationFrame(this._renderFrame);
        }

        renderLoop() {
            this.rafId = null;
            const difference = this.targetOffset - this.currentOffset;
            this.currentOffset = Math.abs(difference) < 0.001
                ? this.targetOffset
                : this.currentOffset + difference * 0.12;
            const logicalActive = ((Math.round(this.currentOffset) % this.total) + this.total) % this.total;
            const radius = Math.min(240, window.innerWidth * 0.4);

            this.cards.forEach((card, i) => {
                let delta = ((i - this.currentOffset) % this.total + this.total) % this.total;
                if (delta > this.total / 2) delta -= this.total;
                const absDelta = Math.abs(delta);
                
                if (absDelta > Math.floor(this.total / 2)) {
                    card.style.opacity = 0; card.style.pointerEvents = 'none'; return;
                }

                const angle = delta * 0.45; 
                const translateX = Math.sin(angle) * radius; 
                const translateZ = Math.cos(angle) * radius - radius; 
                const rotateY = -angle * (180 / Math.PI) * 0.8; 
                
                const scale = Math.max(0.6, 1 - absDelta * 0.1);
                const opacity = Math.max(0, 1 - absDelta * 0.3);
                const zIndex = 100 - Math.round(absDelta * 10);

                card.style.transform = `translateX(${translateX}px) translateZ(${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`;
                card.style.opacity = opacity; card.style.zIndex = zIndex;
                card.style.pointerEvents = opacity > 0.1 ? 'auto' : 'none';
                
                card.dataset.active = (i === logicalActive && absDelta < 0.5) ? "true" : "false";
            });

            if (this.currentOffset !== this.targetOffset) this.requestRender();
        }

        destroy() {
            if (this.rafId) {
                cancelAnimationFrame(this.rafId);
                this.rafId = null;
            }
            if (this._captionTimeout) {
                clearTimeout(this._captionTimeout);
                this._captionTimeout = null;
            }
            if (this.hasCapturedPointer && this.viewport.releasePointerCapture) {
                try { this.viewport.releasePointerCapture(this.pointerId); } catch(err) {}
                this.hasCapturedPointer = false;
            }
            this.viewport.removeEventListener('pointerdown', this._onPointerDown);
            window.removeEventListener('pointermove', this._onPointerMove);
            window.removeEventListener('pointerup', this._onPointerUp);
            window.removeEventListener('pointercancel', this._onPointerUp);

            this.viewport.removeEventListener('click', this._onTrackClick);
            this.track.removeEventListener('keydown', this._onTrackKeyDown);
            window.removeEventListener('resize', this._onResize);
            document.removeEventListener('keydown', this._onKeyDown);

            const lbBackdrop = document.getElementById('lightboxBackdropS3');
            if (lbBackdrop) lbBackdrop.removeEventListener('click', this._onCloseLightbox);

            const lbClose = document.getElementById('lightboxCloseS3');
            if (lbClose) {
                lbClose.removeEventListener('click', this._onCloseLightbox);
                lbClose.removeEventListener('keydown', this._onCloseLightboxKeyDown);
            }
            this.cards = [];
            this.dots = [];
        }
    }

    let orbitControllerS3 = null;
    let s3ContinueTimer = null;
    let isEndingS3 = false;

    function init() {
        if (prompt) document.getElementById('c-s3-q-dynamic').textContent = prompt;
    }

    function start() {
        isEndingS3 = false;
        const sky = document.getElementById('sky-bg');
        const star3 = document.getElementById('star-3');
        if (star3) star3.classList.remove('active');

        if (sky) sky.classList.add('blurred-reading'); 
        const sceneS3 = document.getElementById('content-scene-s3');
        sceneS3.classList.add('active');
        sceneS3.inert = false;

        const btnReveal = document.getElementById('btnRevealS3');
        const card = document.getElementById('s3Card');
        const front = card.querySelector('.s3-face-front');
        const back = card.querySelector('.s3-face-back');
        const btnContinue = document.getElementById('btnContinueS3');
        if (btnContinue) btnContinue.style.display = 'none';
        btnReveal.focus({ preventScroll: true });

        if (btnReveal) {
            btnReveal.onclick = () => {
                if (front.inert) return;
                front.inert = true;
                card.classList.add('is-flipped');
                setTimeout(() => { 
                    back.inert = false;
                    orbitControllerS3 = new MemoryOrbitController();
                    orbitControllerS3.cards[0].focus({ preventScroll: true });
                }, 400);
                
                if (s3ContinueTimer) clearTimeout(s3ContinueTimer);
                s3ContinueTimer = setTimeout(() => {
                    if (btnContinue) btnContinue.style.display = 'inline-block';
                }, 4000);
            };
        }

        if (btnContinue) {
            btnContinue.onclick = endStar3Orbit;
        }
    }

    function endStar3Orbit() {
        if (isEndingS3) return;
        isEndingS3 = true;

        if (s3ContinueTimer) {
            clearTimeout(s3ContinueTimer);
            s3ContinueTimer = null;
        }
        if (orbitControllerS3) {
            orbitControllerS3.destroy();
            orbitControllerS3 = null;
        }
        const card = document.getElementById('s3Card');
        if (card) card.classList.remove('is-flipped');
        
        const btnContinue = document.getElementById('btnContinueS3');
        if (btnContinue) btnContinue.style.display = 'none';

        const sceneS3 = document.getElementById('content-scene-s3');
        sceneS3.inert = true;
        sceneS3.classList.remove('active');
        const sky = document.getElementById('sky-bg');
        if (sky) sky.classList.remove('blurred-reading');

        onComplete(1000);
    }

    return { init, start };
}
