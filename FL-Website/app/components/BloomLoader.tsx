type BloomState = 'page' | 'startup' | 'navigation' | 'idle';

/** One announcement for the page. The four scarf colours are decorative. */
export function BloomLoader({ state = 'page', label = 'Loading Forever Link…' }: {
  state?: BloomState;
  label?: string;
}) {
  return <div className="bloom-loader" data-paper-page data-bloom={state} role="status" aria-hidden={state === 'idle'}>
    <span className="bloom-mark" aria-hidden="true">
      <i /><i /><i /><i />
    </span>
    <span className="bloom-caption">
      <span className="bloom-wordmark" aria-hidden="true">Forever Link</span>
      <span className="bloom-progress">{label}</span>
    </span>
  </div>;
}
