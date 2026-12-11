import { BookOpenCheck, LogIn, ShieldCheck, Users } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export function LoginScreen() {
  const { signInWithGoogle, signingIn, authError } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="max-w-4xl w-full bg-white border border-slate-200 rounded-xl grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        <div className="lg:col-span-7 p-8 lg:p-10 flex flex-col justify-between space-y-8 border-b lg:border-b-0 lg:border-r border-slate-200">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-teal-700">
              <BookOpenCheck className="w-4 h-4" />
              <span>Sistem Informasi Panitia Penerimaan Santri Baru</span>
            </div>
            <h1 className="text-2xl lg:text-3xl font-bold text-slate-900 leading-tight text-balance">
              Dashboard PSB Pesantren SMP IT & SMA IT
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Pusat pengelolaan pendaftaran santri jalur internal kelas 9 SMP IT ke SMA IT, pendaftar eksternal SMP IT & SMA IT, pemantauan status beserta alasan ragu atau mengundurkan diri, serta pencatatan kontak leads wali santri.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <Users className="w-3.5 h-3.5 text-teal-700" />
                <span>Internal & Eksternal</span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Pemisahan alur santri kelas 9 putra/putri internal dan pendaftar umum SMP/SMA lengkap dengan domisili, asal sekolah, promo, dan sumber info.
              </p>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <ShieldCheck className="w-3.5 h-3.5 text-teal-700" />
                <span>Tahap Status & Leads CRM</span>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                Pelacakan status mendaftar, ragu + alasan, tes seleksi, mengundurkan diri + alasan, dan 3 kategori kontak leads wali santri.
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 p-8 lg:p-10 bg-slate-50/70 flex flex-col justify-center space-y-6">
          <div className="space-y-2">
            <h2 className="text-lg font-semibold text-slate-900">
              Masuk Panel Panitia PSB
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Gunakan akun Google resmi panitia untuk mengakses dan mengelola data pendaftar serta kontak leads secara real-time.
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
            <span>{signingIn ? 'Menghubungkan Akun...' : 'Masuk dengan Google'}</span>
          </button>

          <p className="text-xs text-slate-500 leading-relaxed">
            Seluruh data pendaftar dan kontak wali tersimpan aman di Firestore dan terproteksi akses berbasis akun panitia.
          </p>
        </div>
      </div>
    </div>
  );
}
