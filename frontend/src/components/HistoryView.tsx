import { Search } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api';
import type { BusinessSession, BusinessZone } from '../types';
import { formatDateId } from '../utils/formatters';
import { ScoreCategoryBadge, SessionStatusBadge } from './StatusBadge';

interface HistoryViewProps {
  zones: BusinessZone[];
  refreshKey?: number;
}

export function HistoryView({ zones, refreshKey = 0 }: HistoryViewProps) {
  const [sessions, setSessions] = useState<BusinessSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [zoneFilter, setZoneFilter] = useState('');

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.sessions.list({
        status: statusFilter || undefined,
        zone_id: zoneFilter || undefined,
        q: search.trim() || undefined,
      });
      setSessions(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat riwayat evaluasi');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, zoneFilter, search]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory, refreshKey]);

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0A1F44]">
          Riwayat Evaluasi Kelayakan Bisnis
        </h1>
        <p className="mt-1 text-base text-slate-600">
          Catatan seluruh sesi penilaian lokasi usaha beserta skor kelayakan dan keputusan analis.
        </p>
      </div>

      {/* Pencarian & Filter */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-12">
        <div className="md:col-span-5 relative">
          <Search className="h-5 w-5 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode titik, nama zona, pelaku usaha, atau analis..."
            className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-4 text-base text-slate-900 focus:border-sky-500 focus:outline-none"
          />
        </div>

        <div className="md:col-span-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base text-slate-800 focus:border-sky-500 focus:outline-none"
          >
            <option value="">Semua Status</option>
            <option value="PENDING">Menunggu (PENDING)</option>
            <option value="APPROVED">Disetujui (APPROVED)</option>
            <option value="REJECTED">Ditolak (REJECTED)</option>
          </select>
        </div>

        <div className="md:col-span-4">
          <select
            value={zoneFilter}
            onChange={(e) => setZoneFilter(e.target.value)}
            className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base text-slate-800 focus:border-sky-500 focus:outline-none"
          >
            <option value="">Semua Zona Bisnis</option>
            {zones.map((z) => (
              <option key={z.zone_id} value={String(z.zone_id)}>
                {z.zone_name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          {error}
        </div>
      )}

      {/* Tabel Riwayat */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3.5 font-semibold whitespace-nowrap">ID Sesi</th>
                <th className="px-4 py-3.5 font-semibold whitespace-nowrap">Kode Titik</th>
                <th className="px-4 py-3.5 font-semibold whitespace-nowrap">Zona Bisnis</th>
                <th className="px-4 py-3.5 font-semibold whitespace-nowrap">Pelaku Usaha</th>
                <th className="px-4 py-3.5 font-semibold whitespace-nowrap">Analis Penilai</th>
                <th className="px-4 py-3.5 font-semibold whitespace-nowrap">Tanggal Evaluasi</th>
                <th className="px-4 py-3.5 font-semibold text-right whitespace-nowrap">Skor</th>
                <th className="px-4 py-3.5 font-semibold whitespace-nowrap">Kategori</th>
                <th className="px-4 py-3.5 font-semibold whitespace-nowrap">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                [1, 2, 3, 4].map((row) => (
                  <tr key={row}>
                    <td colSpan={9} className="px-4 py-4">
                      <div className="h-5 w-full animate-pulse rounded bg-slate-100" />
                    </td>
                  </tr>
                ))
              ) : sessions.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-base text-slate-600">
                    Belum ada riwayat sesi evaluasi yang sesuai dengan filter saat ini.
                  </td>
                </tr>
              ) : (
                sessions.map((s) => (
                  <tr key={s.session_id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-3.5 font-mono tabular-nums text-slate-600">
                      #{s.session_id}
                    </td>
                    <td className="px-4 py-3.5 font-mono font-bold text-[#0A1F44]">
                      {s.spot_code}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-slate-900">{s.zone_name}</div>
                      <div className="text-xs text-slate-500">{s.commercial_type}</div>
                    </td>
                    <td className="px-4 py-3.5 font-medium text-slate-800">{s.investor_name}</td>
                    <td className="px-4 py-3.5 text-slate-700">
                      {s.analyst_name || 'Belum ditinjau'}
                    </td>
                    <td className="px-4 py-3.5 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                      {formatDateId(s.evaluation_date)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-base font-bold text-[#0A1F44]">
                      {Number(s.score).toFixed(1)}
                    </td>
                    <td className="px-4 py-3.5">
                      <ScoreCategoryBadge score={Number(s.score)} />
                    </td>
                    <td className="px-4 py-3.5">
                      <SessionStatusBadge status={s.status} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
