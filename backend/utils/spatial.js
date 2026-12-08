/**
 * Menghitung estimasi tarif sewa kios/lapak dan kontak pemilik berdasarkan kode titik & sektor komersial
 * tanpa mengubah skema kolom tabel business_spots di MySQL.
 */
export function getKioskPricing(spotCode, commercialType) {
  const catalog = {
    'SPT-001': {
      unit_type: 'Kios Pasar Utama',
      dimensions: '3 × 4 m (12 m²)',
      monthly_price: 2200000,
      yearly_price: 24000000,
      owner_name: 'H. Arman Syahputra',
      owner_role: 'Pemilik Kios Pasar Kite',
      owner_phone: '081271880101',
    },
    'SPT-002': {
      unit_type: 'Kios Blok Depan',
      dimensions: '4 × 4 m (16 m²)',
      monthly_price: 2800000,
      yearly_price: 30000000,
      owner_name: 'Hj. Nuraini Hakim',
      owner_role: 'Pemilik Kios Blok Depan',
      owner_phone: '081367440102',
    },
    'SPT-003': {
      unit_type: 'Lapak Retail Tengah',
      dimensions: '2,5 × 3 m (7,5 m²)',
      monthly_price: 1450000,
      yearly_price: 15600000,
      owner_name: 'Bapak Hendra Wijaya',
      owner_role: 'Pengelola Lapak Retail',
      owner_phone: '085268910103',
    },
    'SPT-004': {
      unit_type: 'Lapak Kuliner Kampus',
      dimensions: '3 × 3 m (9 m²)',
      monthly_price: 1600000,
      yearly_price: 17500000,
      owner_name: 'Ibu Sari Dewi',
      owner_role: 'Pemilik Lapak Sri Menanti',
      owner_phone: '081273550104',
    },
    'SPT-005': {
      unit_type: 'Kios Kafe Sri Menanti',
      dimensions: '3,5 × 4 m (14 m²)',
      monthly_price: 2100000,
      yearly_price: 23000000,
      owner_name: 'Dimas Pratama',
      owner_role: 'Pemilik Kios Kafe',
      owner_phone: '082180110105',
    },
    'SPT-006': {
      unit_type: 'Lapak Pujasera Pelajar',
      dimensions: '2,5 × 3 m (7,5 m²)',
      monthly_price: 1400000,
      yearly_price: 15000000,
      owner_name: 'Ibu Ratna Sari',
      owner_role: 'Pengelola Pujasera',
      owner_phone: '081377220106',
    },
    'SPT-007': {
      unit_type: 'Kios Ruko Sudirman',
      dimensions: '4 × 6 m (24 m²)',
      monthly_price: 3800000,
      yearly_price: 42000000,
      owner_name: 'Bapak Rudianto Tan',
      owner_role: 'Pemilik Ruko Sudirman',
      owner_phone: '081171700107',
    },
    'SPT-008': {
      unit_type: 'Kios Layanan Jasa',
      dimensions: '3,5 × 5 m (17,5 m²)',
      monthly_price: 3100000,
      yearly_price: 34000000,
      owner_name: 'Ibu Kurniawati',
      owner_role: 'Pemilik Kios Jasa',
      owner_phone: '081278900108',
    },
    'SPT-009': {
      unit_type: 'Ruko Koridor Utama',
      dimensions: '4 × 8 m (32 m²)',
      monthly_price: 4500000,
      yearly_price: 48000000,
      owner_name: 'Bapak Darmawan Putra',
      owner_role: 'Pemilik Ruko Utama',
      owner_phone: '081178400109',
    },
    'SPT-010': {
      unit_type: 'Paviliun Kuliner Pantai',
      dimensions: '4 × 4 m (16 m²)',
      monthly_price: 2600000,
      yearly_price: 28500000,
      owner_name: 'Bapak Zulkifli',
      owner_role: 'Pengelola Paviliun Matras',
      owner_phone: '082281330110',
    },
    'SPT-011': {
      unit_type: 'Kios Suvenir Wisata',
      dimensions: '3 × 4 m (12 m²)',
      monthly_price: 1950000,
      yearly_price: 21000000,
      owner_name: 'Ibu Melati Pesisir',
      owner_role: 'Pemilik Kios Wisata',
      owner_phone: '085379440111',
    },
    'SPT-012': {
      unit_type: 'Lapak Tepi Pantai Matras',
      dimensions: '3 × 3 m (9 m²)',
      monthly_price: 1700000,
      yearly_price: 18500000,
      owner_name: 'Bapak Johan Bangka',
      owner_role: 'Pengelola Lapak Pantai',
      owner_phone: '081369550112',
    },
  };

  if (spotCode && catalog[spotCode]) {
    return catalog[spotCode];
  }

  const sectorDefaults = {
    Retail: {
      unit_type: 'Kios Retail Strategis',
      dimensions: '3 × 4 m (12 m²)',
      monthly_price: 2100000,
      yearly_price: 23000000,
      owner_name: 'Pengelola Kios Retail Sungailiat',
      owner_role: 'Pengelola Zona Retail',
      owner_phone: '081271000201',
    },
    Kuliner: {
      unit_type: 'Lapak & Kios Kuliner',
      dimensions: '3 × 3 m (9 m²)',
      monthly_price: 1750000,
      yearly_price: 19000000,
      owner_name: 'Pengelola Sentra Kuliner Sungailiat',
      owner_role: 'Pengelola Zona Kuliner',
      owner_phone: '081271000202',
    },
    Jasa: {
      unit_type: 'Kios Layanan Jasa',
      dimensions: '4 × 5 m (20 m²)',
      monthly_price: 3200000,
      yearly_price: 35000000,
      owner_name: 'Pengelola Ruko & Jasa Sudirman',
      owner_role: 'Pengelola Zona Jasa',
      owner_phone: '081271000203',
    },
    Wisata: {
      unit_type: 'Kios Zona Wisata',
      dimensions: '3,5 × 4 m (14 m²)',
      monthly_price: 2300000,
      yearly_price: 25000000,
      owner_name: 'Pengelola Kios Wisata Pesisir',
      owner_role: 'Pengelola Zona Wisata',
      owner_phone: '081271000204',
    },
  };

  return (
    sectorDefaults[commercialType] || {
      unit_type: 'Kios Usaha Umum',
      dimensions: '3 × 4 m (12 m²)',
      monthly_price: 2000000,
      yearly_price: 22000000,
      owner_name: 'Pengelola Kios Sungailiat',
      owner_role: 'Pemilik / Pengelola Kios',
      owner_phone: '081271000200',
    }
  );
}

