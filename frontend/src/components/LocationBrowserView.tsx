import {
  ArrowUpDown,
  Building2,
  Eye,
  Lock,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  Store,
  UserRound,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import type { BusinessSpot, BusinessZone, LatLngPoint } from '../types';
import {
  COMMERCIAL_TYPES,
  canViewKioskDetails,
  formatRupiah,
  resolveKioskInfo,
  toWhatsAppUrl,
} from '../utils/formatters';
import { SpotStatusBadge } from './StatusBadge';

interface LocationBrowserViewProps {
  zones: BusinessZone[];
  spots: BusinessSpot[];
  onInspectSpot: (spotId: number) => void;
  onFocusOnMap: (point: LatLngPoint) => void;
}

export function LocationBrowserView({
  zones,
  spots,
  onInspectSpot,
  onFocusOnMap,
}: LocationBrowserViewProps) {
  const { user, isAuthenticated } = useAuth();
  const canSeeKioskDetails = canViewKioskDetails(user?.role);
  const isAdmin = user?.role === 'ADMIN';
  const [viewMode, setViewMode] = useState<'spots' | 'zones'>('spots');
  const [search, setSearch] = useState('');
  const [zoneFilter, setZoneFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [sectorFilter, setSectorFilter] = useState<string>('');
  const [sortBy, setSortBy] = useState<'code_asc' | 'status' | 'zone'>('code_asc');
  const [selectedZoneDetail, setSelectedZoneDetail] = useState<BusinessZone | null>(null);
  const [loadingZoneDetail, setLoadingZoneDetail] = useState(false);

  const filteredSpots = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = spots.filter((s) => {
      if (zoneFilter && String(s.zone_id) !== zoneFilter) return false;
      if (statusFilter && s.status !== statusFilter) return false;
      if (sectorFilter && s.commercial_type !== sectorFilter) return false;
      if (q) {
        const matchCode = s.spot_code.toLowerCase().includes(q);
        const matchZone = (s.zone_name || '').toLowerCase().includes(q);
        const matchSector = (s.commercial_type || '').toLowerCase().includes(q);
        if (!matchCode && !matchZone && !matchSector) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'status') return a.status.localeCompare(b.status);
      if (sortBy === 'zone') return (a.zone_name || '').localeCompare(b.zone_name || '');
      return a.spot_code.localeCompare(b.spot_code);
    });
  }, [spots, search, zoneFilter, statusFilter, sectorFilter, sortBy]);

  const filteredZones = useMemo(() => {
    const q = search.trim().toLowerCase();
    return zones.filter((z) => {
      if (sectorFilter && z.commercial_type !== sectorFilter) return false;
      if (q) {
        const matchName = z.zone_name.toLowerCase().includes(q);
        const matchMarket = z.target_market.toLowerCase().includes(q);
        const matchType = z.commercial_type.toLowerCase().includes(q);
        if (!matchName && !matchMarket && !matchType) return false;
      }
      return true;
    });
  }, [zones, search, sectorFilter]);

  const handleOpenZoneDetail = async (zoneId: number) => {
    setLoadingZoneDetail(true);
    try {
      const detail = await api.zones.get(zoneId);
      setSelectedZoneDetail(detail);
    } finally {
      setLoadingZoneDetail(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0A1F44]">
            Direktori Titik Lokasi & Zona Bisnis
          </h1>
          <p className="mt-1 text-base text-slate-600">
            Telusuri, saring, dan bandingkan seluruh titik lokasi usaha dan zona strategis Sungailiat.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 self-start">
          <button
            type="button"
            onClick={() => setViewMode('spots')}
            className={`h-10 rounded-md px-4 text-sm font-semibold transition-colors cursor-pointer ${
              viewMode === 'spots'
                ? 'bg-white text-[#0A1F44] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Titik Bisnis ({filteredSpots.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('zones')}
            className={`h-10 rounded-md px-4 text-sm font-semibold transition-colors cursor-pointer ${
              viewMode === 'zones'
                ? 'bg-white text-[#0A1F44] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Zona Strategis ({filteredZones.length})
          </button>
        </div>
      </div>

      {/* Bilah Pencarian & Filter */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-12">
        <div className="md:col-span-4 relative">
          <Search className="h-5 w-5 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode titik (SPT-001) atau nama zona..."
            className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-4 text-base text-slate-900 focus:border-sky-500 focus:outline-none"
          />
        </div>

        {viewMode === 'spots' && (
          <>
            <div className="md:col-span-3">
              <select
                value={zoneFilter}
                onChange={(e) => setZoneFilter(e.target.value)}
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base text-slate-800 focus:border-sky-500 focus:outline-none"
              >
                <option value="">Semua Zona</option>
                {zones.map((z) => (
                  <option key={z.zone_id} value={String(z.zone_id)}>
                    {z.zone_name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base text-slate-800 focus:border-sky-500 focus:outline-none"
              >
                <option value="">Semua Status</option>
                <option value="AVAILABLE">Tersedia</option>
                <option value="RESERVED">Dipesan</option>
                <option value="OCCUPIED">Terisi</option>
              </select>
            </div>
          </>
        )}

        <div className={viewMode === 'spots' ? 'md:col-span-2' : 'md:col-span-4'}>
          <select
            value={sectorFilter}
            onChange={(e) => setSectorFilter(e.target.value)}
            className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base text-slate-800 focus:border-sky-500 focus:outline-none"
          >
            <option value="">Semua Sektor</option>
            {COMMERCIAL_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        {viewMode === 'spots' && (
          <div className="md:col-span-1 flex items-center justify-end">
            <button
              type="button"
              onClick={() =>
                setSortBy((prev) =>
                  prev === 'code_asc' ? 'status' : prev === 'status' ? 'zone' : 'code_asc'
                )
              }
              title="Ubah urutan"
              className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <ArrowUpDown className="h-4 w-4" />
              <span className="md:hidden">Urutkan</span>
            </button>
          </div>
        )}
      </div>

      {/* Konten Titik Bisnis */}
      {viewMode === 'spots' ? (
        filteredSpots.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
            <p className="text-base font-semibold text-slate-900">
              Tidak ada titik lokasi yang sesuai filter.
            </p>
            <p className="mt-1 text-sm text-slate-600">
              Ubah kata kunci pencarian atau setel ulang pilihan status dan zona.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredSpots.map((spot) => {
              const kiosk = canSeeKioskDetails ? resolveKioskInfo(spot) : null;
              return (
              <div
                key={spot.spot_id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 hover:border-sky-300 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-lg font-bold text-[#0A1F44]">
                      <Store className="h-4 w-4 text-sky-600" />
                      {spot.spot_code}
                    </span>
                    <SpotStatusBadge status={spot.status} />
                  </div>
                  <h3 className="mt-2.5 text-base font-bold text-slate-900">
                    {kiosk
                      ? `${kiosk.unit_type} · ${kiosk.dimensions}`
                      : `${spot.commercial_type || 'Usaha'} · ${spot.zone_name}`}
                  </h3>
                  <p className="mt-1 text-sm text-slate-600">
                    {spot.zone_name} <span aria-hidden="true">·</span> {spot.commercial_type}
                  </p>
                  {kiosk && (
                    <div className="mt-3 rounded-lg bg-slate-50 px-3 py-2.5 border border-slate-100">
                      <p className="text-xs text-slate-500">Harga Sewa Kios / Lapak</p>
                      <p className="font-mono text-base font-bold tabular-nums text-[#0A1F44]">
                        {formatRupiah(kiosk.monthly_price)}/bln{' '}
                        <span className="text-xs font-normal text-slate-500">
                          ({formatRupiah(kiosk.yearly_price)}/thn)
                        </span>
                      </p>
                    </div>
                  )}
                  {canSeeKioskDetails && kiosk ? (
                    <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-2.5">
                      <p className="font-mono text-xs tabular-nums text-slate-500">
                        Koordinat: {spot.location.lat.toFixed(5)}, {spot.location.lng.toFixed(5)}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                          <UserRound className="h-3.5 w-3.5 text-sky-600" />
                          {kiosk.owner_name}
                        </span>
                        <span className="font-mono tabular-nums text-slate-700">
                          {kiosk.owner_phone}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 pt-1">
                        <a
                          href={`tel:${kiosk.owner_phone}`}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Phone className="h-3 w-3 text-sky-600" />
                          Telepon
                        </a>
                        <a
                          href={toWhatsAppUrl(kiosk.owner_phone, spot.spot_code)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <MessageCircle className="h-3 w-3" />
                          WhatsApp Pemilik
                        </a>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-sky-700">
                      <Lock className="h-3.5 w-3.5" />
                      Daftar untuk melihat detail kios
                    </p>
                  )}
                </div>

                <div className="mt-5 flex items-center gap-2.5 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => onInspectSpot(spot.spot_id)}
                    className="flex-1 inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[#0A1F44] px-4 text-sm font-semibold text-white hover:bg-[#132f63] cursor-pointer"
                  >
                    {!isAuthenticated && <Lock className="h-3.5 w-3.5 text-sky-300" />}
                    {isAuthenticated
                      ? isAdmin
                        ? 'Detail & Kontak'
                        : 'Evaluasi & Detail'
                      : 'Daftar untuk Melihat Detail'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onFocusOnMap(spot.location)}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <MapPin className="h-4 w-4 text-sky-600" />
                    Peta
                  </button>
                </div>
              </div>
              );
            })}
          </div>
        )
      ) : (
        /* Konten Zona Strategis */
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredZones.map((zone) => (
              <div
                key={zone.zone_id}
                className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-50 text-[#0A1F44]">
                        <Building2 className="h-5 w-5" />
                      </span>
                      <div>
                        <h3 className="text-lg font-bold text-[#0A1F44]">{zone.zone_name}</h3>
                        <p className="text-sm text-slate-600">
                          Sektor {zone.commercial_type} <span aria-hidden="true">·</span>{' '}
                          {zone.target_market}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4">
                    <div>
                      <p className="text-xs font-medium text-slate-500">Total Titik</p>
                      <p className="mt-0.5 text-xl font-bold font-mono tabular-nums text-slate-900">
                        {zone.total_spots ?? 0}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-medium text-slate-500">Titik Tersedia</p>
                      <p className="mt-0.5 text-xl font-bold font-mono tabular-nums text-emerald-700">
                        {zone.available_spots ?? 0}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => handleOpenZoneDetail(zone.zone_id)}
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0A1F44] px-4 text-sm font-semibold text-white hover:bg-[#132f63] cursor-pointer"
                  >
                    <Eye className="h-4 w-4" />
                    Lihat Daftar Titik Zona
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Panel Detail Zona Terpilih */}
          {(loadingZoneDetail || selectedZoneDetail) && (
            <div className="rounded-xl border border-sky-200 bg-white p-6">
              {loadingZoneDetail ? (
                <div className="h-24 animate-pulse rounded-lg bg-slate-100" />
              ) : (
                selectedZoneDetail && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                      <div>
                        <h3 className="text-lg font-bold text-[#0A1F44]">
                          Detail Zona: {selectedZoneDetail.zone_name}
                        </h3>
                        <p className="text-sm text-slate-600">
                          Komersial {selectedZoneDetail.commercial_type} · Target Pasar:{' '}
                          {selectedZoneDetail.target_market}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedZoneDetail(null)}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        Tutup Detail
                      </button>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 text-slate-500">
                            <th className="py-2.5 pr-4 font-semibold">Kode Titik</th>
                            {canSeeKioskDetails && (
                              <>
                                <th className="py-2.5 pr-4 font-semibold">Unit &amp; Luas</th>
                                <th className="py-2.5 pr-4 font-semibold">Harga Sewa / Bln</th>
                              </>
                            )}
                            <th className="py-2.5 pr-4 font-semibold">Status</th>
                            <th className="py-2.5 text-right font-semibold">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {(selectedZoneDetail.spots || []).map((sp) => {
                            const kiosk = canSeeKioskDetails ? resolveKioskInfo(sp) : null;
                            return (
                              <tr key={sp.spot_id} className="hover:bg-slate-50">
                                <td className="py-3 pr-4 font-mono font-semibold text-[#0A1F44]">
                                  {sp.spot_code}
                                </td>
                                {kiosk && (
                                  <>
                                    <td className="py-3 pr-4 text-slate-700">
                                      {kiosk.unit_type} ({kiosk.dimensions})
                                    </td>
                                    <td className="py-3 pr-4 font-mono tabular-nums font-semibold text-[#0A1F44]">
                                      {formatRupiah(kiosk.monthly_price)}
                                    </td>
                                  </>
                                )}
                                <td className="py-3 pr-4">
                                  <SpotStatusBadge status={sp.status} />
                                </td>
                                <td className="py-3 text-right">
                                  <button
                                    type="button"
                                    onClick={() => onInspectSpot(sp.spot_id)}
                                    className="text-sm font-semibold text-sky-700 hover:text-sky-900 cursor-pointer"
                                  >
                                    {canSeeKioskDetails ? 'Detail & Evaluasi' : 'Daftar untuk Melihat Detail'}
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
