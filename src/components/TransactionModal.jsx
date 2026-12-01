import { useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { today } from '../utils/format';

export default function TransactionModal({ type, initial = null, onClose, onSave }) {
  const isEdit = Boolean(initial);
  const txType = initial?.type || type;
  const [form, setForm] = useState({
    category: initial?.category || (txType === 'income' ? 'Penjualan ayam' : 'Operasional'),
    description: initial?.description || '',
    amount: initial?.amount ? String(initial.amount) : '',
    transaction_date: initial?.transaction_date || today(),
    payment_method: initial?.payment_method || 'Tunai',
  });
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

  const update = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  async function submit(e) {
    e.preventDefault();
    if (!form.description.trim() || Number(form.amount) <= 0) return;
    setBusy(true);
    try {
      await onSave({ ...form, type: txType, amount: Number(form.amount) }, initial?.id);
      onClose();
    } finally {
      setBusy(false);
    }
  }

  const categories =
    txType === 'income'
      ? ['Penjualan ayam', 'Pelunasan piutang', 'Pendapatan lain']
      : ['Pakan', 'Operasional', 'Transportasi', 'Gaji', 'Listrik & air', 'Lainnya'];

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
            <span className="eyebrow">{isEdit ? 'UBAH TRANSAKSI' : 'TRANSAKSI BARU'}</span>
            <h1 id={titleId}>
              {isEdit
                ? txType === 'income'
                  ? 'Edit uang masuk'
                  : 'Edit uang keluar'
                : txType === 'income'
                  ? 'Catat uang masuk'
                  : 'Catat uang keluar'}
            </h1>
          </div>
          <button type="button" className="icon-btn" aria-label="Tutup" onClick={onClose}>
            <X />
          </button>
        </div>

        <label>
          Kategori
          <select value={form.category} onChange={(e) => update('category', e.target.value)}>
            {categories.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>

        <label>
          Keterangan
          <input
            autoFocus
            required
            placeholder="Contoh: Penjualan ayam 20 kg"
            value={form.description}
            onChange={(e) => update('description', e.target.value)}
          />
        </label>

        <label>
          Nominal (Rp)
          <input
            required
            min="1"
            type="number"
            placeholder="0"
            value={form.amount}
            onChange={(e) => update('amount', e.target.value)}
          />
        </label>

        <div className="form-grid">
          <label>
            Tanggal
            <input
              required
              type="date"
              value={form.transaction_date}
              onChange={(e) => update('transaction_date', e.target.value)}
            />
          </label>
          <label>
            Metode
            <select
              value={form.payment_method}
              onChange={(e) => update('payment_method', e.target.value)}
            >
              <option>Tunai</option>
              <option>Transfer</option>
              <option>QRIS</option>
              <option>Lainnya</option>
            </select>
          </label>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-light" onClick={onClose}>
            Batal
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Menyimpan...' : isEdit ? 'Simpan perubahan' : 'Simpan transaksi'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
