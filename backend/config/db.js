import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'db_bisnis_sungailiat',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  decimalNumbers: true,
});

export const ENUMS = {
  USER_ROLES: ['PELAKU_USAHA', 'INVESTOR', 'ANALYST', 'ADMIN', 'TATA_KOTA'],
  SPOT_STATUSES: ['AVAILABLE', 'OCCUPIED', 'RESERVED', 'INACTIVE'],
  SESSION_STATUSES: ['PENDING', 'APPROVED', 'REJECTED'],
};

/**
 * Validasi nilai ENUM agar aman sebelum masuk ke query atau response.
 */
export function assertEnum(value, allowedList, fieldName) {
  if (!allowedList.includes(value)) {
    const err = new Error(`Nilai ${fieldName} tidak valid. Pilihan: ${allowedList.join(', ')}`);
    err.statusCode = 400;
    throw err;
  }
  return value;
}

/**
 * Helper pembentuk ekspresi SQL POINT SRID 4326 dari angka tervalidasi.
 * Urutan SRID 4326 MySQL 8.4: (LATITUDE LONGITUDE).
 */
export function buildPointWKT(lat, lng) {
  const latNum = Number(lat);
  const lngNum = Number(lng);
  if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) {
    const err = new Error('Koordinat latitude dan longitude harus berupa angka valid');
    err.statusCode = 400;
    throw err;
  }
  if (latNum < -90 || latNum > 90 || lngNum < -180 || lngNum > 180) {
    const err = new Error('Koordinat latitude (-90..90) atau longitude (-180..180) di luar jangkauan');
    err.statusCode = 400;
    throw err;
  }
  return `POINT(${latNum} ${lngNum})`;
}

/**
 * Helper pembentuk ekspresi SQL POLYGON SRID 4326 dari GeoJSON Polygon atau array [[lat, lng]].
 * GeoJSON menggunakan [lng, lat], sedangkan MySQL SRID 4326 WKT menggunakan (lat lng).
 */
export function buildPolygonWKT(boundaryInput) {
  let ringLatLng = [];

  if (
    boundaryInput &&
    typeof boundaryInput === 'object' &&
    boundaryInput.type === 'Polygon' &&
    Array.isArray(boundaryInput.coordinates) &&
    Array.isArray(boundaryInput.coordinates[0])
  ) {
    ringLatLng = boundaryInput.coordinates[0].map((pair) => {
      if (!Array.isArray(pair) || pair.length < 2) {
        throw Object.assign(new Error('Format koordinat GeoJSON Polygon tidak valid'), { statusCode: 400 });
      }
      const lng = Number(pair[0]);
      const lat = Number(pair[1]);
      return [lat, lng];
    });
  } else if (Array.isArray(boundaryInput)) {
    ringLatLng = boundaryInput.map((pair) => {
      if (!Array.isArray(pair) || pair.length < 2) {
        throw Object.assign(new Error('Format koordinat poligon tidak valid'), { statusCode: 400 });
      }
      return [Number(pair[0]), Number(pair[1])];
    });
  } else {
    throw Object.assign(
      new Error('Boundary harus berupa GeoJSON Polygon atau array koordinat [[lat, lng], ...]'),
      { statusCode: 400 }
    );
  }

  if (ringLatLng.length < 3) {
    throw Object.assign(new Error('Poligon zona minimal memiliki 3 titik sudut'), { statusCode: 400 });
  }

  for (const [lat, lng] of ringLatLng) {
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      throw Object.assign(new Error('Koordinat poligon mengandung angka di luar batas geografis'), { statusCode: 400 });
    }
  }

  const first = ringLatLng[0];
  const last = ringLatLng[ringLatLng.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) {
    ringLatLng.push([first[0], first[1]]);
  }

  if (ringLatLng.length < 4) {
    throw Object.assign(new Error('Poligon tertutup minimal membutuhkan 4 titik (titik awal = titik akhir)'), { statusCode: 400 });
  }

  const wktPairs = ringLatLng.map(([lat, lng]) => `${lat} ${lng}`).join(', ');
  return `POLYGON((${wktPairs}))`;
}

/**
 * Helper query berparameter untuk keamanan terhadap SQL Injection.
 */
export async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

export default pool;
