import {
  ArrowRight,
  AtSign,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  MapPin,
  Phone,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import type { User, UserRole } from '../types';
import { COMMERCIAL_TYPES } from '../utils/formatters';

interface AuthViewProps {
  onSuccess: (user: User) => void;
  initialMode?: 'login' | 'register';
  noticeMessage?: string | null;
  noticeTone?: 'info' | 'success';
}

const DEMO_ACCOUNTS = [
  {
    full_name: 'Deyi Suci Syahputri',
    username: 'deyi_investor',
    phone_number: '081234567890',
    roleValue: 'INVESTOR' as UserRole,
    role: 'Pemilik Tempat (Investor)',
    desc: 'Kelola tempat milik sendiri dan tinjau pengajuan sewa',
  },
  {
    full_name: 'Pelaku Usaha Demo',
    username: 'pelaku_usaha_demo',
    phone_number: '081234567891',
    roleValue: 'PELAKU_USAHA' as UserRole,
    role: 'Pelaku Usaha',
    desc: 'Jelajah tempat, evaluasi kelayakan, sewa & tagihan',
  },
  {
    full_name: 'Rendra Pratama',
    username: 'rendra_usaha',
    phone_number: '081345678901',
    roleValue: 'PELAKU_USAHA' as UserRole,
    role: 'Pelaku Usaha',
    desc: 'Profil UMKM, evaluasi lokasi & pengajuan sewa',
  },
  {
    full_name: 'Budi Analyst',
    username: 'budi_analyst',
    phone_number: '082198765432',
    roleValue: 'ANALYST' as UserRole,
    role: 'Analis',
    desc: 'Peninjauan sesi PENDING & penilaian skor',
  },
  {
    full_name: 'Administrator Sungailiat',
    username: 'admin_sungailiat',
    phone_number: '081122334455',
    roleValue: 'ADMIN' as UserRole,
    role: 'Admin',
    desc: 'Kelola data dan verifikasi pembayaran',
  },
  {
    full_name: 'Petugas Tata Kota Sungailiat',
    username: 'tata_kota_sungailiat',
    phone_number: '081122334456',
    roleValue: 'TATA_KOTA' as UserRole,
    role: 'Tata Kota',
    desc: 'Pantau zonasi, okupansi dan kepadatan tanpa akses pembayaran',
  },
];

export function AuthView({
  onSuccess,
  initialMode = 'login',
  noticeMessage = null,
  noticeTone = 'info',
}: AuthViewProps) {
  const { login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [loginRole, setLoginRole] = useState<UserRole>('PELAKU_USAHA');
  const [showPassword, setShowPassword] = useState(false);
  const [budget, setBudget] = useState('250000000');
  const [preferredSector, setPreferredSector] = useState('Kuliner');
  const [registrationRole, setRegistrationRole] = useState<'PELAKU_USAHA' | 'INVESTOR'>('PELAKU_USAHA');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const user = await login(username.trim(), phoneNumber.trim(), password, loginRole);
      onSuccess(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk ke sistem');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const user = await register({
        full_name: fullName.trim(),
        username: username.trim().toLowerCase(),
        phone_number: phoneNumber.trim(),
        password,
        role: registrationRole,
        ...(registrationRole === 'PELAKU_USAHA'
          ? {
              budget: Number(budget),
              preferred_sector: preferredSector,
            }
          : {}),
      });
      onSuccess(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mendaftarkan akun');
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (acc: (typeof DEMO_ACCOUNTS)[number]) => {
    setMode('login');
    setUsername(acc.username);
    setPhoneNumber(acc.phone_number);
    setPassword('bizmap2026');
    setLoginRole(acc.roleValue);
    setError(null);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-start">
        {/* Panel Kiri: Informasi Sistem & Akun Demo */}
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-xl border border-slate-200 bg-[#0A1F44] p-7 text-white">
            <div className="flex items-center gap-3 mb-4">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-500/20 text-sky-300">
                <MapPin className="h-5 w-5" />
              </span>
              <h1 className="text-2xl font-bold tracking-tight">Sungailiat BizMap</h1>
            </div>
            <p className="text-base leading-relaxed text-slate-200">
              Platform informasi geospasial Kota Sungailiat untuk memetakan zona komersial,
              menganalisis jarak lokasi potensial, dan menilai kelayakan lokasi usaha.
            </p>
            <div className="mt-6 rounded-lg border border-sky-400/30 bg-sky-950/50 p-4 text-sm text-sky-100">
              <div className="flex items-start gap-2.5">
                <Info className="h-4 w-4 text-sky-300 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  <strong className="font-semibold text-white">Autentikasi Terverifikasi:</strong>{' '}
                  Masuk wajib menggunakan kombinasi <strong>Username</strong>,{' '}
                  <strong>Nomor Telepon</strong>, dan <strong>Kata Sandi</strong> (hash scrypt).
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-base font-bold text-[#0A1F44] mb-1">Akun Pengujian Cepat</h2>
            <p className="text-sm text-slate-600 mb-4">
              Klik salah satu akun di bawah untuk mengisi username, nomor telepon, dan kata sandi
              demo (<span className="font-mono font-semibold text-slate-800">bizmap2026</span>).
            </p>
            <div className="space-y-3">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.phone_number}
                  type="button"
                  onClick={() => fillDemo(acc)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-left hover:border-sky-400 hover:bg-sky-50/50 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-base font-semibold text-slate-900">{acc.full_name}</span>
                    <span className="text-xs font-semibold text-sky-700">{acc.role}</span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-slate-600">
                    <span className="font-mono font-medium text-slate-800">@{acc.username}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{acc.phone_number}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{acc.desc}</p>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Panel Kanan: Formulir Masuk / Daftar */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 mb-6">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`flex-1 h-11 rounded-md text-base font-semibold transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-[#0A1F44] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Masuk Akun
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`flex-1 h-11 rounded-md text-base font-semibold transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'bg-white text-[#0A1F44] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Buat Akun Baru
            </button>
          </div>

          {noticeMessage && (
            <div
              className={`mb-5 rounded-lg border px-4 py-3 text-sm font-medium ${
                noticeTone === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-sky-200 bg-sky-50 text-sky-950'
              }`}
            >
              {noticeMessage}
            </div>
          )}

          {error && (
            <div className="mb-5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
              {error}
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-5">
              <div>
                <h2 className="text-xl font-bold text-[#0A1F44]">Masuk ke Sungailiat BizMap</h2>
                <p className="mt-1 text-base text-slate-600">
                  Masukkan username, nomor telepon, dan kata sandi akun Anda.
                </p>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Masuk sebagai
                </label>
                <select
                  value={loginRole}
                  onChange={(e) => setLoginRole(e.target.value as UserRole)}
                  className="h-12 w-full rounded-lg border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                >
                  <option value="PELAKU_USAHA">Pelaku Usaha</option>
                  <option value="INVESTOR">Pemilik Tempat (Investor)</option>
                  <option value="ANALYST">Analis</option>
                  <option value="ADMIN">Admin</option>
                  <option value="TATA_KOTA">Tata Kota</option>
                </select>
                <p className="mt-1 text-xs text-slate-500">
                  Pilih peran yang terdaftar pada akun Anda.
                </p>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  Username
                </label>
                <div className="relative">
                  <AtSign className="h-5 w-5 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Contoh: deyi_investor"
                    autoComplete="username"
                    className="h-12 w-full rounded-lg border border-slate-300 bg-white pl-11 pr-4 text-base font-mono text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  Nomor Telepon
                </label>
                <div className="relative">
                  <Phone className="h-5 w-5 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="tel"
                    required
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="Contoh: 081234567890"
                    autoComplete="tel"
                    className="h-12 w-full rounded-lg border border-slate-300 bg-white pl-11 pr-4 text-base font-mono tabular-nums text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-2">
                  Kata Sandi (Password)
                </label>
                <div className="relative">
                  <KeyRound className="h-5 w-5 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    autoComplete="current-password"
                    className="h-12 w-full rounded-lg border border-slate-300 bg-white pl-11 pr-12 text-base text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#0A1F44] px-6 text-base font-semibold text-white hover:bg-[#132f63] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <ShieldCheck className="h-5 w-5" />
                {loading ? 'Memverifikasi...' : 'Masuk Sekarang'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <h2 className="text-xl font-bold text-[#0A1F44]">Pendaftaran Akun</h2>
                <p className="mt-1 text-base text-slate-600">
                  Pilih jenis akun. Akun internal hanya dapat dibuat oleh Admin.
                </p>
              </div>

              <fieldset>
                <legend className="mb-2 block text-sm font-semibold text-slate-700">
                  Daftar sebagai
                </legend>
                <div className="grid grid-cols-2 gap-3">
                  {([
                    ['PELAKU_USAHA', 'Pelaku Usaha'],
                    ['INVESTOR', 'Pemilik Tempat (Investor)'],
                  ] as const).map(([role, label]) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => setRegistrationRole(role)}
                      aria-pressed={registrationRole === role}
                      className={`h-11 rounded-lg border px-3 text-base font-semibold transition-colors ${
                        registrationRole === role
                          ? 'border-[#0A1F44] bg-sky-50 text-[#0A1F44]'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </fieldset>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nama lengkap sesuai identitas"
                  className="h-12 w-full rounded-lg border border-slate-300 bg-white px-4 text-base text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    Username
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    pattern="[a-zA-Z0-9_]+"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="contoh: andi_usaha"
                    className="h-12 w-full rounded-lg border border-slate-300 bg-white px-4 text-base font-mono text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    Nomor Telepon (Aktif)
                  </label>
                  <input
                    type="tel"
                    required
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="08xxxxxxxxxx"
                    className="h-12 w-full rounded-lg border border-slate-300 bg-white px-4 text-base font-mono tabular-nums text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Kata Sandi (minimal 6 karakter)
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Buat kata sandi minimal 6 karakter"
                    autoComplete="new-password"
                    className="h-12 w-full rounded-lg border border-slate-300 bg-white pl-4 pr-12 text-base text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
              </div>

              {registrationRole === 'PELAKU_USAHA' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                      Sektor yang Diminati
                    </label>
                    <select
                      value={preferredSector}
                      onChange={(e) => setPreferredSector(e.target.value)}
                      className="h-12 w-full rounded-lg border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                    >
                      {COMMERCIAL_TYPES.map((sector) => (
                        <option key={sector} value={sector}>
                          {sector}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                      Anggaran Sewa (Rp)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={5000000}
                      required
                      value={budget}
                      onChange={(e) => setBudget(e.target.value)}
                      className="h-12 w-full rounded-lg border border-slate-300 bg-white px-4 text-base font-mono tabular-nums text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-sky-600 px-6 text-base font-semibold text-white hover:bg-sky-700 disabled:opacity-60 transition-colors cursor-pointer"
              >
                <UserPlus className="h-5 w-5" />
                {loading
                  ? 'Mendaftarkan...'
                  : `Daftar Sebagai ${registrationRole === 'PELAKU_USAHA' ? 'Pelaku Usaha' : 'Pemilik Tempat (Investor)'}`}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
