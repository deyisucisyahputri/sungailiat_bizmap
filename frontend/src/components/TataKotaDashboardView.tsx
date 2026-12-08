import { BarChart3, MapPinned } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  CircleMarker,
  MapContainer,
  Polygon,
  TileLayer,
  Tooltip,
} from 'react-leaflet';
import { api } from '../services/api';
import type { BusinessSpot, BusinessZone, DashboardStats } from '../types';
import { geoJsonToLeafletPolygon, getZoneColor, SUNGAILIAT_CENTER, SUNGAILIAT_ZOOM } from '../utils/formatters';

interface TataKotaDashboardViewProps {
  zones: BusinessZone[];
  spots: BusinessSpot[];
}

export function TataKotaDashboardView({ zones, spots }: TataKotaDashboardViewProps) {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api.stats
      .get()
      .then((data) => {
        if (active) setStats(data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Gagal memuat laporan zonasi');
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-[#0A1F44]">Dasbor Tata Kota</h1>
        <p className="mt-1 text-base text-slate-600">
          Pemantauan zonasi dan okupansi. Tampilan ini hanya-baca dan tidak memuat data pembayaran.
        </p>
      </header>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['Zona Komersial', stats?.totals.zones ?? zones.length],
          ['Total Titik Usaha', stats?.totals.spots ?? spots.length],
          ['Titik Terisi', stats?.spots_per_status.OCCUPIED ?? 0],
          ['Titik Tersedia', stats?.spots_per_status.AVAILABLE ?? 0],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-sm font-medium text-slate-500">{label}</p>
            <p className="mt-1 text-2xl font-bold text-[#0A1F44]">{value}</p>
          </div>
        ))}
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-4">
          <MapPinned className="h-5 w-5 text-sky-700" />
          <h2 className="text-lg font-bold text-[#0A1F44]">Peta Pemantauan Wilayah</h2>
        </div>
        <div className="h-[480px]">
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
            {zones.map((zone) => {
              const points = geoJsonToLeafletPolygon(zone.boundary);
              if (!points.length) return null;
              const colors = getZoneColor(zone.commercial_type);
              return (
                <Polygon
                  key={zone.zone_id}
                  positions={points}
                  pathOptions={{
                    color: colors.stroke,
                    fillColor: colors.fill,
                    fillOpacity: 0.18,
                    weight: 2,
                  }}
                >
                  <Tooltip sticky>{zone.zone_name}</Tooltip>
                </Polygon>
              );
            })}
            {spots.map((spot) => (
              <CircleMarker
                key={spot.spot_id}
                center={[spot.location.lat, spot.location.lng]}
                radius={7}
                pathOptions={{
                  color: '#ffffff',
                  weight: 2,
                  fillColor:
                    spot.status === 'AVAILABLE'
                      ? '#059669'
                      : spot.status === 'RESERVED'
                        ? '#D97706'
                        : '#475569',
                  fillOpacity: 0.95,
                }}
              >
                <Tooltip>{spot.spot_code} · {spot.status}</Tooltip>
              </CircleMarker>
            ))}
          </MapContainer>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-sky-700" />
          <h2 className="text-lg font-bold text-[#0A1F44]">Okupansi dan Kepadatan per Zona</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-2 pr-4">Zona</th>
                <th className="py-2 pr-4">Sektor</th>
                <th className="py-2 pr-4">Total Titik</th>
                <th className="py-2 pr-4">Terisi</th>
                <th className="py-2 pr-4">Tersedia</th>
                <th className="py-2">Okupansi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(stats?.spots_per_zone || []).map((zone) => {
                const occupied = zone.occupied_spots + zone.reserved_spots;
                const occupancy = zone.total_spots
                  ? Math.round((occupied / zone.total_spots) * 100)
                  : 0;
                return (
                  <tr key={zone.zone_id}>
                    <td className="py-3 pr-4 font-semibold text-[#0A1F44]">{zone.zone_name}</td>
                    <td className="py-3 pr-4">{zone.commercial_type}</td>
                    <td className="py-3 pr-4">{zone.total_spots} unit</td>
                    <td className="py-3 pr-4">{zone.occupied_spots + zone.reserved_spots}</td>
                    <td className="py-3 pr-4">{zone.available_spots}</td>
                    <td className="py-3 font-semibold">{occupancy}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
