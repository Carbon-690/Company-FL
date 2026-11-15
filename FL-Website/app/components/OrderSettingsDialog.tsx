import { useEffect, useId, useRef, type ReactNode } from 'react';
import { ArrowIcon, CloseIcon, GiftIcon, PencilIcon } from './icons';
import ui from './AccountOrders.module.css';

type SettingIcon = 'personalisation' | 'pin' | 'ownership' | 'prepare' | 'cancel' | 'delivery' | 'hosting';

export function OrderSettingRow({ icon, title, description, action, onClick, headingLevel = 4 }: {
  icon: SettingIcon; title: string; description: string; action: string; onClick: () => void; headingLevel?: 3 | 4;
}) {
  const Heading = headingLevel === 3 ? 'h3' : 'h4';
  return <div className={ui.settingRow}>
    <span className={ui.settingIcon} aria-hidden="true">
      {icon === 'personalisation' ? <PencilIcon /> : icon === 'prepare' ? <GiftIcon /> : icon === 'cancel' ? <CloseIcon /> : <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        {icon === 'pin' ? <><circle cx="8" cy="8" r="4" /><path d="m11 11 9 9m-3-3 3-3m-6 0 3-3" /></> : icon === 'delivery' ? <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></> : icon === 'hosting' ? <><rect x="3" y="3" width="18" height="7" rx="2" /><rect x="3" y="14" width="18" height="7" rx="2" /><path d="M7 6.5h.01M7 17.5h.01" /></> : <path d="M4 7h15m-4-4 4 4-4 4M20 17H5m4-4-4 4 4 4" />}
      </svg>}
    </span>
    <div className={ui.settingCopy}><Heading>{title}</Heading><p>{description}</p></div>
    <button type="button" className={ui.settingAction} aria-haspopup="dialog" onClick={onClick}>{action}<ArrowIcon /></button>
  </div>;
}

export function OrderSettingsDialog({ open, onClose, title, wide = false, busy = false, children }: {
  open: boolean; onClose: () => void; title: string; wide?: boolean; busy?: boolean; children: ReactNode;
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
    <div className={ui.settingDialogHeader}><h2 id={titleId}>{title}</h2><button ref={closeButton} type="button" className={ui.settingDialogClose} aria-label="Close dialog" disabled={busy} onClick={onClose}><CloseIcon /></button></div>
    <div className={ui.settingDialogBody}>{children}</div>
  </dialog>;
}
