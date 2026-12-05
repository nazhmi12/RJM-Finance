import { ClipboardList, RefreshCw } from 'lucide-react';

const actionLabels = {
  insert: 'DIBUAT',
  update: 'DIUBAH',
  delete: 'DIHAPUS',
};

function timeLabel(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Waktu tidak diketahui';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export default function ActivityLogs({ logs = [], loading = false, onRefresh }) {
  return (
    <div className="page-content">
      <div className="page-intro">
        <div>
          <span className="eyebrow">AUDIT PERUSAHAAN</span>
          <h2>Log aktivitas</h2>
          <p>Riwayat perubahan transaksi, piutang, invoice, dan akses anggota.</p>
        </div>
        <button
          type="button"
          className="btn btn-light"
          onClick={onRefresh}
          disabled={loading}
        >
          <RefreshCw size={15} className={loading ? 'spin' : ''} />
          {loading ? 'Memuat...' : 'Muat ulang'}
        </button>
      </div>

      <section className="panel activity-log-panel">
        <div className="table-toolbar">
          <div>
            <h3>Aktivitas terbaru</h3>
            <p>Maksimal 200 aktivitas terakhir, diurutkan dari yang terbaru.</p>
          </div>
          <span className="activity-log-count">{logs.length} aktivitas</span>
        </div>

        {loading && !logs.length ? (
          <div className="activity-log-empty">
            <RefreshCw size={18} className="spin" /> Memuat log aktivitas...
          </div>
        ) : logs.length ? (
          <div className="activity-log-list">
            {logs.map((log) => (
              <article className="activity-log-row" key={log.id}>
                <div className="activity-log-icon">
                  <ClipboardList size={16} />
                </div>
                <div className="activity-log-content">
                  <div className="activity-log-heading">
                    <strong>{log.actor_name || 'Pengguna'}</strong>
                    <span className={`activity-action ${log.action || 'update'}`}>
                      {actionLabels[log.action] || 'AKTIVITAS'}
                    </span>
                    <span className="activity-log-entity">{log.entity_type}</span>
                  </div>
                  <p>{log.description}</p>
                  <time dateTime={log.created_at}>{timeLabel(log.created_at)}</time>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="activity-log-empty">
            Belum ada aktivitas yang tercatat.
          </div>
        )}
      </section>
    </div>
  );
}
