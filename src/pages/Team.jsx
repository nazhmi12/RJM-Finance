import { Users, ShieldCheck, UserRound, UserPlus, Trash2, KeyRound } from 'lucide-react';
import { useState } from 'react';
import { isSupabaseConfigured } from '../lib/supabase';

export default function Team({
  team = [],
  profile,
  onAddMember,
  onUpdatePassword,
  onRemoveMember,
  onChangeRole,
}) {
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
  });
  const [busy, setBusy] = useState(false);
  const [passwordUserId, setPasswordUserId] = useState('');
  const [memberPassword, setMemberPassword] = useState('');
  const [memberActionBusy, setMemberActionBusy] = useState(false);

  async function handleAdd(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await onAddMember?.(form);
      setForm({ full_name: '', email: '', password: '' });
    } finally {
      setBusy(false);
    }
  }

  async function handlePasswordReset(e, person) {
    e.preventDefault();
    setMemberActionBusy(true);
    try {
      const updated = await onUpdatePassword?.(person, memberPassword);
      if (updated !== false) {
        setPasswordUserId('');
        setMemberPassword('');
      }
    } finally {
      setMemberActionBusy(false);
    }
  }

  return (
    <div className="page-content">
      <div className="page-intro">
        <div>
          <span className="eyebrow">PENGELOLA AKUN</span>
          <h2>Tim & akses pengguna</h2>
          <p>
            Superadmin terlindungi dari perubahan oleh Admin biasa. Admin dapat mengelola akun lain,
            tetapi hanya Superadmin yang dapat mengelola akun Superadmin.
          </p>
        </div>
      </div>

      <div className="team-summary">
        <div className="team-summary-icon">
          <Users />
        </div>
        <div>
          <small>Total pengguna terdaftar</small>
          <strong>{team.length} akun</strong>
        </div>
        <span className="role-chip admin">
          <ShieldCheck size={13} /> Admin ({team.filter((t) => t.role === 'admin').length})
        </span>
        <span className="role-chip staff">
          <UserRound size={13} /> Karyawan ({team.filter((t) => t.role !== 'admin').length})
        </span>
      </div>

      <section className="panel table-panel">
        <div className="table-toolbar">
          <div>
            <h3>Daftar pengguna</h3>
            <p>Anggota yang dapat login dan mengelola pencatatan perusahaan</p>
          </div>
        </div>
        <div className="team-list">
          {team.map((person) => {
            const isSelf = person.user_id === profile?.user_id;
            const isStaff = person.role !== 'admin';
            const isProtectedSuperadmin = person.is_superadmin && !profile?.is_superadmin;
            return (
              <div className="team-member-item" key={person.user_id}>
                <div className="team-row">
                  <div className="team-avatar">
                    {(person.full_name || 'U').slice(0, 1).toUpperCase()}
                  </div>
                  <div className="team-person">
                    <b>
                      {person.full_name || 'Pengguna'} {isSelf ? '(Anda)' : ''}
                    </b>
                    <small>
                      {person.role === 'admin' && person.username
                        ? `@${person.username}`
                        : person.email || (isSelf ? 'Akun yang sedang digunakan' : 'Anggota perusahaan')}
                    </small>
                  </div>
                  <div className="team-row-actions">
                    <span className={`role-chip ${person.role === 'admin' ? 'admin' : 'staff'}`}>
                      {person.is_superadmin ? 'Superadmin' : person.role === 'admin' ? 'Admin' : 'Karyawan'}
                    </span>
                    {isProtectedSuperadmin && (
                      <span className="team-protected-note">Dilindungi</span>
                    )}
                    {!isSelf && !isProtectedSuperadmin && (
                      <>
                        <button
                          type="button"
                          className="team-action-btn"
                          title="Ubah password"
                          aria-label={`Ubah password ${person.full_name}`}
                          onClick={() => {
                            setPasswordUserId((current) => current === person.user_id ? '' : person.user_id);
                            setMemberPassword('');
                          }}
                        >
                          <KeyRound size={14} />
                          <span>Password</span>
                        </button>
                        <button
                          type="button"
                          className="team-action-btn"
                          title={isStaff ? 'Jadikan Admin' : 'Jadikan Karyawan'}
                          aria-label={`${isStaff ? 'Jadikan' : 'Turunkan'} ${person.full_name} ${isStaff ? 'Admin' : 'Karyawan'}`}
                          onClick={() => onChangeRole?.(person, isStaff ? 'admin' : 'staff')}
                        >
                          <ShieldCheck size={14} />
                          <span>{isStaff ? 'Jadikan Admin' : 'Jadikan Karyawan'}</span>
                        </button>
                        <button
                          type="button"
                          className="team-action-btn danger"
                          title="Hapus anggota"
                          aria-label={`Hapus ${person.full_name}`}
                          onClick={() => onRemoveMember?.(person)}
                        >
                          <Trash2 size={14} />
                          <span>Hapus</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
                {passwordUserId === person.user_id && (
                  <form className="team-password-form" onSubmit={(e) => handlePasswordReset(e, person)}>
                    <input
                      required
                      type="password"
                      minLength={8}
                      autoComplete="new-password"
                      placeholder="Password baru (min. 8 karakter)"
                      value={memberPassword}
                      onChange={(e) => setMemberPassword(e.target.value)}
                    />
                    <button type="submit" className="btn btn-primary" disabled={memberActionBusy}>
                      {memberActionBusy ? 'Menyimpan...' : 'Simpan password'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={memberActionBusy}
                      onClick={() => {
                        setPasswordUserId('');
                        setMemberPassword('');
                      }}
                    >
                      Batal
                    </button>
                  </form>
                )}
              </div>
            );
          })}
          {!team.length && (
            <div className="empty-state">
              Belum ada anggota di workspace ini. Buat akun Karyawan untuk mulai mengelola aksesnya.
            </div>
          )}
          {team.length > 0 && !team.some((person) => person.role !== 'admin') && (
            <div className="empty-state">
              Belum ada akun Karyawan. Tambahkan akun di bawah untuk menampilkan opsi password,
              ubah role, dan hapus.
            </div>
          )}
        </div>
      </section>

      <section className="panel team-guide">
        <div className="guide-title">
          <UserPlus />
          <div>
            <h3>Tambah akun Karyawan</h3>
            <p>
              {isSupabaseConfigured
                ? 'Akun langsung aktif dan tertaut ke data RJM.'
                : 'Akun baru hanya tersedia di browser/perangkat ini.'}
            </p>
          </div>
        </div>
        <form className="team-add-form" onSubmit={handleAdd}>
          <input
            required
            placeholder="Nama lengkap"
            value={form.full_name}
            onChange={(e) => setForm((current) => ({ ...current, full_name: e.target.value }))}
          />
          <input
            required
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={(e) => setForm((current) => ({ ...current, email: e.target.value }))}
          />
          <input
            required
            type="password"
            minLength={8}
            placeholder="Password (min. 8 karakter)"
            value={form.password}
            onChange={(e) => setForm((current) => ({ ...current, password: e.target.value }))}
          />
          <button type="submit" className="btn btn-primary" disabled={busy}>
            <UserPlus size={15} /> {busy ? 'Menambah...' : 'Tambah Karyawan'}
          </button>
        </form>
      </section>
    </div>
  );
}
