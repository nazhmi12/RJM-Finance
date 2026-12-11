import { useEffect, useId, useRef, useState } from 'react';
import { Check, Copy, Printer, X } from 'lucide-react';
import { dateLabel, rupiah } from '../utils/format';

const STATUS_LABELS = {
  draft: 'Draft',
  sent: 'Terkirim',
  paid: 'Lunas',
  cancelled: 'Dibatalkan',
};

export default function InvoicePreviewModal({ invoice, onClose }) {
  const [copied, setCopied] = useState(false);
  const dialogRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.returnValue = '';
      dialog.showModal();
    }
  }, []);

  if (!invoice) return null;

  async function copyWhatsappSummary() {
    const lines = [
      `*INVOICE ${invoice.invoice_number}*`,
      `Dari: CV Rizky Jaya Mandiri`,
      `Kepada: ${invoice.customer_name}`,
      `Tanggal: ${dateLabel(invoice.issue_date)}`,
      `Jatuh Tempo: ${dateLabel(invoice.due_date)}`,
      '',
      '*Rincian:*',
      ...(invoice.items || []).map(
        (it, i) =>
          `${i + 1}. ${it.description} (${it.qty} ${it.unit || 'pcs'} × ${rupiah(it.unit_price)}) = ${rupiah(it.subtotal)}`
      ),
      '',
      `Total Tagihan: *${rupiah(invoice.total_amount)}*`,
      invoice.notes ? `\nCatatan: ${invoice.notes}` : '',
    ].filter(Boolean);

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard may be blocked in some contexts; ignore silently.
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog modal-dialog-wide print-dialog"
      aria-labelledby={titleId}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
      onMouseDown={(e) => {
        if (e.target !== dialogRef.current) return;
        const rect = dialogRef.current.getBoundingClientRect();
        const outside =
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom;
        if (outside) onClose();
      }}
    >
      <div className="modal modal-wide invoice-preview-modal">
        <div className="modal-head no-print">
          <div>
            <span className="eyebrow">PRATINJAU FAKTUR</span>
            <h1 id={titleId}>{invoice.invoice_number}</h1>
          </div>
          <div className="preview-head-actions">
            <button type="button" className="btn btn-small btn-light" onClick={copyWhatsappSummary}>
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? 'Tersalin!' : 'Salin WA'}
            </button>
            <button type="button" className="btn btn-small btn-primary" onClick={() => window.print()}>
              <Printer size={14} /> Cetak / PDF
            </button>
            <button type="button" className="icon-btn" aria-label="Tutup" onClick={onClose}>
              <X />
            </button>
          </div>
        </div>

        <div className="invoice-sheet">
          <div className="invoice-sheet-header">
            <div className="invoice-brand">
              <img
                className="brand-logo invoice-logo"
                src="/brand/rjm-logo.png"
                alt="Logo CV Rizky Jaya Mandiri"
                width="52"
                height="52"
              />
              <div>
                <strong>CV Rizky Jaya Mandiri</strong>
                <small>RJM Finance · Pemasok Ayam Potong & Olahan</small>
              </div>
            </div>
            <div className="invoice-meta-right">
              <span className="invoice-doc-label">INVOICE</span>
              <strong>{invoice.invoice_number}</strong>
              <span className={`inv-status inv-${invoice.status}`}>
                {STATUS_LABELS[invoice.status] || invoice.status}
              </span>
            </div>
          </div>

          <div className="invoice-party-grid">
            <div>
              <span className="eyebrow">DITAGIHKAN KEPADA</span>
              <strong>{invoice.customer_name}</strong>
              {invoice.customer_phone && <p>{invoice.customer_phone}</p>}
              {invoice.customer_address && <p>{invoice.customer_address}</p>}
            </div>
            <div className="invoice-dates">
              <div>
                <span>Tanggal Terbit</span>
                <b>{dateLabel(invoice.issue_date)}</b>
              </div>
              <div>
                <span>Jatuh Tempo</span>
                <b>{dateLabel(invoice.due_date)}</b>
              </div>
            </div>
          </div>

          <div className="table-wrap">
            <table className="invoice-table">
              <thead>
                <tr>
                  <th>Deskripsi</th>
                  <th>Qty</th>
                  <th>Harga Satuan</th>
                  <th>Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {(invoice.items || []).map((item, idx) => (
                  <tr key={idx}>
                    <td>{item.description}</td>
                    <td>
                      {item.qty} {item.unit || 'pcs'}
                    </td>
                    <td>{rupiah(item.unit_price)}</td>
                    <td>{rupiah(item.subtotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="invoice-sheet-footer">
            <div className="invoice-notes-box">
              <span className="eyebrow">CATATAN PEMBAYARAN</span>
              <p>{invoice.notes || 'Terima kasih atas kerja sama Anda.'}</p>
            </div>
            <div className="invoice-totals-box">
              <div>
                <span>Subtotal</span>
                <strong>{rupiah(invoice.subtotal)}</strong>
              </div>
              {Number(invoice.discount) > 0 && (
                <div>
                  <span>Diskon</span>
                  <strong>- {rupiah(invoice.discount)}</strong>
                </div>
              )}
              {Number(invoice.tax_amount) > 0 && (
                <div>
                  <span>Pajak ({invoice.tax_percent}%)</span>
                  <strong>{rupiah(invoice.tax_amount)}</strong>
                </div>
              )}
              <div className="invoice-grand-total">
                <span>Total Tagihan</span>
                <strong>{rupiah(invoice.total_amount)}</strong>
              </div>
            </div>
          </div>
        </div>
      </div>
    </dialog>
  );
}
