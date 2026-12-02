import {
  CheckCircle2,
  Compass,
  MapPin,
  MessageCircle,
  Phone,
  Send,
  Store,
  UserRound,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import type { BusinessSpot } from '../types';
import { formatRupiah, resolveKioskInfo, toWhatsAppUrl } from '../utils/formatters';
import { ScoreCategoryBadge, SpotStatusBadge } from './StatusBadge';

interface FeasibilityModalProps {
  spotId: number | null;
  onClose: () => void;
  onNeedAuth: () => void;
  onSubmitted: () => void;
}

export function FeasibilityModal({
  spotId,
  onClose,
  onNeedAuth,
  onSubmitted,
}: FeasibilityModalProps) {
  const { user, isAuthenticated, investor } = useAuth();
  const [spot, setSpot] = useState<BusinessSpot | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!spotId) {
      setSpot(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    setSuccessMsg(null);

    api.spots
      .get(spotId)
      .then((data) => {
        if (!cancelled) setSpot(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Gagal memuat detail lokasi');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [spotId]);

  if (!spotId) return null;

  const handleSubmitEvaluation = async () => {
    if (!isAuthenticated) {
      onNeedAuth();
      return;
    }
    if (user?.role !== 'INVESTOR' && user?.role !== 'CUSTOMER') {
      setError('Hanya akun Pelanggan atau Investor yang dapat mengajukan sesi evaluasi kelayakan.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await api.sessions.create({ spot_id: spotId });
      setSuccessMsg(
        'Pengajuan evaluasi kelayakan berhasil dikirim dengan status Menunggu (PENDING) untuk ditinjau Analis.'
      );
      onSubmitted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengajukan evaluasi');
    } finally {
      setSubmitting(false);
    }
  };

  const isAdmin = user?.role === 'ADMIN';
  const canEvaluate = !isAuthenticated || user?.role === 'INVESTOR' || user?.role === 'CUSTOMER';
  const feasibility = !isAdmin ? spot?.suggested_feasibility : undefined;
  const kiosk = spot ? resolveKioskInfo(spot) : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h3 className="text-lg font-bold text-[#0A1F44]">
              {isAdmin ? 'Detail Informasi Kios & Lokasi' : 'Detail Lokasi & Prakiraan Kelayakan'}
            </h3>
            {spot && (
              <p className="text-sm text-slate-600">
                <span className="font-mono font-semibold text-slate-800">{spot.spot_code}</span>
                <span aria-hidden="true" className="mx-2">
                  ·
                </span>
                <span>{spot.zone_name}</span>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {loading && (
            <div className="space-y-3 py-4">
              <div className="h-6 w-2/3 animate-pulse rounded bg-slate-200" />
              <div className="h-24 w-full animate-pulse rounded bg-slate-100" />
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {!loading && spot && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div>
                  <p className="text-xs font-semibold text-slate-500">Status Ketersediaan</p>
                  <div className="mt-1.5">
                    <SpotStatusBadge status={spot.status} />
                  </div>
                </div>
                {kiosk && (
                  <>
                    <div>
                      <p className="text-xs font-semibold text-slate-500">Unit &amp; Ukuran Kios</p>
                      <p className="mt-1 flex items-center gap-1.5 text-base font-semibold text-slate-900">
                        <Store className="h-4 w-4 text-sky-600" />
                        {kiosk.unit_type} · {kiosk.dimensions}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-500">Tarif Sewa Kios / Lapak</p>
                      <p className="mt-1 text-base font-bold font-mono tabular-nums text-[#0A1F44]">
                        {formatRupiah(kiosk.monthly_price)}/bln{' '}
                        <span className="text-xs font-normal text-slate-600">
                          ({formatRupiah(kiosk.yearly_price)}/thn)
                        </span>
                      </p>
                    </div>
                  </>
                )}
                <div>
                  <p className="text-xs font-semibold text-slate-500">Sektor &amp; Target Pasar</p>
                  <p className="mt-1 text-base font-semibold text-slate-900">
                    {spot.commercial_type} <span aria-hidden="true">·</span>{' '}
                    <span className="font-normal text-slate-700">{spot.target_market}</span>
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-500">Koordinat SRID 4326</p>
                  <p className="mt-1 flex items-center gap-1.5 text-sm font-mono tabular-nums text-slate-800">
                    <MapPin className="h-4 w-4 text-sky-600" />
                    {spot.location.lat.toFixed(6)}, {spot.location.lng.toFixed(6)}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-500">Kepadatan Titik (Radius 1 km)</p>
                  <p className="mt-1 flex items-center gap-1.5 text-base font-semibold tabular-nums text-slate-900">
                    <Compass className="h-4 w-4 text-sky-600" />
                    {spot.nearby_spots_1km ?? 0} titik usaha sekitar
                  </p>
                </div>
              </div>

              {kiosk && (
                <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-4 sm:p-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-sky-800">
                        Kontak Langsung Pemilik / Pengelola Kios
                      </p>
                      <p className="flex items-center gap-2 text-base font-bold text-[#0A1F44]">
                        <UserRound className="h-4 w-4 text-sky-700 shrink-0" />
                        {kiosk.owner_name}
                      </p>
                      <p className="text-sm text-slate-600">
                        {kiosk.owner_role}{' '}
                        <span aria-hidden="true" className="mx-1">
                          ·
                        </span>
                        <span className="font-mono font-semibold tabular-nums text-slate-900">
                          {kiosk.owner_phone}
                        </span>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <a
                        href={`tel:${kiosk.owner_phone}`}
                        className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-sm font-semibold text-[#0A1F44] hover:bg-slate-50 transition-colors whitespace-nowrap"
                      >
                        <Phone className="h-4 w-4 text-sky-600" />
                        Telepon Pemilik
                      </a>
                      <a
                        href={toWhatsAppUrl(kiosk.owner_phone, spot.spot_code)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors whitespace-nowrap"
                      >
                        <MessageCircle className="h-4 w-4" />
                        Chat WhatsApp
                      </a>
                    </div>
                  </div>
                </div>
              )}

              {feasibility && (
                <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                    <div>
                      <h4 className="text-base font-bold text-[#0A1F44]">
                        Saran Skor Kelayakan Otomatis
                      </h4>
                      <p className="text-sm text-slate-600">
                        {investor
                          ? `Dihitung berdasarkan preferensi sektor Anda (${investor.preferred_sector})`
                          : 'Simulasi berdasarkan kecocokan sektor zona'}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-3xl font-bold font-mono tabular-nums text-[#0A1F44]">
                        {feasibility.total_score.toFixed(1)}
                      </span>
                      <ScoreCategoryBadge score={feasibility.total_score} />
                    </div>
                  </div>

                  {/* Rincian Komponen Skor */}
                  <div className="space-y-3">
                    <div>
                      <div className="flex items-center justify-between text-sm mb-1">
                        <span className="font-semibold text-slate-800">
                          1. Kesesuaian Sektor (Bobot 40%)
                        </span>
                        <span className="font-mono tabular-nums font-semibold text-slate-900">
                          +{feasibility.breakdown.sector_match.weighted_score.toFixed(1)} poin (
                          {feasibility.breakdown.sector_match.raw_score}/100)
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full bg-[#0A1F44] rounded-full"
                          style={{ width: `${feasibility.breakdown.sector_match.raw_score}%` }}
                        />
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        Zona: {feasibility.breakdown.sector_match.zone_sector} · Preferensi:{' '}
                        {feasibility.breakdown.sector_match.preferred_sector}
                      </p>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-sm mb-1">
                        <span className="font-semibold text-slate-800">
                          2. Aksesibilitas & Keramaian 1 km (Bobot 35%)
                        </span>
                        <span className="font-mono tabular-nums font-semibold text-slate-900">
                          +{feasibility.breakdown.accessibility.weighted_score.toFixed(1)} poin (
                          {feasibility.breakdown.accessibility.raw_score}/100)
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full bg-sky-600 rounded-full"
                          style={{ width: `${feasibility.breakdown.accessibility.raw_score}%` }}
                        />
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        Terdapat {feasibility.breakdown.accessibility.nearby_spots_1km} titik bisnis
                        aktif di sekitar radius 1.000 meter.
                      </p>
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-sm mb-1">
                        <span className="font-semibold text-slate-800">
                          3. Ketersediaan Titik (Bobot 25%)
                        </span>
                        <span className="font-mono tabular-nums font-semibold text-slate-900">
                          +{feasibility.breakdown.availability.weighted_score.toFixed(1)} poin (
                          {feasibility.breakdown.availability.raw_score}/100)
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full bg-emerald-600 rounded-full"
                          style={{ width: `${feasibility.breakdown.availability.raw_score}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-11 rounded-lg border border-slate-300 bg-white px-5 text-base font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Tutup
                </button>
                {!successMsg && canEvaluate && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleSubmitEvaluation}
                    className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#0A1F44] px-6 text-base font-semibold text-white hover:bg-[#132f63] disabled:opacity-60 cursor-pointer"
                  >
                    <Send className="h-4 w-4" />
                    {isAuthenticated
                      ? submitting
                        ? 'Mengirim Pengajuan...'
                        : 'Ajukan Evaluasi Kelayakan'
                      : 'Masuk untuk Mengajukan Evaluasi'}
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
