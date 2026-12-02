import crypto from 'crypto';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { body, param, query, validationResult } from 'express-validator';
import jwt from 'jsonwebtoken';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 3000;
const runtimeFallbackSecret = crypto.randomBytes(32).toString('hex');

function getJwtSecret(): string {
  return (process.env.JWT_SECRET && process.env.JWT_SECRET.trim()) || runtimeFallbackSecret;
}

type UserRole = 'INVESTOR' | 'CUSTOMER' | 'ANALYST' | 'ADMIN';
type SpotStatus = 'AVAILABLE' | 'OCCUPIED' | 'RESERVED';
type SessionStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

interface UserRecord {
  user_id: number;
  full_name: string;
  phone_number: string;
  role: UserRole;
  created_at: string;
}

interface CredentialRecord {
  user_id: number;
  username: string;
  password_hash: string;
}

function hashPassword(plainPassword: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plainPassword, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(plainPassword: string, storedHash: string): boolean {
  if (!plainPassword || !storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const expectedBuf = Buffer.from(keyHex, 'hex');
  const actualBuf = crypto.scryptSync(plainPassword, salt, 64);
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

interface ZoneRecord {
  zone_id: number;
  zone_name: string;
  commercial_type: string;
  target_market: string;
  boundary: { type: 'Polygon'; coordinates: number[][][] };
  created_at: string;
}

interface SpotRecord {
  spot_id: number;
  zone_id: number;
  spot_code: string;
  status: SpotStatus;
  location: { lat: number; lng: number };
}

interface InvestorRecord {
  investor_id: number;
  user_id: number;
  budget: number;
  preferred_sector: string;
}

interface SessionRecord {
  session_id: number;
  user_id: number | null;
  investor_id: number;
  spot_id: number;
  evaluation_date: string;
  score: number;
  status: SessionStatus;
}

// Data awal Sungailiat sesuai backend/database/seed.sql
const users: UserRecord[] = [
  {
    user_id: 1,
    full_name: 'Deyi Suci Syahputri',
    phone_number: '081234567890',
    role: 'INVESTOR',
    created_at: '2026-10-01T08:00:00.000Z',
  },
  {
    user_id: 2,
    full_name: 'Budi Analyst',
    phone_number: '082198765432',
    role: 'ANALYST',
    created_at: '2026-10-01T08:00:00.000Z',
  },
  {
    user_id: 3,
    full_name: 'Admin Tata Kota Sungailiat',
    phone_number: '081122334455',
    role: 'ADMIN',
    created_at: '2026-10-01T08:00:00.000Z',
  },
  {
    user_id: 4,
    full_name: 'Rendra Pratama',
    phone_number: '081345678901',
    role: 'INVESTOR',
    created_at: '2026-10-02T09:15:00.000Z',
  },
  {
    user_id: 5,
    full_name: 'Pelanggan Demo',
    phone_number: '081234567891',
    role: 'CUSTOMER',
    created_at: '2026-10-02T09:15:00.000Z',
  },
];

const credentials: CredentialRecord[] = [
  {
    user_id: 1,
    username: 'deyi_investor',
    password_hash: 'c6cab9aa724d92f89a0b17221a6836c4:94f1e1f234ad9083c5c3faf298152fbda58004c9185f2abcdece1e79149d4807c242af7d1ef1dad697ab4f75eaea6ee7c1d1f82729349559ef2e10d9a06598a7',
  },
  {
    user_id: 2,
    username: 'budi_analyst',
    password_hash: 'dae3b6026db07c798e0eb448e1351bff:42dd63c3b8bac1ddeada0f7fb25512672778b9646a0671c260247a4dc5ebe91e600f22366917abf4ae4fce6fd6a16d2976740b8c8bb31ce7904dac625e511062',
  },
  {
    user_id: 3,
    username: 'admin_sungailiat',
    password_hash: 'd1520d1b337c7f1a1a248e2ec2bc7a9a:3a099e05754da0a8495c55eff21b1f07998c0c9d2e79c4ffd00ecee493404b86de9b2c8a1004296f2e492c759f1ee1d91b8b53f4dee8e59b37f3d8489120baac',
  },
  {
    user_id: 4,
    username: 'rendra_investor',
    password_hash: '99cf341f14895f643ddc8560e0cf45e0:a867a172d20c7e3e1f93be2c65ce5e3e3cbe66e5745d524eef90814a13a55347016e79880cc97fd8751a014321f5f631e9c23d7e160321769c90d35d80a12f19',
  },
  {
    user_id: 5,
    username: 'pelanggan_demo',
    password_hash: 'c6cab9aa724d92f89a0b17221a6836c4:94f1e1f234ad9083c5c3faf298152fbda58004c9185f2abcdece1e79149d4807c242af7d1ef1dad697ab4f75eaea6ee7c1d1f82729349559ef2e10d9a06598a7',
  },
];

function formatUserWithUsername(u: UserRecord) {
  const cred = credentials.find((c) => c.user_id === u.user_id);
  return { ...u, username: cred?.username || '' };
}

const zones: ZoneRecord[] = [
  {
    zone_id: 1,
    zone_name: 'Zona Pasar Kite & Pusat Kota',
    commercial_type: 'Retail',
    target_market: 'Keluarga & Masyarakat Umum',
    boundary: {
      type: 'Polygon',
      coordinates: [
        [
          [106.1145, -1.8595],
          [106.1225, -1.8595],
          [106.1225, -1.8535],
          [106.1145, -1.8535],
          [106.1145, -1.8595],
        ],
      ],
    },
    created_at: '2026-10-01T08:00:00.000Z',
  },
  {
    zone_id: 2,
    zone_name: 'Zona Pendidikan Sri Menanti',
    commercial_type: 'Kuliner',
    target_market: 'Pelajar & Mahasiswa',
    boundary: {
      type: 'Polygon',
      coordinates: [
        [
          [106.108, -1.8525],
          [106.116, -1.8525],
          [106.116, -1.8455],
          [106.108, -1.8455],
          [106.108, -1.8525],
        ],
      ],
    },
    created_at: '2026-10-01T08:00:00.000Z',
  },
  {
    zone_id: 3,
    zone_name: 'Koridor Utama Jl. Jend. Sudirman',
    commercial_type: 'Jasa',
    target_market: 'Pekerja & Pelaku Usaha',
    boundary: {
      type: 'Polygon',
      coordinates: [
        [
          [106.1235, -1.859],
          [106.1315, -1.859],
          [106.1315, -1.851],
          [106.1235, -1.851],
          [106.1235, -1.859],
        ],
      ],
    },
    created_at: '2026-10-01T08:00:00.000Z',
  },
  {
    zone_id: 4,
    zone_name: 'Zona Wisata Pesisir Matras & Parai',
    commercial_type: 'Wisata',
    target_market: 'Wisatawan & Keluarga',
    boundary: {
      type: 'Polygon',
      coordinates: [
        [
          [106.134, -1.8505],
          [106.1445, -1.8505],
          [106.1445, -1.8415],
          [106.134, -1.8415],
          [106.134, -1.8505],
        ],
      ],
    },
    created_at: '2026-10-01T08:00:00.000Z',
  },
];

const spots: SpotRecord[] = [
  { spot_id: 1, zone_id: 1, spot_code: 'SPT-001', status: 'AVAILABLE', location: { lat: -1.8565, lng: 106.118 } },
  { spot_id: 2, zone_id: 1, spot_code: 'SPT-002', status: 'OCCUPIED', location: { lat: -1.855, lng: 106.12 } },
  { spot_id: 3, zone_id: 1, spot_code: 'SPT-003', status: 'RESERVED', location: { lat: -1.858, lng: 106.1165 } },
  { spot_id: 4, zone_id: 2, spot_code: 'SPT-004', status: 'AVAILABLE', location: { lat: -1.849, lng: 106.112 } },
  { spot_id: 5, zone_id: 2, spot_code: 'SPT-005', status: 'AVAILABLE', location: { lat: -1.8475, lng: 106.1105 } },
  { spot_id: 6, zone_id: 2, spot_code: 'SPT-006', status: 'OCCUPIED', location: { lat: -1.8505, lng: 106.114 } },
  { spot_id: 7, zone_id: 3, spot_code: 'SPT-007', status: 'AVAILABLE', location: { lat: -1.855, lng: 106.127 } },
  { spot_id: 8, zone_id: 3, spot_code: 'SPT-008', status: 'RESERVED', location: { lat: -1.853, lng: 106.129 } },
  { spot_id: 9, zone_id: 3, spot_code: 'SPT-009', status: 'OCCUPIED', location: { lat: -1.857, lng: 106.1255 } },
  { spot_id: 10, zone_id: 4, spot_code: 'SPT-010', status: 'AVAILABLE', location: { lat: -1.846, lng: 106.139 } },
  { spot_id: 11, zone_id: 4, spot_code: 'SPT-011', status: 'AVAILABLE', location: { lat: -1.844, lng: 106.1415 } },
  { spot_id: 12, zone_id: 4, spot_code: 'SPT-012', status: 'RESERVED', location: { lat: -1.8485, lng: 106.1365 } },
];

const investors: InvestorRecord[] = [
  { investor_id: 1, user_id: 1, budget: 250000000, preferred_sector: 'Kuliner' },
  { investor_id: 2, user_id: 4, budget: 450000000, preferred_sector: 'Wisata' },
  { investor_id: 3, user_id: 5, budget: 250000000, preferred_sector: 'Retail' },
];

const sessions: SessionRecord[] = [
  { session_id: 1, user_id: 2, investor_id: 1, spot_id: 4, evaluation_date: '2026-10-12T09:30:00.000Z', score: 84.5, status: 'APPROVED' },
  { session_id: 2, user_id: 2, investor_id: 1, spot_id: 1, evaluation_date: '2026-10-18T14:15:00.000Z', score: 58.0, status: 'PENDING' },
  { session_id: 3, user_id: 2, investor_id: 2, spot_id: 10, evaluation_date: '2026-10-22T11:00:00.000Z', score: 81.25, status: 'APPROVED' },
  { session_id: 4, user_id: 2, investor_id: 2, spot_id: 9, evaluation_date: '2026-10-25T16:40:00.000Z', score: 32.0, status: 'REJECTED' },
];

let nextUserId = 6;
let nextZoneId = 5;
let nextSpotId = 13;
let nextInvestorId = 4;
let nextSessionId = 5;

function haversineMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sin1 = Math.sin(dLat / 2);
  const sin2 = Math.sin(dLng / 2);
  const h = sin1 * sin1 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sin2 * sin2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function pointInPolygon(lat: number, lng: number, polygon: { coordinates: number[][][] }): boolean {
  const ring = polygon.coordinates[0] || [];
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0]; // lng
    const yi = ring[i][1]; // lat
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function getFeasibilityCategory(score: number): 'Sangat Layak' | 'Layak' | 'Kurang Layak' {
  if (score >= 75) return 'Sangat Layak';
  if (score >= 50) return 'Layak';
  return 'Kurang Layak';
}

function calculateFeasibility(
  zoneCommercialType: string,
  preferredSector: string,
  nearbyCount: number,
  spotStatus: SpotStatus
) {
  const zSec = zoneCommercialType.trim().toLowerCase();
  const pSec = preferredSector.trim().toLowerCase();
  let sectorRaw = 35;
  if (zSec && pSec) {
    if (zSec === pSec) sectorRaw = 100;
    else if (zSec.includes(pSec) || pSec.includes(zSec)) sectorRaw = 75;
  }
  const accRaw = Math.round((Math.min(Math.max(nearbyCount, 0), 5) / 5) * 100);
  const availRaw = spotStatus === 'AVAILABLE' ? 100 : spotStatus === 'RESERVED' ? 40 : 0;

  const sectorWeighted = Number((sectorRaw * 0.4).toFixed(2));
  const accWeighted = Number((accRaw * 0.35).toFixed(2));
  const availWeighted = Number((availRaw * 0.25).toFixed(2));
  const totalScore = Number((sectorWeighted + accWeighted + availWeighted).toFixed(2));

  return {
    total_score: totalScore,
    category: getFeasibilityCategory(totalScore),
    breakdown: {
      sector_match: {
        weight: 0.4,
        raw_score: sectorRaw,
        weighted_score: sectorWeighted,
        matched: zSec === pSec,
        zone_sector: zoneCommercialType,
        preferred_sector: preferredSector || '-',
      },
      accessibility: {
        weight: 0.35,
        raw_score: accRaw,
        weighted_score: accWeighted,
        nearby_spots_1km: nearbyCount,
      },
      availability: {
        weight: 0.25,
        raw_score: availRaw,
        weighted_score: availWeighted,
        spot_status: spotStatus,
      },
    },
  };
}

interface AuthedRequest extends Request {
  user?: {
    user_id: number;
    phone_number: string;
    full_name: string;
    role: UserRole;
  };
}

function validate(req: Request, res: Response, next: NextFunction) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(400).json({ success: false, message: errors.array()[0].msg });
    return;
  }
  next();
}

function authenticate(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ success: false, message: 'Akses ditolak. Silakan masuk terlebih dahulu.' });
    return;
  }
  try {
    req.user = jwt.verify(header.slice(7).trim(), getJwtSecret()) as AuthedRequest['user'];
    next();
  } catch {
    res.status(401).json({ success: false, message: 'Sesi masuk tidak valid atau kedaluwarsa.' });
  }
}

