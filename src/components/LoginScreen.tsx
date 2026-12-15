import { useState } from 'react';
import {
  BookOpenCheck,
  Eye,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export function LoginScreen() {
  const { signInWithGoogle, signingIn, authError } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="max-w-4xl w-full bg-white border border-slate-200 rounded-xl grid grid-cols-1 lg:grid-cols-12 overflow-hidden shadow-sm">
        <div className="lg:col-span-7 p-8 lg:p-10 flex flex-col justify-between space-y-8 border-b lg:border-b-0 lg:border-r border-slate-200">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-teal-700">
              <BookOpenCheck className="w-4 h-4" />
              <span>SMP IT - SMA IT Ummul Quro Tasikmalaya</span>
            </div>
            <h1 className="text-2xl lg:text-3xl font-bold text-slate-900 leading-tight text-balance">
              Portal Data PSB, Santri Aktif &amp; Alumni
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Pusat pengelolaan data penerimaan santri baru (internal kelas 9 SMP IT ke SMA IT &amp; eksternal SMP/SMA), pemantauan kuota, kelengkapan berkas, serta basis data santri aktif dan alumni.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <ShieldCheck className="w-3.5 h-3.5 text-teal-700" />
                <span>Mode Admin (Email Terdaftar)</span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Akun Admin Default dan Email Admin terdata langsung masuk dengan akses penuh mengelola data, keuangan awal tahun, target kuota, dan PIN laporan.
              </p>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <Users className="w-3.5 h-3.5 text-teal-700" />
                <span>Mode Hanya Baca (PIN Laporan)</span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Pengguna non-admin wajib login akun Google lalu memasukkan PIN Akses Laporan (4–6 digit) untuk memantau ringkasan &amp; laporan tanpa akses ubah data atau nominal uang.
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 p-8 lg:p-10 bg-slate-50/70 flex flex-col justify-center space-y-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-teal-800">
              <Lock className="w-3.5 h-3.5" />
              <span>Wajib Login Akun Google</span>
            </div>
            <h2 className="text-lg font-semibold text-slate-900">
              Masuk ke Dashboard
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Semua pengguna wajib masuk dengan akun Google terlebih dahulu sebelum membuka data atau laporan.
            </p>
          </div>

          {authError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {authError}
            </div>
          )}

          <button
            type="button"
            onClick={signInWithGoogle}
            disabled={signingIn}
            className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 bg-teal-700 text-white text-sm font-semibold rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>
              {signingIn ? 'Menghubungkan Akun...' : 'Masuk dengan Google'}
            </span>
          </button>

          <p className="text-xs text-slate-500 leading-relaxed">
            Akses otomatis disesuaikan dengan status email Google Anda sebagai Admin atau Viewer (melalui verifikasi PIN Akses Laporan).
          </p>
        </div>
      </div>
    </div>
  );
}

export function ReportPinGateScreen() {
  const { user, verifyReportPin, logout } = useAuth();
  const [pin, setPin] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const clean = pin.trim();
    if (!/^[A-Za-z0-9]{4,6}$/.test(clean)) {
      setError(
        'PIN Akses Laporan harus berupa 4 sampai 6 karakter (angka atau huruf tanpa spasi).'
      );
      return;
    }
    setSubmitting(true);
    try {
      await verifyReportPin(clean);
      setPin('');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'PIN Akses Laporan salah. Akses ditolak.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6 shadow-sm">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center shrink-0">
            <KeyRound className="w-5 h-5" />
          </div>
          <div className="space-y-1 min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md">
              <Eye className="w-3 h-3" />
              <span>Verifikasi Mode Hanya Baca</span>
            </div>
            <h1 className="text-lg font-bold text-slate-900">
              Masukkan PIN Akses Laporan
            </h1>
            <p className="text-xs text-slate-600 leading-relaxed">
              Email Anda belum terdaftar sebagai Admin. Masukkan kode PIN Akses Laporan (4–6 digit) dari Admin untuk melihat laporan dan profil santri dalam mode hanya baca.
            </p>
          </div>
        </div>

        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] text-slate-500">Akun Google Aktif</div>
            <div className="text-xs font-semibold text-slate-900 truncate">
              {user?.displayName || 'Pengguna Google'}
            </div>
            <div className="text-[11px] font-mono text-slate-600 truncate">
              {user?.email || '-'}
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Ganti Akun</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="report-pin-input"
              className="block text-xs font-semibold text-slate-800"
            >
              PIN Akses Laporan (4–6 Digit)
            </label>
            <input
              id="report-pin-input"
              name="reportPin"
              type="password"
              autoComplete="one-time-code"
              spellCheck={false}
              maxLength={6}
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Contoh: ••••"
              autoFocus
              className="w-full px-4 py-3 text-center text-lg tracking-[0.45em] font-mono font-bold text-slate-900 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:border-teal-700 focus:bg-white"
            />
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || pin.trim().length < 4}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-teal-700 text-white text-sm font-semibold rounded-xl hover:bg-teal-800 disabled:opacity-60 transition-colors cursor-pointer"
          >
            <Lock className="w-4 h-4" />
            <span>
              {submitting ? 'Memverifikasi PIN...' : 'Buka Laporan (Hanya Baca)'}
            </span>
          </button>
        </form>

        <p className="text-[11px] text-slate-500 text-center leading-relaxed">
          Hubungi Admin PSB apabila Anda memerlukan PIN terbaru atau membutuhkan hak akses Admin penuh.
        </p>
      </div>
    </div>
  );
}
