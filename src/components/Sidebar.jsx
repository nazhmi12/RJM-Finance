import { LayoutDashboard, ArrowDownLeft, ArrowUpRight, FileText, Wallet, Receipt, X, Users, LogOut, ClipboardList, ChartCandlestick } from 'lucide-react';

const links = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'income', label: 'Uang Masuk', icon: ArrowDownLeft },
  { id: 'expense', label: 'Uang Keluar', icon: ArrowUpRight },
  { id: 'receivables', label: 'Piutang', icon: Wallet },
  { id: 'invoices', label: 'Invoicing', icon: Receipt },
  { id: 'reports', label: 'Laporan', icon: FileText },
  { id: 'bursa', label: 'Bursa Harga Ayam', icon: ChartCandlestick },
];

export default function Sidebar({ page, setPage, open, setOpen, isAdmin, profile, onLogout }) {
  const menuLinks = isAdmin
    ? [
        ...links,
        { id: 'team', label: 'Tim & Akses', icon: Users },
        { id: 'logs', label: 'Log Aktivitas', icon: ClipboardList },
      ]
    : links;
  return (
    <>
      {open && <div className="mobile-scrim" onClick={() => setOpen(false)} />}
      <aside className={`sidebar ${open ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <img className="brand-logo" src="/brand/rjm-logo.png" alt="Logo CV Rizky Jaya Mandiri" width="44" height="44" />
          <div>
            <strong>RJM<span> Finance</span></strong>
            <small>CV Rizky Jaya Mandiri</small>
          </div>
          <button className="icon-btn close-sidebar" aria-label="Tutup menu" onClick={() => setOpen(false)}>
            <X size={19} />
          </button>
        </div>
        <div className="nav-caption">MENU UTAMA</div>
        <nav>
          {menuLinks.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={`nav-link ${page === id ? 'active' : ''}`}
              onClick={() => { setPage(id); setOpen(false); }}
            >
              <Icon size={19} />
              <span>{label}</span>
              {page === id && <i />}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="chicken-card">
            <div className="chicken-emoji">🐓</div>
            <strong>Kelola bisnis lebih rapi</strong>
            <p>
              Masuk sebagai <b>{profile?.full_name || 'Pengguna'}</b> (
              {profile?.is_superadmin ? 'Superadmin' : isAdmin ? 'Admin' : 'Karyawan'}).
            </p>
            <button type="button" className="sidebar-logout" onClick={onLogout}>
              <LogOut size={13} /> Keluar akun
            </button>
          </div>
          <div className="sidebar-foot">
            <span className="online-dot" /> Sistem pencatatan RJM <span>v1.1</span>
          </div>
        </div>
      </aside>
    </>
  );
}
