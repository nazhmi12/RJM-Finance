import { Download, CalendarRange, TrendingUp, TrendingDown, Loader2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { rupiah, today, dateLabel } from '../utils/format';

export default function Reports({ transactions, receivables }) {
  const [mode, setMode] = useState('all');
  const [start, setStart] = useState(today().slice(0, 7) + '-01');
  const [end, setEnd] = useState(today());
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');

  const rows = useMemo(() => {
    const now = new Date();
    const weekStartDate = new Date();
    weekStartDate.setDate(now.getDate() - 6);
    const weekStart = weekStartDate.toISOString().slice(0, 10);
    const monthStart = today().slice(0, 7) + '-01';
    const currentDay = today();

    return transactions.filter((t) => {
      if (mode === 'all') return true;
      if (mode === 'month') return t.transaction_date >= monthStart && t.transaction_date <= currentDay;
      if (mode === 'week') return t.transaction_date >= weekStart && t.transaction_date <= currentDay;
      return t.transaction_date >= start && t.transaction_date <= end;
    });
  }, [transactions, mode, start, end]);

  const income = rows
    .filter((t) => t.type === 'income')
    .reduce((s, t) => s + Number(t.amount), 0);
  const expense = rows
    .filter((t) => t.type === 'expense')
    .reduce((s, t) => s + Number(t.amount), 0);
  const outstanding = receivables.reduce(
    (s, r) => s + Math.max(0, Number(r.total_amount) - Number(r.paid_amount)),
    0
  );

  const categoryBreakdown = useMemo(() => {
    const groupBy = (txType) => {
      const map = new Map();
      for (const t of rows) {
        if (t.type !== txType) continue;
        map.set(t.category, (map.get(t.category) || 0) + Number(t.amount));
      }
      const total = Array.from(map.values()).reduce((s, v) => s + v, 0);
      return Array.from(map.entries())
        .map(([category, amount]) => ({
          category,
          amount,
          pct: total > 0 ? Math.round((amount / total) * 100) : 0,
        }))
        .sort((a, b) => b.amount - a.amount);
    };
    return { income: groupBy('income'), expense: groupBy('expense') };
  }, [rows]);

  const periodLabel =
    mode === 'all'
      ? 'Seluruh transaksi yang tercatat'
      : mode === 'month'
        ? 'Transaksi bulan berjalan'
        : mode === 'week'
          ? 'Transaksi 7 hari terakhir'
          : `Periode ${dateLabel(start)} sampai ${dateLabel(end)}`;

  async function handleExport() {
    setExporting(true);
    setExportError('');
    try {
      const { exportFinancialReport } = await import('../utils/exportExcel');
      await exportFinancialReport({
        transactions: rows,
        outstanding,
        periodLabel,
        filename: `laporan-keuangan-rjm-${mode === 'range' ? `${start}-sd-${end}` : mode === 'all' ? 'semua' : mode === 'month' ? 'bulan-ini' : '7-hari'}.xlsx`,
      });
    } catch (err) {
      console.error(err);
      setExportError('Gagal membuat file Excel. Coba lagi.');
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="page-content">
      <div className="page-intro">
        <div>
          <span className="eyebrow">ANALISIS KEUANGAN</span>
          <h2>Laporan keuangan</h2>
          <p>Rekap seluruh transaksi atau tentukan rentang tanggal sendiri.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={handleExport} disabled={exporting}>
          {exporting ? <Loader2 size={17} className="spin" /> : <Download size={17} />}
          {exporting ? 'Menyiapkan...' : 'Export Excel'}
        </button>
      </div>
      {exportError && <div className="error-banner export-error">{exportError}</div>}

      <section className="panel report-filter">
        <div>
          <CalendarRange size={18} />
          <b>Periode laporan</b>
        </div>
        <div className="report-controls">
          <select value={mode} onChange={(e) => setMode(e.target.value)}>
            <option value="all">Semua periode</option>
            <option value="month">Bulan ini</option>
            <option value="week">7 hari terakhir</option>
            <option value="range">Rentang tanggal</option>
          </select>
          {mode === 'range' && (
            <>
              <label>
                Dari
                <input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
              </label>
              <label>
                Sampai
                <input
                  type="date"
                  min={start}
                  value={end}
                  onChange={(e) => setEnd(e.target.value)}
                />
              </label>
            </>
          )}
        </div>
      </section>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-top">
            <span>Total uang masuk</span>
            <div className="stat-icon green">
              <TrendingUp size={19} />
            </div>
          </div>
          <strong className="stat-value">{rupiah(income)}</strong>
          <div className="stat-note">
            {rows.filter((t) => t.type === 'income').length} transaksi
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span>Total uang keluar</span>
            <div className="stat-icon red">
              <TrendingDown size={19} />
            </div>
          </div>
          <strong className="stat-value">{rupiah(expense)}</strong>
          <div className="stat-note">
            {rows.filter((t) => t.type === 'expense').length} transaksi
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-top">
            <span>Selisih periode</span>
            <div className="stat-icon orange">
              <CalendarRange size={19} />
            </div>
          </div>
          <strong className="stat-value">{rupiah(income - expense)}</strong>
          <div className="stat-note">Pemasukan dikurangi pengeluaran</div>
        </div>
      </div>

      <section className="panel report-panel">
        <div className="panel-heading">
          <div>
            <h3>Ringkasan periode</h3>
            <p>{periodLabel}</p>
          </div>
        </div>
        <div className="report-line">
          <span>Uang masuk</span>
          <b className="amount-in">+ {rupiah(income)}</b>
        </div>
        <div className="report-line">
          <span>Uang keluar</span>
          <b className="amount-out">− {rupiah(expense)}</b>
        </div>
        <div className="report-line total">
          <span>Saldo bersih periode</span>
          <b>{rupiah(income - expense)}</b>
        </div>
        <div className="report-line">
          <span>
            Sisa piutang saat ini <small>(di luar arus kas)</small>
          </span>
          <b className="amount-pending">{rupiah(outstanding)}</b>
        </div>
      </section>

      <div className="category-breakdown-grid">
        <section className="panel report-panel">
          <div className="panel-heading">
            <div>
              <h3>Pemasukan per kategori</h3>
              <p>Distribusi sumber pemasukan</p>
            </div>
          </div>
          {categoryBreakdown.income.length === 0 ? (
            <div className="empty-state">Belum ada pemasukan pada periode ini.</div>
          ) : (
            <div className="breakdown-list">
              {categoryBreakdown.income.map((item) => (
                <div className="breakdown-item" key={item.category}>
                  <div className="breakdown-top">
                    <span>{item.category}</span>
                    <b>
                      {rupiah(item.amount)} <small>({item.pct}%)</small>
                    </b>
                  </div>
                  <div className="progress-track">
                    <i className="bar-income" style={{ width: `${item.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="panel report-panel">
          <div className="panel-heading">
            <div>
              <h3>Pengeluaran per kategori</h3>
              <p>Distribusi biaya operasional</p>
            </div>
          </div>
          {categoryBreakdown.expense.length === 0 ? (
            <div className="empty-state">Belum ada pengeluaran pada periode ini.</div>
          ) : (
            <div className="breakdown-list">
              {categoryBreakdown.expense.map((item) => (
                <div className="breakdown-item" key={item.category}>
                  <div className="breakdown-top">
                    <span>{item.category}</span>
                    <b>
                      {rupiah(item.amount)} <small>({item.pct}%)</small>
                    </b>
                  </div>
                  <div className="progress-track">
                    <i className="bar-expense" style={{ width: `${item.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
