import { useEffect, useId, useRef } from 'react';
import { AlertTriangle } from 'lucide-react';

/**
 * Accessible native modal confirmation dialog using <dialog>.showModal().
 */
export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Hapus',
  cancelLabel = 'Batal',
  danger = true,
  busy = false,
  onConfirm,
  onCancel,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.returnValue = '';
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  function handleClose() {
    const dialog = dialogRef.current;
    if (dialog) dialog.returnValue = '';
    onCancel?.();
  }

  return (
    <dialog
      ref={dialogRef}
      className="confirm-dialog"
      aria-labelledby={titleId}
      onClose={handleClose}
      onMouseDown={(e) => {
        if (e.target !== dialogRef.current) return;
        const rect = dialogRef.current.getBoundingClientRect();
        const outside =
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom;
        if (outside && !busy) handleClose();
      }}
    >
      <div className="confirm-dialog-body">
        <div className={`confirm-icon ${danger ? 'danger' : ''}`}>
          <AlertTriangle size={20} />
        </div>
        <h1 id={titleId}>{title}</h1>
        <p>{message}</p>
        <div className="modal-actions">
          <button
            type="button"
            className="btn btn-light"
            autoFocus
            disabled={busy}
            onClick={handleClose}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
            disabled={busy}
            onClick={onConfirm}
          >
            {busy ? 'Memproses...' : confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
