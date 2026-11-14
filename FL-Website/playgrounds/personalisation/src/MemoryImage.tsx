import type { CSSProperties } from 'react';

type MemoryImageProps = { src: string; alt: string; className?: string };

export function MemoryImage({ src, alt, className = '' }: MemoryImageProps) {
  const sample = /^sample:([0-4])$/.exec(src);

  if (sample) {
    const style: CSSProperties = {
      backgroundImage: 'url(/assets/memories.png)',
      backgroundPosition: `${Number(sample[1]) * 25}% center`,
    };
    return <span key={src} className={`memory-image memory-image--sample ${className}`} role="img" aria-label={alt} style={style} />;
  }

  // All memories stay in this local playground, including uploaded data URLs.
  const localSource = src.startsWith('data:image/') || src.startsWith('blob:') || src.startsWith('/assets/');
  if (!localSource) return <span key={src} className={`memory-image memory-image--empty ${className}`} role="img" aria-label={alt} />;

  return <img key={src} className={`memory-image ${className}`} src={src} alt={alt} decoding="async" />;
}
