import L from 'leaflet';
import {
  Compass,
  Crosshair,
  Eye,
  Layers,
  LocateFixed,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  UserRound,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  CircleMarker,
  MapContainer,
  Marker,
  Polygon,
  Popup,
  TileLayer,
  Tooltip,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import type { BusinessSpot, BusinessZone, LatLngPoint } from '../types';
import {
  formatDistance,
  canViewKioskDetails,
  formatRupiah,
  geoJsonToLeafletPolygon,
  getSpotStatusLabel,
  getZoneColor,
  resolveKioskInfo,
  SUNGAILIAT_CENTER,
  SUNGAILIAT_ZOOM,
  toWhatsAppUrl,
} from '../utils/formatters';
import { SpotStatusBadge } from './StatusBadge';

interface BusinessMapViewProps {
  zones: BusinessZone[];
  spots: BusinessSpot[];
  onInspectSpot: (spotId: number) => void;
  focusPoint?: LatLngPoint | null;
}

const referencePinIcon = L.divIcon({
  className: 'bizmap-ref-pin',
  html: `<div style="width:26px;height:26px;border-radius:9999px;background:#0284C7;border:3px solid #ffffff;box-shadow:0 4px 12px rgba(10,31,68,0.35);"></div>`,
  iconSize: [26, 26],
  iconAnchor: [13, 13],
});

function MapViewportController({ center }: { center: LatLngPoint | null | undefined }) {
  const map = useMap();
  useEffect(() => {
    if (center) {
      map.flyTo([center.lat, center.lng], 15, { duration: 0.7 });
    }
  }, [center, map]);
  return null;
}

function NearestClickHandler({
  enabled,
  onPickPoint,
}: {
  enabled: boolean;
  onPickPoint: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click(e) {
      if (enabled) {
        onPickPoint(e.latlng.lat, e.latlng.lng);
      }
    },
  });
  return null;
}

