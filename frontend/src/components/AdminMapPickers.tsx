import { CircleMarker, MapContainer, Polygon, TileLayer, useMapEvents } from 'react-leaflet';
import type { BusinessZone, LatLngPoint } from '../types';
import {
  geoJsonToLeafletPolygon,
  getZoneColor,
  SUNGAILIAT_CENTER,
  SUNGAILIAT_ZOOM,
} from '../utils/formatters';

function PolygonDrawEvents({ onAddVertex }: { onAddVertex: (pt: [number, number]) => void }) {
  useMapEvents({
    click(e) {
      onAddVertex([Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6))]);
    },
  });
  return null;
}

export function ZonePolygonDrawerMap({
  existingZones,
  vertices,
  onAddVertex,
}: {
  existingZones: BusinessZone[];
  vertices: [number, number][];
  onAddVertex: (pt: [number, number]) => void;
}) {
  return (
    <div className="h-[300px] w-full overflow-hidden rounded-lg border border-slate-300">
      <MapContainer center={SUNGAILIAT_CENTER} zoom={SUNGAILIAT_ZOOM} className="h-full w-full">
        <TileLayer
          attribution="&copy; OpenStreetMap"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <PolygonDrawEvents onAddVertex={onAddVertex} />

        {existingZones.map((z) => {
          const coords = geoJsonToLeafletPolygon(z.boundary);
          if (coords.length === 0) return null;
          const colors = getZoneColor(z.commercial_type);
          return (
            <Polygon
              key={z.zone_id}
              positions={coords}
              pathOptions={{ color: colors.stroke, fillColor: colors.fill, fillOpacity: 0.14, weight: 1.5 }}
            />
          );
        })}

        {vertices.length >= 3 && (
          <Polygon
            positions={vertices}
            pathOptions={{ color: '#0284C7', fillColor: '#38BDF8', fillOpacity: 0.35, weight: 2.5 }}
          />
        )}

        {vertices.map((v, idx) => (
          <CircleMarker
            key={`${v[0]}-${v[1]}-${idx}`}
            center={v}
            radius={6}
            pathOptions={{ color: '#0A1F44', fillColor: '#0EA5E9', fillOpacity: 1, weight: 2 }}
          />
        ))}
      </MapContainer>
    </div>
  );
}

function SpotPickEvents({ onPick }: { onPick: (pt: LatLngPoint) => void }) {
  useMapEvents({
    click(e) {
      onPick({
        lat: Number(e.latlng.lat.toFixed(6)),
        lng: Number(e.latlng.lng.toFixed(6)),
      });
    },
  });
  return null;
}

export function SpotCoordinatePickerMap({
  zones,
  selectedZoneId,
  pickedPoint,
  onPick,
}: {
  zones: BusinessZone[];
  selectedZoneId: number;
  pickedPoint: LatLngPoint | null;
  onPick: (pt: LatLngPoint) => void;
}) {
  return (
    <div className="h-[280px] w-full overflow-hidden rounded-lg border border-slate-300">
      <MapContainer center={SUNGAILIAT_CENTER} zoom={SUNGAILIAT_ZOOM} className="h-full w-full">
        <TileLayer
          attribution="&copy; OpenStreetMap"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <SpotPickEvents onPick={onPick} />

        {zones.map((z) => {
          const coords = geoJsonToLeafletPolygon(z.boundary);
          if (coords.length === 0) return null;
          const isTarget = z.zone_id === selectedZoneId;
          return (
            <Polygon
              key={z.zone_id}
              positions={coords}
              pathOptions={{
                color: isTarget ? '#0284C7' : '#64748B',
                fillColor: isTarget ? '#38BDF8' : '#CBD5E1',
                fillOpacity: isTarget ? 0.32 : 0.12,
                weight: isTarget ? 2.5 : 1,
              }}
            />
          );
        })}

        {pickedPoint && (
          <CircleMarker
            center={[pickedPoint.lat, pickedPoint.lng]}
            radius={9}
            pathOptions={{ color: '#ffffff', fillColor: '#0A1F44', fillOpacity: 1, weight: 2.5 }}
          />
        )}
      </MapContainer>
    </div>
  );
}
