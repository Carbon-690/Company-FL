const idleDelay = 2000;
const repeatDelay = 2000;

export function createCosmicGesture(scene, lifecycle) {
    const { setTimeout, clearTimeout } = lifecycle;
    const hint = scene.querySelector('#gesture-hint');
    const hand = hint.querySelector('.gesture-hand-anchor');
    let target;
    let playing = false;
    let timer;

    function hide() {
        clearTimeout(timer);
        target = null;
        playing = false;
        hint.hidden = true;
    }

    function updatePosition() {
        if (!playing) return;

        const stage = scene.getBoundingClientRect();
        const bounds = target.getBoundingClientRect();
        const swipe = hint.dataset.gesture.startsWith('swipe');
        const tap = hint.dataset.gesture === 'tap';
        const x = bounds.left - stage.left + bounds.width / 2;
        const y = bounds.top - stage.top + bounds.height * (swipe ? .66 : .5);
        hint.hidden = scene.hidden || scene.inert || !bounds.width
            || x < 0 || x > stage.width || y < 0 || y > stage.height;
        if (hint.hidden) return;

        hint.style.left = `${x}px`;
        hint.style.top = `${y}px`;
        if (swipe) hint.style.setProperty('--distance', `${Math.min(76, bounds.width * .23)}px`);
        if (tap) {
            hint.style.setProperty('--tap-side', x > stage.width - 94 ? -1 : 1);
            hint.style.setProperty('--tap-vertical', y > stage.height - 94 ? -1 : 1);
        }
    }

    function play() {
        playing = true;
        updatePosition();
    }

    function show(mode, element) {
        clearTimeout(timer);
        target = element;
        hint.dataset.gesture = mode;
        play();
    }

    function schedule(mode, element, delay = idleDelay) {
        hide();
        timer = setTimeout(() => show(mode, element), delay);
    }

    hand.addEventListener('animationend', event => {
        if (event.target !== hand || !playing || hint.hidden) return;
        playing = false;
        hint.hidden = true;
        timer = setTimeout(play, repeatDelay);
    });

    lifecycle.listen(window, 'resize', updatePosition);
    return { hide, show, schedule, updatePosition };
}
