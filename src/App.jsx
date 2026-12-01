import { useCallback, useEffect, useState } from 'react';
import { LogOut, RefreshCw, RotateCcw } from 'lucide-react';
import AuthScreen from './components/AuthScreen';
import ConfirmDialog from './components/ConfirmDialog';
import Sidebar from './components/Sidebar';
import Topbar from './components/Topbar';
import TransactionModal from './components/TransactionModal';
import ReceivableModal from './components/ReceivableModal';
import PaymentModal from './components/PaymentModal';
import Dashboard from './pages/Dashboard';
import Transactions from './pages/Transactions';
import Receivables from './pages/Receivables';
import Reports from './pages/Reports';
import Team from './pages/Team';
import {
  addTeamMember,
  deleteReceivable,
  deleteTransaction,
  getData,
  getLocalSessionUser,
  getMyProfile,
  getTeam,
  logoutUser,
  payReceivable,
  removeTeamMember,
  resetDemoData,
  saveReceivable,
  saveTransaction,
  updateMemberRole,
  updateReceivable,
  updateTransaction,
} from './lib/data';
import { isSupabaseConfigured, supabase } from './lib/supabase';

const pageMeta = {
  dashboard: ['Dashboard', 'Selamat datang kembali di RJM Finance'],
  income: ['Uang Masuk', 'Pantau pemasukan yang sudah diterima'],
  expense: ['Uang Keluar', 'Kelola pengeluaran operasional bisnis'],
  receivables: ['Piutang', 'Pantau tagihan pelanggan'],
  reports: ['Laporan', 'Lihat ringkasan performa keuangan bisnis'],
  team: ['Tim & Akses', 'Kelola pengguna perusahaan'],
};

