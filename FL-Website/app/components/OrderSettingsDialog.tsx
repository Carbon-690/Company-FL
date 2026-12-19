import { useEffect, useId, useRef, type ReactNode } from 'react';
import { CloseIcon } from './icons';
import { TopicIcon } from './HelpArtwork';
import { InkArrow, OccasionIcon } from './StorefrontArtwork';
import type { OrderDeliveryState } from '../lib/order-delivery-state';
import ui from './AccountOrders.module.css';

type SettingIcon = 'personalisation' | 'pin' | 'ownership' | 'prepare' | 'cancel' | 'delivery' | 'hosting';

function SettingDrawing({ icon }: { icon: SettingIcon }) {
  if (icon === 'personalisation') return <TopicIcon topic="custom" />;
  if (icon === 'pin') return <TopicIcon topic="account" />;
  if (icon === 'prepare') return <TopicIcon topic="orders" />;
  if (icon === 'delivery') return <OccasionIcon name="sorry" />;
  if (icon === 'cancel') return <CloseIcon />;
  return <svg width="32" height="32" aria-hidden="true" viewBox="0 0 32 32" fill="none" stroke="#53382f" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.45">
    {icon === 'hosting' ? <>
      <path fill="#ffecc7" d="m4 6 24-1 1 22-25 1Z" />
      <path fill="#e78280" d="M4 6l24-1 .5 7L4 13Z" />
      <path d="M10 3v6M22 2l.5 6M9 18h2m4 0h2m-8 5h2m4 0h2" />
      <circle cx="24" cy="23" r="6.5" fill="#9cc6aa" /><path d="M24 19v4l3 1" />
    </> : <>
      <path fill="#d3badf" d="M2 10h18l-5-6 13 9-13 7 4-5H2Z" />
      <path fill="#e88984" d="M13 29Q1 22 5 18q3-3 7 1 6-6 8-1 3 4-7 11Z" />
    </>}
  </svg>;
}

export function OrderSettingRow({ icon, title, description, action, onClick, headingLevel = 4, tone }: {
  icon: SettingIcon; title: string; description: string; action: string; onClick: () => void;
  headingLevel?: 3 | 4; tone?: OrderDeliveryState['tone'];
}) {
  const Heading = headingLevel === 3 ? 'h3' : 'h4';
  return <div className={ui.settingRow} data-kind={icon} data-tone={tone}>
    <span className={ui.settingIcon}><SettingDrawing icon={icon} /></span>
    <div className={ui.settingCopy}><Heading>{title}</Heading><p>{description}</p></div>
    <button type="button" className={ui.settingAction} aria-haspopup="dialog" onClick={onClick}>{action}<InkArrow /></button>
  </div>;
}

export function OrderSettingsDialog({ open, onClose, title, icon, wide = false, busy = false, children }: {
  open: boolean; onClose: () => void; title: string; icon?: SettingIcon; wide?: boolean; busy?: boolean; children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  useEffect(() => {
    if (!open) return;
    const element = dialog.current!;
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const fallback = element.closest<HTMLElement>('section[aria-label="Order settings"]');
    const previousOverflow = document.body.style.overflow;
    element.showModal();
    document.body.style.overflow = 'hidden';
    closeButton.current?.focus();
    return () => {
      element.close();
      document.body.style.overflow = previousOverflow;
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
      else if (fallback?.isConnected) fallback.focus({ preventScroll: true });
    };
  }, [open]);
  return <dialog ref={dialog} className={`${ui.settingDialog} ${wide ? ui.settingDialogWide : ''}`} aria-labelledby={titleId}
    onKeyDown={event => {
      if (event.key !== 'Tab') return;
      const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), a[href]'))
        .filter(element => element.getClientRects().length > 0);
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }}
    onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}
    onClick={event => {
      if (busy || event.target !== event.currentTarget) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose();
    }}>
    <div className={ui.settingDialogHeader}>{icon && <SettingDrawing icon={icon} />}<h2 id={titleId}>{title}</h2><button ref={closeButton} type="button" className={ui.settingDialogClose} aria-label="Close dialog" disabled={busy} onClick={onClose}><CloseIcon /></button></div>
    <div className={ui.settingDialogBody}>{children}</div>
  </dialog>;
}
