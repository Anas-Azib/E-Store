import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import gsap from 'gsap';
import { X } from 'lucide-react';
import { IconButton, Button } from './Button';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { useLockBodyScroll } from '../hooks/useLockBodyScroll';

export type ModalSize = 'sm' | 'md' | 'lg' | 'xl';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  description?: ReactNode;
  size?: ModalSize;
  children: ReactNode;
  footer?: ReactNode;
  /** Hide the close affordance for flows that must be resolved by an action. */
  hideCloseButton?: boolean;
  closeOnBackdrop?: boolean;
  className?: string;
}

/**
 * Portal-rendered dialog with a GSAP entrance/exit. The component stays mounted
 * through the exit tween so the animation can finish before unmounting.
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  size = 'md',
  children,
  footer,
  hideCloseButton = false,
  closeOnBackdrop = true,
  className = '',
}: ModalProps) {
  const [mounted, setMounted] = useState(open);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);

  useLockBodyScroll(mounted);
  useFocusTrap(panelRef, mounted && open, onClose);

  useEffect(() => {
    if (open) setMounted(true);
  }, [open]);

  useEffect(() => {
    if (!mounted) return undefined;
    const panel = panelRef.current;
    const backdrop = backdropRef.current;
    if (!panel || !backdrop) return undefined;

    const ctx = gsap.context(() => {
      if (open) {
        gsap.fromTo(backdrop, { opacity: 0 }, { opacity: 1, duration: 0.22, ease: 'power2.out' });
        gsap.fromTo(
          panel,
          { opacity: 0, y: 22, scale: 0.97 },
          { opacity: 1, y: 0, scale: 1, duration: 0.34, ease: 'power3.out' },
        );
      } else {
        gsap.to(backdrop, { opacity: 0, duration: 0.18, ease: 'power2.in' });
        gsap.to(panel, {
          opacity: 0,
          y: 14,
          scale: 0.98,
          duration: 0.2,
          ease: 'power2.in',
          onComplete: () => setMounted(false),
        });
      }
    }, rootRef);

    return () => ctx.revert();
  }, [open, mounted]);

  const handleBackdrop = useCallback(() => {
    if (closeOnBackdrop) onClose();
  }, [closeOnBackdrop, onClose]);

  if (!mounted || typeof document === 'undefined') return null;

  return createPortal(
    <div className={`es-modal-root es-modal--${size} ${className}`.trim()} ref={rootRef}>
      <div className="es-modal__backdrop" ref={backdropRef} onClick={handleBackdrop} aria-hidden="true" />
      <div
        className="es-modal__panel"
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        tabIndex={-1}
      >
        {title || !hideCloseButton ? (
          <header className="es-modal__header">
            <div>
              {title ? <h2 className="es-modal__title">{title}</h2> : null}
              {description ? <p className="es-modal__description">{description}</p> : null}
            </div>
            {!hideCloseButton ? (
              <IconButton label="Close dialog" onClick={onClose}>
                <X size={18} aria-hidden="true" />
              </IconButton>
            ) : null}
          </header>
        ) : null}
        <div className="es-modal__body">{children}</div>
        {footer ? <footer className="es-modal__footer">{footer}</footer> : null}
      </div>
    </div>,
    document.body,
  );
}

export interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  loading = false,
}: ConfirmDialogProps) {
  const [busy, setBusy] = useState(false);

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy || loading}>
            {cancelLabel}
          </Button>
          <Button
            variant={destructive ? 'danger' : 'primary'}
            onClick={handleConfirm}
            loading={busy || loading}
            data-autofocus
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p style={{ color: 'var(--text-muted)', fontSize: 'var(--text-sm)' }}>{message}</p>
    </Modal>
  );
}
