import {
  ArrowRight,
  BarChart3,
  Building2,
  ClipboardCheck,
  History,
  LogIn,
  MapPin,
  Sparkles,
  Store,
  UserPlus,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import heroImage from '../../../src/assets/images/hero_sungailiat_bizmap_1795792771471.jpg';
import { useAuth } from '../context/AuthContext';
import type { BusinessSpot, BusinessZone } from '../types';
import { canViewKioskDetails, formatRupiah, getRoleLabel, resolveKioskInfo } from '../utils/formatters';
import type { PageTab } from './Navbar';

interface HomeViewProps {
  zones: BusinessZone[];
  spots: BusinessSpot[];
  onGoMap: () => void;
  onGoBrowser: () => void;
  onGoAuth: (mode: 'login' | 'register') => void;
  onNavigate: (tab: PageTab) => void;
}

export function HomeView({
  zones,
  spots,
  onGoMap,
  onGoBrowser,
  onGoAuth,
  onNavigate,
}: HomeViewProps) {
  const { user, isAuthenticated } = useAuth();
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const availableCount = useMemo(
    () => spots.filter((s) => s.status === 'AVAILABLE').length,
    [spots]
  );

  const lowestMonthlyPrice = useMemo(() => {
    if (!canViewKioskDetails(user?.role)) return null;
    if (spots.length === 0) return 1400000;
    return Math.min(...spots.map((s) => resolveKioskInfo(s).monthly_price));
  }, [spots, user?.role]);

  const rolePrimaryAction = useMemo(() => {
    if (user?.role === 'PELAKU_USAHA') {
      return {
        tab: 'business' as PageTab,
        label: 'Dasbor Pelaku Usaha',
        desc: 'Kelola kios favorit, pengajuan sewa, tagihan, dan riwayat sewa Anda.',
        icon: Store,
      };
    }
    if (user?.role === 'INVESTOR') {
      return {
        tab: 'investor' as PageTab,
        label: 'Dasbor Pemilik Tempat (Investor)',
        desc: 'Kelola tempat milik Anda, tinjau pengajuan sewa, dan pantau pendapatan.',
        icon: Store,
      };
    }
    if (user?.role === 'TATA_KOTA') {
      return {
        tab: 'city' as PageTab,
        label: 'Dasbor Tata Kota',
        desc: 'Pantau zonasi, okupansi, kepadatan, dan laporan wilayah.',
        icon: MapPin,
      };
    }
    if (user?.role === 'ADMIN') {
      return {
        tab: 'admin' as PageTab,
        label: 'Buka Dasbor Admin',
        desc: 'Kelola zona, titik lokasi, pengguna, dan grafik ringkasan tata kota.',
        icon: BarChart3,
      };
    }
    if (user?.role === 'ANALYST') {
      return {
        tab: 'analyst' as PageTab,
        label: 'Buka Panel Analis',
        desc: 'Tinjau pengajuan evaluasi kelayakan dan tetapkan skor lokasi.',
        icon: ClipboardCheck,
      };
    }
    return {
      tab: 'recommendations' as PageTab,
      label: 'Lihat Rekomendasi',
      desc: 'Temukan kios tersedia yang paling sesuai dengan anggaran dan sektor usaha Anda.',
      icon: Sparkles,
    };
  }, [user?.role]);

  const RoleIcon = rolePrimaryAction.icon;

  return (
    <div className="bg-slate-50">
      {/* 1. Ringkasan Utama & Informasi Penting Beranda */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:py-14">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div className="space-y-4">
                <p className="text-sm font-semibold text-sky-700">
                  Kota Sungailiat · Kabupaten Bangka
                </p>
                <h1
                  className="font-bold tracking-tight text-[#0A1F44] leading-[1.15]"
                  style={{ fontSize: 'clamp(2.05rem, 3.5vw, 3.25rem)', textWrap: 'balance' }}
                >
                  Sistem Informasi Geospasial Lokasi &amp; Kios Bisnis Sungailiat
                </h1>
                <p className="max-w-xl text-base sm:text-lg leading-relaxed text-slate-600">
                  Portal resmi pemetaan zona komersial, informasi tarif sewa kios dan lapak, serta
                  evaluasi kelayakan lokasi usaha di Kota Sungailiat.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onGoMap}
                  className="inline-flex h-12 items-center gap-2 rounded-lg bg-[#0A1F44] px-6 text-base font-semibold text-white hover:bg-[#132f63] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <MapPin className="h-4 w-4 text-sky-300" />
                  Buka Peta Bisnis
                </button>
                <button
                  type="button"
                  onClick={onGoBrowser}
                  className="inline-flex h-12 items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 text-base font-semibold text-[#0A1F44] hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Store className="h-4 w-4 text-sky-600" />
                  Daftar &amp; Harga Kios
                </button>
                {!isAuthenticated ? (
                  <button
                    type="button"
                    onClick={() => onGoAuth('login')}
                    className="inline-flex h-12 items-center gap-2 rounded-lg border border-sky-200 bg-sky-50 px-5 text-base font-semibold text-sky-900 hover:bg-sky-100 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <LogIn className="h-4 w-4 text-sky-700" />
                    Masuk / Daftar
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigate(rolePrimaryAction.tab)}
                    className="inline-flex h-12 items-center gap-2 rounded-lg border border-sky-200 bg-sky-50 px-5 text-base font-semibold text-sky-900 hover:bg-sky-100 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <RoleIcon className="h-4 w-4 text-sky-700" />
                    {rolePrimaryAction.label}
                  </button>
                )}
              </div>
            </div>

            {/* Visual Utama 16:9 */}
            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[260px] lg:min-h-[360px] overflow-hidden rounded-xl border border-slate-200 bg-[#0A1F44]">
                {!heroImgFailed ? (
                  <img
                    src={heroImage}
                    alt="Kawasan koridor komersial dan kios usaha di Kota Sungailiat, Bangka"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#0A1F44] via-[#132f63] to-sky-800 p-8 text-center text-white">
                    <MapPin className="h-12 w-12 text-sky-300 mb-3" />
                    <p className="text-xl font-bold">Sungailiat BizMap</p>
                    <p className="mt-1 text-sm text-sky-100">
                      Pasar Kite · Sri Menanti · Jl. Jend. Sudirman · Pantai Matras
                    </p>
                  </div>
                )}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent p-5 text-white">
                  <p className="text-sm font-semibold">
                    4 Koridor Komersial Utama Kota Sungailiat
                  </p>
                  <p className="text-xs text-slate-200">
                    Pasar Kite · Sri Menanti · Koridor Sudirman · Pesisir Matras &amp; Parai
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Ringkasan Angka Penting */}
          <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4 border-t border-slate-200 pt-7">
            <div>
              <p className="text-sm font-medium text-slate-500">Zona Komersial</p>
              <p className="mt-1 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#0A1F44]">
                {zones.length} Zona
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Total Kios &amp; Lapak</p>
              <p className="mt-1 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#0A1F44]">
                {spots.length} Unit
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Unit Siap Disewa</p>
              <p className="mt-1 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-emerald-700">
                {availableCount} Tersedia
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">
                {isAuthenticated ? 'Tarif Sewa Mulai' : 'Informasi Tarif'}
              </p>
              <p className="mt-1 text-xl sm:text-2xl font-bold text-sky-700">
                {lowestMonthlyPrice !== null
                  ? `${formatRupiah(lowestMonthlyPrice)}/bln`
                  : isAuthenticated
                    ? 'Terbatas sesuai peran'
                    : 'Daftar untuk melihat detail'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Pintu Masuk Terpisah ke Menu Aplikasi */}
      <section className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 space-y-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[#0A1F44]">
              Akses Menu Layanan
            </h2>
            <p className="mt-1 text-base text-slate-600">
              Pilih menu di bawah untuk membuka peta interaktif, melihat daftar harga kios, atau
              mengelola evaluasi akun Anda.
            </p>
          </div>
          {isAuthenticated && user && (
            <p className="text-sm font-medium text-slate-600">
              Masuk sebagai <strong className="text-[#0A1F44]">{user.full_name}</strong> (
              {getRoleLabel(user.role)})
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {/* Menu 1: Peta Bisnis */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5 text-[#0A1F44]">
                <MapPin className="h-5 w-5 text-sky-600" />
                <h3 className="text-lg font-bold">Peta Bisnis Interaktif</h3>
              </div>
              <p className="text-base text-slate-600 leading-relaxed">
                Tinjau batas zona komersial, status unit tersedia/dipesan/terisi, dan cari 5 kios
                terdekat dari titik pilihan Anda.
              </p>
            </div>
            <div className="mt-6 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={onGoMap}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#0A1F44] px-4 text-sm font-semibold text-white hover:bg-[#132f63] transition-colors cursor-pointer"
              >
                Buka Peta Bisnis
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Menu 2: Jelajah Lokasi & Harga Kios */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5 text-[#0A1F44]">
                <Building2 className="h-5 w-5 text-sky-600" />
                <h3 className="text-lg font-bold">Jelajah Lokasi &amp; Harga Kios</h3>
              </div>
              <p className="text-base text-slate-600 leading-relaxed">
                Lihat katalog lengkap {spots.length} kios dan lapak beserta ukuran unit, tarif sewa
                bulanan/tahunan, dan filter sektor usaha.
              </p>
            </div>
            <div className="mt-6 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={onGoBrowser}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#0A1F44] bg-white px-4 text-sm font-semibold text-[#0A1F44] hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Lihat Harga &amp; Daftar Kios
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Menu 3: Akun / Layanan Khusus Peran */}
          {!isAuthenticated ? (
            <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-[#0A1F44] p-6 text-white">
              <div className="space-y-2.5">
                <div className="flex items-center gap-2.5 text-white">
                  <UserPlus className="h-5 w-5 text-sky-300" />
                  <h3 className="text-lg font-bold">Akses Detail &amp; Evaluasi</h3>
                </div>
                <p className="text-base text-slate-200 leading-relaxed">
                  Untuk informasi koordinat lengkap, rekomendasi modal, dan pengajuan evaluasi
                  kios, silakan masuk atau daftar akun terlebih dahulu.
                </p>
              </div>
              <div className="mt-6 flex flex-col sm:flex-row gap-2.5 border-t border-white/15 pt-4">
                <button
                  type="button"
                  onClick={() => onGoAuth('login')}
                  className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-sky-500 px-4 text-sm font-semibold text-white hover:bg-sky-400 transition-colors cursor-pointer"
                >
                  <LogIn className="h-4 w-4" />
                  Masuk
                </button>
                <button
                  type="button"
                  onClick={() => onGoAuth('register')}
                  className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-white/30 bg-white/10 px-4 text-sm font-semibold text-white hover:bg-white/20 transition-colors cursor-pointer"
                >
                  Daftar
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-[#0A1F44] p-6 text-white">
              <div className="space-y-2.5">
                <div className="flex items-center gap-2.5 text-white">
                  <RoleIcon className="h-5 w-5 text-sky-300" />
                  <h3 className="text-lg font-bold">{rolePrimaryAction.label}</h3>
                </div>
                <p className="text-base text-slate-200 leading-relaxed">{rolePrimaryAction.desc}</p>
              </div>
              <div className="mt-6 flex flex-col sm:flex-row gap-2.5 border-t border-white/15 pt-4">
                <button
                  type="button"
                  onClick={() => onNavigate(rolePrimaryAction.tab)}
                  className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-sky-500 px-4 text-sm font-semibold text-white hover:bg-sky-400 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Buka Menu
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('history')}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-white/30 bg-white/10 px-4 text-sm font-semibold text-white hover:bg-white/20 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <History className="h-4 w-4" />
                  Riwayat
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