function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    try {
      req.user = jwt.verify(header.slice(7).trim(), getJwtSecret()) as AuthedRequest['user'];
    } catch {
      req.user = undefined;
    }
  }
  next();
}

function authorizeRoles(...roles: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({ success: false, message: 'Anda tidak memiliki izin untuk aksi ini.' });
      return;
    }
    next();
  };
}

const KIOSK_PRICING_CATALOG: Record<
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

function getKioskPricing(spotCode: string, commercialType?: string) {
  if (KIOSK_PRICING_CATALOG[spotCode]) return KIOSK_PRICING_CATALOG[spotCode];
  if (commercialType === 'Retail') return { unit_type: 'Kios Retail Strategis', dimensions: '3 × 4 m (12 m²)', monthly_price: 2100000, yearly_price: 23000000, owner_name: 'Pengelola Kios Retail Sungailiat', owner_role: 'Pengelola Zona Retail', owner_phone: '081271000201' };
  if (commercialType === 'Kuliner') return { unit_type: 'Lapak & Kios Kuliner', dimensions: '3 × 3 m (9 m²)', monthly_price: 1750000, yearly_price: 19000000, owner_name: 'Pengelola Sentra Kuliner Sungailiat', owner_role: 'Pengelola Zona Kuliner', owner_phone: '081271000202' };
  if (commercialType === 'Jasa') return { unit_type: 'Kios Layanan Jasa', dimensions: '4 × 5 m (20 m²)', monthly_price: 3200000, yearly_price: 35000000, owner_name: 'Pengelola Ruko & Jasa Sudirman', owner_role: 'Pengelola Zona Jasa', owner_phone: '081271000203' };
  if (commercialType === 'Wisata') return { unit_type: 'Kios Zona Wisata', dimensions: '3,5 × 4 m (14 m²)', monthly_price: 2300000, yearly_price: 25000000, owner_name: 'Pengelola Kios Wisata Pesisir', owner_role: 'Pengelola Zona Wisata', owner_phone: '081271000204' };
  return { unit_type: 'Kios Usaha Umum', dimensions: '3 × 4 m (12 m²)', monthly_price: 2000000, yearly_price: 22000000, owner_name: 'Pengelola Kios Sungailiat', owner_role: 'Pemilik / Pengelola Kios', owner_phone: '081271000200' };
}

