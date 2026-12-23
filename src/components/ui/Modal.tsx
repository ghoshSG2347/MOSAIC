import { useEffect, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { PillButton } from './Button';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  maxWidthClass?: string;
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  maxWidthClass = 'max-w-lg',
}: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mosaic-modal-title"
    >
      <div
        className="absolute inset-0 bg-[#17191c]/35 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`relative z-10 w-full ${maxWidthClass} max-h-[88vh] overflow-y-auto rounded-[24px] bg-[var(--bg-card-elevated)] p-6 sm:p-8 text-[var(--text-primary)] animate-page-in`}
        style={{ boxShadow: 'var(--shadow-modal)' }}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3
              id="mosaic-modal-title"
              className="font-serif text-[28px] font-normal leading-tight tracking-[-0.015em]"
            >
              {title}
            </h3>
            {description ? (
              <p className="mt-2 text-[15px] leading-relaxed text-[var(--text-secondary)]">
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-full p-2 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | boolean | Promise<void | boolean>;
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  destructive = false,
}: ConfirmDialogProps) {
  const [confirming, setConfirming] = useState(false);
  return (
    <Modal open={open} onClose={onClose} title={title} description={description} maxWidthClass="max-w-md">
      <div className="flex flex-wrap items-center justify-end gap-3">
        <PillButton variant="ghost" size="md" onClick={onClose} disabled={confirming}>
          Cancel
        </PillButton>
        <PillButton
          variant={destructive ? 'danger' : 'filled'}
          size="md"
          loading={confirming}
          onClick={async () => {
            setConfirming(true);
            try {
              const result = await onConfirm();
              if (result !== false) onClose();
            } finally {
              setConfirming(false);
            }
          }}
        >
          {confirmLabel}
        </PillButton>
      </div>
    </Modal>
  );
}
