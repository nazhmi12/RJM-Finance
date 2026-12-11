import { useEffect, useRef, useState } from 'react';
import { Menu, Bell, CalendarDays, LogOut, Wallet, CheckCircle2 } from 'lucide-react';
import { rupiah, dateLabel, today } from '../utils/format';
import ThemeToggle from './ThemeToggle';

export default function Topbar({
  title,
  subtitle,
  onMenu,
  profile,
  receivables = [],
  onOpenReceivables,
  onLogout,
}) {
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef(null);

  const date = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const activeReceivables = receivables.filter((r) => r.status !== 'paid');
  const currentDay = today();
  const dueList = activeReceivables.map((r) => ({
    ...r,
    remaining: Number(r.total_amount) - Number(r.paid_amount),
    overdue: Boolean(r.due_date && r.due_date <= currentDay),
  }));

  const initials = (profile?.full_name || 'RJ')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

  useEffect(() => {
    if (!notifOpen) return;
    function onDocClick(e) {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [notifOpen]);

  return (
    <header className="topbar">
      <button className="icon-btn mobile-menu" aria-label="Buka menu" onClick={onMenu}>
        <Menu size={21} />
      </button>
      <div className="topbar-title">
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      <div className="topbar-right">
        <div className="date-chip">
          <CalendarDays size={16} />
          {date}
        </div>

        <ThemeToggle />

        <div className="notif-wrap" ref={notifRef}>
          <button
            type="button"
            className="icon-btn notification"
            aria-label="Notifikasi tagihan"
            aria-expanded={notifOpen}
            onClick={() => setNotifOpen((v) => !v)}
          >
            <Bell size={19} />
            {dueList.length > 0 && <i />}
          </button>

          {notifOpen && (
            <div className="notif-popover">
              <div className="notif-head">
                <strong>Pengingat Piutang</strong>
                <span>{dueList.length} aktif</span>
              </div>
              {dueList.length === 0 ? (
                <div className="notif-empty">
                  <CheckCircle2 size={18} />
                  <span>Semua piutang sudah lunas.</span>
                </div>
              ) : (
                <div className="notif-list">
                  {dueList.slice(0, 5).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="notif-item"
                      onClick={() => {
                        setNotifOpen(false);
                        onOpenReceivables?.();
                      }}
                    >
                      <div className={`notif-dot ${item.overdue ? 'overdue' : ''}`}>
                        <Wallet size={14} />
                      </div>
                      <div className="notif-copy">
                        <b>{item.customer_name}</b>
                        <small>
                          Sisa {rupiah(item.remaining)} · Jatuh tempo {dateLabel(item.due_date)}
                        </small>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="user-pill">
          <div className="avatar">{initials || 'RJ'}</div>
          <div className="user-meta">
            <b>{profile?.full_name || 'Pengguna'}</b>
            <small>
              {profile?.is_superadmin ? 'Superadmin' : profile?.role === 'admin' ? 'Admin' : 'Karyawan'}
            </small>
          </div>
          <button
            type="button"
            className="icon-btn logout-btn"
            title="Keluar"
            aria-label="Keluar dari akun"
            onClick={onLogout}
          >
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </header>
  );
}
