import { Users, ShieldCheck, UserRound, MailPlus, Info, UserPlus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { isSupabaseConfigured } from '../lib/supabase';

export default function Team({
  team = [],
  profile,
  onAddMember,
  onChangeRole,
  onRemoveMember,
}) {
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    role: 'staff',
  });
  const [busy, setBusy] = useState(false);

  async function handleAdd(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await onAddMember?.(form);
      setForm({ full_name: '', email: '', password: '', role: 'staff' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-content">
      <div className="page-intro">
        <div>
          <span className="eyebrow">PENGELOLA AKUN</span>
          <h2>Tim & akses pengguna</h2>
          <p>Kelola akses admin dan karyawan untuk CV Rizky Jaya Mandiri.</p>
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
            return (
              <div className="team-row" key={person.user_id}>
                <div className="team-avatar">
                  {(person.full_name || 'U').slice(0, 1).toUpperCase()}
                </div>
                <div className="team-person">
                  <b>
                    {person.full_name || 'Pengguna'} {isSelf ? '(Anda)' : ''}
                  </b>
                  <small>
                    {person.email || (isSelf ? 'Akun yang sedang digunakan' : 'Anggota perusahaan')}
                  </small>
                </div>
                <div className="team-row-actions">
                  <select
                    aria-label={`Peran untuk ${person.full_name || 'pengguna'}`}
                    className="role-select"
                    value={person.role}
                    onChange={(e) => onChangeRole?.(person.user_id, e.target.value)}
                  >
                    <option value="admin">Admin</option>
                    <option value="staff">Karyawan</option>
                  </select>
                  {!isSupabaseConfigured && !isSelf && (
                    <button
                      type="button"
                      className="icon-btn mini-btn danger"
                      title="Hapus anggota"
                      aria-label={`Hapus ${person.full_name}`}
                      onClick={() => onRemoveMember?.(person)}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          {!team.length && (
            <div className="empty-state">
              Belum ada data anggota. Pastikan profil pengguna sudah ditautkan ke perusahaan.
            </div>
          )}
        </div>
      </section>

      {!isSupabaseConfigured ? (
        <section className="panel team-guide">
          <div className="guide-title">
            <UserPlus />
            <div>
              <h3>Tambah akun anggota (Mode Lokal)</h3>
              <p>Akun baru langsung bisa dipakai untuk login di perangkat ini.</p>
            </div>
          </div>
          <form className="team-add-form" onSubmit={handleAdd}>
            <input
              required
              placeholder="Nama lengkap"
              value={form.full_name}
              onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))}
            />
            <input
              required
              type="email"
              placeholder="Email (misal: kasir@rjm.id)"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            />
            <input
              required
              type="password"
              minLength={6}
              placeholder="Password (min. 6 karakter)"
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
            />
            <select
              value={form.role}
              onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
            >
              <option value="staff">Karyawan</option>
              <option value="admin">Admin</option>
            </select>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              <UserPlus size={15} /> {busy ? 'Menambah...' : 'Tambah anggota'}
            </button>
          </form>
        </section>
      ) : (
        <section className="panel team-guide">
          <div className="guide-title">
            <MailPlus />
            <div>
              <h3>Tambah akun karyawan</h3>
              <p>Undang pengguna melalui Supabase Authentication agar akun tetap aman.</p>
            </div>
          </div>
          <ol>
            <li>Buka Supabase Dashboard → Authentication → Users.</li>
            <li>
              Pilih <b>Add user</b> atau <b>Invite user</b>, lalu masukkan email karyawan.
            </li>
            <li>Setelah akun dibuat, salin User UID dari daftar pengguna.</li>
            <li>Ambil UUID perusahaan dari tabel companies, lalu jalankan SQL berikut:</li>
          </ol>
          <pre>{`select id, name from public.companies;\n\nupdate public.profiles\nset company_id = 'COMPANY-UUID', role = 'staff'\nwhere user_id = 'USER-UUID-KARYAWAN';`}</pre>
          <div className="info-note">
            <Info size={16} /> Penautan akun dilakukan oleh pengelola tepercaya melalui SQL Editor.
            Jangan bagikan service_role key ke browser atau karyawan.
          </div>
        </section>
      )}
    </div>
  );
}
