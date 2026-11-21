export function createDatesScene({ dates, safeZones = [], onComplete, lifecycle }) {
    const { setTimeout, requestAnimationFrame } = lifecycle;
    let isSequenceStarted = false;
    const dateElements = [];

    function init() {
        const container = document.getElementById('s4-dates-container');
        if (!container) return;

        container.style.pointerEvents = 'none';

        dates.forEach((date, index) => {
            const wrapper = document.createElement('div');
            wrapper.className = 'date-star-wrapper';
            
            const angle = index * 2.4;
            const zone = safeZones[index] ?? {
                x: 50 + Math.cos(angle) * 35,
                y: 50 + Math.sin(angle) * 35
            };
            let positionClass = 'pos-top-right'; 
            if (zone.x > 70) positionClass = 'pos-top-left';
            if (zone.y < 20) {
                positionClass = zone.x > 50 ? 'pos-bottom-left' : 'pos-bottom-right';
            } else if (zone.y > 80) {
                positionClass = zone.x > 50 ? 'pos-top-left' : 'pos-top-right';
            }
            wrapper.classList.add(positionClass);

            wrapper.innerHTML = `
                <div class="date-star"></div>
                <div class="date-label"></div>
            `;
            const label = wrapper.querySelector('.date-label');
            label.textContent = date;
            
            wrapper.style.pointerEvents = 'none'; 
            container.appendChild(wrapper);
            dateElements.push({ wrapper, label, zone });
        });
    }

    function placeLabelTop(preferredTop, labelHeight, viewportHeight, neighbors) {
        const gap = 6;
        const edge = 10;
        const candidates = [preferredTop, edge, viewportHeight - edge - labelHeight];
        for (const rect of neighbors) {
            candidates.push(rect.bottom + gap, rect.top - gap - labelHeight);
        }

        let top = preferredTop;
        let bestDistance = Infinity;
        for (const candidate of candidates) {
            const bottom = candidate + labelHeight;
            const distance = Math.abs(candidate - preferredTop);
            if (candidate < edge || bottom > viewportHeight - edge || distance >= bestDistance) continue;
            if (neighbors.some(rect => candidate < rect.bottom + gap && bottom > rect.top - gap)) continue;
            top = candidate;
            bestDistance = distance;
        }
        return top;
    }

    function updateDatePositions() {
        const star4 = document.getElementById('star-4');
        if (!star4 || !dateElements.length) return;
        const sky = document.getElementById('sky');
        const width = sky.clientWidth;
        const height = sky.clientHeight;
        if (!width || !height) return;

        const s4x = parseFloat(star4.style.left) || 50;
        const s4y = parseFloat(star4.style.top) || 50;
        const placed = [];

        dateElements.forEach(({ wrapper, label, zone }) => {
            // Keep the configured zone as the preferred position and make room for the label.
            const offsetX = (zone.x / 100) * 20 - 10;
            const offsetY = (zone.y / 100) * 20 - 10;
            const canvasX = Math.max(36, Math.min(64, s4x + offsetX));
            const canvasY = Math.max(37, Math.min(63, s4y + offsetY));
            const labelWidth = label.offsetWidth;
            const labelHeight = label.offsetHeight;
            const labelX = label.offsetLeft;
            const labelY = label.offsetTop;
            const left = Math.max(10, Math.min(width - 10 - labelWidth, (canvasX * 0.03 - 1) * width + labelX));
            const right = left + labelWidth;
            const preferredTop = Math.max(10, Math.min(height - 10 - labelHeight, (canvasY * 0.03 - 1) * height + labelY));
            const neighbors = placed.filter(rect => left < rect.right + 6 && right > rect.left - 6);
            const top = placeLabelTop(preferredTop, labelHeight, height, neighbors);
            placed.push({ left, right, top, bottom: top + labelHeight });

            wrapper.style.left = `${100 * (1 + (left - labelX) / width) / 3}%`;
            wrapper.style.top = `${100 * (1 + (top - labelY) / height) / 3}%`;
        });
    }

    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

    async function start() {
        if (isSequenceStarted) return;
        isSequenceStarted = true;

        const skyBg = document.getElementById('sky-bg');
        const star4 = document.getElementById('star-4');
        const scene = document.getElementById('scene');

        star4.classList.add('interacted');
        if (skyBg) skyBg.classList.add('s4-dimmed');

        // Dynamically map date positions around Star 4 in the visible viewport
        updateDatePositions();

        await sleep(200);

        const titleEl = document.createElement('div');
        titleEl.className = 's4-cinematic-title';
        titleEl.setAttribute('role', 'heading');
        titleEl.setAttribute('aria-level', '2');
        titleEl.setAttribute('aria-live', 'polite');
        titleEl.textContent = 'Special Dates';
        if (scene) scene.appendChild(titleEl);

        // Trigger the morph-blur entrance
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                titleEl.classList.add('visible');
            });
        });

        await sleep(2200);
        titleEl.classList.remove('visible');
        setTimeout(() => titleEl.remove(), 1500);

        await sleep(800);

        // Begin revealing the memory dates
        for (let i = 0; i < dateElements.length; i++) {
            let delay = 100; 
            if (i > 2 && i < 9) delay = 50; 
            if (i === dateElements.length - 1) delay = 200;

            await sleep(delay);
            dateElements[i].wrapper.classList.add('revealing');
        }

        const finalLabel = dateElements.at(-1)?.label;
        if (finalLabel) {
            // Start the reading pause once the last date is fully visible.
            const reveal = finalLabel.getAnimations?.() ?? [];
            await Promise.allSettled(reveal.map(animation => animation.finished));
            await sleep(4000);
        } else {
            await sleep(800);
        }

        if (skyBg) skyBg.classList.remove('s4-dimmed');
        onComplete();
    }

    return { init, start, updatePositions: updateDatePositions };
}
