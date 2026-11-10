import type { SVGProps } from 'react';

type Props = SVGProps<SVGSVGElement>;
const Base = ({ children, ...props }: Props) => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{children}</svg>
);
export const SearchIcon = (props: Props) => <Base {...props}><circle cx="10.5" cy="10.5" r="6.8"/><path d="m16 16 5 5"/></Base>;
export const UserIcon = (props: Props) => <Base {...props}><circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></Base>;
export const WandIcon = (props: Props) => <Base {...props}><path d="m3 17 12-12 4 4L7 21l-4-4ZM12 8l4 4M4 3v4M2 5h4M18 1v4M16 3h4M20 18v4M18 20h4"/></Base>;
export const MenuIcon = ({ threeLines = false, ...props }: Props & { threeLines?: boolean }) => <Base strokeWidth="1.3" {...props}><path d={threeLines ? 'M2 3h20M2 12h20M2 21h20' : 'M1 8h22M1 16h22'}/></Base>;
export const CloseIcon = (props: Props) => <Base {...props}><path d="M5 5 19 19M19 5 5 19"/></Base>;
export const ArrowIcon = (props: Props) => <Base {...props}><path d="M4 12h16m-6-6 6 6-6 6"/></Base>;
export const DownIcon = ({ compact = false, ...props }: Props & { compact?: boolean }) => <Base viewBox={compact ? '0 0 24 28' : '0 0 24 44'} {...props}><path d={compact ? 'M12 1v26M2 17l10 10 10-10' : 'M12 1v42m-7-7 7 7 7-7'}/></Base>;
export const PlayIcon = (props: Props) => <Base {...props}><path d="m7 4 13 8-13 8z" fill="currentColor" stroke="none"/></Base>;
export const PencilIcon = (props: Props) => <Base {...props}><path d="m3 17 11-11 4 4-11 11-5 1 1-5Z"/><path d="m12 8 4 4M15 5l2-2 4 4-2 2"/></Base>;
export const PictureIcon = (props: Props) => <Base {...props}><path d="M7 2h14a1 1 0 0 1 1 1v14"/><rect x="2" y="6" width="17" height="16" rx="1"/><circle cx="6.5" cy="10.5" r="1.3"/><path d="m3 19 5-5 3 3 3-4 4 6"/></Base>;
export const PhotoIcon = (props: Props) => <Base {...props}><rect x="2" y="2" width="20" height="20" rx="1"/><circle cx="7" cy="7.5" r="2"/><path d="m3 18 5-6 4 4 4-4 5 6"/></Base>;
export const GiftIcon = (props: Props) => <Base {...props}><rect x="3" y="10" width="18" height="11" rx="1"/><path d="M12 10v11M2 10h20v-4H2v4Zm10-4c-4 0-7-1-6-4 1.5-3 6 1 6 4Zm0 0c4 0 7-1 6-4-1.5-3-6 1-6 4Z"/></Base>;
export const HeartIcon = (props: Props) => <Base {...props}><path d="M20.8 5.2a5.2 5.2 0 0 0-7.4 0L12 6.6l-1.4-1.4a5.2 5.2 0 1 0-7.4 7.4L12 21l8.8-8.4a5.2 5.2 0 0 0 0-7.4Z"/></Base>;
