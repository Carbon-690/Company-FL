import { createSceneLifecycle } from './scene-lifecycle.js';
import { sceneSettings } from './scene-settings.js';
import { createEnvelope } from './envelope.js';
import { createConstellation } from './constellation-core.js';
import { createCosmicGesture } from './cosmic-gesture.js';

const audioManager = {
    sounds: {},
    isInit: false,
    init() {
        if (this.isInit) return;
        for (const [key, track] of Object.entries(sceneSettings.audio)) {
            if (!track.enabled) continue;
            const audio = new Audio(track.src);
            audio.volume = track.volume ?? 1;
            audio.loop = track.loop || false;
            audio.preload = track.preload || 'auto';
            this.sounds[key] = audio;
            audio.load();
            audio.muted = true;
            const prime = audio.play();
            if (prime !== undefined) {
                prime.then(() => {
                    if (audio.muted) {
                        audio.pause();
                        audio.currentTime = 0;
                        audio.muted = false;
                    }
                }).catch(() => {});
            }
        }
        this.isInit = true;
    },
    stop() {
        for (const audio of Object.values(this.sounds)) {
            clearInterval(audio._fadeInterval);
            audio.pause();
            audio.removeAttribute('src');
            audio.load();
        }
        this.sounds = {};
        this.isInit = false;
    },
    play(key) {
        const audio = this.sounds[key];
        if (!audio) return;
        audio.muted = false;
        audio.currentTime = 0;
        audio.play()?.catch(() => {});
    },
    fadeIn(key) {
        const track = sceneSettings.audio[key];
        const audio = this.sounds[key];
        if (!audio || !track?.enabled || (!audio.muted && !audio.paused && audio.currentTime > 0)) return;
        if (audio._fadeInterval) clearInterval(audio._fadeInterval);
        if (audio.muted) audio.currentTime = 0;
        audio.volume = 0;
        audio.muted = false;
        audio.play()?.catch(() => {});
        const targetVolume = track.volume ?? 1;
        const duration = track.fadeDuration || 2000;
        const steps = 20;
        const stepTime = duration / steps;
        const volumeStep = targetVolume / steps;
        let currentStep = 0;
        audio._fadeInterval = setInterval(() => {
            currentStep++;
            audio.volume = Math.min(currentStep * volumeStep, targetVolume);
            if (currentStep >= steps) {
                clearInterval(audio._fadeInterval);
                audio._fadeInterval = null;
            }
        }, stepTime);
    }
};

export function applyGiftStyles() {
    const root = document.documentElement;
    root.style.setProperty('--color-bg', sceneSettings.colors.backgroundDark);
    root.style.setProperty('--color-sky-dark', sceneSettings.colors.skyDark);
    root.style.setProperty('--color-sky-light', sceneSettings.colors.skyLight);
    root.style.setProperty('--color-nebula', sceneSettings.colors.nebula);
    root.style.setProperty('--color-glow', sceneSettings.colors.circleGlow);
    root.style.setProperty('--color-moon', sceneSettings.colors.moonFill);
    root.style.setProperty('--moon-size', sceneSettings.moon.size);
    root.style.setProperty('--burst-duration', `${sceneSettings.timings.burstDuration}ms`);
    root.style.setProperty('--orbit-duration', sceneSettings.sky.orbitDuration);
    root.style.setProperty('--implosion-delay', `${sceneSettings.burst.implosionDelay}ms`);

    root.style.setProperty('--env-width', sceneSettings.envelope.width);
    root.style.setProperty('--env-height', sceneSettings.envelope.height);
    root.style.setProperty('--env-start-scale', sceneSettings.envelope.startScale);
    root.style.setProperty('--env-duration', `${sceneSettings.envelope.duration}ms`);
    root.style.setProperty('--env-pulse', `${sceneSettings.envelope.pulseDuration}ms`);
}

function generateStars() {
    const wrappers = [
        document.getElementById('stars-back'),
        document.getElementById('stars-mid'),
        document.getElementById('stars-front'),
    ];
    sceneSettings.stars.layers.forEach((layerConfig, index) => {
        const container = wrappers[index];
        for (let i = 0; i < layerConfig.count; i++) {
            const star = document.createElement('div');
            star.classList.add('star');
            star.style.left = `${Math.random() * 100}%`;
            star.style.top = `${Math.random() * 100}%`;
            star.style.width = `${layerConfig.size}px`;
            star.style.height = `${layerConfig.size}px`;
            star.style.opacity = layerConfig.opacity;
            const duration = sceneSettings.stars.twinkleDurationMin + Math.random() * (sceneSettings.stars.twinkleDurationMax - sceneSettings.stars.twinkleDurationMin);
            star.style.animationDuration = `${duration}s`;
            star.style.animationDelay = `-${Math.random() * duration}s`;
            container.appendChild(star);
        }
    });
}

function triggerBurstEffects(setTimeout) {
    const container = document.getElementById('burst-container');
    const ring = document.createElement('div');
    ring.className = 'shockwave-ring';
    const bloom = document.createElement('div');
    bloom.className = 'core-bloom';
    container.append(ring, bloom);

    for (let i = 0; i < sceneSettings.burst.particleCount; i++) {
        const particle = document.createElement('div');
        particle.className = 'burst-particle';
        const angle = Math.random() * Math.PI * 2;
        const distance = sceneSettings.burst.distanceMin + Math.random() * (sceneSettings.burst.distanceMax - sceneSettings.burst.distanceMin);
        const duration = sceneSettings.burst.durationMin + Math.random() * (sceneSettings.burst.durationMax - sceneSettings.burst.durationMin);
        const size = Math.random() * 2 + 1;

        particle.style.setProperty('--tx', `${Math.cos(angle) * distance}vmax`);
        particle.style.setProperty('--ty', `${Math.sin(angle) * distance}vmax`);
        particle.style.setProperty('--fly-duration', `${duration}ms`);
        particle.style.setProperty('--start-opacity', Math.random() * 0.5 + 0.5);
        particle.style.width = `${size}px`;
        particle.style.height = `${size}px`;
        container.appendChild(particle);
    }
    setTimeout(() => container.replaceChildren(), sceneSettings.burst.durationMax + 500);
}

