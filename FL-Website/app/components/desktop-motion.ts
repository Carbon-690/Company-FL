import { useSyncExternalStore } from 'react';

export const desktopMotionQuery = '(min-width: 768px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)';

function subscribe(onChange: () => void) {
  const query = window.matchMedia(desktopMotionQuery);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

export function useDesktopMotion() {
  return useSyncExternalStore(subscribe, () => window.matchMedia(desktopMotionQuery).matches, () => false);
}
