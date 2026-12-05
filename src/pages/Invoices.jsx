import { useState } from 'react';
import {
  CheckCircle2,
  Clock3,
  Eye,
  FileSpreadsheet,
  Link2,
  Pencil,
  Plus,
  Receipt,
  Search,
  Send,
  Trash2,
  Wallet,
} from 'lucide-react';
import { dateLabel, rupiah } from '../utils/format';

const STATUS_LABELS = {
  draft: 'Draft',
  sent: 'Terkirim',
  paid: 'Lunas',
  cancelled: 'Dibatalkan',
};

export default function Invoices({
  items = [],
  invoicesReady = true,
  onAdd,
  onEdit,
  onDelete,
  onPreview,
  onStatusChange,
  onConvertReceivable,
  isAdmin = false,
}) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const filtered = items.filter((inv) => {
    const matchesText = `${inv.invoice_number} ${inv.customer_name} ${inv.customer_phone || ''}`
      .toLowerCase()
      .includes(query.toLowerCase());
    const matchesStatus = statusFilter === 'all' || inv.status === statusFilter;
    return matchesText && matchesStatus;
  });

  const activeInvoices = items.filter((inv) => inv.status !== 'cancelled');
  const totalValue = activeInvoices.reduce((s, inv) => s + Number(inv.total_amount || 0), 0);
  const sentValue = items
    .filter((inv) => inv.status === 'sent')
    .reduce((s, inv) => s + Number(inv.total_amount || 0), 0);
  const paidValue = items
    .filter((inv) => inv.status === 'paid')
    .reduce((s, inv) => s + Number(inv.total_amount || 0), 0);

  return (
    <div className="page-content">
      <div className="page-intro">
        <div>
          <span className="eyebrow">FAKTUR TAGIHAN</span>
          <h2>Invoicing</h2>
          <p>Buat faktur profesional, cetak PDF, dan sinkronkan ke daftar piutang pelanggan.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onAdd}>
          <Plus size={17} /> Buat invoice
        </button>
      </div>

      {!invoicesReady && (
        <div className="info-note bottom-note">
          <Receipt size={18} /> Tabel <code>public.invoices</code> belum dibuat di Supabase. Jalankan
          file <code>supabase/migrations/20261201_add_invoices.sql</code> di Supabase SQL Editor
          untuk menyimpan invoice ke cloud.
        </div>
      )}

      <div className="stats-grid receivable-stats">
        <div className="stat-card">
          <div className="stat-top">
            <span>Total nilai invoice</span>
            <div className="stat-icon orange">
              <FileSpreadsheet size={19} />
            </div>
          </div>
          <strong className="stat-value">{rupiah(totalValue)}</strong>
          <div className="stat-note">{activeInvoices.length} faktur aktif</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span>Menunggu pembayaran</span>
            <div className="stat-icon purple">
              <Clock3 size={19} />
            </div>
          </div>
          <strong className="stat-value">{rupiah(sentValue)}</strong>
          <div className="stat-note">
            {items.filter((x) => x.status === 'sent').length} invoice terkirim
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span>Invoice lunas</span>
            <div className="stat-icon green">
              <CheckCircle2 size={19} />
            </div>
          </div>
          <strong className="stat-value">{rupiah(paidValue)}</strong>
          <div className="stat-note">
            {items.filter((x) => x.status === 'paid').length} invoice lunas
          </div>
        </div>
      </div>

      <section className="panel table-panel">
        <div className="table-toolbar">
          <div>
            <h3>Daftar invoice</h3>
            <p>Kelola faktur tagihan, status pembayaran, dan cetak dokumen</p>
          </div>
          <div className="toolbar-filters">
            <div className="status-pills" role="group" aria-label="Filter status invoice">
              {[
                ['all', 'Semua'],
                ['draft', 'Draft'],
                ['sent', 'Terkirim'],
                ['paid', 'Lunas'],
                ['cancelled', 'Batal'],
              ].map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  className={`pill-filter ${statusFilter === val ? 'active' : ''}`}
                  onClick={() => setStatusFilter(val)}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="search-box">
              <Search size={16} />
              <input
                placeholder="Cari nomor atau pelanggan..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="receivable-list">
          {filtered.map((inv) => (
            <div className="receivable-card" key={inv.id}>
              <div className="receivable-top">
                <div className="customer-avatar">
                  <Receipt size={18} />
                </div>
                <div className="customer-info">
                  <b>
                    {inv.invoice_number} · {inv.customer_name}
                  </b>
                  <small>
                    {inv.items?.length || 0} item · Terbit {dateLabel(inv.issue_date)}
                    {inv.receivable_id ? ' · Terhubung ke Piutang' : ''}
                  </small>
                </div>
                <span className={`inv-status inv-${inv.status}`}>
                  {STATUS_LABELS[inv.status] || inv.status}
                </span>
              </div>

              <div className="receivable-bottom">
                <div>
                  <small>Total tagihan</small>
                  <strong>{rupiah(inv.total_amount)}</strong>
                </div>
                <div className="due-date">
                  Jatuh tempo <b>{dateLabel(inv.due_date)}</b>
                </div>

                <div className="receivable-actions">
                  <button
                    type="button"
                    className="btn btn-small btn-light"
                    onClick={() => onPreview(inv)}
                  >
                    <Eye size={14} /> Lihat / Cetak
                  </button>

                  {inv.status === 'draft' && (
                    <button
                      type="button"
                      className="btn btn-small btn-light"
                      onClick={() => onStatusChange(inv, 'sent')}
                    >
                      <Send size={14} /> Tandai terkirim
                    </button>
                  )}

                  {inv.status === 'sent' && (
                    <button
                      type="button"
                      className="btn btn-small btn-light"
                      onClick={() => onStatusChange(inv, 'paid')}
                    >
                      <CheckCircle2 size={14} /> Tandai lunas
                    </button>
                  )}

                  {!inv.receivable_id && inv.status !== 'cancelled' && inv.status !== 'paid' && (
                    <button
                      type="button"
                      className="btn btn-small btn-primary"
                      onClick={() => onConvertReceivable(inv)}
                    >
                      <Wallet size={14} /> Catat ke piutang
                    </button>
                  )}

                  {inv.receivable_id && (
                    <span className="linked-badge" title="Sudah tercatat sebagai piutang">
                      <Link2 size={13} /> Piutang
                    </span>
                  )}

                  <button
                    type="button"
                    className="icon-btn mini-btn"
                    title="Edit invoice"
                    aria-label={`Edit invoice ${inv.invoice_number}`}
                    onClick={() => onEdit(inv)}
                  >
                    <Pencil size={14} />
                  </button>

                  {isAdmin && (
                    <button
                      type="button"
                      className="icon-btn mini-btn danger"
                      title="Hapus invoice"
                      aria-label={`Hapus invoice ${inv.invoice_number}`}
                      onClick={() => onDelete(inv)}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
          {!filtered.length && <div className="empty-state">Belum ada invoice yang cocok.</div>}
        </div>
      </section>
    </div>
  );
}