export function BusinessMapView({
  zones,
  spots,
  onInspectSpot,
  focusPoint,
}: BusinessMapViewProps) {
  const { user, isAuthenticated } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const [showZones, setShowZones] = useState(true);
  const [showSpots, setShowSpots] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'AVAILABLE' | 'OCCUPIED' | 'RESERVED'>(
    'ALL'
  );
  const [nearestMode, setNearestMode] = useState(false);
  const [referencePoint, setReferencePoint] = useState<LatLngPoint | null>(null);
  const [nearestSpots, setNearestSpots] = useState<BusinessSpot[]>([]);
  const [loadingNearest, setLoadingNearest] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [flyTarget, setFlyTarget] = useState<LatLngPoint | null>(focusPoint || null);

  useEffect(() => {
    if (focusPoint) setFlyTarget(focusPoint);
  }, [focusPoint]);

  const filteredSpots =
    statusFilter === 'ALL' ? spots : spots.filter((s) => s.status === statusFilter);

  const runNearestSearch = async (lat: number, lng: number) => {
    setReferencePoint({ lat, lng });
    setFlyTarget({ lat, lng });
    setLoadingNearest(true);
    setGeoError(null);
    try {
      const results = await api.spots.nearest(lat, lng, 5);
      setNearestSpots(results);
    } catch (err) {
      setGeoError(err instanceof Error ? err.message : 'Gagal menghitung titik terdekat');
    } finally {
      setLoadingNearest(false);
    }
  };

  const handleUseMyLocation = () => {
    setGeoError(null);
    if (!navigator.geolocation) {
      setGeoError('Browser Anda tidak mendukung fitur geolokasi.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setNearestMode(true);
        runNearestSearch(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        // Fallback ke pusat Sungailiat jika izin lokasi ditolak pada preview
        setGeoError(
          'Izin lokasi browser tidak aktif. Menampilkan analisis dari pusat Kota Sungailiat (-1.8530, 106.1240).'
        );
        setNearestMode(true);
        runNearestSearch(SUNGAILIAT_CENTER[0], SUNGAILIAT_CENTER[1]);
      },
      { timeout: 6000 }
    );
  };

  const clearNearest = () => {
    setNearestMode(false);
    setReferencePoint(null);
    setNearestSpots([]);
    setGeoError(null);
  };

  const getMarkerColors = (status: BusinessSpot['status']) => {
    if (status === 'AVAILABLE') return { color: '#15803D', fillColor: '#22C55E' };
    if (status === 'RESERVED') return { color: '#B45309', fillColor: '#FACC15' };
    return { color: '#B91C1C', fillColor: '#EF4444' };
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 space-y-5">
      {/* Header Ringkas & Kontrol Peta */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0A1F44]">
            Peta Bisnis Geospasial Kota Sungailiat
          </h1>
          <p className="mt-1 text-base text-slate-600">
            Visualisasi poligon zona komersial, status titik usaha, dan analisis jarak terdekat.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setNearestMode((prev) => !prev)}
            className={`inline-flex h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              nearestMode
                ? 'bg-sky-600 text-white'
                : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
            }`}
          >
            <Crosshair className="h-4 w-4" />
            {nearestMode ? 'Mode Pilih Peta Aktif' : 'Cari 5 Titik Terdekat'}
          </button>

          <button
            type="button"
            onClick={handleUseMyLocation}
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#0A1F44] px-4 text-sm font-semibold text-white hover:bg-[#132f63] transition-colors cursor-pointer whitespace-nowrap"
          >
            <LocateFixed className="h-4 w-4" />
            Gunakan Lokasi Saya
          </button>
        </div>
      </div>

      {/* Bilah Filter & Lapisan Peta */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex items-center gap-1.5 text-sm font-semibold text-[#0A1F44]">
            <Layers className="h-4 w-4 text-sky-600" />
            Lapisan Peta:
          </span>
          <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={showZones}
              onChange={(e) => setShowZones(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#0A1F44] focus:ring-sky-500"
            />
            Poligon Zona ({zones.length})
          </label>
          <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={showSpots}
              onChange={(e) => setShowSpots(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#0A1F44] focus:ring-sky-500"
            />
            Titik Bisnis ({filteredSpots.length})
          </label>
        </div>

        {/* Segmented Status Filter */}
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {[
            { id: 'ALL', label: 'Semua' },
            { id: 'AVAILABLE', label: 'Tersedia' },
            { id: 'RESERVED', label: 'Dipesan' },
            { id: 'OCCUPIED', label: 'Terisi' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setStatusFilter(opt.id as typeof statusFilter)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === opt.id
                  ? 'bg-white text-[#0A1F44] font-semibold shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {nearestMode && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-950">
          <div className="flex items-center gap-2">
            <Compass className="h-5 w-5 text-sky-600 shrink-0" />
            <span>
              <strong>Analisis Lokasi Terdekat Aktif:</strong> Klik titik mana saja pada peta
              Sungailiat untuk menghitung 5 titik usaha <strong>Tersedia</strong> terdekat
              (metode <span className="font-mono">ST_Distance_Sphere</span>).
            </span>
          </div>
          <button
            type="button"
            onClick={clearNearest}
            className="inline-flex items-center gap-1 rounded-md border border-sky-300 bg-white px-3 py-1 text-xs font-semibold text-sky-900 hover:bg-sky-100 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
            Tutup Analisis
          </button>
        </div>
      )}

      {geoError && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {geoError}
        </div>
      )}

      {/* Grid Utama: Peta + Panel Samping Legenda / Hasil Terdekat */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div
          className={`${
            nearestSpots.length > 0 || loadingNearest ? 'lg:col-span-8' : 'lg:col-span-9'
          } overflow-hidden rounded-xl border border-slate-200 bg-white`}
        >
          <div className="h-[540px] w-full relative">
            <MapContainer
              center={SUNGAILIAT_CENTER}
              zoom={SUNGAILIAT_ZOOM}
              scrollWheelZoom
              className="h-full w-full"
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />

              <MapViewportController center={flyTarget} />
              <NearestClickHandler enabled={nearestMode} onPickPoint={runNearestSearch} />

              {showZones &&
                zones.map((zone) => {
                  const positions = geoJsonToLeafletPolygon(zone.boundary);
                  if (positions.length === 0) return null;
                  const colors = getZoneColor(zone.commercial_type);
                  return (
                    <Polygon
                      key={zone.zone_id}
                      positions={positions}
                      pathOptions={{
                        color: colors.stroke,
                        fillColor: colors.fill,
                        fillOpacity: 0.22,
                        weight: 2,
                      }}
                    >
                      <Tooltip sticky>
                        <div className="text-sm">
                          <div className="font-bold text-[#0A1F44]">{zone.zone_name}</div>
                          <div className="text-slate-600">
                            {zone.commercial_type} · {zone.target_market}
                          </div>
                        </div>
                      </Tooltip>
                    </Polygon>
                  );
                })}

              {showSpots &&
                filteredSpots.map((spot) => {
                  const palette = getMarkerColors(spot.status);
                  const kiosk = canViewKioskDetails(user?.role) ? resolveKioskInfo(spot) : null;
                  return (
                    <CircleMarker
                      key={spot.spot_id}
                      center={[spot.location.lat, spot.location.lng]}
                      radius={10}
                      pathOptions={{
                        color: '#ffffff',
                        weight: 2.5,
                        fillColor: palette.fillColor,
                        fillOpacity: 0.95,
                      }}
                    >
                      <Popup minWidth={260}>
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-base font-bold text-[#0A1F44]">
                              {spot.spot_code}
                            </span>
                            <SpotStatusBadge status={spot.status} />
                          </div>
                          <div className="space-y-1 text-sm text-slate-700 border-t border-slate-100 pt-2">
                            <p className="font-semibold text-slate-900">
                              {kiosk ? `${kiosk.unit_type} · ${kiosk.dimensions}` : spot.zone_name}
                            </p>
                            {kiosk && (
                              <p className="font-mono tabular-nums font-bold text-[#0A1F44]">
                                {formatRupiah(kiosk.monthly_price)}/bln{' '}
                                <span className="text-xs font-normal text-slate-500">
                                  ({formatRupiah(kiosk.yearly_price)}/thn)
                                </span>
                              </p>
                            )}
                            <p className="text-xs text-slate-500">
                              Sektor: {spot.commercial_type} · {spot.target_market}
                            </p>
                            {isAuthenticated && kiosk ? (
                              <div className="space-y-1 border-t border-slate-100 pt-1.5">
                                <p className="font-mono text-xs text-slate-500 tabular-nums">
                                  {spot.location.lat.toFixed(5)}, {spot.location.lng.toFixed(5)}
                                </p>
                                <p className="flex items-center gap-1 text-xs font-semibold text-slate-800">
                                  <UserRound className="h-3.5 w-3.5 text-sky-600" />
                                  {kiosk.owner_name}
                                </p>
                                <div className="flex items-center gap-2 text-xs">
                                  <a
                                    href={`tel:${kiosk.owner_phone}`}
                                    className="inline-flex items-center gap-1 font-mono font-medium text-sky-700 hover:underline"
                                  >
                                    <Phone className="h-3 w-3" />
                                    {kiosk.owner_phone}
                                  </a>
                                  <a
                                    href={toWhatsAppUrl(kiosk.owner_phone, spot.spot_code)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
                                  >
                                    <MessageCircle className="h-3 w-3" />
                                    WhatsApp
                                  </a>
                                </div>
                              </div>
                            ) : (
                              <p className="text-xs font-medium text-sky-700">
                                Daftar untuk melihat detail kios
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-2 pt-1">
                            {!isAdmin && (
                              <button
                                type="button"
                                onClick={() => onInspectSpot(spot.spot_id)}
                                className="flex-1 rounded-lg bg-[#0A1F44] px-3 py-2 text-xs font-semibold text-white hover:bg-[#132f63] cursor-pointer"
                              >
                                {isAuthenticated
                                  ? user?.role === 'PELAKU_USAHA'
                                    ? 'Ajukan Evaluasi'
                                    : 'Lihat Detail'
                                  : 'Daftar untuk Melihat Detail'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onInspectSpot(spot.spot_id)}
                              className={`inline-flex items-center justify-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer ${
                                isAdmin
                                  ? 'flex-1 bg-[#0A1F44] text-white hover:bg-[#132f63]'
                                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              <Eye className="h-3.5 w-3.5" />
                              {isAdmin ? 'Detail & Kontak Kios' : 'Detail'}
                            </button>
                          </div>
                        </div>
                      </Popup>
                    </CircleMarker>
                  );
                })}

              {referencePoint && (
                <Marker position={[referencePoint.lat, referencePoint.lng]} icon={referencePinIcon}>
                  <Popup>
                    <div className="text-sm">
                      <p className="font-bold text-[#0A1F44]">Titik Acuan Pencarian</p>
                      <p className="font-mono text-xs text-slate-600 tabular-nums">
                        {referencePoint.lat.toFixed(5)}, {referencePoint.lng.toFixed(5)}
                      </p>
                    </div>
                  </Popup>
                </Marker>
              )}
            </MapContainer>
          </div>
        </div>

        {/* Panel Samping: Hasil Terdekat & Legenda */}
        <div
          className={`${
            nearestSpots.length > 0 || loadingNearest ? 'lg:col-span-4' : 'lg:col-span-3'
          } space-y-5`}
        >
          {(nearestSpots.length > 0 || loadingNearest) && (
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="text-base font-bold text-[#0A1F44]">
                  5 Titik Tersedia Terdekat
                </h2>
                <button
                  type="button"
                  onClick={clearNearest}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
                >
                  Reset
                </button>
              </div>
              {loadingNearest ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="h-16 animate-pulse rounded-lg bg-slate-100" />
                  ))}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {nearestSpots.map((spot, idx) => (
                    <div
                      key={spot.spot_id}
                      className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 hover:border-sky-400 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setFlyTarget(spot.location)}
                          className="flex items-center gap-2 text-left cursor-pointer"
                        >
                          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#0A1F44] text-xs font-bold text-white tabular-nums">
                            {idx + 1}
                          </span>
                          <span className="font-mono text-sm font-bold text-[#0A1F44]">
                            {spot.spot_code}
                          </span>
                        </button>
                        <span className="inline-flex items-center gap-1 font-mono text-sm font-semibold text-sky-700 tabular-nums">
                          <Navigation className="h-3.5 w-3.5" />
                          {formatDistance(spot.distance_meters)}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm text-slate-700">
                        {spot.zone_name} · {spot.commercial_type}
                      </p>
                      <div className="mt-2.5 flex items-center justify-between">
                        <span className="text-xs text-slate-500">{spot.target_market}</span>
                        <button
                          type="button"
                          onClick={() => onInspectSpot(spot.spot_id)}
                          className="text-xs font-semibold text-sky-700 hover:text-sky-900 cursor-pointer"
                        >
                          {isAdmin ? 'Detail & Kontak →' : 'Evaluasi Lokasi →'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Legenda Peta */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-5">
            <div>
              <h2 className="text-base font-bold text-[#0A1F44] mb-3">Legenda Status Titik</h2>
              <div className="space-y-2.5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2.5 text-slate-700">
                    <span className="h-3.5 w-3.5 rounded-full bg-emerald-500 ring-2 ring-emerald-200" />
                    {getSpotStatusLabel('AVAILABLE')}
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {spots.filter((s) => s.status === 'AVAILABLE').length}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2.5 text-slate-700">
                    <span className="h-3.5 w-3.5 rounded-full bg-amber-400 ring-2 ring-amber-200" />
                    {getSpotStatusLabel('RESERVED')}
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {spots.filter((s) => s.status === 'RESERVED').length}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2.5 text-slate-700">
                    <span className="h-3.5 w-3.5 rounded-full bg-rose-500 ring-2 ring-rose-200" />
                    {getSpotStatusLabel('OCCUPIED')}
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {spots.filter((s) => s.status === 'OCCUPIED').length}
                  </span>
                </div>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <h3 className="text-base font-bold text-[#0A1F44] mb-3">Warna Sektor Zona</h3>
              <div className="space-y-2 text-sm">
                {['Kuliner', 'Retail', 'Jasa', 'Wisata'].map((sector) => {
                  const color = getZoneColor(sector);
                  return (
                    <div key={sector} className="flex items-center justify-between">
                      <span className="flex items-center gap-2.5 text-slate-700">
                        <span
                          className="h-3.5 w-3.5 rounded-sm border"
                          style={{
                            borderColor: color.stroke,
                            backgroundColor: color.fill,
                            opacity: 0.75,
                          }}
                        />
                        {sector}
                      </span>
                      <span className="font-mono tabular-nums text-xs text-slate-500">
                        {zones.filter((z) => z.commercial_type === sector).length} zona
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4 text-sm text-slate-600">
              <p className="flex items-start gap-2">
                <MapPin className="h-4 w-4 text-sky-600 shrink-0 mt-0.5" />
                <span>
                  Pusat peta: Kota Sungailiat, Kab. Bangka (
                  <span className="font-mono text-xs">-1.8530, 106.1240</span>)
                </span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