function enrichSpot(s: SpotRecord) {
  const z = zones.find((zone) => zone.zone_id === s.zone_id);
  const pricing = getKioskPricing(s.spot_code, z?.commercial_type);
  return {
    ...s,
    zone_name: z?.zone_name,
    commercial_type: z?.commercial_type,
    target_market: z?.target_market,
    ...pricing,
  };
}

function enrichSession(bs: SessionRecord) {
  const sp = spots.find((s) => s.spot_id === bs.spot_id);
  const z = sp ? zones.find((zn) => zn.zone_id === sp.zone_id) : undefined;
  const inv = investors.find((i) => i.investor_id === bs.investor_id);
  const invUser = inv ? users.find((u) => u.user_id === inv.user_id) : undefined;
  const analyst = bs.user_id ? users.find((u) => u.user_id === bs.user_id) : undefined;
  return {
    ...bs,
    score_category: getFeasibilityCategory(bs.score),
    spot_code: sp?.spot_code || '-',
    spot_status: sp?.status,
    location: sp?.location,
    zone_id: z?.zone_id || 0,
    zone_name: z?.zone_name || '-',
    commercial_type: z?.commercial_type || '-',
    target_market: z?.target_market,
    investor_budget: inv?.budget,
    preferred_sector: inv?.preferred_sector,
    investor_name: invUser?.full_name || '-',
    investor_phone: invUser?.phone_number,
    analyst_name: analyst?.full_name || null,
  };
}

