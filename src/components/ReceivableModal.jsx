import { useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { today } from '../utils/format';

export default function ReceivableModal({ initial = null, onClose, onSave }) {
  const isEdit = Boolean(initial);
  const [form, setForm] = useState({
    customer_name: initial?.customer_name || '',
    description: initial?.description || '',
    total_amount: initial?.total_amount ? String(initial.total_amount) : '',
    due_date: initial?.due_date || today(),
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

  const update = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const minAmount = initial ? Math.max(1, Number(initial.paid_amount) || 0) : 1;

  async function submit(e) {
    e.preventDefault();
    if (Number(form.total_amount) < minAmount) return;
    setBusy(true);
    try {
      await onSave(
        {
          ...form,
          total_amount: Number(form.total_amount),
        },
        initial?.id
      );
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
            <span className="eyebrow">{isEdit ? 'UBAH PIUTANG' : 'TAGIHAN BARU'}</span>
            <h1 id={titleId}>{isEdit ? 'Edit piutang' : 'Tambah piutang'}</h1>
          </div>
          <button type="button" className="icon-btn" aria-label="Tutup" onClick={onClose}>
            <X />
          </button>
        </div>

        <div className="info-note">
          Piutang tidak dihitung sebagai uang masuk sampai pelanggan melakukan pembayaran.
        </div>

        <label>
          Nama pelanggan
          <input
            autoFocus
            required
            placeholder="Nama pelanggan / toko"
            value={form.customer_name}
            onChange={(e) => update('customer_name', e.target.value)}
          />
        </label>

        <label>
          Keterangan
          <input
            required
            placeholder="Contoh: Pengiriman ayam 15 kg"
            value={form.description}
            onChange={(e) => update('description', e.target.value)}
          />
        </label>

        <label>
          Total tagihan (Rp)
          <input
            required
            type="number"
            min={minAmount}
            placeholder="0"
            value={form.total_amount}
            onChange={(e) => update('total_amount', e.target.value)}
          />
        </label>

        <label>
          Jatuh tempo
          <input
            type="date"
            value={form.due_date}
            onChange={(e) => update('due_date', e.target.value)}
          />
        </label>

        <div className="modal-actions">
          <button type="button" className="btn btn-light" onClick={onClose}>
            Batal
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Menyimpan...' : isEdit ? 'Simpan perubahan' : 'Simpan piutang'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
