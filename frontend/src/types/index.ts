export type UserRole = 'INVESTOR' | 'CUSTOMER' | 'ANALYST' | 'ADMIN';
export type SpotStatus = 'AVAILABLE' | 'OCCUPIED' | 'RESERVED';
export type SessionStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface User {
  user_id: number;
  full_name: string;
  username?: string;
  phone_number: string;
  role: UserRole;
  created_at?: string;
}

export interface InvestorProfile {
  investor_id: number;
  user_id: number;
  budget: number;
  preferred_sector: string;
  full_name?: string;
  phone_number?: string;
}

export interface GeoJsonPolygon {
  type: 'Polygon';
  coordinates: number[][][];
}

export interface BusinessZone {
  zone_id: number;
  zone_name: string;
  commercial_type: string;
  target_market: string;
  boundary: GeoJsonPolygon;
  total_spots?: number;
  available_spots?: number;
  created_at?: string;
  spots?: BusinessSpot[];
}

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface FeasibilityBreakdown {
  sector_match: {
    weight: number;
    raw_score: number;
    weighted_score: number;
    matched: boolean;
    zone_sector: string;
    preferred_sector: string;
  };
  accessibility: {
    weight: number;
    raw_score: number;
    weighted_score: number;
    nearby_spots_1km: number;
  };
  availability: {
    weight: number;
    raw_score: number;
    weighted_score: number;
    spot_status: SpotStatus;
  };
}

export interface FeasibilityResult {
  total_score: number;
  category: 'Sangat Layak' | 'Layak' | 'Kurang Layak';
  breakdown: FeasibilityBreakdown;
}

export interface BusinessSpot {
  spot_id: number;
  zone_id: number;
  spot_code: string;
  status: SpotStatus;
  location: LatLngPoint;
  zone_name?: string;
  commercial_type?: string;
  target_market?: string;
  unit_type?: string;
  dimensions?: string;
  monthly_price?: number;
  yearly_price?: number;
  owner_name?: string;
  owner_role?: string;
  owner_phone?: string;
  distance_meters?: number;
  nearby_spots_1km?: number;
  suggested_feasibility?: FeasibilityResult;
}

export interface BusinessSession {
  session_id: number;
  user_id: number | null;
  investor_id: number;
  spot_id: number;
  evaluation_date: string;
  score: number;
  status: SessionStatus;
  score_category: string;
  spot_code: string;
  spot_status?: SpotStatus;
  location?: LatLngPoint;
  zone_id: number;
  zone_name: string;
  commercial_type: string;
  target_market?: string;
  investor_budget?: number;
  preferred_sector?: string;
  investor_name: string;
  investor_phone?: string;
  analyst_name: string | null;
}

export interface RecommendationItem {
  spot_id: number;
  zone_id: number;
  spot_code: string;
  status: SpotStatus;
  location: LatLngPoint;
  zone_name: string;
  commercial_type: string;
  target_market: string;
  feasibility: FeasibilityResult;
}

export interface DashboardStats {
  totals: {
    zones: number;
    spots: number;
    investors: number;
    sessions: number;
    average_score: number;
  };
  spots_per_status: Record<SpotStatus, number>;
  sessions_per_status: Record<SessionStatus, number>;
  spots_per_zone: Array<{
    zone_id: number;
    zone_name: string;
    commercial_type: string;
    total_spots: number;
    available_spots: number;
    occupied_spots: number;
    reserved_spots: number;
  }>;
  score_trend: Array<{
    session_id: number;
    date_label: string;
    spot_code: string;
    score: number;
    status: SessionStatus;
  }>;
}
