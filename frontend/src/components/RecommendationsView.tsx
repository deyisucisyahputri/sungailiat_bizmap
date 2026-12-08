import { Award, CheckCircle2, MapPin, Save, Scale, Sparkles } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import type { LatLngPoint, RecommendationItem } from '../types';
import { COMMERCIAL_TYPES, formatRupiah } from '../utils/formatters';
import { ScoreCategoryBadge, SpotStatusBadge } from './StatusBadge';

interface RecommendationsViewProps {
  onInspectSpot: (spotId: number) => void;
  onFocusOnMap: (point: LatLngPoint) => void;
}

export function RecommendationsView({ onInspectSpot, onFocusOnMap }: RecommendationsViewProps) {
  const { investor, setInvestorProfile } = useAuth();
  const [budget, setBudget] = useState(String(investor?.budget ?? 250000000));
  const [preferredSector, setPreferredSector] = useState(investor?.preferred_sector || 'Kuliner');
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>([]);
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadRecommendations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.sessions.recommendations();
      setRecommendations(res.recommendations);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat rekomendasi');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (investor) {
      setBudget(String(investor.budget));
      setPreferredSector(investor.preferred_sector);
    }
    loadRecommendations();
  }, [investor, loadRecommendations]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const saved = await api.investors.saveProfile({
        budget: Number(budget),
        preferred_sector: preferredSector,
      });
      setInvestorProfile(saved);
      setMessage('Preferensi Pelaku Usaha berhasil diperbarui.');
      await loadRecommendations();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan preferensi Pelaku Usaha');
    } finally {
      setSaving(false);
    }
  };

  const toggleComparison = (spotId: number) => {
    setCompareIds((current) => {
      if (current.includes(spotId)) return current.filter((id) => id !== spotId);
      if (current.length >= 3) {
        setError('Perbandingan dibatasi maksimal tiga lokasi.');
        return current;
      }
      setError(null);
      return [...current, spotId];
    });
  };

  const comparedSpots = recommendations.filter((spot) => compareIds.includes(spot.spot_id));

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0A1F44]">
          Preferensi Pelaku Usaha & Rekomendasi Lokasi
        </h1>
        <p className="mt-1 text-base text-slate-600">
          Sesuaikan anggaran dan sektor bisnis pilihan untuk menyaring lokasi tersedia terbaik.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Profil preferensi Pelaku Usaha */}
        <form
          onSubmit={handleSaveProfile}
          className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-6 space-y-5"
        >
          <div>
            <h2 className="text-lg font-bold text-[#0A1F44]">Preferensi Usaha Anda</h2>
            <p className="text-sm text-slate-600 mt-1">
              Data ini digunakan dalam perhitungan skor kelayakan otomatis.
            </p>
          </div>

          {message && (
            <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{message}</span>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Sektor Bisnis Pilihan
            </label>
            <select
              value={preferredSector}
              onChange={(e) => setPreferredSector(e.target.value)}
              className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-sky-500 focus:outline-none"
            >
              {COMMERCIAL_TYPES.map((sector) => (
                <option key={sector} value={sector}>
                  {sector}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Anggaran Sewa (Rp)
            </label>
            <input
              type="number"
              min={0}
              step={5000000}
              required
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              className="h-11 w-full rounded-lg border border-slate-300 bg-white px-4 text-base font-mono tabular-nums text-slate-900 focus:border-sky-500 focus:outline-none"
            />
            <p className="mt-1.5 text-xs text-slate-500">
              Estimasi saat ini: <span className="font-semibold">{formatRupiah(Number(budget))}</span>
            </p>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#0A1F44] px-5 text-base font-semibold text-white hover:bg-[#132f63] disabled:opacity-60 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Menyimpan...' : 'Simpan & Perbarui Rekomendasi'}
          </button>
        </form>

        {/* Daftar Rekomendasi Lokasi */}
        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-5 py-4">
            <div className="flex items-center gap-2.5">
              <Award className="h-5 w-5 text-sky-600" />
              <h2 className="text-lg font-bold text-[#0A1F44]">
                Rekomendasi Lokasi Tersedia Sektor {preferredSector}
              </h2>
            </div>
            <span className="font-mono text-sm font-semibold text-slate-600 tabular-nums">
              {recommendations.length} titik cocok
            </span>
          </div>

          {comparedSpots.length > 0 && (
            <section className="overflow-x-auto rounded-xl border border-sky-200 bg-sky-50/60 p-4">
              <h3 className="mb-3 flex items-center gap-2 font-bold text-[#0A1F44]">
                <Scale className="h-4 w-4" />
                Perbandingan Lokasi
              </h3>
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="text-slate-600">
                  <tr>
                    <th className="py-2 pr-3">Lokasi</th>
                    <th className="py-2 pr-3">Zona / Sektor</th>
                    <th className="py-2 pr-3">Sewa / Tahun</th>
                    <th className="py-2 pr-3">Skor</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sky-100">
                  {comparedSpots.map((spot) => (
                    <tr key={spot.spot_id}>
                      <td className="py-2 pr-3 font-mono font-semibold">{spot.spot_code}</td>
                      <td className="py-2 pr-3">{spot.zone_name} · {spot.commercial_type}</td>
                      <td className="py-2 pr-3">{formatRupiah(spot.yearly_price)}</td>
                      <td className="py-2 pr-3">{spot.feasibility.total_score.toFixed(1)}</td>
                      <td className="py-2">{spot.status === 'AVAILABLE' ? 'Tersedia' : spot.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {loading ? (
            <div className="space-y-3">
              {[1, 2].map((n) => (
                <div key={n} className="h-36 animate-pulse rounded-xl bg-white border border-slate-200" />
              ))}
            </div>
          ) : recommendations.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
              <Sparkles className="mx-auto h-8 w-8 text-slate-400" />
              <p className="mt-3 text-base font-semibold text-slate-900">
                Belum ada titik Tersedia untuk sektor {preferredSector}.
              </p>
              <p className="mt-1 text-sm text-slate-600">
                Coba pilih sektor komersial lain atau jelajahi seluruh titik pada peta bisnis.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {recommendations.map((item, idx) => (
                <div
                  key={item.spot_id}
                  className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#0A1F44] text-sm font-bold text-white tabular-nums">
                          #{idx + 1}
                        </span>
                        <span className="font-mono text-lg font-bold text-[#0A1F44]">
                          {item.spot_code}
                        </span>
                        <SpotStatusBadge status={item.status} />
                      </div>
                      <h3 className="mt-2 text-base font-bold text-slate-900">{item.zone_name}</h3>
                      <p className="text-sm text-slate-600">
                        Sektor {item.commercial_type} · Target Pasar: {item.target_market}
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-xs font-medium text-slate-500">Prakiraan Skor</p>
                      <div className="mt-1 flex items-center justify-end gap-2.5">
                        <span className="text-2xl font-bold font-mono tabular-nums text-[#0A1F44]">
                          {item.feasibility.total_score.toFixed(1)}
                        </span>
                        <ScoreCategoryBadge score={item.feasibility.total_score} />
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-slate-100 pt-4 text-sm">
                    <div>
                      <span className="text-slate-500">Kesesuaian Sektor (40%):</span>{' '}
                      <strong className="font-mono tabular-nums text-slate-900">
                        {item.feasibility.breakdown.sector_match.weighted_score.toFixed(1)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Keramaian 1 km (35%):</span>{' '}
                      <strong className="font-mono tabular-nums text-slate-900">
                        {item.feasibility.breakdown.accessibility.weighted_score.toFixed(1)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Ketersediaan (25%):</span>{' '}
                      <strong className="font-mono tabular-nums text-slate-900">
                        {item.feasibility.breakdown.availability.weighted_score.toFixed(1)}
                      </strong>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => toggleComparison(item.spot_id)}
                      className={`inline-flex h-10 items-center gap-1.5 rounded-lg border px-4 text-sm font-semibold ${
                        compareIds.includes(item.spot_id)
                          ? 'border-sky-500 bg-sky-50 text-[#0A1F44]'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <Scale className="h-4 w-4" />
                      {compareIds.includes(item.spot_id) ? 'Hapus Perbandingan' : 'Bandingkan'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onFocusOnMap(item.location)}
                      className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <MapPin className="h-4 w-4 text-sky-600" />
                      Lihat di Peta
                    </button>
                    <button
                      type="button"
                      onClick={() => onInspectSpot(item.spot_id)}
                      className="inline-flex h-10 items-center gap-2 rounded-lg bg-sky-600 px-5 text-sm font-semibold text-white hover:bg-sky-700 cursor-pointer"
                    >
                      Ajukan Evaluasi Kelayakan
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
