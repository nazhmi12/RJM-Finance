import { useEffect, useId, useRef, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { computeInvoiceTotals, generateNextInvoiceNumber } from '../lib/data';
import { rupiah, today } from '../utils/format';

const EMPTY_ITEM = { description: '', qty: '1', unit: 'kg', unit_price: '' };

export default function InvoiceModal({
  initial = null,
  existingInvoices = [],
  onClose,
  onSave,
}) {
  const isEdit = Boolean(initial);
  const [form, setForm] = useState({
    invoice_number: initial?.invoice_number || generateNextInvoiceNumber(existingInvoices),
    customer_name: initial?.customer_name || '',
    customer_phone: initial?.customer_phone || '',
    customer_address: initial?.customer_address || '',
    issue_date: initial?.issue_date || today(),
    due_date: initial?.due_date || today(),
    discount: initial?.discount ? String(initial.discount) : '0',
    tax_percent: initial?.tax_percent ? String(initial.tax_percent) : '0',
    status: initial?.status || 'draft',
    notes: initial?.notes || 'Pembayaran dapat ditransfer ke rekening CV Rizky Jaya Mandiri.',
    items:
      Array.isArray(initial?.items) && initial.items.length > 0
        ? initial.items.map((it) => ({
            description: it.description || '',
            qty: String(it.qty ?? 1),
            unit: it.unit || 'kg',
            unit_price: String(it.unit_price ?? ''),
          }))
        : [{ ...EMPTY_ITEM }],
  });
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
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

  const updateItem = (index, key, value) => {
    setForm((f) => ({
      ...f,
      items: f.items.map((it, idx) => (idx === index ? { ...it, [key]: value } : it)),
    }));
  };

  const addItem = () => {
    setForm((f) => ({ ...f, items: [...f.items, { ...EMPTY_ITEM }] }));
  };

  const removeItem = (index) => {
    setForm((f) => ({
      ...f,
      items: f.items.length > 1 ? f.items.filter((_, idx) => idx !== index) : f.items,
    }));
  };

  const totals = computeInvoiceTotals(form.items, form.discount, form.tax_percent);

  async function submit(e) {
    e.preventDefault();
    setFormError('');
    if (totals.items.some((it) => !it.description)) {
      setFormError('Setiap baris item wajib memiliki deskripsi.');
      return;
    }
    setBusy(true);
    try {
      await onSave(
        {
          ...form,
          discount: Number(form.discount) || 0,
          tax_percent: Number(form.tax_percent) || 0,
          items: totals.items,
        },
        initial?.id
      );
      onClose();
    } catch (err) {
      setFormError(err.message || 'Gagal menyimpan invoice.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog modal-dialog-wide"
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
      <form className="modal modal-wide" onSubmit={submit}>
        <div className="modal-head">
          <div>
            <span className="eyebrow">{isEdit ? 'UBAH INVOICE' : 'INVOICE BARU'}</span>
            <h1 id={titleId}>{isEdit ? `Edit ${form.invoice_number}` : 'Buat Invoice Baru'}</h1>
          </div>
          <button type="button" className="icon-btn" aria-label="Tutup" onClick={onClose}>
            <X />
          </button>
        </div>

        {formError && <div className="error-banner">{formError}</div>}

        <div className="form-grid">
          <label>
            Nomor Invoice
            <input
              required
              placeholder="INV-202612-001"
              value={form.invoice_number}
              onChange={(e) => update('invoice_number', e.target.value)}
            />
          </label>
          <label>
            Status
            <select value={form.status} onChange={(e) => update('status', e.target.value)}>
              <option value="draft">Draft</option>
              <option value="sent">Terkirim</option>
              <option value="paid">Lunas</option>
              <option value="cancelled">Dibatalkan</option>
            </select>
          </label>
        </div>

        <div className="form-grid">
          <label>
            Tanggal Terbit
            <input
              required
              type="date"
              value={form.issue_date}
              onChange={(e) => update('issue_date', e.target.value)}
            />
          </label>
          <label>
            Jatuh Tempo
            <input
              type="date"
              value={form.due_date}
              onChange={(e) => update('due_date', e.target.value)}
            />
          </label>
        </div>

        <div className="form-grid">
          <label>
            Nama Pelanggan
            <input
              autoFocus
              required
              placeholder="Nama toko / pelanggan"
              value={form.customer_name}
              onChange={(e) => update('customer_name', e.target.value)}
            />
          </label>
          <label>
            No. Telepon / WhatsApp
            <input
              placeholder="0812-xxxx-xxxx"
              value={form.customer_phone}
              onChange={(e) => update('customer_phone', e.target.value)}
            />
          </label>
        </div>

        <label>
          Alamat Pelanggan
          <input
            placeholder="Alamat pengiriman / penagihan (opsional)"
            value={form.customer_address}
            onChange={(e) => update('customer_address', e.target.value)}
          />
        </label>

        <div className="invoice-items-section">
          <div className="invoice-items-head">
            <span>Item Tagihan</span>
            <button type="button" className="btn btn-small btn-light" onClick={addItem}>
              <Plus size={14} /> Tambah item
            </button>
          </div>

          <div className="invoice-items-list">
            {form.items.map((item, idx) => {
              const lineTotal = (Number(item.qty) || 0) * (Number(item.unit_price) || 0);
              return (
                <div className="invoice-item-row" key={idx}>
                  <input
                    required
                    aria-label={`Deskripsi item ${idx + 1}`}
                    placeholder="Nama barang / jasa"
                    value={item.description}
                    onChange={(e) => updateItem(idx, 'description', e.target.value)}
                  />
                  <input
                    required
                    type="number"
                    min="0.01"
                    step="any"
                    aria-label={`Qty item ${idx + 1}`}
                    placeholder="Qty"
                    value={item.qty}
                    onChange={(e) => updateItem(idx, 'qty', e.target.value)}
                  />
                  <input
                    aria-label={`Satuan item ${idx + 1}`}
                    placeholder="kg/pcs"
                    value={item.unit}
                    onChange={(e) => updateItem(idx, 'unit', e.target.value)}
                  />
                  <input
                    required
                    type="number"
                    min="0"
                    aria-label={`Harga satuan item ${idx + 1}`}
                    placeholder="Harga (Rp)"
                    value={item.unit_price}
                    onChange={(e) => updateItem(idx, 'unit_price', e.target.value)}
                  />
                  <div className="invoice-item-subtotal">{rupiah(lineTotal)}</div>
                  <button
                    type="button"
                    className="icon-btn mini-btn danger"
                    title="Hapus baris"
                    aria-label={`Hapus item ${idx + 1}`}
                    disabled={form.items.length === 1}
                    onClick={() => removeItem(idx)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="form-grid">
          <label>
            Diskon (Rp)
            <input
              type="number"
              min="0"
              value={form.discount}
              onChange={(e) => update('discount', e.target.value)}
            />
          </label>
          <label>
            Pajak / PPN (%)
            <input
              type="number"
              min="0"
              max="100"
              step="0.5"
              value={form.tax_percent}
              onChange={(e) => update('tax_percent', e.target.value)}
            />
          </label>
        </div>

        <div className="invoice-totals-box">
          <div>
            <span>Subtotal</span>
            <strong>{rupiah(totals.subtotal)}</strong>
          </div>
          {totals.discount > 0 && (
            <div>
              <span>Diskon</span>
              <strong>- {rupiah(totals.discount)}</strong>
            </div>
          )}
          {totals.tax_amount > 0 && (
            <div>
              <span>Pajak ({totals.tax_percent}%)</span>
              <strong>{rupiah(totals.tax_amount)}</strong>
            </div>
          )}
          <div className="invoice-grand-total">
            <span>Total Tagihan</span>
            <strong>{rupiah(totals.total_amount)}</strong>
          </div>
        </div>

        <label>
          Catatan / Info Pembayaran
          <textarea
            rows={2}
            placeholder="Instruksi transfer atau catatan tambahan"
            value={form.notes}
            onChange={(e) => update('notes', e.target.value)}
          />
        </label>

        <div className="modal-actions">
          <button type="button" className="btn btn-light" onClick={onClose}>
            Batal
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Menyimpan...' : isEdit ? 'Simpan perubahan' : 'Simpan invoice'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
