// Keep the copied standalone scenes scoped to one authorised mount.
export function createSceneLifecycle() {
    const controller = new AbortController();
    const { signal } = controller;
    const timeouts = new Set();
    const frames = new Set();

    function schedule(pending, enqueue) {
        return (callback, delay) => {
            if (signal.aborted) return;
            const id = enqueue(time => {
                pending.delete(id);
                if (!signal.aborted) callback(time);
            }, delay);
            pending.add(id);
            return id;
        };
    }

    function cancel(pending, remove) {
        return id => {
            pending.delete(id);
            remove(id);
        };
    }

    return {
        signal,
        setTimeout: schedule(timeouts, window.setTimeout.bind(window)),
        clearTimeout: cancel(timeouts, window.clearTimeout.bind(window)),
        requestAnimationFrame: schedule(frames, window.requestAnimationFrame.bind(window)),
        cancelAnimationFrame: cancel(frames, window.cancelAnimationFrame.bind(window)),
        listen(target, type, handler, options = {}) {
            target.addEventListener(type, handler, { ...options, signal });
        },
        stop() {
            controller.abort();
            for (const id of timeouts) window.clearTimeout(id);
            for (const id of frames) window.cancelAnimationFrame(id);
            timeouts.clear();
            frames.clear();
        },
    };
}
