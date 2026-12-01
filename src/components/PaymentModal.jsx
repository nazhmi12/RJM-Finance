import { useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { rupiah, today } from '../utils/format';

export default function PaymentModal({ item, onClose, onSave }) {
  const remaining = Math.max(0, Number(item.total_amount) - Number(item.paid_amount));
  const [amount, setAmount] = useState(String(remaining));
  const [date, setDate] = useState(today());
  const [method, setMethod] = useState('Tunai');
  const [busy, setBusy] = useState(false);
  const dialogRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.returnValue = '';
      dialog.showModal();
    }
  }, []);

  async function submit(e) {
    e.preventDefault();
    if (Number(amount) <= 0 || Number(amount) > remaining) return;
    setBusy(true);
    try {
      await onSave(item, Number(amount), date, method);
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog"
      aria-labelledby={titleId}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
      onMouseDown={(e) => {
        if (e.target !== dialogRef.current || busy) return;
        const rect = dialogRef.current.getBoundingClientRect();
        const outside =
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom;
        if (outside) onClose();
      }}
    >
      <form className="modal" onSubmit={submit}>
        <div className="modal-head">
          <div>
            <span className="eyebrow">PEMBAYARAN PIUTANG</span>
            <h1 id={titleId}>Terima pembayaran</h1>
          </div>
          <button type="button" className="icon-btn" aria-label="Tutup" onClick={onClose}>
            <X />
          </button>
        </div>

        <div className="payment-summary">
          <span>{item.customer_name}</span>
          <strong>{rupiah(remaining)}</strong>
          <small>Sisa tagihan</small>
        </div>

        <div className="quick-amount-row">
          <button
            type="button"
            className="chip-btn"
            onClick={() => setAmount(String(Math.max(1, Math.round(remaining / 2))))}
          >
            Bayar 50%
          </button>
          <button type="button" className="chip-btn" onClick={() => setAmount(String(remaining))}>
            Bayar Lunas
          </button>
        </div>

        <label>
          Nominal dibayar (Rp)
          <input
            autoFocus
            type="number"
            min="1"
            max={remaining}
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </label>

        <label>
          Tanggal pembayaran
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>

        <label>
          Metode pembayaran
          <select value={method} onChange={(e) => setMethod(e.target.value)}>
            <option>Tunai</option>
            <option>Transfer</option>
            <option>QRIS</option>
            <option>Lainnya</option>
          </select>
        </label>

        <div className="modal-actions">
          <button type="button" className="btn btn-light" onClick={onClose}>
            Batal
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Menyimpan...' : 'Catat pembayaran'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
