import { ArrowDownLeft, ArrowUpRight, Plus, Search, Pencil, Trash2, Download } from 'lucide-react';
import { useMemo, useState } from 'react';
import { rupiah, dateLabel } from '../utils/format';

export default function Transactions({
  type,
  transactions,
  onAdd,
  onEdit,
  onDelete,
  isAdmin = false,
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [method, setMethod] = useState('all');

  const typed = useMemo(
    () => transactions.filter((t) => t.type === type),
    [transactions, type]
  );

  const categories = useMemo(
    () => Array.from(new Set(typed.map((t) => t.category).filter(Boolean))),
    [typed]
  );

  const filtered = useMemo(
    () =>
      typed
        .filter((t) => {
          const matchesQuery = `${t.description} ${t.category}`
            .toLowerCase()
            .includes(query.toLowerCase());
          const matchesCat = category === 'all' || t.category === category;
          const matchesMethod =
            method === 'all' || (t.payment_method || 'Tunai') === method;
          return matchesQuery && matchesCat && matchesMethod;
        })
        .sort((a, b) => b.transaction_date.localeCompare(a.transaction_date)),
    [typed, query, category, method]
  );

  const income = type === 'income';

  function exportCsv() {
    const header = ['Tanggal', 'Jenis', 'Kategori', 'Keterangan', 'Metode', 'Nominal'];
    const rows = filtered.map((t) => [
      t.transaction_date,
      income ? 'Uang Masuk' : 'Uang Keluar',
      t.category,
      t.description,
      t.payment_method || 'Tunai',
      t.amount,
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v ?? '').replaceAll('"', '""')}"`).join(','))
      .join('\n');
    const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${income ? 'uang-masuk' : 'uang-keluar'}-rjm.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="page-content">
      <div className="page-intro">
        <div>
          <span className="eyebrow">{income ? 'PEMASUKAN' : 'PENGELUARAN'}</span>
          <h2>{income ? 'Uang masuk' : 'Uang keluar'}</h2>
          <p>
            {income
              ? 'Semua uang yang benar-benar sudah diterima bisnis.'
              : 'Catatan biaya dan kebutuhan operasional bisnis.'}
          </p>
        </div>
        <div className="intro-actions">
          <button type="button" className="btn btn-light" onClick={exportCsv}>
            <Download size={16} /> Export CSV
          </button>
          <button type="button" className="btn btn-primary" onClick={onAdd}>
            <Plus size={17} /> Catat {income ? 'pemasukan' : 'pengeluaran'}
          </button>
        </div>
      </div>

      <div className="summary-strip">
        <div className={`summary-icon ${income ? 'green-bg' : 'red-bg'}`}>
          {income ? <ArrowDownLeft /> : <ArrowUpRight />}
        </div>
        <div>
          <small>Total {income ? 'pemasukan' : 'pengeluaran'}</small>
          <strong>{rupiah(filtered.reduce((s, t) => s + Number(t.amount), 0))}</strong>
        </div>
        <span>{filtered.length} transaksi</span>
      </div>

      <section className="panel table-panel">
        <div className="table-toolbar">
          <div>
            <h3>Riwayat transaksi</h3>
            <p>Daftar transaksi yang sudah tercatat</p>
          </div>
          <div className="toolbar-filters">
            <select
              aria-label="Filter kategori"
              className="filter-select"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="all">Semua kategori</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter metode"
              className="filter-select"
              value={method}
              onChange={(e) => setMethod(e.target.value)}
            >
              <option value="all">Semua metode</option>
              <option value="Tunai">Tunai</option>
              <option value="Transfer">Transfer</option>
              <option value="QRIS">QRIS</option>
              <option value="Lainnya">Lainnya</option>
            </select>
            <div className="search-box">
              <Search size={16} />
              <input
                placeholder="Cari transaksi..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>TRANSAKSI</th>
                <th>KATEGORI</th>
                <th>TANGGAL</th>
                <th>METODE</th>
                <th className="align-right">NOMINAL</th>
                {isAdmin && <th className="align-right">AKSI</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.map((t) => (
                <tr key={t.id}>
                  <td>
                    <div className="table-title">
                      <span className={`mini-type ${type}`}>{income ? '+' : '−'}</span>
                      <b>{t.description}</b>
                    </div>
                  </td>
                  <td>{t.category}</td>
                  <td>{dateLabel(t.transaction_date)}</td>
                  <td>
                    <span className="method-tag">{t.payment_method || 'Tunai'}</span>
                  </td>
                  <td className={`align-right table-amount ${income ? 'amount-in' : 'amount-out'}`}>
                    {rupiah(t.amount)}
                  </td>
                  {isAdmin && (
                    <td className="align-right">
                      <div className="row-actions">
                        <button
                          type="button"
                          className="icon-btn mini-btn"
                          title="Edit transaksi"
                          aria-label={`Edit ${t.description}`}
                          onClick={() => onEdit?.(t)}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn mini-btn danger"
                          title="Hapus transaksi"
                          aria-label={`Hapus ${t.description}`}
                          onClick={() => onDelete?.(t)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {!filtered.length && <div className="empty-state">Tidak ada transaksi yang cocok.</div>}
        </div>
      </section>
    </div>
  );
}
