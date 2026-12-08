import {
  BarChart3,
  Building2,
  CheckCircle2,
  ClipboardList,
  MapPin,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../services/api';
import type {
  BusinessSession,
  BusinessSpot,
  BusinessZone,
  DashboardStats,
  GeoJsonPolygon,
  InvestorProfile,
  LatLngPoint,
  SessionStatus,
  SpotStatus,
  User,
  UserRole,
} from '../types';
import {
  COMMERCIAL_TYPES,
  formatDateId,
  formatRupiah,
  getRoleLabel,
  leafletPolygonToGeoJson,
} from '../utils/formatters';
import { SpotCoordinatePickerMap, ZonePolygonDrawerMap } from './AdminMapPickers';
import { SessionStatusBadge, SpotStatusBadge } from './StatusBadge';
import { AdminRentalView } from './AdminRentalView';

interface AdminDashboardViewProps {
  onDataChanged: () => void;
}

type AdminSubTab = 'overview' | 'zones' | 'spots' | 'users' | 'investors' | 'sessions' | 'rentals';

export function AdminDashboardView({ onDataChanged }: AdminDashboardViewProps) {
  const [subTab, setSubTab] = useState<AdminSubTab>('overview');
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [zones, setZones] = useState<BusinessZone[]>([]);
  const [spots, setSpots] = useState<BusinessSpot[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [investors, setInvestors] = useState<InvestorProfile[]>([]);
  const [sessions, setSessions] = useState<BusinessSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  // State CRUD Zona
  const [editingZoneId, setEditingZoneId] = useState<number | null>(null);
  const [zoneName, setZoneName] = useState('');
  const [zoneType, setZoneType] = useState('Kuliner');
  const [zoneMarket, setZoneMarket] = useState('');
  const [zoneVertices, setZoneVertices] = useState<[number, number][]>([]);
  const [zoneGeoJsonText, setZoneGeoJsonText] = useState('');
  const [zoneInputMode, setZoneInputMode] = useState<'draw' | 'geojson'>('draw');

  // State CRUD Titik
  const [editingSpotId, setEditingSpotId] = useState<number | null>(null);
  const [spotZoneId, setSpotZoneId] = useState<number>(1);
  const [spotCode, setSpotCode] = useState('');
  const [spotStatus, setSpotStatus] = useState<SpotStatus>('AVAILABLE');
  const [spotPoint, setSpotPoint] = useState<LatLngPoint>({ lat: -1.8565, lng: 106.118 });

  // State CRUD Pengguna
  const [editingUserId, setEditingUserId] = useState<number | null>(null);
  const [userName, setUserName] = useState('');
  const [userUsername, setUserUsername] = useState('');
  const [userPhone, setUserPhone] = useState('');
  const [userPassword, setUserPassword] = useState('');
  const [userRole, setUserRole] = useState<UserRole>('INVESTOR');

  // State CRUD Investor
  const [editingInvestorId, setEditingInvestorId] = useState<number | null>(null);
  const [investorUserId, setInvestorUserId] = useState<number>(1);
  const [investorBudget, setInvestorBudget] = useState('250000000');
  const [investorSector, setInvestorSector] = useState('Kuliner');

  // State CRUD Sesi
  const [editingSessionId, setEditingSessionId] = useState<number | null>(null);
  const [sessionScore, setSessionScore] = useState('75');
  const [sessionStatus, setSessionStatus] = useState<SessionStatus>('APPROVED');

  const loadAllAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const [st, zn, sp, us, inv, ses] = await Promise.all([
        api.stats.get(),
        api.zones.list(),
        api.spots.list(),
        api.users.list(),
        api.investors.list(),
        api.sessions.list(),
      ]);
      setStats(st);
      setZones(zn);
      setSpots(sp);
      setUsers(us);
      setInvestors(inv);
      setSessions(ses);
      if (zn.length > 0 && !zn.some((z) => z.zone_id === spotZoneId)) {
        setSpotZoneId(zn[0].zone_id);
      }
      const businessUsers = us.filter((u) => u.role === 'PELAKU_USAHA');
      if (businessUsers.length > 0 && !businessUsers.some((u) => u.user_id === investorUserId)) {
        setInvestorUserId(businessUsers[0].user_id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data dasbor admin');
    } finally {
      setLoading(false);
    }
  }, [spotZoneId, investorUserId]);

  useEffect(() => {
    loadAllAdminData();
  }, [loadAllAdminData]);

  const notifySuccess = async (msg: string) => {
    setFeedback(msg);
    setError(null);
    setConfirmDeleteKey(null);
    await loadAllAdminData();
    onDataChanged();
  };

  // === HANDLER ZONA ===
  const handleSaveZone = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      let boundary: GeoJsonPolygon | undefined;
      if (zoneInputMode === 'draw') {
        if (zoneVertices.length >= 3) {
          boundary = leafletPolygonToGeoJson(zoneVertices);
        } else if (!editingZoneId) {
          setError('Klik minimal 3 titik sudut pada peta untuk membentuk poligon zona.');
          return;
        }
      } else if (zoneGeoJsonText.trim()) {
        boundary = JSON.parse(zoneGeoJsonText) as GeoJsonPolygon;
      } else if (!editingZoneId) {
        setError('Masukkan JSON GeoJSON Polygon yang valid.');
        return;
      }

      if (editingZoneId) {
        await api.zones.update(editingZoneId, {
          zone_name: zoneName,
          commercial_type: zoneType,
          target_market: zoneMarket,
          boundary,
        });
        setEditingZoneId(null);
        await notifySuccess('Zona bisnis berhasil diperbarui.');
      } else if (boundary) {
        await api.zones.create({
          zone_name: zoneName,
          commercial_type: zoneType,
          target_market: zoneMarket,
          boundary,
        });
        await notifySuccess('Zona bisnis baru berhasil ditambahkan.');
      }
      setZoneName('');
      setZoneMarket('');
      setZoneVertices([]);
      setZoneGeoJsonText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan zona bisnis');
    }
  };

  const handleDeleteZone = async (zoneId: number) => {
    try {
      await api.zones.delete(zoneId);
      await notifySuccess('Zona bisnis dan titik terkait berhasil dihapus.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus zona');
    }
  };

  // === HANDLER TITIK ===
  const handleSaveSpot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      const payload = {
        zone_id: Number(spotZoneId),
        spot_code: spotCode.trim().toUpperCase(),
        status: spotStatus,
        lat: Number(spotPoint.lat),
        lng: Number(spotPoint.lng),
      };
      if (editingSpotId) {
        await api.spots.update(editingSpotId, payload);
        setEditingSpotId(null);
        await notifySuccess('Titik lokasi berhasil diperbarui.');
      } else {
        await api.spots.create(payload);
        await notifySuccess('Titik lokasi baru berhasil ditambahkan dan tervalidasi dalam zona.');
      }
      setSpotCode('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan titik lokasi');
    }
  };

  const handleDeleteSpot = async (spotId: number) => {
    try {
      await api.spots.delete(spotId);
      await notifySuccess('Titik lokasi berhasil dihapus.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus titik');
    }
  };

  // === HANDLER PENGGUNA ===
  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      if (editingUserId) {
        await api.users.update(editingUserId, {
          full_name: userName.trim(),
          username: userUsername.trim() || undefined,
          phone_number: userPhone.trim(),
          password: userPassword ? userPassword : undefined,
          role: userRole,
        });
        setEditingUserId(null);
        await notifySuccess('Data pengguna berhasil diperbarui.');
      } else {
        await api.users.create({
          full_name: userName.trim(),
          username: userUsername.trim(),
          phone_number: userPhone.trim(),
          password: userPassword,
          role: userRole,
        });
        await notifySuccess('Pengguna baru berhasil ditambahkan.');
      }
      setUserName('');
      setUserUsername('');
      setUserPhone('');
      setUserPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengguna');
    }
  };

  const handleDeleteUser = async (userId: number) => {
    try {
      await api.users.delete(userId);
      await notifySuccess('Pengguna berhasil dihapus.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus pengguna');
    }
  };

  // === HANDLER INVESTOR ===
  const handleSaveInvestor = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      if (editingInvestorId) {
        await api.investors.update(editingInvestorId, {
          budget: Number(investorBudget),
          preferred_sector: investorSector,
        });
        setEditingInvestorId(null);
        await notifySuccess('Profil Pelaku Usaha berhasil diperbarui.');
      } else {
        await api.investors.saveProfile({
          user_id: Number(investorUserId),
          budget: Number(investorBudget),
          preferred_sector: investorSector,
        });
        await notifySuccess('Profil Pelaku Usaha berhasil disimpan.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan profil Pelaku Usaha');
    }
  };

  const handleDeleteInvestor = async (investorId: number) => {
    try {
      await api.investors.delete(investorId);
      await notifySuccess('Profil Pelaku Usaha berhasil dihapus.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus profil Pelaku Usaha');
    }
  };

  // === HANDLER SESI ===
  const handleUpdateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSessionId) return;
    setError(null);
    setFeedback(null);
    try {
      await api.sessions.update(editingSessionId, {
        score: Number(sessionScore),
        status: sessionStatus,
      });
      setEditingSessionId(null);
      await notifySuccess('Sesi evaluasi berhasil diperbarui.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui sesi evaluasi');
    }
  };

  const handleDeleteSession = async (sessionId: number) => {
    try {
      await api.sessions.delete(sessionId);
      await notifySuccess('Sesi evaluasi berhasil dihapus.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus sesi');
    }
  };

  const pieData = stats
    ? [
        { name: 'Menunggu', value: stats.sessions_per_status.PENDING, color: '#D97706' },
        { name: 'Disetujui', value: stats.sessions_per_status.APPROVED, color: '#16A34A' },
        { name: 'Ditolak', value: stats.sessions_per_status.REJECTED, color: '#DC2626' },
      ]
    : [];

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0A1F44]">
            Dasbor Administrasi BizMap
          </h1>
          <p className="mt-1 text-base text-slate-600">
            Pantau metrik geospasial Sungailiat serta kelola zona, titik lokasi, pengguna, dan
            sesi evaluasi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1">
          {[
            { id: 'overview', label: 'Ringkasan', icon: BarChart3 },
            { id: 'zones', label: 'Zona', icon: Building2 },
            { id: 'spots', label: 'Titik', icon: MapPin },
            { id: 'users', label: 'Pengguna', icon: Users },
            { id: 'investors', label: 'Profil Pelaku Usaha', icon: Wallet },
            { id: 'sessions', label: 'Sesi', icon: ClipboardList },
            { id: 'rentals', label: 'Sewa & Pembayaran', icon: Wallet },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setSubTab(tab.id as AdminSubTab);
                  setFeedback(null);
                  setError(null);
                }}
                className={`inline-flex h-10 items-center gap-1.5 rounded-md px-3.5 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  subTab === tab.id
                    ? 'bg-white text-[#0A1F44] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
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

      {/* === TAB 1: RINGKASAN & GRAFIK === */}
      {subTab === 'overview' && (
        <div className="space-y-6">
          {loading || !stats ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {[1, 2, 3, 4, 5].map((n) => (
                <div key={n} className="h-28 animate-pulse rounded-xl bg-white border border-slate-200" />
              ))}
            </div>
          ) : (
            <>
              {/* Kartu Metrik Utama */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <p className="text-sm font-medium text-slate-600">Total Zona Bisnis</p>
                  <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-[#0A1F44]">
                    {stats.totals.zones}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">Poligon SRID 4326 aktif</p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <p className="text-sm font-medium text-slate-600">Total Titik Lokasi</p>
                  <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-[#0A1F44]">
                    {stats.totals.spots}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 tabular-nums">
                    {stats.spots_per_status.AVAILABLE} Tersedia · {stats.spots_per_status.RESERVED}{' '}
                    Dipesan · {stats.spots_per_status.OCCUPIED} Terisi
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <p className="text-sm font-medium text-slate-600">Pelaku Usaha Terdaftar</p>
                  <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-[#0A1F44]">
                    {stats.totals.investors}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">Profil anggaran aktif</p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <p className="text-sm font-medium text-slate-600">Total Sesi Evaluasi</p>
                  <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-[#0A1F44]">
                    {stats.totals.sessions}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 tabular-nums">
                    {stats.sessions_per_status.PENDING} Menunggu ·{' '}
                    {stats.sessions_per_status.APPROVED} Disetujui ·{' '}
                    {stats.sessions_per_status.REJECTED} Ditolak
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-[#0A1F44] p-5 text-white">
                  <p className="text-sm font-medium text-sky-200">Rata-rata Skor Kelayakan</p>
                  <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-white">
                    {stats.totals.average_score.toFixed(1)}
                  </p>
                  <p className="mt-1 text-xs text-sky-200">Skala penilaian 0 – 100</p>
                </div>
              </div>

              {/* Tiga Grafik Recharts */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Bar Chart: Titik per Zona */}
                <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6">
                  <h2 className="text-base font-bold text-[#0A1F44] mb-4">
                    Distribusi Titik Usaha per Zona
                  </h2>
                  <div className="h-[300px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={stats.spots_per_zone}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis
                          dataKey="zone_name"
                          tick={{ fontSize: 12, fill: '#475569' }}
                          tickFormatter={(v: string) =>
                            v.length > 16 ? `${v.slice(0, 16)}…` : v
                          }
                        />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="available_spots" name="Tersedia" fill="#16A34A" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="reserved_spots" name="Dipesan" fill="#D97706" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="occupied_spots" name="Terisi" fill="#DC2626" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Pie Chart: Sesi per Status */}
                <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6">
                  <h2 className="text-base font-bold text-[#0A1F44] mb-4">
                    Proporsi Status Sesi Evaluasi
                  </h2>
                  <div className="h-[300px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={55}
                          outerRadius={95}
                          paddingAngle={3}
                          label
                        >
                          {pieData.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Line Chart: Tren Skor Evaluasi */}
                <div className="lg:col-span-12 rounded-xl border border-slate-200 bg-white p-6">
                  <h2 className="text-base font-bold text-[#0A1F44] mb-4">
                    Tren Skor Evaluasi Kelayakan Lokasi
                  </h2>
                  <div className="h-[260px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={stats.score_trend}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="spot_code" tick={{ fontSize: 12, fill: '#475569' }} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#475569' }} />
                        <Tooltip />
                        <Legend />
                        <Line
                          type="monotone"
                          dataKey="score"
                          name="Skor Kelayakan"
                          stroke="#0284C7"
                          strokeWidth={3}
                          dot={{ r: 5, fill: '#0A1F44' }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* === TAB 2: KELOLA ZONA === */}
      {subTab === 'zones' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          <form
            onSubmit={handleSaveZone}
            className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#0A1F44]">
                {editingZoneId ? `Ubah Zona #${editingZoneId}` : 'Tambah Zona Bisnis'}
              </h2>
              {editingZoneId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingZoneId(null);
                    setZoneName('');
                    setZoneMarket('');
                    setZoneVertices([]);
                  }}
                  className="text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Batal Ubah
                </button>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                Nama Zona
              </label>
              <input
                type="text"
                required
                value={zoneName}
                onChange={(e) => setZoneName(e.target.value)}
                placeholder="Contoh: Zona Kuliner Pesisir Sungailiat"
                className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-base"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Jenis Komersial
                </label>
                <select
                  value={zoneType}
                  onChange={(e) => setZoneType(e.target.value)}
                  className="h-11 w-full rounded-lg border border-slate-300 px-3 text-base"
                >
                  {COMMERCIAL_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Target Pasar
                </label>
                <input
                  type="text"
                  required
                  value={zoneMarket}
                  onChange={(e) => setZoneMarket(e.target.value)}
                  placeholder="Keluarga / Pelajar"
                  className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-base"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-sm font-semibold text-slate-700">Poligon Batas Zona</label>
                <div className="flex gap-1 rounded-md bg-slate-100 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setZoneInputMode('draw')}
                    className={`rounded px-2.5 py-1 font-semibold cursor-pointer ${
                      zoneInputMode === 'draw' ? 'bg-white text-[#0A1F44]' : 'text-slate-600'
                    }`}
                  >
                    Gambar di Peta
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoneInputMode('geojson')}
                    className={`rounded px-2.5 py-1 font-semibold cursor-pointer ${
                      zoneInputMode === 'geojson' ? 'bg-white text-[#0A1F44]' : 'text-slate-600'
                    }`}
                  >
                    Tempel GeoJSON
                  </button>
                </div>
              </div>

              {zoneInputMode === 'draw' ? (
                <div className="space-y-2">
                  <ZonePolygonDrawerMap
                    existingZones={zones}
                    vertices={zoneVertices}
                    onAddVertex={(pt) => setZoneVertices((prev) => [...prev, pt])}
                  />
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span>Klik peta untuk menambah sudut ({zoneVertices.length} titik dipilih)</span>
                    <button
                      type="button"
                      onClick={() => setZoneVertices([])}
                      className="inline-flex items-center gap-1 font-semibold text-rose-700 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reset Titik
                    </button>
                  </div>
                </div>
              ) : (
                <textarea
                  rows={5}
                  value={zoneGeoJsonText}
                  onChange={(e) => setZoneGeoJsonText(e.target.value)}
                  placeholder='{"type":"Polygon","coordinates":[[[106.114,-1.859],[106.122,-1.859],[106.122,-1.853],[106.114,-1.853],[106.114,-1.859]]]}'
                  className="w-full rounded-lg border border-slate-300 p-3 font-mono text-xs"
                />
              )}
            </div>

            <button
              type="submit"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#0A1F44] text-base font-semibold text-white hover:bg-[#132f63] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              {editingZoneId ? 'Simpan Perubahan Zona' : 'Simpan Zona Baru'}
            </button>
          </form>

          <div className="lg:col-span-7 overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Zona</th>
                    <th className="px-4 py-3 font-semibold">Sektor</th>
                    <th className="px-4 py-3 font-semibold">Target Pasar</th>
                    <th className="px-4 py-3 text-right font-semibold">Titik</th>
                    <th className="px-4 py-3 text-right font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {zones.map((z) => (
                    <tr key={z.zone_id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-semibold text-[#0A1F44]">{z.zone_name}</td>
                      <td className="px-4 py-3">{z.commercial_type}</td>
                      <td className="px-4 py-3 text-slate-600">{z.target_market}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {z.total_spots ?? 0}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingZoneId(z.zone_id);
                            setZoneName(z.zone_name);
                            setZoneType(z.commercial_type);
                            setZoneMarket(z.target_market);
                            setZoneGeoJsonText(JSON.stringify(z.boundary));
                          }}
                          className="mr-2 inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:text-sky-900 cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Ubah
                        </button>
                        {confirmDeleteKey === `zone-${z.zone_id}` ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteZone(z.zone_id)}
                            className="rounded bg-rose-600 px-2 py-1 text-xs font-semibold text-white cursor-pointer"
                          >
                            Konfirmasi Hapus
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(`zone-${z.zone_id}`)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 hover:text-rose-900 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Hapus
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* === TAB 3: KELOLA TITIK === */}
      {subTab === 'spots' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          <form
            onSubmit={handleSaveSpot}
            className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#0A1F44]">
                {editingSpotId ? `Ubah Titik #${editingSpotId}` : 'Tambah Titik Bisnis'}
              </h2>
              {editingSpotId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingSpotId(null);
                    setSpotCode('');
                  }}
                  className="text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  Batal Ubah
                </button>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                Zona Bisnis (Validasi Spasial ST_Contains)
              </label>
              <select
                value={spotZoneId}
                onChange={(e) => setSpotZoneId(Number(e.target.value))}
                className="h-11 w-full rounded-lg border border-slate-300 px-3 text-base"
              >
                {zones.map((z) => (
                  <option key={z.zone_id} value={z.zone_id}>
                    {z.zone_name} ({z.commercial_type})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Kode Titik
                </label>
                <input
                  type="text"
                  required
                  value={spotCode}
                  onChange={(e) => setSpotCode(e.target.value)}
                  placeholder="SPT-013"
                  className="h-11 w-full rounded-lg border border-slate-300 px-3.5 font-mono text-base uppercase"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">Status</label>
                <select
                  value={spotStatus}
                  onChange={(e) => setSpotStatus(e.target.value as SpotStatus)}
                  className="h-11 w-full rounded-lg border border-slate-300 px-3 text-base"
                >
                  <option value="AVAILABLE">Tersedia (AVAILABLE)</option>
                  <option value="RESERVED">Dipesan (RESERVED)</option>
                  <option value="OCCUPIED">Terisi (OCCUPIED)</option>
                  <option value="INACTIVE">Nonaktif (INACTIVE)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                Klik Peta untuk Menentukan Titik Lokasi
              </label>
              <SpotCoordinatePickerMap
                zones={zones}
                selectedZoneId={spotZoneId}
                pickedPoint={spotPoint}
                onPick={setSpotPoint}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Latitude</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={spotPoint.lat}
                  onChange={(e) =>
                    setSpotPoint((prev) => ({ ...prev, lat: Number(e.target.value) }))
                  }
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Longitude</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={spotPoint.lng}
                  onChange={(e) =>
                    setSpotPoint((prev) => ({ ...prev, lng: Number(e.target.value) }))
                  }
                  className="h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm tabular-nums"
                />
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#0A1F44] text-base font-semibold text-white hover:bg-[#132f63] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              {editingSpotId ? 'Simpan Perubahan Titik' : 'Simpan Titik Lokasi'}
            </button>
          </form>

          <div className="lg:col-span-7 overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Kode</th>
                    <th className="px-4 py-3 font-semibold">Zona</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Koordinat</th>
                    <th className="px-4 py-3 text-right font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {spots.map((sp) => (
                    <tr key={sp.spot_id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono font-bold text-[#0A1F44]">
                        {sp.spot_code}
                      </td>
                      <td className="px-4 py-3 text-slate-800">{sp.zone_name}</td>
                      <td className="px-4 py-3">
                        <SpotStatusBadge status={sp.status} />
                      </td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-600">
                        {sp.location.lat.toFixed(5)}, {sp.location.lng.toFixed(5)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSpotId(sp.spot_id);
                            setSpotZoneId(sp.zone_id);
                            setSpotCode(sp.spot_code);
                            setSpotStatus(sp.status);
                            setSpotPoint(sp.location);
                          }}
                          className="mr-2 inline-flex items-center gap-1 text-xs font-semibold text-sky-700 cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Ubah
                        </button>
                        {confirmDeleteKey === `spot-${sp.spot_id}` ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteSpot(sp.spot_id)}
                            className="rounded bg-rose-600 px-2 py-1 text-xs font-semibold text-white cursor-pointer"
                          >
                            Konfirmasi Hapus
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(`spot-${sp.spot_id}`)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Hapus
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* === TAB 4: KELOLA PENGGUNA === */}
      {subTab === 'users' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          <form
            onSubmit={handleSaveUser}
            className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-6 space-y-4"
          >
            <h2 className="text-lg font-bold text-[#0A1F44]">
              {editingUserId ? `Ubah Pengguna #${editingUserId}` : 'Tambah Pengguna Baru'}
            </h2>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                Nama Lengkap
              </label>
              <input
                type="text"
                required
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                placeholder="Contoh: Rendra Pratama"
                className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-base"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                Username
              </label>
              <input
                type="text"
                required={!editingUserId}
                value={userUsername}
                onChange={(e) => setUserUsername(e.target.value)}
                placeholder="rendra_investor"
                className="h-11 w-full rounded-lg border border-slate-300 px-3.5 font-mono text-base"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                Nomor Telepon
              </label>
              <input
                type="tel"
                required
                value={userPhone}
                onChange={(e) => setUserPhone(e.target.value)}
                placeholder="081234567890"
                className="h-11 w-full rounded-lg border border-slate-300 px-3.5 font-mono text-base"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                {editingUserId ? 'Kata Sandi Baru (Opsional)' : 'Kata Sandi'}
              </label>
              <input
                type="password"
                required={!editingUserId}
                minLength={editingUserId && !userPassword ? undefined : 6}
                value={userPassword}
                onChange={(e) => setUserPassword(e.target.value)}
                placeholder={
                  editingUserId ? 'Kosongkan jika tidak diubah' : 'Minimal 6 karakter'
                }
                className="h-11 w-full rounded-lg border border-slate-300 px-3.5 text-base"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">Peran</label>
              <select
                value={userRole}
                onChange={(e) => setUserRole(e.target.value as UserRole)}
                className="h-11 w-full rounded-lg border border-slate-300 px-3 text-base"
              >
                <option value="PELAKU_USAHA">Pelaku Usaha</option>
                <option value="INVESTOR">Pemilik Tempat (Investor)</option>
                <option value="ANALYST">Analis</option>
                <option value="ADMIN">Admin</option>
                <option value="TATA_KOTA">Tata Kota</option>
              </select>
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 h-11 rounded-lg bg-[#0A1F44] text-base font-semibold text-white hover:bg-[#132f63] cursor-pointer"
              >
                {editingUserId ? 'Simpan Perubahan' : 'Tambah Pengguna'}
              </button>
              {editingUserId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingUserId(null);
                    setUserName('');
                    setUserUsername('');
                    setUserPhone('');
                    setUserPassword('');
                  }}
                  className="h-11 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700 cursor-pointer"
                >
                  Batal
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-8 overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">ID</th>
                    <th className="px-4 py-3 font-semibold">Nama Lengkap</th>
                    <th className="px-4 py-3 font-semibold">Username</th>
                    <th className="px-4 py-3 font-semibold">Nomor Telepon</th>
                    <th className="px-4 py-3 font-semibold">Peran</th>
                    <th className="px-4 py-3 text-right font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.filter((u) => u.role === 'PELAKU_USAHA').map((u) => (
                    <tr key={u.user_id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono tabular-nums text-slate-600">
                        #{u.user_id}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">{u.full_name}</td>
                      <td className="px-4 py-3 font-mono text-slate-700">
                        {u.username ? `@${u.username}` : '-'}
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-slate-700">
                        {u.phone_number}
                      </td>
                      <td className="px-4 py-3 font-medium text-[#0A1F44]">
                        {getRoleLabel(u.role)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingUserId(u.user_id);
                            setUserName(u.full_name);
                            setUserUsername(u.username ?? '');
                            setUserPhone(u.phone_number);
                            setUserPassword('');
                            setUserRole(u.role);
                          }}
                          className="mr-2 text-xs font-semibold text-sky-700 cursor-pointer"
                        >
                          Ubah
                        </button>
                        {confirmDeleteKey === `user-${u.user_id}` ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteUser(u.user_id)}
                            className="rounded bg-rose-600 px-2 py-1 text-xs font-semibold text-white cursor-pointer"
                          >
                            Konfirmasi Hapus
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(`user-${u.user_id}`)}
                            className="text-xs font-semibold text-rose-700 cursor-pointer"
                          >
                            Hapus
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* === TAB 5: KELOLA PROFIL PELAKU USAHA === */}
      {subTab === 'investors' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          <form
            onSubmit={handleSaveInvestor}
            className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-6 space-y-4"
          >
            <h2 className="text-lg font-bold text-[#0A1F44]">
              {editingInvestorId ? `Ubah Profil Pelaku Usaha #${editingInvestorId}` : 'Tambah / Atur Profil Pelaku Usaha'}
            </h2>
            {!editingInvestorId && (
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Pilih Pengguna
                </label>
                <select
                  value={investorUserId}
                  onChange={(e) => setInvestorUserId(Number(e.target.value))}
                  className="h-11 w-full rounded-lg border border-slate-300 px-3 text-base"
                >
                  {users.map((u) => (
                    <option key={u.user_id} value={u.user_id}>
                      {u.full_name} ({u.phone_number})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                Anggaran Sewa (Rp)
              </label>
              <input
                type="number"
                min={0}
                step={5000000}
                required
                value={investorBudget}
                onChange={(e) => setInvestorBudget(e.target.value)}
                className="h-11 w-full rounded-lg border border-slate-300 px-3.5 font-mono text-base tabular-nums"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                Sektor Pilihan
              </label>
              <select
                value={investorSector}
                onChange={(e) => setInvestorSector(e.target.value)}
                className="h-11 w-full rounded-lg border border-slate-300 px-3 text-base"
              >
                {COMMERCIAL_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 h-11 rounded-lg bg-[#0A1F44] text-base font-semibold text-white hover:bg-[#132f63] cursor-pointer"
              >
                Simpan Profil Pelaku Usaha
              </button>
              {editingInvestorId && (
                <button
                  type="button"
                  onClick={() => setEditingInvestorId(null)}
                  className="h-11 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700 cursor-pointer"
                >
                  Batal
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-8 overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">ID</th>
                    <th className="px-4 py-3 font-semibold">Nama Pelaku Usaha</th>
                    <th className="px-4 py-3 font-semibold">Telepon</th>
                    <th className="px-4 py-3 font-semibold">Sektor</th>
                    <th className="px-4 py-3 text-right font-semibold">Anggaran</th>
                    <th className="px-4 py-3 text-right font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {investors.map((inv) => (
                    <tr key={inv.investor_id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono tabular-nums text-slate-600">
                        #{inv.investor_id}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">{inv.full_name}</td>
                      <td className="px-4 py-3 font-mono tabular-nums text-slate-600">
                        {inv.phone_number}
                      </td>
                      <td className="px-4 py-3">{inv.preferred_sector}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-[#0A1F44]">
                        {formatRupiah(inv.budget)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingInvestorId(inv.investor_id);
                            setInvestorBudget(String(inv.budget));
                            setInvestorSector(inv.preferred_sector);
                          }}
                          className="mr-2 text-xs font-semibold text-sky-700 cursor-pointer"
                        >
                          Ubah
                        </button>
                        {confirmDeleteKey === `inv-${inv.investor_id}` ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteInvestor(inv.investor_id)}
                            className="rounded bg-rose-600 px-2 py-1 text-xs font-semibold text-white cursor-pointer"
                          >
                            Konfirmasi Hapus
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(`inv-${inv.investor_id}`)}
                            className="text-xs font-semibold text-rose-700 cursor-pointer"
                          >
                            Hapus
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* === TAB 6: KELOLA SESI EVALUASI === */}
      {subTab === 'sessions' && (
        <div className="space-y-4">
          {editingSessionId && (
            <form
              onSubmit={handleUpdateSession}
              className="flex flex-wrap items-end gap-4 rounded-xl border border-sky-200 bg-sky-50/50 p-5"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ubah Sesi #{editingSessionId} — Skor (0–100)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={0.5}
                  value={sessionScore}
                  onChange={(e) => setSessionScore(e.target.value)}
                  className="h-10 w-36 rounded-lg border border-slate-300 bg-white px-3 font-mono text-base tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                <select
                  value={sessionStatus}
                  onChange={(e) => setSessionStatus(e.target.value as SessionStatus)}
                  className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="PENDING">Menunggu (PENDING)</option>
                  <option value="APPROVED">Disetujui (APPROVED)</option>
                  <option value="REJECTED">Ditolak (REJECTED)</option>
                </select>
              </div>
              <button
                type="submit"
                className="h-10 rounded-lg bg-[#0A1F44] px-5 text-sm font-semibold text-white cursor-pointer"
              >
                Simpan Perubahan
              </button>
              <button
                type="button"
                onClick={() => setEditingSessionId(null)}
                className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 cursor-pointer"
              >
                Batal
              </button>
            </form>
          )}

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">ID</th>
                    <th className="px-4 py-3 font-semibold">Titik</th>
                    <th className="px-4 py-3 font-semibold">Zona</th>
                    <th className="px-4 py-3 font-semibold">Pelaku Usaha</th>
                    <th className="px-4 py-3 font-semibold">Tanggal</th>
                    <th className="px-4 py-3 text-right font-semibold">Skor</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 text-right font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sessions.map((s) => (
                    <tr key={s.session_id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono tabular-nums text-slate-600">
                        #{s.session_id}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-[#0A1F44]">
                        {s.spot_code}
                      </td>
                      <td className="px-4 py-3">{s.zone_name}</td>
                      <td className="px-4 py-3">{s.investor_name}</td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-500">
                        {formatDateId(s.evaluation_date)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-[#0A1F44]">
                        {Number(s.score).toFixed(1)}
                      </td>
                      <td className="px-4 py-3">
                        <SessionStatusBadge status={s.status} />
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSessionId(s.session_id);
                            setSessionScore(String(s.score));
                            setSessionStatus(s.status);
                          }}
                          className="mr-2 text-xs font-semibold text-sky-700 cursor-pointer"
                        >
                          Ubah
                        </button>
                        {confirmDeleteKey === `ses-${s.session_id}` ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteSession(s.session_id)}
                            className="rounded bg-rose-600 px-2 py-1 text-xs font-semibold text-white cursor-pointer"
                          >
                            Konfirmasi Hapus
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(`ses-${s.session_id}`)}
                            className="text-xs font-semibold text-rose-700 cursor-pointer"
                          >
                            Hapus
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
      {subTab === 'rentals' && <AdminRentalView />}
    </div>
  );
}