async function startServer() {
  const app = express();
  app.use(cors({ origin: process.env.APP_URL || true }));
  app.use(express.json({ limit: '2mb' }));

  // === AUTH ===
  app.post(
    '/api/auth/login',
    [
      body('username').trim().notEmpty().withMessage('Username wajib diisi'),
      body('phone_number').trim().notEmpty().withMessage('Nomor telepon wajib diisi'),
      body('password').notEmpty().withMessage('Kata sandi wajib diisi'),
      validate,
    ],
    (req: Request, res: Response) => {
      const username = String(req.body.username).trim().toLowerCase();
      const phone = String(req.body.phone_number).trim();
      const password = String(req.body.password || '');

      const cred = credentials.find((c) => c.username.toLowerCase() === username);
      const user = cred ? users.find((u) => u.user_id === cred.user_id && u.phone_number === phone) : undefined;
      if (!user || !cred) {
        res.status(401).json({ success: false, message: 'Kombinasi username dan nomor telepon tidak ditemukan.' });
        return;
      }
      if (!verifyPassword(password, cred.password_hash)) {
        res.status(401).json({ success: false, message: 'Kata sandi tidak sesuai.' });
        return;
      }

      const enrichedUser = formatUserWithUsername(user);
      const investor = investors.find((i) => i.user_id === user.user_id) || null;
      const token = jwt.sign(
        { user_id: user.user_id, phone_number: user.phone_number, full_name: user.full_name, role: user.role },
        getJwtSecret(),
        { expiresIn: '24h' }
      );
      res.json({ success: true, message: 'Berhasil masuk', data: { token, user: enrichedUser, investor } });
    }
  );

  app.post(
    '/api/auth/register',
    [
      body('full_name').trim().notEmpty().withMessage('Nama lengkap wajib diisi'),
      body('username')
        .trim()
        .matches(/^[a-zA-Z0-9_]{3,50}$/)
        .withMessage('Username hanya boleh huruf, angka, atau garis bawah (3–50 karakter)'),
      body('phone_number').trim().matches(/^[0-9+]{8,15}$/).withMessage('Nomor telepon harus 8–15 angka'),
      body('password').isLength({ min: 6 }).withMessage('Kata sandi minimal 6 karakter'),
      validate,
    ],
    (req: Request, res: Response) => {
      const full_name = String(req.body.full_name).trim();
      const username = String(req.body.username).trim().toLowerCase();
      const phone_number = String(req.body.phone_number).trim();
      const password = String(req.body.password);

      if (users.some((u) => u.phone_number === phone_number)) {
        res.status(409).json({ success: false, message: 'Nomor telepon sudah terdaftar.' });
        return;
      }
      if (credentials.some((c) => c.username.toLowerCase() === username)) {
        res.status(409).json({ success: false, message: 'Username sudah digunakan.' });
        return;
      }

      const newUser: UserRecord = {
        user_id: nextUserId++,
        full_name,
        phone_number,
        role: 'INVESTOR',
        created_at: new Date().toISOString(),
      };
      users.push(newUser);
      credentials.push({
        user_id: newUser.user_id,
        username,
        password_hash: hashPassword(password),
      });

      const newInv: InvestorRecord = {
        investor_id: nextInvestorId++,
        user_id: newUser.user_id,
        budget: Number(req.body.budget) || 150000000,
        preferred_sector: String(req.body.preferred_sector || 'Kuliner'),
      };
      investors.push(newInv);

      const enrichedUser = formatUserWithUsername(newUser);
      const token = jwt.sign(
        { user_id: newUser.user_id, phone_number: newUser.phone_number, full_name: newUser.full_name, role: newUser.role },
        getJwtSecret(),
        { expiresIn: '24h' }
      );
      res.status(201).json({ success: true, message: 'Pendaftaran berhasil', data: { token, user: enrichedUser, investor: newInv } });
    }
  );

  app.get('/api/auth/me', authenticate, (req: AuthedRequest, res: Response) => {
    const user = users.find((u) => u.user_id === req.user?.user_id);
    if (!user) {
      res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
      return;
    }
    const investor = investors.find((i) => i.user_id === user.user_id) || null;
    res.json({ success: true, message: 'Berhasil', data: { user: formatUserWithUsername(user), investor } });
  });

  app.post('/api/auth/logout', (_req: Request, res: Response) => {
    res.json({ success: true, message: 'Berhasil keluar dari akun.', data: { logged_out: true } });
  });

  // === ZONES ===
  app.get('/api/zones', (_req: Request, res: Response) => {
    const data = zones.map((z) => {
      const zSpots = spots.filter((s) => s.zone_id === z.zone_id);
      return {
        ...z,
        total_spots: zSpots.length,
        available_spots: zSpots.filter((s) => s.status === 'AVAILABLE').length,
      };
    });
    res.json({ success: true, message: 'Berhasil', data });
  });

  app.get('/api/zones/:id', (req: Request, res: Response) => {
    const zone = zones.find((z) => z.zone_id === Number(req.params.id));
    if (!zone) {
      res.status(404).json({ success: false, message: 'Zona tidak ditemukan.' });
      return;
    }
    res.json({
      success: true,
      message: 'Berhasil',
      data: {
        ...zone,
        spots: spots.filter((s) => s.zone_id === zone.zone_id).map(enrichSpot),
      },
    });
  });

  app.post(
    '/api/zones',
    authenticate,
    authorizeRoles('ADMIN'),
    [
      body('zone_name').trim().notEmpty().withMessage('Nama zona wajib diisi'),
      body('commercial_type').trim().notEmpty().withMessage('Jenis komersial wajib diisi'),
      body('target_market').trim().notEmpty().withMessage('Target pasar wajib diisi'),
      body('boundary').notEmpty().withMessage('Boundary poligon wajib diisi'),
      validate,
    ],
    (req: Request, res: Response) => {
      const created: ZoneRecord = {
        zone_id: nextZoneId++,
        zone_name: String(req.body.zone_name).trim(),
        commercial_type: String(req.body.commercial_type).trim(),
        target_market: String(req.body.target_market).trim(),
        boundary: req.body.boundary,
        created_at: new Date().toISOString(),
      };
      zones.push(created);
      res.status(201).json({ success: true, message: 'Zona ditambahkan', data: { ...created, total_spots: 0, available_spots: 0 } });
    }
  );

  app.put('/api/zones/:id', authenticate, authorizeRoles('ADMIN'), (req: Request, res: Response) => {
    const idx = zones.findIndex((z) => z.zone_id === Number(req.params.id));
    if (idx === -1) {
      res.status(404).json({ success: false, message: 'Zona tidak ditemukan.' });
      return;
    }
    zones[idx] = {
      ...zones[idx],
      zone_name: String(req.body.zone_name || zones[idx].zone_name).trim(),
      commercial_type: String(req.body.commercial_type || zones[idx].commercial_type).trim(),
      target_market: String(req.body.target_market || zones[idx].target_market).trim(),
      boundary: req.body.boundary || zones[idx].boundary,
    };
    res.json({ success: true, message: 'Zona diperbarui', data: zones[idx] });
  });

  app.delete('/api/zones/:id', authenticate, authorizeRoles('ADMIN'), (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const idx = zones.findIndex((z) => z.zone_id === id);
    if (idx === -1) {
      res.status(404).json({ success: false, message: 'Zona tidak ditemukan.' });
      return;
    }
    zones.splice(idx, 1);
    for (let i = spots.length - 1; i >= 0; i--) {
      if (spots[i].zone_id === id) spots.splice(i, 1);
    }
    res.json({ success: true, message: 'Zona dihapus', data: { zone_id: id } });
  });

  // === SPOTS ===
  app.get('/api/spots', (req: Request, res: Response) => {
    const zoneId = req.query.zone_id ? Number(req.query.zone_id) : null;
    const status = req.query.status ? String(req.query.status).toUpperCase() : '';
    const q = req.query.q ? String(req.query.q).toLowerCase() : '';

    const data = spots
      .map(enrichSpot)
      .filter((s) => {
        if (zoneId && s.zone_id !== zoneId) return false;
        if (status && s.status !== status) return false;
        if (q && !s.spot_code.toLowerCase().includes(q) && !(s.zone_name || '').toLowerCase().includes(q)) {
          return false;
        }
        return true;
      });
    res.json({ success: true, message: 'Berhasil', data });
  });

  app.get(
    '/api/spots/nearest',
    [query('lat').isFloat(), query('lng').isFloat(), validate],
    (req: Request, res: Response) => {
      const origin = { lat: Number(req.query.lat), lng: Number(req.query.lng) };
      const limit = Math.min(Math.max(parseInt(String(req.query.limit || '5'), 10) || 5, 1), 25);
      const data = spots
        .filter((s) => s.status === 'AVAILABLE')
        .map((s) => ({
          ...enrichSpot(s),
          distance_meters: Math.round(haversineMeters(origin, s.location) * 100) / 100,
        }))
        .sort((a, b) => a.distance_meters - b.distance_meters)
        .slice(0, limit);
      res.json({ success: true, message: 'Berhasil', data });
    }
  );

  app.get('/api/spots/:id', optionalAuth, (req: AuthedRequest, res: Response) => {
    const spot = spots.find((s) => s.spot_id === Number(req.params.id));
    if (!spot) {
      res.status(404).json({ success: false, message: 'Titik tidak ditemukan.' });
      return;
    }
    const enriched = enrichSpot(spot);
    const nearbyCount = spots.filter(
      (other) => other.spot_id !== spot.spot_id && haversineMeters(spot.location, other.location) <= 1000
    ).length;
    const isAdmin = req.user?.role === 'ADMIN';
    const inv = req.user ? investors.find((i) => i.user_id === req.user?.user_id) : undefined;
    const feasibility = isAdmin
      ? undefined
      : calculateFeasibility(
          enriched.commercial_type || 'Kuliner',
          inv?.preferred_sector || enriched.commercial_type || 'Kuliner',
          nearbyCount,
          spot.status
        );
    res.json({
      success: true,
      message: 'Berhasil',
      data: {
        ...enriched,
        nearby_spots_1km: nearbyCount,
        ...(feasibility ? { suggested_feasibility: feasibility } : {}),
      },
    });
  });

  app.post('/api/spots', authenticate, authorizeRoles('ADMIN'), (req: Request, res: Response) => {
    const zoneId = Number(req.body.zone_id);
    const lat = Number(req.body.lat);
    const lng = Number(req.body.lng);
    const spotCode = String(req.body.spot_code || '').trim().toUpperCase();
    const zone = zones.find((z) => z.zone_id === zoneId);
    if (!zone) {
      res.status(404).json({ success: false, message: 'Zona tidak ditemukan.' });
      return;
    }
    if (!pointInPolygon(lat, lng, zone.boundary)) {
      res.status(400).json({
        success: false,
        message: `Koordinat titik (${lat}, ${lng}) berada di luar poligon zona "${zone.zone_name}". Pastikan titik berada di dalam batas zona.`,
      });
      return;
    }
    if (spots.some((s) => s.spot_code === spotCode)) {
      res.status(409).json({ success: false, message: 'Kode titik sudah digunakan.' });
      return;
    }
    const created: SpotRecord = {
      spot_id: nextSpotId++,
      zone_id: zoneId,
      spot_code: spotCode,
      status: (req.body.status as SpotStatus) || 'AVAILABLE',
      location: { lat, lng },
    };
    spots.push(created);
    res.status(201).json({ success: true, message: 'Titik ditambahkan', data: enrichSpot(created) });
  });

  app.put('/api/spots/:id', authenticate, authorizeRoles('ADMIN'), (req: Request, res: Response) => {
    const idx = spots.findIndex((s) => s.spot_id === Number(req.params.id));
    if (idx === -1) {
      res.status(404).json({ success: false, message: 'Titik tidak ditemukan.' });
      return;
    }
    const zoneId = Number(req.body.zone_id);
    const lat = Number(req.body.lat);
    const lng = Number(req.body.lng);
    const zone = zones.find((z) => z.zone_id === zoneId);
    if (!zone || !pointInPolygon(lat, lng, zone.boundary)) {
      res.status(400).json({ success: false, message: 'Koordinat berada di luar batas poligon zona tujuan.' });
      return;
    }
    spots[idx] = {
      ...spots[idx],
      zone_id: zoneId,
      spot_code: String(req.body.spot_code || spots[idx].spot_code).trim().toUpperCase(),
      status: (req.body.status as SpotStatus) || spots[idx].status,
      location: { lat, lng },
    };
    res.json({ success: true, message: 'Titik diperbarui', data: enrichSpot(spots[idx]) });
  });

  app.delete('/api/spots/:id', authenticate, authorizeRoles('ADMIN'), (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const idx = spots.findIndex((s) => s.spot_id === id);
    if (idx === -1) {
      res.status(404).json({ success: false, message: 'Titik tidak ditemukan.' });
      return;
    }
    spots.splice(idx, 1);
    res.json({ success: true, message: 'Titik dihapus', data: { spot_id: id } });
  });

  // === INVESTORS ===
  app.get('/api/investors', authenticate, authorizeRoles('ADMIN', 'ANALYST'), (_req, res) => {
    const data = investors.map((i) => {
      const u = users.find((usr) => usr.user_id === i.user_id);
      return { ...i, full_name: u?.full_name, phone_number: u?.phone_number };
    });
    res.json({ success: true, message: 'Berhasil', data });
  });

  app.get('/api/investors/me', authenticate, (req: AuthedRequest, res: Response) => {
    const inv = investors.find((i) => i.user_id === req.user?.user_id) || null;
    res.json({ success: true, message: 'Berhasil', data: inv });
  });

  app.post('/api/investors', authenticate, authorizeRoles('INVESTOR', 'CUSTOMER', 'ADMIN'), (req: AuthedRequest, res: Response) => {
    const targetUserId = req.user?.role === 'ADMIN' && req.body.user_id ? Number(req.body.user_id) : req.user!.user_id;
    const budget = Number(req.body.budget);
    const preferred_sector = String(req.body.preferred_sector).trim();
    const existing = investors.find((i) => i.user_id === targetUserId);
    const u = users.find((usr) => usr.user_id === targetUserId);
    if (existing) {
      existing.budget = budget;
      existing.preferred_sector = preferred_sector;
      res.json({ success: true, message: 'Profil diperbarui', data: { ...existing, full_name: u?.full_name, phone_number: u?.phone_number } });
      return;
    }
    const created: InvestorRecord = { investor_id: nextInvestorId++, user_id: targetUserId, budget, preferred_sector };
    investors.push(created);
    res.status(201).json({ success: true, message: 'Profil dibuat', data: { ...created, full_name: u?.full_name, phone_number: u?.phone_number } });
  });

  app.put('/api/investors/:id', authenticate, authorizeRoles('INVESTOR', 'CUSTOMER', 'ADMIN'), (req: AuthedRequest, res: Response) => {
    const inv = investors.find((i) => i.investor_id === Number(req.params.id));
    if (!inv) {
      res.status(404).json({ success: false, message: 'Investor tidak ditemukan.' });
      return;
    }
    if (req.user?.role !== 'ADMIN' && inv.user_id !== req.user?.user_id) {
      res.status(403).json({ success: false, message: 'Tidak memiliki izin.' });
      return;
    }
    inv.budget = Number(req.body.budget);
    inv.preferred_sector = String(req.body.preferred_sector).trim();
    res.json({ success: true, message: 'Profil diperbarui', data: inv });
  });

  app.delete('/api/investors/:id', authenticate, authorizeRoles('ADMIN'), (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const idx = investors.findIndex((i) => i.investor_id === id);
    if (idx === -1) {
      res.status(404).json({ success: false, message: 'Investor tidak ditemukan.' });
      return;
    }
    investors.splice(idx, 1);
    res.json({ success: true, message: 'Investor dihapus', data: { investor_id: id } });
  });

  // === USERS ===
  app.get('/api/users', authenticate, authorizeRoles('ADMIN'), (_req, res) => {
    res.json({ success: true, message: 'Berhasil', data: users.map(formatUserWithUsername) });
  });

  app.post('/api/users', authenticate, authorizeRoles('ADMIN'), (req: Request, res: Response) => {
    const phone = String(req.body.phone_number).trim();
    const username = String(req.body.username || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    if (users.some((u) => u.phone_number === phone)) {
      res.status(409).json({ success: false, message: 'Nomor telepon sudah digunakan.' });
      return;
    }
    if (username && credentials.some((c) => c.username.toLowerCase() === username)) {
      res.status(409).json({ success: false, message: 'Username sudah digunakan.' });
      return;
    }
    const created: UserRecord = {
      user_id: nextUserId++,
      full_name: String(req.body.full_name).trim(),
      phone_number: phone,
      role: req.body.role as UserRole,
      created_at: new Date().toISOString(),
    };
    users.push(created);
    if (username && password) {
      credentials.push({ user_id: created.user_id, username, password_hash: hashPassword(password) });
    }
    res.status(201).json({ success: true, message: 'Pengguna ditambahkan', data: formatUserWithUsername(created) });
  });

  app.put('/api/users/:id', authenticate, authorizeRoles('ADMIN'), (req: Request, res: Response) => {
    const user = users.find((u) => u.user_id === Number(req.params.id));
    if (!user) {
      res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
      return;
    }
    user.full_name = String(req.body.full_name).trim();
    user.phone_number = String(req.body.phone_number).trim();
    user.role = req.body.role as UserRole;
    const username = req.body.username ? String(req.body.username).trim().toLowerCase() : '';
    const password = req.body.password ? String(req.body.password) : '';
    if (username || password) {
      const cred = credentials.find((c) => c.user_id === user.user_id);
      if (cred) {
        if (username) cred.username = username;
        if (password) cred.password_hash = hashPassword(password);
      } else if (username && password) {
        credentials.push({ user_id: user.user_id, username, password_hash: hashPassword(password) });
      }
    }
    res.json({ success: true, message: 'Pengguna diperbarui', data: formatUserWithUsername(user) });
  });

  app.delete('/api/users/:id', authenticate, authorizeRoles('ADMIN'), (req: AuthedRequest, res: Response) => {
    const id = Number(req.params.id);
    if (id === req.user?.user_id) {
      res.status(400).json({ success: false, message: 'Tidak dapat menghapus akun aktif.' });
      return;
    }
    const idx = users.findIndex((u) => u.user_id === id);
    if (idx === -1) {
      res.status(404).json({ success: false, message: 'Pengguna tidak ditemukan.' });
      return;
    }
    users.splice(idx, 1);
    const credIdx = credentials.findIndex((c) => c.user_id === id);
    if (credIdx !== -1) credentials.splice(credIdx, 1);
    res.json({ success: true, message: 'Pengguna dihapus', data: { user_id: id } });
  });

  // === SESSIONS ===
  app.get('/api/sessions/recommendations', authenticate, authorizeRoles('INVESTOR', 'CUSTOMER'), (req: AuthedRequest, res: Response) => {
    const inv = investors.find((i) => i.user_id === req.user?.user_id);
    const preferredSector = inv?.preferred_sector || 'Kuliner';
    const recs = spots
      .map(enrichSpot)
      .filter((s) => s.status === 'AVAILABLE' && (s.commercial_type || '').toLowerCase() === preferredSector.toLowerCase())
      .map((s) => {
        const nearby = spots.filter(
          (o) => o.spot_id !== s.spot_id && haversineMeters(s.location, o.location) <= 1000
        ).length;
        return {
          ...s,
          feasibility: calculateFeasibility(s.commercial_type || '', preferredSector, nearby, s.status),
        };
      })
      .sort((a, b) => b.feasibility.total_score - a.feasibility.total_score);

    res.json({
      success: true,
      message: 'Berhasil',
      data: {
        preferred_sector: preferredSector,
        budget: inv?.budget ?? null,
        has_profile: Boolean(inv),
        recommendations: recs,
      },
    });
  });

  app.get(
    '/api/sessions/preview/:spot_id',
    authenticate,
    authorizeRoles('INVESTOR', 'CUSTOMER', 'ANALYST'),
    [param('spot_id').isInt({ min: 1 }), validate],
    (req: AuthedRequest, res: Response) => {
      const spot = spots.find((s) => s.spot_id === Number(req.params.spot_id));
      if (!spot) {
        res.status(404).json({ success: false, message: 'Titik tidak ditemukan.' });
        return;
      }
      const enriched = enrichSpot(spot);
      const nearby = spots.filter(
        (o) => o.spot_id !== spot.spot_id && haversineMeters(spot.location, o.location) <= 1000
      ).length;
      const inv = investors.find((i) => i.user_id === req.user?.user_id);
      const pref = String(req.query.preferred_sector || inv?.preferred_sector || enriched.commercial_type || '');
      const feasibility = calculateFeasibility(enriched.commercial_type || '', pref, nearby, spot.status);
      res.json({ success: true, message: 'Berhasil', data: { spot: enriched, feasibility } });
    }
  );

  app.get('/api/sessions', authenticate, (req: AuthedRequest, res: Response) => {
    const status = req.query.status ? String(req.query.status).toUpperCase() : '';
    const zoneId = req.query.zone_id ? Number(req.query.zone_id) : null;
    const q = req.query.q ? String(req.query.q).toLowerCase() : '';

    let list = sessions.map(enrichSession);
    if (req.user?.role === 'INVESTOR' || req.user?.role === 'CUSTOMER') {
      const inv = investors.find((i) => i.user_id === req.user?.user_id);
      list = inv ? list.filter((s) => s.investor_id === inv.investor_id) : [];
    }
    list = list.filter((s) => {
      if (status && s.status !== status) return false;
      if (zoneId && s.zone_id !== zoneId) return false;
      if (
        q &&
        !s.spot_code.toLowerCase().includes(q) &&
        !s.zone_name.toLowerCase().includes(q) &&
        !s.investor_name.toLowerCase().includes(q) &&
        !(s.analyst_name || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
    list.sort((a, b) => new Date(b.evaluation_date).getTime() - new Date(a.evaluation_date).getTime());
    res.json({ success: true, message: 'Berhasil', data: list });
  });

  app.post('/api/sessions', authenticate, authorizeRoles('INVESTOR', 'CUSTOMER'), (req: AuthedRequest, res: Response) => {
    const inv = investors.find((i) => i.user_id === req.user?.user_id);
    if (!inv) {
      res.status(400).json({ success: false, message: 'Lengkapi profil investor terlebih dahulu.' });
      return;
    }
    const spot = spots.find((s) => s.spot_id === Number(req.body.spot_id));
    if (!spot) {
      res.status(404).json({ success: false, message: 'Titik lokasi tidak ditemukan.' });
      return;
    }
    const enriched = enrichSpot(spot);
    const nearby = spots.filter(
      (o) => o.spot_id !== spot.spot_id && haversineMeters(spot.location, o.location) <= 1000
    ).length;
    const feasibility = calculateFeasibility(
      enriched.commercial_type || '',
      inv.preferred_sector,
      nearby,
      spot.status
    );
    const analyst = users.find((u) => u.role === 'ANALYST');
    const created: SessionRecord = {
      session_id: nextSessionId++,
      user_id: analyst?.user_id || null,
      investor_id: inv.investor_id,
      spot_id: spot.spot_id,
      evaluation_date: new Date().toISOString(),
      score: feasibility.total_score,
      status: 'PENDING',
    };
    sessions.push(created);
    res.status(201).json({
      success: true,
      message: 'Pengajuan evaluasi berhasil dikirim',
      data: { ...enrichSession(created), feasibility },
    });
  });

  app.put('/api/sessions/:id', authenticate, authorizeRoles('ANALYST', 'ADMIN'), (req: AuthedRequest, res: Response) => {
    const ses = sessions.find((s) => s.session_id === Number(req.params.id));
    if (!ses) {
      res.status(404).json({ success: false, message: 'Sesi tidak ditemukan.' });
      return;
    }
    ses.score = Number(Number(req.body.score).toFixed(2));
    ses.status = req.body.status as SessionStatus;
    if (req.user?.role === 'ANALYST') {
      ses.user_id = req.user.user_id;
    }
    res.json({ success: true, message: 'Evaluasi diperbarui', data: enrichSession(ses) });
  });

  app.delete('/api/sessions/:id', authenticate, authorizeRoles('ADMIN'), (req: Request, res: Response) => {
    const id = Number(req.params.id);
    const idx = sessions.findIndex((s) => s.session_id === id);
    if (idx === -1) {
      res.status(404).json({ success: false, message: 'Sesi tidak ditemukan.' });
      return;
    }
    sessions.splice(idx, 1);
    res.json({ success: true, message: 'Sesi dihapus', data: { session_id: id } });
  });

  // === STATS ===
  app.get('/api/stats', (_req: Request, res: Response) => {
    const avg =
      sessions.length > 0
        ? Number((sessions.reduce((acc, s) => acc + s.score, 0) / sessions.length).toFixed(2))
        : 0;
    const spotsPerZone = zones.map((z) => {
      const zSpots = spots.filter((s) => s.zone_id === z.zone_id);
      return {
        zone_id: z.zone_id,
        zone_name: z.zone_name,
        commercial_type: z.commercial_type,
        total_spots: zSpots.length,
        available_spots: zSpots.filter((s) => s.status === 'AVAILABLE').length,
        occupied_spots: zSpots.filter((s) => s.status === 'OCCUPIED').length,
        reserved_spots: zSpots.filter((s) => s.status === 'RESERVED').length,
      };
    });
    const scoreTrend = [...sessions]
      .sort((a, b) => new Date(a.evaluation_date).getTime() - new Date(b.evaluation_date).getTime())
      .map((s) => {
        const sp = spots.find((p) => p.spot_id === s.spot_id);
        return {
          session_id: s.session_id,
          date_label: new Date(s.evaluation_date).toLocaleDateString('id-ID', {
            day: '2-digit',
            month: 'short',
          }),
          spot_code: sp?.spot_code || '-',
          score: s.score,
          status: s.status,
        };
      });

    res.json({
      success: true,
      message: 'Berhasil',
      data: {
        totals: {
          zones: zones.length,
          spots: spots.length,
          investors: investors.length,
          sessions: sessions.length,
          average_score: avg,
        },
        spots_per_status: {
          AVAILABLE: spots.filter((s) => s.status === 'AVAILABLE').length,
          OCCUPIED: spots.filter((s) => s.status === 'OCCUPIED').length,
          RESERVED: spots.filter((s) => s.status === 'RESERVED').length,
        },
        sessions_per_status: {
          PENDING: sessions.filter((s) => s.status === 'PENDING').length,
          APPROVED: sessions.filter((s) => s.status === 'APPROVED').length,
          REJECTED: sessions.filter((s) => s.status === 'REJECTED').length,
        },
        spots_per_zone: spotsPerZone,
        score_trend: scoreTrend,
      },
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist/index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sungailiat BizMap Preview Server berjalan di http://localhost:${PORT}`);
  });
}

startServer();