export default function App() {
  const [page, setPage] = useState('dashboard');
  const [menuOpen, setMenuOpen] = useState(false);
  const [data, setData] = useState({
    transactions: [],
    receivables: [],
    payments: [],
    demo: !isSupabaseConfigured,
  });
  const [loading, setLoading] = useState(true);
  const [authReady, setAuthReady] = useState(false);
  const [modal, setModal] = useState(null);
  const [confirmState, setConfirmState] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [team, setTeam] = useState([]);

  const refresh = useCallback(async () => {
    try {
      setError('');
      const [nextData, p] = await Promise.all([getData(), getMyProfile()]);
      setData(nextData);
      setProfile(p);
      if (p?.role === 'admin') {
        setTeam(await getTeam());
      } else {
        setTeam([]);
      }
    } catch (e) {
      setError(e.message || 'Gagal memuat data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isSupabaseConfigured) {
      supabase.auth.getSession().then(({ data: sessionData }) => {
        setUser(sessionData.session?.user || null);
        setAuthReady(true);
      });
      const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
        setUser(session?.user || null);
        setAuthReady(true);
      });
      return () => listener.subscription.unsubscribe();
    }

    const localUser = getLocalSessionUser();
    setUser(localUser);
    setProfile(localUser);
    setAuthReady(true);
  }, []);

  useEffect(() => {
    if (user) {
      setLoading(true);
      refresh();
    } else if (authReady) {
      setLoading(false);
    }
  }, [user, authReady, refresh]);

  function flashNotice(msg) {
    setNotice(msg);
    setTimeout(() => {
      setNotice((curr) => (curr === msg ? '' : curr));
    }, 3500);
  }

  async function handleSaveTransaction(payload, editId) {
    try {
      setError('');
      if (editId) {
        await updateTransaction(editId, payload);
        flashNotice('Transaksi berhasil diperbarui.');
      } else {
        await saveTransaction(payload);
        flashNotice('Transaksi berhasil disimpan.');
      }
      await refresh();
    } catch (e) {
      setError(e.message || 'Gagal menyimpan transaksi.');
    }
  }

  async function handleSaveReceivable(payload, editId) {
    try {
      setError('');
      if (editId) {
        await updateReceivable(editId, payload);
        flashNotice('Data piutang diperbarui.');
      } else {
        await saveReceivable(payload);
        flashNotice('Piutang baru ditambahkan.');
      }
      await refresh();
    } catch (e) {
      setError(e.message || 'Gagal menyimpan piutang.');
    }
  }

  async function handlePayment(item, amount, date, method) {
    try {
      setError('');
      await payReceivable(item, amount, date, method);
      flashNotice('Pembayaran piutang dicatat & otomatis masuk ke uang masuk.');
      await refresh();
    } catch (e) {
      setError(e.message || 'Gagal mencatat pembayaran.');
    }
  }

  async function handleAddMember(form) {
    try {
      setError('');
      await addTeamMember(form);
      flashNotice(`Akun ${form.full_name} berhasil ditambahkan.`);
      await refresh();
    } catch (e) {
      setError(e.message || 'Gagal menambahkan anggota.');
    }
  }

  async function handleRoleChange(userId, role) {
    try {
      setError('');
      await updateMemberRole(userId, role);
      flashNotice('Peran anggota diperbarui.');
      await refresh();
    } catch (e) {
      setError(e.message || 'Gagal mengubah peran.');
    }
  }

  async function handleLogout() {
    await logoutUser();
    setUser(null);
    setProfile(null);
    setTeam([]);
    setPage('dashboard');
    setError('');
    setNotice('');
  }

  function askDeleteTransaction(tx) {
    setConfirmState({
      title: 'Hapus transaksi ini?',
      message: `Transaksi "${tx.description}" akan dihapus permanen.`,
      confirmLabel: 'Hapus transaksi',
      danger: true,
      action: async () => {
        await deleteTransaction(tx.id);
        flashNotice('Transaksi dihapus.');
        await refresh();
      },
    });
  }

  function askDeleteReceivable(item) {
    setConfirmState({
      title: 'Hapus piutang ini?',
      message: `Tagihan untuk "${item.customer_name}" akan dihapus.`,
      confirmLabel: 'Hapus piutang',
      danger: true,
      action: async () => {
        await deleteReceivable(item.id);
        flashNotice('Piutang dihapus.');
        await refresh();
      },
    });
  }

  function askRemoveMember(person) {
    setConfirmState({
      title: 'Hapus anggota tim?',
      message: `Akun "${person.full_name}" tidak akan bisa login lagi.`,
      confirmLabel: 'Hapus akun',
      danger: true,
      action: async () => {
        await removeTeamMember(person.user_id);
        flashNotice('Anggota tim dihapus.');
        await refresh();
      },
    });
  }

  function askResetDemo() {
    setConfirmState({
      title: 'Reset data demo?',
      message: 'Semua transaksi dan piutang lokal akan dikembalikan ke data contoh awal.',
      confirmLabel: 'Reset data',
      danger: false,
      action: async () => {
        resetDemoData();
        flashNotice('Data contoh lokal telah di-reset.');
        await refresh();
      },
    });
  }

  async function runConfirmedAction() {
    if (!confirmState?.action) return;
    setConfirmBusy(true);
    try {
      setError('');
      await confirmState.action();
      setConfirmState(null);
    } catch (e) {
      setError(e.message || 'Gagal menjalankan tindakan.');
      setConfirmState(null);
    } finally {
      setConfirmBusy(false);
    }
  }

  if (!authReady) {
    return (
      <div className="loading-state">
        <RefreshCw className="spin" /> Memeriksa sesi login...
      </div>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        onSuccess={(loggedInUser) => {
          setUser(loggedInUser);
          setProfile(loggedInUser);
        }}
      />
    );
  }

  const isAdmin = profile?.role === 'admin';
  const safePage = page === 'team' && !isAdmin ? 'dashboard' : page;
  const [title, subtitle] = pageMeta[safePage];

  return (
    <div className="app-shell">
      <Sidebar
        page={safePage}
        setPage={setPage}
        open={menuOpen}
        setOpen={setMenuOpen}
        isAdmin={isAdmin}
        profile={profile}
        onLogout={handleLogout}
      />

      <main className="main-area">
        <Topbar
          title={title}
          subtitle={subtitle}
          onMenu={() => setMenuOpen(true)}
          profile={profile}
          receivables={data.receivables}
          onOpenReceivables={() => setPage('receivables')}
          onLogout={handleLogout}
        />

        {data.demo && (
          <div className="demo-banner">
            <span>Mode Lokal aktif — semua perubahan tersimpan otomatis di browser ini.</span>
            <div className="demo-banner-actions">
              <button type="button" className="banner-btn" onClick={askResetDemo}>
                <RotateCcw size={12} /> Reset data contoh
              </button>
              <a
                href="#setup"
                onClick={(e) => {
                  e.preventDefault();
                  flashNotice(
                    'Untuk sinkronisasi cloud multi-perangkat, isi file .env dengan URL & anon key Supabase lalu jalankan supabase/schema.sql.'
                  );
                }}
              >
                Info Supabase
              </a>
            </div>
          </div>
        )}

        {!data.demo && profile && !profile.company_id && (
          <div className="error-banner global-error">
            <span>
              Akun ini belum ditautkan ke perusahaan. Jalankan SQL penautan untuk User ID:{' '}
              <code>{profile.user_id}</code> di Supabase SQL Editor.
            </span>
          </div>
        )}

        {error && (
          <div className="error-banner global-error">
            <span>{error}</span>
            <button type="button" onClick={() => setError('')}>
              Tutup
            </button>
          </div>
        )}

        {notice && (
          <div className="success-banner global-error">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice('')}>
              Tutup
            </button>
          </div>
        )}

        {loading ? (
          <div className="loading-state">
            <RefreshCw className="spin" /> Memuat data keuangan...
          </div>
        ) : (
          <>
            {safePage === 'dashboard' && (
              <Dashboard
                transactions={data.transactions}
                receivables={data.receivables}
                onAddIncome={() => setModal({ kind: 'transaction', type: 'income' })}
                onAddExpense={() => setModal({ kind: 'transaction', type: 'expense' })}
                onAddReceivable={() => setModal({ kind: 'receivable' })}
                setPage={setPage}
              />
            )}
            {safePage === 'income' && (
              <Transactions
                type="income"
                transactions={data.transactions}
                onAdd={() => setModal({ kind: 'transaction', type: 'income' })}
                onEdit={(item) =>
                  setModal({ kind: 'transaction', type: 'income', initial: item })
                }
                onDelete={askDeleteTransaction}
                isAdmin={isAdmin}
              />
            )}
            {safePage === 'expense' && (
              <Transactions
                type="expense"
                transactions={data.transactions}
                onAdd={() => setModal({ kind: 'transaction', type: 'expense' })}
                onEdit={(item) =>
                  setModal({ kind: 'transaction', type: 'expense', initial: item })
                }
                onDelete={askDeleteTransaction}
                isAdmin={isAdmin}
              />
            )}
            {safePage === 'receivables' && (
              <Receivables
                items={data.receivables}
                payments={data.payments}
                onAdd={() => setModal({ kind: 'receivable' })}
                onPay={(item) => setModal({ kind: 'payment', item })}
                onEdit={(item) => setModal({ kind: 'receivable', initial: item })}
                onDelete={askDeleteReceivable}
                isAdmin={isAdmin}
              />
            )}
            {safePage === 'reports' && (
              <Reports transactions={data.transactions} receivables={data.receivables} />
            )}
            {safePage === 'team' && isAdmin && (
              <Team
                team={team}
                profile={profile}
                onAddMember={handleAddMember}
                onChangeRole={handleRoleChange}
                onRemoveMember={askRemoveMember}
              />
            )}
          </>
        )}

        <footer className="app-footer">
          <span>© 2026 CV Rizky Jaya Mandiri</span>
          <span>RJM Finance · Dibuat untuk pencatatan yang lebih tertata</span>
          <button type="button" onClick={handleLogout}>
            <LogOut size={13} /> Keluar
          </button>
        </footer>
      </main>

      {modal?.kind === 'transaction' && (
        <TransactionModal
          type={modal.type}
          initial={modal.initial || null}
          onClose={() => setModal(null)}
          onSave={handleSaveTransaction}
        />
      )}

      {modal?.kind === 'receivable' && (
        <ReceivableModal
          initial={modal.initial || null}
          onClose={() => setModal(null)}
          onSave={handleSaveReceivable}
        />
      )}

      {modal?.kind === 'payment' && (
        <PaymentModal
          item={modal.item}
          onClose={() => setModal(null)}
          onSave={handlePayment}
        />
      )}

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title || ''}
        message={confirmState?.message || ''}
        confirmLabel={confirmState?.confirmLabel || 'Konfirmasi'}
        danger={confirmState?.danger ?? true}
        busy={confirmBusy}
        onConfirm={runConfirmedAction}
        onCancel={() => !confirmBusy && setConfirmState(null)}
      />
    </div>
  );
}