export function getSuggestedMonthlyPrice(commercialType, size) {
  const monthlyRatePerSquareMeter = {
    Retail: 175000,
    Kuliner: 195000,
    Jasa: 160000,
    Wisata: 165000,
  };
  const rate = monthlyRatePerSquareMeter[commercialType] || 170000;
  return Math.round((rate * Number(size)) / 10000) * 10000;
}

/**
 * Memastikan hasil ST_AsGeoJSON(boundary, 15, 0) diparsing ke objek GeoJSON standar
 * dengan koordinat [lng, lat] yang konsisten.
 */
export function parseGeoJsonPolygon(raw) {
  if (!raw) return null;
  const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (parsed && parsed.type === 'Polygon' && Array.isArray(parsed.coordinates)) {
    return {
      type: 'Polygon',
      coordinates: parsed.coordinates.map((ring) =>
        ring.map(([c0, c1]) => {
          // Deteksi otomatis apabila sumbu tertukar untuk wilayah Indonesia (lat ~ -1.85, lng ~ 106.12)
          if (Math.abs(c0) <= 90 && Math.abs(c1) > 90) {
            return [Number(c1), Number(c0)];
          }
          return [Number(c0), Number(c1)];
        })
      ),
    };
  }
  return parsed;
}

/**
 * Mengonversi baris business_spots; detail harga dan kontak hanya disertakan untuk pengguna masuk.
 * Di MySQL 8.4 SRID 4326: ST_X(location) = latitude, ST_Y(location) = longitude.
 */
export function formatSpotRow(row, includeKioskDetails = false) {
  const pricing = getKioskPricing(row.spot_code, row.commercial_type);
  const monthlyPrice =
    row.price === null || row.price === undefined ? pricing.monthly_price : Number(row.price);
  return {
    spot_id: row.spot_id,
    zone_id: row.zone_id,
    spot_code: row.spot_code,
    name: row.name ?? pricing.unit_type,
    address: row.address ?? null,
    price: row.price === null || row.price === undefined ? pricing.monthly_price : Number(row.price),
    size: row.size === null || row.size === undefined ? null : Number(row.size),
    description: row.description ?? null,
    status: row.status,
    location: {
      lat: Number(row.lat),
      lng: Number(row.lng),
    },
    zone_name: row.zone_name ?? undefined,
    commercial_type: row.commercial_type ?? undefined,
    target_market: row.target_market ?? undefined,
    ...(includeKioskDetails
      ? {
          unit_type: row.name || pricing.unit_type,
          dimensions: row.size ? `${Number(row.size)} m²` : pricing.dimensions,
          monthly_price: monthlyPrice,
          yearly_price: row.price === null || row.price === undefined
            ? pricing.yearly_price
            : Number((monthlyPrice * 12).toFixed(2)),
          owner_name: row.owner_name || 'Pemilik tempat',
          owner_role: 'Pemilik Tempat (Investor)',
          owner_phone: row.owner_phone || '',
        }
      : {}),
    distance_meters:
      row.distance_meters !== undefined && row.distance_meters !== null
        ? Math.round(Number(row.distance_meters) * 100) / 100
        : undefined,
  };
}
