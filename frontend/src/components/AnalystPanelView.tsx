import { CheckCircle2, ClipboardCheck, XCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api';
import type { BusinessSession, FeasibilityResult, SessionStatus } from '../types';
import { formatDateId, formatRupiah } from '../utils/formatters';
import { ScoreCategoryBadge, SessionStatusBadge } from './StatusBadge';

interface AnalystPanelViewProps {
  onUpdated: () => void;
}

export function AnalystPanelView({ onUpdated }: AnalystPanelViewProps) {
  const [sessions, setSessions] = useState<BusinessSession[]>([]);
  const [filterStatus, setFilterStatus] = useState<'PENDING' | 'ALL'>('PENDING');
  const [selectedSession, setSelectedSession] = useState<BusinessSession | null>(null);
  const [preview, setPreview] = useState<FeasibilityResult | null>(null);
  const [scoreInput, setScoreInput] = useState('75');
  const [reviewNote, setReviewNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.sessions.list({
        status: filterStatus === 'PENDING' ? 'PENDING' : undefined,
      });
      setSessions(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat antrean evaluasi');
    } finally {
      setLoading(false);
    }
  }, [filterStatus]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const handleSelectSession = async (session: BusinessSession) => {
    setSelectedSession(session);
    setScoreInput(String(session.score));
    setReviewNote(session.review_note || '');
    setFeedback(null);
    setError(null);
    try {
      const res = await api.sessions.preview(session.spot_id, session.preferred_sector);
      setPreview(res.feasibility);
    } catch {
      setPreview(null);
    }
  };

  const handleDecision = async (newStatus: SessionStatus) => {
    if (!selectedSession) return;
    const numericScore = Number(scoreInput);
    if (!Number.isFinite(numericScore) || numericScore < 0 || numericScore > 100) {
      setError('Skor harus bernilai antara 0 hingga 100.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await api.sessions.update(selectedSession.session_id, {
        score: numericScore,
        status: newStatus,
        review_note: reviewNote.trim(),
      });
      setFeedback(
        `Sesi #${selectedSession.session_id} (${selectedSession.spot_code}) berhasil ditetapkan sebagai ${
          newStatus === 'APPROVED' ? 'Disetujui' : 'Ditolak'
        } dengan skor ${numericScore}.`
      );
      setSelectedSession(null);
      setPreview(null);
      await loadSessions();
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan keputusan evaluasi');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0A1F44]">
            Panel Tinjauan Analis Kelayakan
          </h1>
          <p className="mt-1 text-base text-slate-600">
            Verifikasi skor kelayakan otomatis dan tetapkan persetujuan atau penolakan pengajuan
            Pelaku Usaha.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 self-start">
          <button
            type="button"
            onClick={() => setFilterStatus('PENDING')}
            className={`h-10 rounded-md px-4 text-sm font-semibold transition-colors cursor-pointer ${
              filterStatus === 'PENDING'
                ? 'bg-white text-[#0A1F44] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Antrean Menunggu
          </button>
          <button
            type="button"
            onClick={() => setFilterStatus('ALL')}
            className={`h-10 rounded-md px-4 text-sm font-semibold transition-colors cursor-pointer ${
              filterStatus === 'ALL'
                ? 'bg-white text-[#0A1F44] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Semua Sesi
          </button>
        </div>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
          <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Daftar Sesi */}
        <div className="lg:col-span-7 space-y-3">
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-28 animate-pulse rounded-xl bg-white border border-slate-200" />
              ))}
            </div>
          ) : sessions.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
              <ClipboardCheck className="mx-auto h-9 w-9 text-slate-400" />
              <p className="mt-3 text-base font-semibold text-slate-900">
                Tidak ada pengajuan evaluasi pada daftar ini.
              </p>
              <p className="mt-1 text-sm text-slate-600">
                Semua pengajuan menunggu sudah selesai ditinjau.
              </p>
            </div>
          ) : (
            sessions.map((s) => {
              const isSelected = selectedSession?.session_id === s.session_id;
              return (
                <div
                  key={s.session_id}
                  onClick={() => handleSelectSession(s)}
                  className={`rounded-xl border p-5 transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-sky-500 bg-sky-50/40'
                      : 'border-slate-200 bg-white hover:border-sky-300'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-base font-bold text-[#0A1F44]">
                        #{s.session_id} · {s.spot_code}
                      </span>
                      <SessionStatusBadge status={s.status} />
                    </div>
                    <span className="font-mono text-lg font-bold tabular-nums text-[#0A1F44]">
                      Skor: {Number(s.score).toFixed(1)}
                    </span>
                  </div>

                  <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-slate-700">
                    <p>
                      Pelaku Usaha: <strong className="text-slate-900">{s.investor_name}</strong>
                    </p>
                    <p>
                      Zona: <strong className="text-slate-900">{s.zone_name}</strong> (
                      {s.commercial_type})
                    </p>
                    <p>
                      Sektor Minat: <strong>{s.preferred_sector || '-'}</strong> · Anggaran:{' '}
                      <span className="font-mono tabular-nums">
                        {formatRupiah(s.investor_budget || 0)}
                      </span>
                    </p>
                    <p className="font-mono text-xs text-slate-500 tabular-nums">
                      Diajukan: {formatDateId(s.evaluation_date)}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Panel Penilaian Analis */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6">
          {!selectedSession ? (
            <div className="py-10 text-center">
              <ClipboardCheck className="mx-auto h-8 w-8 text-slate-400" />
              <p className="mt-3 text-base font-semibold text-slate-900">
                Pilih Sesi untuk Ditinjau
              </p>
              <p className="mt-1 text-sm text-slate-600">
                Klik salah satu kartu sesi di sebelah kiri untuk melihat rincian komponen skor dan
                memberikan keputusan.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="border-b border-slate-100 pb-4">
                <h2 className="text-lg font-bold text-[#0A1F44]">
                  Evaluasi Sesi #{selectedSession.session_id} ({selectedSession.spot_code})
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  Pelaku Usaha: {selectedSession.investor_name} · Zona: {selectedSession.zone_name}
                </p>
              </div>

              {preview && (
                <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-4 space-y-2.5 text-sm">
                  <div className="flex items-center justify-between font-semibold text-[#0A1F44]">
                    <span>Rekomendasi Sistem:</span>
                    <span className="font-mono tabular-nums">
                      {preview.total_score.toFixed(1)} ({preview.category})
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 space-y-1">
                    <p>
                      • Kesesuaian Sektor (40%):{' '}
                      <strong className="font-mono tabular-nums">
                        {preview.breakdown.sector_match.weighted_score.toFixed(1)}
                      </strong>{' '}
                      ({preview.breakdown.sector_match.zone_sector} vs{' '}
                      {preview.breakdown.sector_match.preferred_sector})
                    </p>
                    <p>
                      • Keramaian Radius 1 km (35%):{' '}
                      <strong className="font-mono tabular-nums">
                        {preview.breakdown.accessibility.weighted_score.toFixed(1)}
                      </strong>{' '}
                      ({preview.breakdown.accessibility.nearby_spots_1km} titik sekitar)
                    </p>
                    <p>
                      • Status Ketersediaan (25%):{' '}
                      <strong className="font-mono tabular-nums">
                        {preview.breakdown.availability.weighted_score.toFixed(1)}
                      </strong>
                    </p>
                  </div>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm font-semibold text-slate-700">
                    Skor Akhir Analis (0 – 100)
                  </label>
                  <ScoreCategoryBadge score={Number(scoreInput) || 0} />
                </div>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={0.5}
                  value={scoreInput}
                  onChange={(e) => setScoreInput(e.target.value)}
                  className="h-12 w-full rounded-lg border border-slate-300 bg-white px-4 text-xl font-bold font-mono tabular-nums text-[#0A1F44] focus:border-sky-500 focus:outline-none"
                />
                <p className="mt-1.5 text-xs text-slate-500">
                  &ge;75 Sangat Layak · 50–74 Layak · &lt;50 Kurang Layak
                </p>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">
                  Catatan Analis
                </label>
                <textarea
                  value={reviewNote}
                  onChange={(event) => setReviewNote(event.target.value)}
                  maxLength={2000}
                  rows={4}
                  placeholder="Tulis alasan penilaian atau rekomendasi..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleDecision('REJECTED')}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-rose-300 bg-rose-50 px-4 text-sm font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-60 cursor-pointer"
                >
                  <XCircle className="h-4 w-4" />
                  Tolak Lokasi
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleDecision('APPROVED')}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Setujui Lokasi
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
