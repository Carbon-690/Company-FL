import { useEffect, type RefObject } from 'react';

export function useStorefrontMesh(sectionRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const section = sectionRef.current;
    const mesh = section?.querySelector<HTMLElement>('[data-storefront-mesh]');
    if (!section || !mesh) return;
    // Touch devices use the same palette without large moving, blurred layers
    // or a JavaScript animation loop competing with compositor scrolling.
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const current = { x: 0, y: 0, scroll: 0 };
    const target = { x: 0, y: 0, scroll: 0 };
    let visible = true;
    let geometryDirty = true;
    let frame = 0;
    let previousTime = 0;
    const clamp = (value: number) => Math.max(-1, Math.min(1, value));

    const update = (time: number) => {
      frame = 0;
      if (!visible || document.hidden || reducedMotion.matches) return;
      if (geometryDirty) {
        const rect = section.getBoundingClientRect();
        target.scroll = clamp(((window.innerHeight - rect.top) / (window.innerHeight + rect.height)) * 2 - 1);
        geometryDirty = false;
      }
      const delta = previousTime ? Math.min(time - previousTime, 64) : 16;
      const follow = 1 - Math.exp(-delta / 170);
      let settling = false;
      for (const key of ['x', 'y', 'scroll'] as const) {
        const difference = target[key] - current[key];
        current[key] = Math.abs(difference) < .001 ? target[key] : current[key] + difference * follow;
        settling ||= Math.abs(target[key] - current[key]) >= .001;
        mesh.style.setProperty(`--mesh-${key}`, current[key].toFixed(4));
      }
      previousTime = settling ? time : 0;
      if (settling) frame = requestAnimationFrame(update);
    };
    const schedule = () => {
      if (!frame && visible && !document.hidden && !reducedMotion.matches) frame = requestAnimationFrame(update);
    };
    const onGeometryChange = () => { geometryDirty = true; schedule(); };
    const onPointerMove = (event: PointerEvent) => {
      if (!finePointer.matches || event.pointerType === 'touch') return;
      target.x = clamp(event.clientX / window.innerWidth * 2 - 1);
      target.y = clamp(event.clientY / window.innerHeight * 2 - 1);
      schedule();
    };
    const onPointerLeave = () => { target.x = target.y = 0; schedule(); };
    const syncVisibility = () => {
      mesh.dataset.visible = String(visible && !document.hidden);
      if (!visible || document.hidden) {
        cancelAnimationFrame(frame);
        frame = previousTime = 0;
        target.x = target.y = 0;
      } else onGeometryChange();
    };
    const onMotionChange = () => {
      cancelAnimationFrame(frame);
      frame = previousTime = 0;
      for (const key of ['x', 'y', 'scroll'] as const) {
        current[key] = target[key] = 0;
        mesh.style.removeProperty(`--mesh-${key}`);
      }
      onGeometryChange();
    };
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncVisibility();
    });
    const resize = new ResizeObserver(onGeometryChange);
    intersection.observe(section);
    resize.observe(section);
    section.addEventListener('pointermove', onPointerMove, { passive: true });
    section.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('scroll', onGeometryChange, { passive: true });
    window.addEventListener('resize', onGeometryChange);
    document.addEventListener('visibilitychange', syncVisibility);
    reducedMotion.addEventListener('change', onMotionChange);
    syncVisibility();

    return () => {
      intersection.disconnect();
      resize.disconnect();
      section.removeEventListener('pointermove', onPointerMove);
      section.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('scroll', onGeometryChange);
      window.removeEventListener('resize', onGeometryChange);
      document.removeEventListener('visibilitychange', syncVisibility);
      reducedMotion.removeEventListener('change', onMotionChange);
      cancelAnimationFrame(frame);
      for (const key of ['x', 'y', 'scroll']) mesh.style.removeProperty(`--mesh-${key}`);
      delete mesh.dataset.visible;
    };
  }, [sectionRef]);
}
