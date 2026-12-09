export type UserRole = 'PELAKU_USAHA' | 'INVESTOR' | 'ANALYST' | 'ADMIN' | 'TATA_KOTA';
export type SpotStatus = 'AVAILABLE' | 'OCCUPIED' | 'RESERVED' | 'INACTIVE';
export type SubscriptionBillingPeriod = 'MONTHLY' | 'YEARLY';
export type SubscriptionPaymentMethod = 'DEBIT' | 'CREDIT' | 'QRIS';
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
  name?: string;
  address?: string;
  price?: number;
  size?: number | null;
  description?: string | null;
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

export interface OwnedBusinessSpot extends BusinessSpot {
  spot_status: SpotStatus;
  requires_listing_fee: number;
  rental_applications: number;
  pending_reviews: number;
  active_rentals: number;
  paid_revenue: number;
}

export interface BusinessSession {
  session_id: number;
  user_id: number | null;
  investor_id: number;
  spot_id: number;
  evaluation_date: string;
  score: number;
  status: SessionStatus;
  review_note?: string | null;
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
  monthly_price: number;
  yearly_price: number;
  feasibility: FeasibilityResult;
}

export type RentalApplicationStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'ACTIVE'
  | 'COMPLETED';
export type RentalBillStatus = 'UNPAID' | 'AWAITING_VERIFICATION' | 'PAID' | 'REJECTED';

export interface RentalApplication {
  application_id: number;
  user_id: number;
  spot_id: number;
  duration_months: number;
  application_status: RentalApplicationStatus;
  requested_at: string;
  reviewed_at?: string | null;
  customer_name?: string;
  spot_code: string;
  spot_status: SpotStatus;
  zone_name: string;
  commercial_type: string;
  bill_id?: number | null;
  amount?: number | null;
  due_date?: string | null;
  bill_status?: RentalBillStatus | null;
  payment_reference?: string | null;
  payment_submitted_at?: string | null;
  paid_at?: string | null;
}

export interface RentalBill {
  bill_id: number;
  application_id: number;
  amount: number;
  due_date: string;
  status: RentalBillStatus;
  payment_reference?: string | null;
  payment_proof_name?: string | null;
  payment_submitted_at?: string | null;
  paid_at?: string | null;
  created_at: string;
  user_id?: number;
  application_status?: RentalApplicationStatus;
  customer_name?: string;
  spot_code: string;
  zone_name: string;
}

export interface RentalRevenueSummary {
  paid_bills: number;
  total_revenue: number;
}

export interface ApplicationFeeSettings {
  monthly_amount: number;
  yearly_amount: number;
  updated_at?: string;
}

export interface ApplicationSubscription {
  subscription_id: number;
  spot_id: number | null;
  spot_name?: string | null;
  billing_period: SubscriptionBillingPeriod;
  amount: number;
  order_id: string;
  payment_method: SubscriptionPaymentMethod;
  status: 'PENDING' | 'ACTIVE' | 'EXPIRED' | 'FAILED';
  redirect_url?: string | null;
  starts_at?: string | null;
  ends_at?: string | null;
  created_at: string;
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
