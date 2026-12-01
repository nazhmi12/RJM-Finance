import { useState } from 'react';
import { Eye, EyeOff, ShieldCheck, UserRound } from 'lucide-react';
import { isSupabaseConfigured } from '../lib/supabase';
import { loginUser, registerUser } from '../lib/data';

export default function AuthScreen({ onSuccess }) {
  const [mode, setMode] = useState('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      if (mode === 'login') {
        const res = await loginUser(email, password);
        onSuccess(res.user);
      } else {
        const res = await registerUser({ fullName, email, password });
        if (res.needsConfirmation) {
          setNotice('Pendaftaran berhasil! Cek email kamu untuk konfirmasi akun sebelum login.');
          setMode('login');
        } else if (res.user) {
          onSuccess(res.user);
        }
      }
    } catch (err) {
      setError(err.message || 'Gagal memproses autentikasi.');
    } finally {
      setBusy(false);
    }
  }

  async function quickLogin(demoEmail, demoPassword) {
    setError('');
    setNotice('');
    setEmail(demoEmail);
    setPassword(demoPassword);
    setBusy(true);
    try {
      const res = await loginUser(demoEmail, demoPassword);
      onSuccess(res.user);
    } catch (err) {
      setError(err.message || 'Gagal masuk dengan akun demo.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-screen">
      <div className="auth-card">
        <div className="brand-mark auth-mark">🐓</div>
        <span className="eyebrow">CV RIZKY JAYA MANDIRI</span>
        <h1>{mode === 'login' ? 'Masuk ke RJM Finance' : 'Daftar Akun Baru'}</h1>
        <p>
          {isSupabaseConfigured
            ? 'Gunakan akun perusahaan Supabase untuk mengakses data keuangan.'
            : 'Masuk untuk mulai mencatat transaksi, piutang, dan laporan keuangan.'}
        </p>

        <div className="auth-tabs" role="tablist" aria-label="Mode autentikasi">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
            onClick={() => {
              setMode('login');
              setError('');
              setNotice('');
            }}
          >
            Masuk
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={`auth-tab ${mode === 'register' ? 'active' : ''}`}
            onClick={() => {
              setMode('register');
              setError('');
              setNotice('');
            }}
          >
            Daftar Akun
          </button>
        </div>

        {error && <div className="error-banner auth-alert">{error}</div>}
        {notice && <div className="success-banner auth-alert">{notice}</div>}

        <form onSubmit={handleSubmit}>
          {mode === 'register' && (
            <div className="field-group">
              <label htmlFor="auth-fullname">Nama Lengkap</label>
              <input
                id="auth-fullname"
                name="fullname"
                type="text"
                autoComplete="name"
                enterKeyHint="next"
                required
                placeholder="Contoh: Budi Santoso"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
          )}

          <div className="field-group">
            <label htmlFor="auth-email">Email</label>
            <input
              id="auth-email"
              name="email"
              type="email"
              autoComplete="username"
              spellCheck={false}
              enterKeyHint="next"
              required
              placeholder="nama@rjm.id"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label htmlFor="auth-password">Password</label>
            <div className="password-wrap">
              <input
                id="auth-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                enterKeyHint="done"
                minLength={mode === 'register' ? 6 : undefined}
                required
                placeholder={mode === 'register' ? 'Minimal 6 karakter' : 'Masukkan password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="password-toggle"
                aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                onClick={() => setShowPassword((v) => !v)}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button type="submit" className="btn btn-primary auth-submit" disabled={busy}>
            {busy
              ? 'Memproses...'
              : mode === 'login'
                ? 'Masuk ke dashboard'
                : 'Buat akun & masuk'}
          </button>
        </form>

        {!isSupabaseConfigured && mode === 'login' && (
          <div className="demo-accounts">
            <span className="eyebrow">AKUN DEMO CEPAT (MODE LOKAL)</span>
            <div className="demo-account-grid">
              <button
                type="button"
                className="demo-account-btn"
                disabled={busy}
                onClick={() => quickLogin('admin@rjm.id', 'admin123')}
              >
                <ShieldCheck size={16} />
                <div>
                  <b>Masuk sebagai Admin</b>
                  <small>admin@rjm.id · Akses penuh</small>
                </div>
              </button>
              <button
                type="button"
                className="demo-account-btn"
                disabled={busy}
                onClick={() => quickLogin('staff@rjm.id', 'staff123')}
              >
                <UserRound size={16} />
                <div>
                  <b>Masuk sebagai Karyawan</b>
                  <small>staff@rjm.id · Input & pantau</small>
                </div>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
