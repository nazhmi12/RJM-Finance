import { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { loginUser } from '../lib/data';
import ThemeToggle from './ThemeToggle';

const MAX_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 30;

export default function AuthScreen({ onSuccess }) {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockUntil, setLockUntil] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (!lockUntil) return;
    const tick = () => {
      const remaining = Math.ceil((lockUntil - Date.now()) / 1000);
      if (remaining <= 0) {
        setLockUntil(0);
        setSecondsLeft(0);
        setFailedAttempts(0);
      } else {
        setSecondsLeft(remaining);
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [lockUntil]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (lockUntil && Date.now() < lockUntil) {
      setError(`Terlalu banyak percobaan gagal. Coba lagi dalam ${secondsLeft} detik.`);
      return;
    }

    setError('');
    setBusy(true);
    try {
      const result = await loginUser(identifier, password);
      setFailedAttempts(0);
      onSuccess(result.user);
    } catch (err) {
      const nextAttempts = failedAttempts + 1;
      setFailedAttempts(nextAttempts);
      if (nextAttempts >= MAX_ATTEMPTS) {
        setLockUntil(Date.now() + LOCKOUT_SECONDS * 1000);
        setError(
          `Terlalu banyak percobaan login gagal. Tunggu ${LOCKOUT_SECONDS} detik sebelum mencoba lagi.`
        );
        return;
      }
      setError(err.message || 'Gagal memproses autentikasi.');
    } finally {
      setBusy(false);
    }
  }

  const isLocked = lockUntil > Date.now();

  return (
    <div className="auth-screen auth-split">
      <aside className="auth-panel">
        <div className="auth-panel-brand">
          <img
            className="auth-panel-logo"
            src="/brand/rjm-logo.png"
            alt="Logo CV Rizky Jaya Mandiri"
            width="64"
            height="64"
          />
          <div>
            <strong>
              RJM <span>Finance</span>
            </strong>
            <small>CV Rizky Jaya Mandiri</small>
          </div>
        </div>

        <div className="auth-media" aria-hidden="true">
          <video
            className="auth-video"
            src="/media/login-ayam.mp4"
            poster="/media/login-ayam.jpg"
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
          />
        </div>

        <div className="auth-panel-copy">
          <h2>
            Keuangan usaha ayam potong, <em>rapi setiap hari.</em>
          </h2>
          <p>Catat pemasukan, pengeluaran, piutang, dan invoice dalam satu dashboard.</p>
        </div>
      </aside>

      <main className="auth-form-side">
      <ThemeToggle className="auth-theme-toggle" />
      <div className="auth-card">
        <span className="eyebrow">SELAMAT DATANG</span>
        <h1>Masuk ke RJM Finance</h1>
        <p>Masuk menggunakan username Admin utama atau email akun karyawan.</p>

        {error && <div className="error-banner auth-alert">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="field-group">
            <label htmlFor="auth-identifier">Username atau Email</label>
            <input
              id="auth-identifier"
              name="identifier"
              type="text"
              autoComplete="username"
              required
              placeholder="superadmin atau karyawan@rjm.id"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
            />
          </div>

          <div className="field-group">
            <label htmlFor="auth-password">Password</label>
            <div className="password-wrap">
              <input
                id="auth-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                placeholder="Masukkan password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                className="password-toggle"
                aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                onClick={() => setShowPassword((value) => !value)}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary auth-submit"
            disabled={busy || isLocked}
          >
            {isLocked
              ? `Tunggu ${secondsLeft} detik...`
              : busy
                ? 'Memproses...'
                : 'Masuk ke dashboard'}
          </button>
        </form>

        <div className="auth-security-note">
          <Lock size={13} />
          <span>Akun dikelola Admin dan akses data terbatas untuk RJM</span>
        </div>
      </div>
      </main>
    </div>
  );
}
