import { useState, type ReactNode } from 'react';

export function OptionalValentineFields({ label, filled, showError, children }: {
  label: string; filled: boolean; showError?: boolean; children: ReactNode;
}) {
  const [open, setOpen] = useState(filled);
  return <details open={open || showError} onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>{label}{' '}<span>(optional)</span></summary>
    {children}
  </details>;
}
