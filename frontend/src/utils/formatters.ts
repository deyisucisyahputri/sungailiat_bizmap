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
      return 'Investor';
    case 'CUSTOMER':
      return 'Pelanggan';
    case 'ANALYST':
      return 'Analis';
    case 'ADMIN':
      return 'Admin Tata Kota';
    default:
      return role;
  }
}

export function getScoreCategory(score: number): 'Sangat Layak' | 'Layak' | 'Kurang Layak' {
  if (score >= 75) return 'Sangat Layak';
  if (score >= 50) return 'Layak';
  return 'Kurang Layak';
}

const KIOSK_PRICING_MAP: Record<
  string,
  {
    unit_type: string;
    dimensions: string;
    monthly_price: number;
    yearly_price: number;
    owner_name: string;
    owner_role: string;
    owner_phone: string;
  }
> = {
  'SPT-001': { unit_type: 'Kios Pasar Utama', dimensions: '3 × 4 m (12 m²)', monthly_price: 2200000, yearly_price: 24000000, owner_name: 'H. Arman Syahputra', owner_role: 'Pemilik Kios Pasar Kite', owner_phone: '081271880101' },
  'SPT-002': { unit_type: 'Kios Blok Depan', dimensions: '4 × 4 m (16 m²)', monthly_price: 2800000, yearly_price: 30000000, owner_name: 'Hj. Nuraini Hakim', owner_role: 'Pemilik Kios Blok Depan', owner_phone: '081367440102' },
  'SPT-003': { unit_type: 'Lapak Retail Tengah', dimensions: '2,5 × 3 m (7,5 m²)', monthly_price: 1450000, yearly_price: 15600000, owner_name: 'Bapak Hendra Wijaya', owner_role: 'Pengelola Lapak Retail', owner_phone: '085268910103' },
  'SPT-004': { unit_type: 'Lapak Kuliner Kampus', dimensions: '3 × 3 m (9 m²)', monthly_price: 1600000, yearly_price: 17500000, owner_name: 'Ibu Sari Dewi', owner_role: 'Pemilik Lapak Sri Menanti', owner_phone: '081273550104' },
  'SPT-005': { unit_type: 'Kios Kafe Sri Menanti', dimensions: '3,5 × 4 m (14 m²)', monthly_price: 2100000, yearly_price: 23000000, owner_name: 'Dimas Pratama', owner_role: 'Pemilik Kios Kafe', owner_phone: '082180110105' },
  'SPT-006': { unit_type: 'Lapak Pujasera Pelajar', dimensions: '2,5 × 3 m (7,5 m²)', monthly_price: 1400000, yearly_price: 15000000, owner_name: 'Ibu Ratna Sari', owner_role: 'Pengelola Pujasera', owner_phone: '081377220106' },
  'SPT-007': { unit_type: 'Kios Ruko Sudirman', dimensions: '4 × 6 m (24 m²)', monthly_price: 3800000, yearly_price: 42000000, owner_name: 'Bapak Rudianto Tan', owner_role: 'Pemilik Ruko Sudirman', owner_phone: '081171700107' },
  'SPT-008': { unit_type: 'Kios Layanan Jasa', dimensions: '3,5 × 5 m (17,5 m²)', monthly_price: 3100000, yearly_price: 34000000, owner_name: 'Ibu Kurniawati', owner_role: 'Pemilik Kios Jasa', owner_phone: '081278900108' },
  'SPT-009': { unit_type: 'Ruko Koridor Utama', dimensions: '4 × 8 m (32 m²)', monthly_price: 4500000, yearly_price: 48000000, owner_name: 'Bapak Darmawan Putra', owner_role: 'Pemilik Ruko Utama', owner_phone: '081178400109' },
  'SPT-010': { unit_type: 'Paviliun Kuliner Pantai', dimensions: '4 × 4 m (16 m²)', monthly_price: 2600000, yearly_price: 28500000, owner_name: 'Bapak Zulkifli', owner_role: 'Pengelola Paviliun Matras', owner_phone: '082281330110' },
  'SPT-011': { unit_type: 'Kios Suvenir Wisata', dimensions: '3 × 4 m (12 m²)', monthly_price: 1950000, yearly_price: 21000000, owner_name: 'Ibu Melati Pesisir', owner_role: 'Pemilik Kios Wisata', owner_phone: '085379440111' },
  'SPT-012': { unit_type: 'Lapak Tepi Pantai Matras', dimensions: '3 × 3 m (9 m²)', monthly_price: 1700000, yearly_price: 18500000, owner_name: 'Bapak Johan Bangka', owner_role: 'Pengelola Lapak Pantai', owner_phone: '081369550112' },
};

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
  const catalogFallback = KIOSK_PRICING_MAP[spot.spot_code];
  if (spot.monthly_price && spot.yearly_price && spot.unit_type && spot.dimensions) {
    return {
      unit_type: spot.unit_type,
      dimensions: spot.dimensions,
      monthly_price: spot.monthly_price,
      yearly_price: spot.yearly_price,
      owner_name: spot.owner_name || catalogFallback?.owner_name || 'Pengelola Kios Sungailiat',
      owner_role: spot.owner_role || catalogFallback?.owner_role || 'Pemilik / Pengelola Kios',
      owner_phone: spot.owner_phone || catalogFallback?.owner_phone || '081271000200',
    };
  }
  if (catalogFallback) {
    return catalogFallback;
  }
  return {
    unit_type: spot.commercial_type ? `Kios ${spot.commercial_type}` : 'Kios Usaha',
    dimensions: '3 × 4 m (12 m²)',
    monthly_price: 2000000,
    yearly_price: 22000000,
    owner_name: 'Pengelola Kios Sungailiat',
    owner_role: 'Pemilik / Pengelola Kios',
    owner_phone: '081271000200',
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
