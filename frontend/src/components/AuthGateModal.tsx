import { Lock, LogIn, Store, UserPlus, X } from 'lucide-react';
import type { BusinessSpot } from '../types';
import { formatRupiah, resolveKioskInfo } from '../utils/formatters';
import { SpotStatusBadge } from './StatusBadge';

interface AuthGateModalProps {
  spot: BusinessSpot | null;
  onClose: () => void;
  onGoLogin: () => void;
  onGoRegister: () => void;
}

export function AuthGateModal({
  spot,
  onClose,
  onGoLogin,
  onGoRegister,
}: AuthGateModalProps) {
  if (!spot) return null;

  const kiosk = resolveKioskInfo(spot);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 bg-[#0A1F44] px-6 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <Lock className="h-5 w-5 text-sky-300" />
            <h3 className="text-lg font-bold">Akses Informasi Lanjutan Kios & Lapak</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Store className="h-4 w-4 text-[#0A1F44]" />
                <span className="font-mono text-base font-bold text-[#0A1F44]">
                  {spot.spot_code}
                </span>
                <span className="text-sm text-slate-600">· {kiosk.unit_type}</span>
              </div>
              <SpotStatusBadge status={spot.status} />
            </div>
            <p className="text-sm font-medium text-slate-800">
              {spot.zone_name} · Luas {kiosk.dimensions}
            </p>
            <p className="text-sm text-slate-700">
              Estimasi sewa:{' '}
              <strong className="font-mono tabular-nums text-[#0A1F44]">
                {formatRupiah(kiosk.monthly_price)}/bulan
              </strong>{' '}
              ({formatRupiah(kiosk.yearly_price)}/tahun)
            </p>
          </div>

          <div className="space-y-2 text-base text-slate-700 leading-relaxed">
            <p className="font-semibold text-[#0A1F44]">
              Silakan masuk atau daftar akun terlebih dahulu.
            </p>
            <p className="text-sm text-slate-600">
              Untuk melihat informasi lebih lanjut mengenai kios atau lapak—termasuk titik koordinat
              presisi, analisis kepadatan usaha radius 1 km, rincian skor kelayakan, dan pengajuan
              sewa/evaluasi—Anda harus masuk atau mendaftar sebagai pengguna terdaftar.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={onGoLogin}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#0A1F44] px-4 text-sm font-semibold text-white hover:bg-[#132f63] transition-colors cursor-pointer"
            >
              <LogIn className="h-4 w-4" />
              Masuk Akun
            </button>
            <button
              type="button"
              onClick={onGoRegister}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-sky-600 px-4 text-sm font-semibold text-white hover:bg-sky-700 transition-colors cursor-pointer"
            >
              <UserPlus className="h-4 w-4" />
              Daftar Investor Baru
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
