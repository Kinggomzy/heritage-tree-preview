'use client';
import { useEffect, useId, useRef } from 'react';
import './ConfirmDialog.css';

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  onCancel,
  onConfirm,
  busy = false,
  error = '',
  busyLabel = 'Removing…',
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
  busy?: boolean;
  error?: string;
  busyLabel?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const descriptionId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      opener.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialog.showModal();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className="confirm-dialog"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      aria-busy={busy}
      onClose={() => {
        const dialog = ref.current;
        if (!dialog || dialog.open) return;
        const target = opener.current;
        opener.current = null;
        // Native dialog normally restores focus. Do not override another dialog or route's focus.
        const active = document.activeElement;
        if (active && active !== document.body && !dialog.contains(active)) return;
        if (
          target?.isConnected &&
          target.getClientRects().length &&
          !target.matches(':disabled') &&
          !target.closest('[inert]')
        ) {
          target.focus();
          return;
        }
        const scope =
          dialog.closest('main') ||
          document.querySelector('#page-content') ||
          document.querySelector('main');
        const fallback = scope?.querySelector('h1') || scope;
        if (fallback instanceof HTMLElement) {
          if (!fallback.hasAttribute('tabindex')) fallback.tabIndex = -1;
          fallback.focus();
        }
      }}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
    >
      <h2 id={titleId}>{title}</h2>
      <p id={descriptionId}>{description}</p>
      {busy && <p role="status">{busyLabel}</p>}
      {error && <p role="alert">{error}</p>}
      <div>
        <button type="button" autoFocus disabled={busy} onClick={onCancel}>
          Cancel
        </button>
        <button type="button" disabled={busy} onClick={onConfirm}>
          {busy ? busyLabel : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
