import {
  Plus,
  Wallet,
  CheckCircle2,
  Clock3,
  CircleDollarSign,
  Search,
  HandCoins,
  Pencil,
  Trash2,
  History,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useState } from 'react';
import { rupiah, dateLabel } from '../utils/format';

export default function Receivables({
  items,
  payments = [],
  onAdd,
  onPay,
  onEdit,
  onDelete,
  isAdmin = false,
}) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [expandedId, setExpandedId] = useState(null);

  const filtered = items.filter((x) => {
    const matchesText = `${x.customer_name} ${x.description}`
      .toLowerCase()
      .includes(query.toLowerCase());
    const matchesStatus = statusFilter === 'all' || x.status === statusFilter;
    return matchesText && matchesStatus;
  });

  const remaining = items.reduce(
    (s, x) => s + Math.max(0, Number(x.total_amount) - Number(x.paid_amount)),
    0
  );
  const paid = items.reduce((s, x) => s + Number(x.paid_amount), 0);

  return (
    <div className="page-content">
      <div className="page-intro">
        <div>
          <span className="eyebrow">TAGIHAN PELANGGAN</span>
          <h2>Piutang</h2>
          <p>Pantau tagihan pelanggan dan catat pembayaran yang diterima.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onAdd}>
          <Plus size={17} /> Tambah piutang
        </button>
      </div>

      <div className="stats-grid receivable-stats">
        <div className="stat-card">
          <div className="stat-top">
            <span>Total sisa piutang</span>
            <div className="stat-icon orange">
              <Wallet size={19} />
            </div>
          </div>
          <strong className="stat-value">{rupiah(remaining)}</strong>
          <div className="stat-note">Belum diterima</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span>Sudah dibayar</span>
            <div className="stat-icon green">
              <CheckCircle2 size={19} />
            </div>
          </div>
          <strong className="stat-value">{rupiah(paid)}</strong>
          <div className="stat-note">Pembayaran yang diterima</div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span>Belum lunas</span>
            <div className="stat-icon purple">
              <Clock3 size={19} />
            </div>
          </div>
          <strong className="stat-value">{items.filter((x) => x.status !== 'paid').length}</strong>
          <div className="stat-note">Tagihan aktif</div>
        </div>
      </div>

      <section className="panel table-panel">
        <div className="table-toolbar">
          <div>
            <h3>Daftar piutang</h3>
            <p>Tagihan pelanggan beserta riwayat pembayarannya</p>
          </div>
          <div className="toolbar-filters">
            <div className="status-pills" role="group" aria-label="Filter status piutang">
              {[
                ['all', 'Semua'],
                ['unpaid', 'Belum bayar'],
                ['partial', 'Sebagian'],
                ['paid', 'Lunas'],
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
                placeholder="Cari pelanggan..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="receivable-list">
          {filtered.map((item) => {
            const left = Math.max(0, Number(item.total_amount) - Number(item.paid_amount));
            const pct = Math.min(
              100,
              Math.round((Number(item.paid_amount) / Number(item.total_amount)) * 100)
            );
            const itemPayments = payments.filter((p) => p.receivable_id === item.id);
            const isOpen = expandedId === item.id;

            return (
              <div className="receivable-card" key={item.id}>
                <div className="receivable-top">
                  <div className="customer-avatar">
                    {item.customer_name.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="customer-info">
                    <b>{item.customer_name}</b>
                    <small>{item.description}</small>
                  </div>
                  <span className={`status ${item.status}`}>
                    {item.status === 'paid'
                      ? 'Lunas'
                      : item.status === 'partial'
                        ? 'Dibayar sebagian'
                        : 'Belum dibayar'}
                  </span>
                </div>

                <div className="receivable-progress">
                  <div className="progress-label">
                    <span>Terbayar {pct}%</span>
                    <span>
                      {rupiah(item.paid_amount)} / {rupiah(item.total_amount)}
                    </span>
                  </div>
                  <div className="progress-track">
                    <i style={{ width: `${pct}%` }} />
                  </div>
                </div>

                <div className="receivable-bottom">
                  <div>
                    <small>Sisa tagihan</small>
                    <strong>{rupiah(left)}</strong>
                  </div>
                  <div className="due-date">
                    Jatuh tempo <b>{dateLabel(item.due_date)}</b>
                  </div>

                  <div className="receivable-actions">
                    {itemPayments.length > 0 && (
                      <button
                        type="button"
                        className="btn btn-small btn-light"
                        onClick={() => setExpandedId(isOpen ? null : item.id)}
                      >
                        <History size={14} /> Riwayat ({itemPayments.length})
                        {isOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                      </button>
                    )}
                    {isAdmin && (
                      <>
                        <button
                          type="button"
                          className="icon-btn mini-btn"
                          title="Edit piutang"
                          aria-label={`Edit piutang ${item.customer_name}`}
                          onClick={() => onEdit?.(item)}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn mini-btn danger"
                          title="Hapus piutang"
                          aria-label={`Hapus piutang ${item.customer_name}`}
                          onClick={() => onDelete?.(item)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </>
                    )}
                    {left > 0 && (
                      <button
                        type="button"
                        className="btn btn-small btn-primary"
                        onClick={() => onPay(item)}
                      >
                        <HandCoins size={15} /> Terima bayar
                      </button>
                    )}
                  </div>
                </div>

                {isOpen && itemPayments.length > 0 && (
                  <div className="payment-history">
                    <div className="payment-history-title">Riwayat cicilan / pembayaran</div>
                    {itemPayments.map((p) => (
                      <div className="payment-history-row" key={p.id}>
                        <span>{dateLabel(p.payment_date)}</span>
                        <span className="method-tag">{p.payment_method || 'Tunai'}</span>
                        <strong className="amount-in">+ {rupiah(p.amount)}</strong>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
          {!filtered.length && <div className="empty-state">Belum ada piutang yang cocok.</div>}
        </div>
      </section>

      <div className="info-note bottom-note">
        <CircleDollarSign size={18} /> Setiap pembayaran piutang otomatis masuk ke laporan uang
        masuk. Pembayaran sebagian juga didukung.
      </div>
    </div>
  );
}
