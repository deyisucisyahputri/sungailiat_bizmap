import type { GeoJsonPolygon, SessionStatus, SpotStatus, UserRole } from '../types';

export const SUNGAILIAT_CENTER: [number, number] = [-1.853, 106.124];
export const SUNGAILIAT_ZOOM = 13;

export const COMMERCIAL_TYPES = ['Kuliner', 'Retail', 'Jasa', 'Wisata'];

export const ZONE_COLORS: Record<string, { stroke: string; fill: string; label: string }> = {
  Kuliner: { stroke: '#0284C7', fill: '#38BDF8', label: 'Kuliner' },
  Retail: { stroke: '#0A1F44', fill: '#1E3A8A', label: 'Retail' },
  Jasa: { stroke: '#0D9488', fill: '#2DD4BF', label: 'Jasa' },
  Wisata: { stroke: '#D97706', fill: '#FBBF24', label: 'Wisata' },
};

export function getZoneColor(commercialType: string) {
  return (
    ZONE_COLORS[commercialType] || {
      stroke: '#475569',
      fill: '#94A3B8',
      label: commercialType || 'Lainnya',
    }
  );
}

export function geoJsonToLeafletPolygon(boundary?: GeoJsonPolygon | null): [number, number][] {
  if (!boundary || boundary.type !== 'Polygon' || !Array.isArray(boundary.coordinates?.[0])) {
    return [];
  }
  return boundary.coordinates[0].map(([lng, lat]) => {
    // Pastikan urutan [lat, lng] untuk Leaflet (Sungailiat: lat ~ -1.85, lng ~ 106.12)
    if (Math.abs(lng) <= 90 && Math.abs(lat) > 90) {
      return [Number(lng), Number(lat)];
    }
    return [Number(lat), Number(lng)];
  });
}

export function leafletPolygonToGeoJson(coords: [number, number][]): GeoJsonPolygon {
  const ring = coords.map(([lat, lng]) => [Number(lng.toFixed(6)), Number(lat.toFixed(6))]);
  if (ring.length >= 3) {
    const first = ring[0];
    const last = ring[ring.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) {
      ring.push([first[0], first[1]]);
    }
  }
  return {
    type: 'Polygon',
    coordinates: [ring],
  };
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));
}

export function formatDateId(dateInput: string): string {
  if (!dateInput) return '-';
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return dateInput;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDistance(meters?: number): string {
  if (meters === undefined || meters === null) return '-';
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(2)} km`;
}

export function getSpotStatusLabel(status: SpotStatus): string {
  switch (status) {
    case 'AVAILABLE':
      return 'Tersedia';
    case 'OCCUPIED':
      return 'Terisi';
    case 'RESERVED':
      return 'Dipesan';
    case 'INACTIVE':
      return 'Nonaktif';
    default:
      return status;
  }
}

export function getSessionStatusLabel(status: SessionStatus): string {
  switch (status) {
    case 'PENDING':
      return 'Menunggu';
    case 'APPROVED':
      return 'Disetujui';
    case 'REJECTED':
      return 'Ditolak';
    default:
      return status;
  }
}

export function getRoleLabel(role: UserRole): string {
  switch (role) {
    case 'INVESTOR':
      return 'Pemilik Tempat (Investor)';
    case 'PELAKU_USAHA':
      return 'Pelaku Usaha';
    case 'ANALYST':
      return 'Analis';
    case 'ADMIN':
      return 'Admin';
    case 'TATA_KOTA':
      return 'Tata Kota';
    default:
      return role;
  }
}

export function canViewKioskDetails(role?: UserRole): boolean {
  return role === 'PELAKU_USAHA' || role === 'ADMIN';
}

export function getScoreCategory(score: number): 'Sangat Layak' | 'Layak' | 'Kurang Layak' {
  if (score >= 75) return 'Sangat Layak';
  if (score >= 50) return 'Layak';
  return 'Kurang Layak';
}

export function resolveKioskInfo(spot: {
  spot_code: string;
  commercial_type?: string;
  unit_type?: string;
  dimensions?: string;
  monthly_price?: number;
  yearly_price?: number;
  owner_name?: string;
  owner_role?: string;
  owner_phone?: string;
}) {
  return {
    unit_type: spot.unit_type || (spot.commercial_type ? `Kios ${spot.commercial_type}` : 'Kios Usaha'),
    dimensions: spot.dimensions || '-',
    monthly_price: spot.monthly_price ?? 0,
    yearly_price: spot.yearly_price ?? 0,
    owner_name: spot.owner_name || 'Pengelola Kios',
    owner_role: spot.owner_role || 'Pengelola Kios',
    owner_phone: spot.owner_phone || '',
  };
}

export function toWhatsAppUrl(phone: string, spotCode: string): string {
  const digits = String(phone || '').replace(/[^0-9]/g, '');
  const intl = digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
  const text = encodeURIComponent(
    `Halo, saya tertarik dengan informasi sewa kios/lapak ${spotCode} di Sungailiat BizMap. Apakah unit ini masih tersedia?`
  );
  return `https://wa.me/${intl}?text=${text}`;
}
