import type { ReactNode } from 'react';

export type IconName =
  | 'arrow' | 'chevron' | 'back' | 'check' | 'heart' | 'lock' | 'mail'
  | 'whatsapp' | 'image' | 'upload' | 'close' | 'plus' | 'replace'
  | 'trash' | 'music' | 'shield' | 'help' | 'sliders' | 'eye' | 'download'
  | 'external' | 'clock' | 'copy' | 'gift' | 'rotate' | 'login' | 'exit';

const shapes: Record<IconName, ReactNode> = {
  arrow: <><path d="M4 12h15M13 6l6 6-6 6" /></>,
  chevron: <path d="m6 9 6 6 6-6" />,
  back: <path d="M20 12H5m6-6-6 6 6 6" />,
  check: <path d="m5 12 4 4L19 6" />,
  heart: <path d="M20.4 5.6a5.2 5.2 0 0 0-7.4 0L12 6.7l-1.1-1.1a5.2 5.2 0 0 0-7.3 7.3L12 21l8.4-8.1a5.2 5.2 0 0 0 0-7.3Z" />,
  lock: <><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
  whatsapp: <><path d="M20.6 11.5a8.6 8.6 0 0 1-12.8 7.4L3 20.3l1.4-4.7a8.6 8.6 0 1 1 16.2-4.1Z" /><path d="m8.4 7.8-1 1.4c-.5 1.3 1.7 4.8 4.3 6 1.6.7 2.8.5 3.5-.2l.8-1.3-2.4-1.2-1 1c-1.3-.4-2.3-1.3-2.9-2.6l.8-.9-1.2-2.2Z" /></>,
  image: <><rect x="3" y="3" width="18" height="18" rx="3" /><circle cx="8" cy="8" r="1.5" /><path d="m3 17 5-5 4 4 4-6 5 7" /></>,
  upload: <><path d="M12 16V3m-5 5 5-5 5 5M4 16v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" /></>,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  plus: <path d="M12 5v14M5 12h14" />,
  replace: <><path d="M20 7H6l3-3M4 17h14l-3 3M20 7l-3 3M4 17l3-3" /><path d="M20 7v5M4 17v-5" /></>,
  trash: <><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7" /></>,
  music: <><path d="M9 18V5l11-2v13M9 9l11-2" /><ellipse cx="6" cy="18" rx="3" ry="2.5" /><ellipse cx="17" cy="16" rx="3" ry="2.5" /></>,
  shield: <><path d="m12 3 8 3v6c0 4-4 7-8 9-4-2-8-5-8-9V6l8-3Z" /><path d="m8 12 3 3 5-6" /></>,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.5 9a2.5 2.5 0 1 1 4.4 1.6c-1.2.7-1.9 1.1-1.9 2.9M12 17h.01" /></>,
  sliders: <><path d="M4 7h6m4 0h6M4 17h10m4 0h2" /><circle cx="12" cy="7" r="2" /><circle cx="16" cy="17" r="2" /></>,
  eye: <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>,
  download: <path d="M12 3v13m-5-5 5 5 5-5M4 16v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" />,
  external: <><path d="M14 3h7v7m0-7L11 13" /><path d="M10 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  copy: <><rect x="8" y="8" width="13" height="13" rx="2" /><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" /></>,
  gift: <><rect x="3" y="8" width="18" height="4" rx="1" /><path d="M5 12v9h14v-9M12 8v13M12 8H8a2.5 2.5 0 1 1 2.4-3.1L12 8Zm0 0h4a2.5 2.5 0 1 0-2.4-3.1L12 8Z" /></>,
  rotate: <><path d="M20 9a8 8 0 1 0 .2 5M20 3v6h-6" /></>,
  login: <><path d="M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5M3 12h12m-4-4 4 4-4 4" /></>,
  exit: <><path d="M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h5m-1-9h12m-4-4 4 4-4 4" /></>,
};

export function Icon({
  name,
  size = 20,
  className,
}: {
  name: IconName;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {shapes[name]}
    </svg>
  );
}
