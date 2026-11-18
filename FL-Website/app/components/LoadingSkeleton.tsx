import type { CSSProperties, ReactNode } from 'react';

type SkeletonVariant = 'section' | 'cards' | 'form' | 'list' | 'detail';

/** Decorative placeholders share one live announcement for the loading region. */
export function LoadingSkeleton({ variant = 'section', label = 'Loading…', count = variant === 'detail' ? 1 : 3, className = '' }: {
  variant?: SkeletonVariant; label?: string; count?: number; className?: string;
}) {
  return <div className={`wireframe-loading wireframe-loading-${variant} ${className}`} role="status" style={{ '--wireframe-columns': Math.min(count, 4) } as CSSProperties}>
    <span className="loading-status">{label}</span>
    <div className="wireframe-loading-content" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => <div className="wireframe-loading-item" key={index}>
        {(variant === 'cards' || variant === 'detail') && <span className="loading-shape wireframe-loading-image" />}
        <div className="wireframe-loading-copy">
          <span className="loading-shape wireframe-loading-heading" />
          <span className="loading-shape wireframe-loading-line" />
          <span className="loading-shape wireframe-loading-line wireframe-loading-short" />
          {(variant === 'form' || variant === 'detail') && <span className="loading-shape wireframe-loading-field" />}
        </div>
      </div>)}
    </div>
  </div>;
}

/** Keep the action and its current stage readable while the request is pending. */
export function LoadingIndicator({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <span className={`wireframe-indicator ${className}`} aria-live="polite" aria-atomic="true">
    <span className="wireframe-indicator-bars" aria-hidden="true"><span className="loading-shape" /><span className="loading-shape" /><span className="loading-shape" /></span>
    <span>{children}</span>
  </span>;
}