// Both the local preview and a recipient loader can pass in resolved gift data here.
export function startGift(gift, lifecycle) {
    const { setTimeout, requestAnimationFrame } = lifecycle;
    const scene = document.getElementById('scene');
    const interactiveLayer = document.getElementById('interactive-layer');
    const circleContainer = document.getElementById('circle-container');
    const gesture = createCosmicGesture(scene, lifecycle);
    const constellation = createConstellation(gift, gesture, lifecycle);
    const envelope = createEnvelope({
        envelope: gift.envelope,
        letter: gift.letter,
        onComplete: constellation.start,
        gesture,
        lifecycle,
    });
    let phase = 'ready';
    let progress = 0;
    let lastFrameTime = null;

    function scheduleHoldHint() {
        gesture.schedule('hold', circleContainer);
    }

    function handlePressStart() {
        if (phase !== 'ready') return;
        gesture.hide();
        audioManager.init();
        progress = 0;
        phase = 'charging';
        scene.classList.add('charging');
    }

    function handlePressEnd() {
        if (phase !== 'charging') return;
        phase = 'ready';
        scene.classList.remove('charging');
        scheduleHoldHint();
    }

    function executeImplosion() {
        gesture.hide();
        phase = 'imploding';
        scene.classList.replace('charging', 'imploding');
        setTimeout(executeCosmicBirth, sceneSettings.burst.implosionDelay);
    }

    function executeCosmicBirth() {
        phase = 'unlocked';
        scene.classList.replace('imploding', 'unlocked');
        interactiveLayer.inert = true;
        triggerBurstEffects(setTimeout);

        audioManager.play('unlockAccent');
        audioManager.fadeIn('backgroundMusic');

        envelope.show();
    }

    function animationLoop(currentTime) {
        const deltaTime = currentTime - (lastFrameTime ?? currentTime);
        lastFrameTime = currentTime;

        if (phase === 'charging') {
            progress = Math.min(1, progress + deltaTime / sceneSettings.timings.chargeDuration);
            if (progress === 1) executeImplosion();
        } else if (phase === 'ready') {
            progress *= 1 - sceneSettings.timings.resetSpeed;
        }
        circleContainer.style.setProperty('--charge', progress);

        if (phase !== 'unlocked') requestAnimationFrame(animationLoop);
    }

    function setupEvents() {
        const swipeThreshold = 24;
        const quickTapDuration = 350;
        const repeatTapWindow = 1500;
        let pointerPress = null;
        let lastTapTime = -Infinity;

        function cancelPress() {
            pointerPress = null;
            lastTapTime = -Infinity;
            handlePressEnd();
        }

        function endPointerPress(event) {
            if (event.pointerId !== pointerPress?.id) return;
            const press = pointerPress;
            pointerPress = null;
            const wasCharging = phase === 'charging';
            handlePressEnd();

            if (!wasCharging || event.type !== 'pointerup' || event.timeStamp - press.started > quickTapDuration) {
                lastTapTime = -Infinity;
                return;
            }

            if (event.timeStamp - lastTapTime <= repeatTapWindow) gesture.show('hold', circleContainer);
            lastTapTime = event.timeStamp;
        }

        interactiveLayer.addEventListener('pointerdown', event => {
            if (!event.isPrimary || event.button !== 0 || phase !== 'ready' || pointerPress) return;
            pointerPress = {
                id: event.pointerId,
                x: event.clientX,
                y: event.clientY,
                started: event.timeStamp,
            };
            if (circleContainer.contains(event.target)) handlePressStart();
        });
        lifecycle.listen(window, 'pointermove', event => {
            if (event.pointerId !== pointerPress?.id || (phase !== 'ready' && phase !== 'charging')) return;
            const distance = Math.hypot(event.clientX - pointerPress.x, event.clientY - pointerPress.y);
            if (distance < swipeThreshold) return;

            cancelPress();
            gesture.show('hold', circleContainer);
        });
        lifecycle.listen(window, 'pointerup', endPointerPress);
        lifecycle.listen(window, 'pointercancel', endPointerPress);
        lifecycle.listen(window, 'blur', cancelPress);

        circleContainer.addEventListener('contextmenu', event => event.preventDefault());
        circleContainer.addEventListener('keydown', event => {
            if (event.key !== ' ' && event.key !== 'Enter') return;
            event.preventDefault();
            if (!event.repeat && !pointerPress) handlePressStart();
        });
        circleContainer.addEventListener('keyup', event => {
            if (event.key !== ' ' && event.key !== 'Enter') return;
            event.preventDefault();
            if (!pointerPress) handlePressEnd();
        });
        circleContainer.addEventListener('blur', () => {
            if (!pointerPress) handlePressEnd();
        });
    }

    scene.hidden = false;
    generateStars();
    envelope.init();
    constellation.init();
    setupEvents();
    scheduleHoldHint();
    requestAnimationFrame(animationLoop);
}

export function mountGift(gift) {
    const lifecycle = createSceneLifecycle();
    function dispose() {
        lifecycle.stop();
        audioManager.stop();
    }
    try {
        startGift(gift, lifecycle);
        return dispose;
    } catch (error) {
        dispose();
        throw error;
    }
}
