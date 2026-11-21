import { sceneSettings } from './scene-settings.js';
import { createStoryScene } from './star1-story.js';
import { createKeepsakesScene } from './star2-keepsakes.js';
import { createMemoryOrbitScene } from './star3-memory-orbit.js';
import { createDatesScene } from './star4-dates.js';
import { createFinaleScene } from './finale.js';

export function createConstellation(gift, gesture, lifecycle) {
    const { setTimeout, clearTimeout, requestAnimationFrame } = lifecycle;
    const datesScene = createDatesScene({
        dates: gift.dates,
        safeZones: sceneSettings.dateSafeZones,
        lifecycle,
        onComplete: completeChapter,
    });
    const chapters = [
        createStoryScene({
            story: gift.story,
            presentation: gift.storyPresentation,
            lifecycle,
            onComplete: completeChapter,
        }),
        createKeepsakesScene({ lifecycle, onComplete: completeChapter }),
        createMemoryOrbitScene({
            photos: gift.photos,
            prompt: gift.memoryPrompt,
            lifecycle,
            onComplete: completeChapter,
        }),
        datesScene,
        createFinaleScene({ message: gift.letter.message, lifecycle }),
    ];
    const starNodes = chapters.map((_, index) => document.getElementById(`star-${index + 1}`));
    const threads = starNodes.slice(1).map((_, index) => document.getElementById(`line-${index + 1}-${index + 2}`));
    const layoutByBreakpoint = createLayouts();
    let currentStar = 0;
    let hasStarted = false;
    let isCinematicActive = false;
    let targetX = 0;
    let targetY = 0;

    const elements = {
        canvas: document.getElementById('sky-canvas'),
        bg: document.getElementById('sky-bg'),
    };
    let panPointerId = null;
    let originX = 0, originY = 0;
    let startX = 0, startY = 0;
    let currentX = 0, currentY = 0;
    let hasMoved = false;
    let renderFrame = null;

    function init() {
        for (const chapter of chapters) {
            chapter.init?.();
        }

        setupPanning();
        setupStarListeners();
        applyResponsiveLayout();
        let resizeTimer;
        lifecycle.listen(window, 'resize', () => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(applyResponsiveLayout, 200);
        });
    }

    function createLayouts() {
        const safeZones = {
            desktop: { xMin: 42, xMax: 58, yMin: 40, yMax: 54 },
            tablet: { xMin: 42, xMax: 58, yMin: 40, yMax: 54 },
            mobile: { xMin: 42, xMax: 56, yMin: 42, yMax: 54 },
        };
        return Object.fromEntries(Object.entries(sceneSettings.layout).map(([breakpoint, layout]) => {
            const zone = safeZones[breakpoint];
            const firstStar = {
                x: zone.xMin + Math.random() * (zone.xMax - zone.xMin),
                y: zone.yMin + Math.random() * (zone.yMax - zone.yMin),
            };
            return [breakpoint, [firstStar, ...layout.stars.slice(1)]];
        }));
    }

    // Helper: Calculates the exact distance from a Point (star) to a Line Segment (thread) in screen pixels
    function getDistancePointToSegment(p, a, b) {
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let l2 = dx * dx + dy * dy;

        if (l2 === 0) return { dist: Math.hypot(p.x - a.x, p.y - a.y), closest: a };

        let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2;
        t = Math.max(0, Math.min(1, t));

        let closest = { x: a.x + t * dx, y: a.y + t * dy };
        let dist = Math.hypot(p.x - closest.x, p.y - closest.y);

        return { dist, closest };
    }

    function calculateSpacedPositions(stars, bp, width, height) {
        const minStarDistances = { desktop: 75, tablet: 60, mobile: 45 };
        const minThreadDistances = { desktop: 50, tablet: 40, mobile: 30 };

        const minStarPx = minStarDistances[bp] || 60;
        const minThreadPx = minThreadDistances[bp] || 40;

        // Convert #sky-canvas percentage coordinates (where 50% is center, [33.33%, 66.67%] is visible viewport)
        // to actual screen coordinates in pixels:
        // sx = (3 * (p.x / 100) - 1) * width
        // sy = (3 * (p.y / 100) - 1) * height
        let pxPositions = stars.map(p => ({
            x: (3 * (p.x / 100) - 1) * width,
            y: (3 * (p.y / 100) - 1) * height
        }));

        // Keep stars safely inside the visible screen with comfortable margins
        const paddingX = Math.max(30, width * 0.08);
        const paddingY = Math.max(35, height * 0.1);

        for (let i = 1; i < pxPositions.length; i++) {
            let pCurrent = pxPositions[i];

            for (let iter = 0; iter < 10; iter++) {
                let moved = false;

                // Rule A: Star-to-Star Repulsion in screen pixels
                for (let j = 0; j < i; j++) {
                    let pPrev = pxPositions[j];
                    let dx = pCurrent.x - pPrev.x;
                    let dy = pCurrent.y - pPrev.y;
                    let dist = Math.hypot(dx, dy);

                    if (dist < minStarPx) {
                        if (dist === 0) { dx = minStarPx; dy = minStarPx; dist = Math.hypot(dx, dy); }
                        const pushDist = minStarPx - dist;
                        pCurrent.x += (dx / dist) * pushDist;
                        pCurrent.y += (dy / dist) * pushDist;
                        moved = true;
                    }
                }

                // Rule B: Star-to-Thread Repulsion
                for (let j = 0; j < i - 1; j++) {
                    let threadStart = pxPositions[j];
                    let threadEnd = pxPositions[j + 1];
                    let { dist, closest } = getDistancePointToSegment(pCurrent, threadStart, threadEnd);

                    if (dist < minThreadPx) {
                        if (dist === 0) {
                            pCurrent.x += minThreadPx;
                            pCurrent.y += minThreadPx;
                        } else {
                            const pushDist = minThreadPx - dist;
                            let dx = pCurrent.x - closest.x;
                            let dy = pCurrent.y - closest.y;
                            pCurrent.x += (dx / dist) * pushDist;
                            pCurrent.y += (dy / dist) * pushDist;
                        }
                        moved = true;
                    }
                }

                // Clamping strictly within visible screen margins
                pCurrent.x = Math.max(paddingX, Math.min(width - paddingX, pCurrent.x));
                pCurrent.y = Math.max(paddingY, Math.min(height - paddingY, pCurrent.y));

                if (!moved) break;
            }
        }

        // Convert back from screen pixels to #sky-canvas percentage:
        // px = ((sx / width + 1) / 3) * 100
        // py = ((sy / height + 1) / 3) * 100
        return pxPositions.map(p => ({
            x: ((p.x / width + 1) / 3) * 100,
            y: ((p.y / height + 1) / 3) * 100
        }));
    }
    function applyResponsiveLayout() {
        const { clientWidth: width, clientHeight: height } = elements.canvas.parentElement;
        if (!width || !height) return;
        let bp = 'desktop';
        if (width < 768) bp = 'mobile';
        else if (width < 1024) bp = 'tablet';

        // Position the Moon
        const moon = document.getElementById('moon-wrapper');
        const { x, y } = sceneSettings.moon.pos[bp];
        moon.style.left = `${x}%`;
        moon.style.top = `${y}%`;

        // Process the new minimum-distance spacing algorithm
        const spacedStars = calculateSpacedPositions(layoutByBreakpoint[bp], bp, width, height);

        spacedStars.forEach(({ x, y }, index) => {
            const star = starNodes[index];
            star.style.left = `${x}%`;
            star.style.top = `${y}%`;
        });

        threads.forEach((line, index) => {
            const start = spacedStars[index];
            const end = spacedStars[index + 1];
            line.setAttribute('x1', `${start.x}%`);
            line.setAttribute('y1', `${start.y}%`);
            line.setAttribute('x2', `${end.x}%`);
            line.setAttribute('y2', `${end.y}%`);
        });

        datesScene.updatePositions();
        gesture.updatePosition();
    }

    function setupPanning() {
        const sky = document.getElementById('sky');
        sky.addEventListener('pointerdown', (e) => {
            if (!hasStarted || isCinematicActive || !e.isPrimary || e.button !== 0 || panPointerId !== null) return;
            panPointerId = e.pointerId;
            hasMoved = false;
            originX = e.clientX;
            originY = e.clientY;
            startX = e.clientX - targetX;
            startY = e.clientY - targetY;
        });

        lifecycle.listen(window, 'pointermove', (e) => {
            if (e.pointerId !== panPointerId || isCinematicActive) return;
            if (!hasMoved && Math.hypot(e.clientX - originX, e.clientY - originY) <= 7) return;
            hasMoved = true;
            const x = e.clientX - startX;
            const y = e.clientY - startY;
            const maxX = sky.clientWidth;
            const maxY = sky.clientHeight;
            moveCamera(Math.max(-maxX, Math.min(maxX, x)), Math.max(-maxY, Math.min(maxY, y)));
        });

        const endPan = (e) => {
            if (e.pointerId === panPointerId) panPointerId = null;
        };
        lifecycle.listen(window, 'pointerup', endPan);
        lifecycle.listen(window, 'pointercancel', endPan);
        lifecycle.listen(window, 'blur', () => { panPointerId = null; });
    }

    function moveCamera(x, y) {
        if (x === targetX && y === targetY) return;
        targetX = x;
        targetY = y;
        if (renderFrame === null) renderFrame = requestAnimationFrame(renderLoop);
    }

    function renderLoop() {
        const dx = targetX - currentX;
        const dy = targetY - currentY;
        currentX = Math.abs(dx) < 0.1 ? targetX : currentX + dx * 0.15;
        currentY = Math.abs(dy) < 0.1 ? targetY : currentY + dy * 0.15;
        elements.canvas.style.transform = `translate3d(${currentX}px, ${currentY}px, 0)`;
        elements.bg.style.transform = `translate3d(${currentX * 0.3}px, ${currentY * 0.3}px, 0)`;
        gesture.updatePosition();
        renderFrame = currentX === targetX && currentY === targetY ? null : requestAnimationFrame(renderLoop);
    }

    function start() {
        if (hasStarted) return;
        hasStarted = true;
        starNodes[0].classList.add('trigger-star');
        document.getElementById('moon-wrapper').classList.add('glow');
        unlockStar(1);
    }

    function unlockStar(starId) {
        const previous = starNodes[starId - 2];
        if (previous) {
            previous.classList.remove('active');
            previous.classList.add('completed');
            previous.inert = true;
            threads[starId - 2].classList.add('drawn');
        }
        currentStar = starId;
        const star = starNodes[starId - 1];
        star.classList.add('active');
        star.inert = false;
        star.focus({ preventScroll: true });
        gesture.schedule('tap', star, 8000);
    }

    function activateStar(starId) {
        if (isCinematicActive || currentStar !== starId) return;
        const star = starNodes[starId - 1];
        if (star.inert) return;

        gesture.hide();
        star.inert = true;
        isCinematicActive = true;
        if (starId < chapters.length) moveCamera(0, 0);
        chapters[starId - 1].start();
    }

    function completeChapter(nextStarDelay = 0) {
        const completedStar = currentStar;
        if (completedStar === 1) applyResponsiveLayout();
        isCinematicActive = false;

        if (nextStarDelay) {
            setTimeout(() => unlockStar(completedStar + 1), nextStarDelay);
        } else {
            unlockStar(completedStar + 1);
        }
    }

    function setupStarListeners() {
        const sky = document.getElementById('sky');

        starNodes.forEach((star, index) => {
            const starId = index + 1;
            star.addEventListener('click', (event) => {
                // Pointer taps use the shared proximity hit test below.
                if (event.detail === 0) activateStar(starId);
            });
            star.addEventListener('keydown', (event) => {
                if (!event.repeat && (event.key === 'Enter' || event.key === ' ')) {
                    event.preventDefault();
                    activateStar(starId);
                }
            });
        });

        sky.addEventListener('pointerup', (event) => {
            if (isCinematicActive || event.pointerId !== panPointerId || hasMoved) return;
            if (Math.hypot(event.clientX - originX, event.clientY - originY) > 7) return;

            const star = starNodes[currentStar - 1];
            if (!star || star.inert) return;
            const rect = star.getBoundingClientRect();
            const centerX = rect.left + rect.width / 2;
            const centerY = rect.top + rect.height / 2;
            if (Math.hypot(event.clientX - centerX, event.clientY - centerY) < 60) {
                activateStar(currentStar);
            }
        });
    }

    return { init, start };
}
