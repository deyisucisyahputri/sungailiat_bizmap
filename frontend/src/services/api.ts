import type {
  BusinessSession,
  BusinessSpot,
  BusinessZone,
  ApplicationFeeSettings,
  ApplicationSubscription,
  OwnedBusinessSpot,
  DashboardStats,
  FeasibilityResult,
  GeoJsonPolygon,
  InvestorProfile,
  RecommendationItem,
  RentalApplication,
  RentalBill,
  RentalRevenueSummary,
  SessionStatus,
  SpotStatus,
  User,
  UserRole,
  SubscriptionBillingPeriod,
  SubscriptionPaymentMethod,
} from '../types';

const API_BASE =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.BASE_URL === '/sungailiat_bizmap/'
    ? 'http://localhost:5001/api'
    : '/api');

// Token autentikasi disimpan hanya di memori aplikasi (bukan localStorage/sessionStorage)
let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
  errors?: Array<{ field: string; message: string }>;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (inMemoryToken) {
    headers.Authorization = `Bearer ${inMemoryToken}`;
  }

  async function requestBlob(path: string): Promise<Blob> {
    const headers: Record<string, string> = {};
    if (inMemoryToken) headers.Authorization = `Bearer ${inMemoryToken}`;
    const response = await fetch(`${API_BASE}${path}`, { headers });
    if (!response.ok) {
      const payload = (await response.json().catch(() => ({}))) as Partial<ApiEnvelope<unknown>>;
      throw new Error(payload.message || `Permintaan gagal (${response.status})`);
    }
    return response.blob();
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const payload = (await response.json().catch(() => ({}))) as ApiEnvelope<T>;

  if (!response.ok || payload.success === false) {
    throw new Error(payload.message || `Permintaan gagal (${response.status})`);
  }

  return payload.data;
}

export const api = {
  auth: {
    login: (body: { username: string; phone_number: string; password: string }) =>
      request<{ token: string; user: User; investor: InvestorProfile | null }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    register: (body: {
      full_name: string;
      username: string;
      phone_number: string;
      password: string;
      role: Extract<UserRole, 'PELAKU_USAHA' | 'INVESTOR'>;
      budget?: number;
      preferred_sector?: string;
    }) =>
      request<{ token: string; user: User; investor: InvestorProfile | null }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    me: () => request<{ user: User; investor: InvestorProfile | null }>('/auth/me'),
    logout: () =>
      request<{ logged_out: boolean }>('/auth/logout', {
        method: 'POST',
      }),
  },

  zones: {
    list: (params?: { commercial_type?: string; q?: string }) => {
      const qs = new URLSearchParams();
      if (params?.commercial_type) qs.set('commercial_type', params.commercial_type);
      if (params?.q) qs.set('q', params.q);
      const queryStr = qs.toString();
      return request<BusinessZone[]>(`/zones${queryStr ? `?${queryStr}` : ''}`);
    },
    get: (id: number) => request<BusinessZone>(`/zones/${id}`),
    create: (body: {
      zone_name: string;
      commercial_type: string;
      target_market: string;
      boundary: GeoJsonPolygon;
    }) =>
      request<BusinessZone>('/zones', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    update: (
      id: number,
      body: {
        zone_name: string;
        commercial_type: string;
        target_market: string;
        boundary?: GeoJsonPolygon;
      }
    ) =>
      request<BusinessZone>(`/zones/${id}`, {
        method: 'PUT',
        body: JSON.stringify(body),
      }),
    delete: (id: number) =>
      request<{ zone_id: number }>(`/zones/${id}`, {
        method: 'DELETE',
      }),
  },

  spots: {
    list: (params?: {
      zone_id?: number | string;
      status?: string;
      commercial_type?: string;
      q?: string;
    }) => {
      const qs = new URLSearchParams();
      if (params?.zone_id) qs.set('zone_id', String(params.zone_id));
      if (params?.status) qs.set('status', params.status);
      if (params?.commercial_type) qs.set('commercial_type', params.commercial_type);
      if (params?.q) qs.set('q', params.q);
      const queryStr = qs.toString();
      return request<BusinessSpot[]>(`/spots${queryStr ? `?${queryStr}` : ''}`);
    },
    nearest: (lat: number, lng: number, limit = 5) =>
      request<BusinessSpot[]>(`/spots/nearest?lat=${lat}&lng=${lng}&limit=${limit}`),
    get: (id: number) => request<BusinessSpot>(`/spots/${id}`),
    suggestedPrice: (lat: number, lng: number, size: number) =>
      request<{
        zone_id: number;
        zone_name: string;
        commercial_type: string;
        suggested_monthly_price: number;
      }>(`/spots/suggested-price?lat=${lat}&lng=${lng}&size=${size}`),
    create: (body: {
      zone_id: number;
      spot_code: string;
      status?: SpotStatus;
      lat: number;
      lng: number;
      name: string;
      address: string;
      price: number;
      size: number;
      description?: string;
    }) =>
      request<BusinessSpot>('/spots', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    update: (
      id: number,
      body: {
        zone_id: number;
        spot_code: string;
        status: SpotStatus;
        lat: number;
        lng: number;
        name: string;
        address: string;
        price: number;
        size: number;
        description?: string;
      }
    ) =>
      request<BusinessSpot>(`/spots/${id}`, {
        method: 'PUT',
        body: JSON.stringify(body),
      }),
    updateProperty: (
      id: number,
      body: {
        name?: string;
        address?: string;
        price?: number;
        size?: number;
        description?: string;
        status?: SpotStatus;
      }
    ) =>
      request<BusinessSpot>(`/spots/${id}/property`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    delete: (id: number) =>
      request<{ spot_id: number }>(`/spots/${id}`, {
        method: 'DELETE',
      }),
  },

  investors: {
    list: () => request<InvestorProfile[]>('/investors'),
    me: () => request<InvestorProfile | null>('/investors/me'),
    saveProfile: (body: { user_id?: number; budget: number; preferred_sector: string }) =>
      request<InvestorProfile>('/investors', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    update: (id: number, body: { budget: number; preferred_sector: string }) =>
      request<InvestorProfile>(`/investors/${id}`, {
        method: 'PUT',
        body: JSON.stringify(body),
      }),
    ownedSpots: () =>
      request<OwnedBusinessSpot[]>('/investors/me/spots'),
    delete: (id: number) =>
      request<{ investor_id: number }>(`/investors/${id}`, {
        method: 'DELETE',
      }),
  },

  users: {
    list: () => request<User[]>('/users'),
    create: (body: {
      full_name: string;
      username: string;
      phone_number: string;
      password: string;
      role: UserRole;
    }) =>
      request<User>('/users', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    update: (
      id: number,
      body: {
        full_name: string;
        username?: string;
        phone_number: string;
        password?: string;
        role: UserRole;
      }
    ) =>
      request<User>(`/users/${id}`, {
        method: 'PUT',
        body: JSON.stringify(body),
      }),
    delete: (id: number) =>
      request<{ user_id: number }>(`/users/${id}`, {
        method: 'DELETE',
      }),
  },

  sessions: {
    list: (params?: { status?: string; zone_id?: number | string; q?: string }) => {
      const qs = new URLSearchParams();
      if (params?.status) qs.set('status', params.status);
      if (params?.zone_id) qs.set('zone_id', String(params.zone_id));
      if (params?.q) qs.set('q', params.q);
      const queryStr = qs.toString();
      return request<BusinessSession[]>(`/sessions${queryStr ? `?${queryStr}` : ''}`);
    },
    preview: (spotId: number, preferredSector?: string) => {
      const qs = preferredSector ? `?preferred_sector=${encodeURIComponent(preferredSector)}` : '';
      return request<{ spot: BusinessSpot; feasibility: FeasibilityResult }>(
        `/sessions/preview/${spotId}${qs}`
      );
    },
    recommendations: () =>
      request<{
        preferred_sector: string;
        budget: number | null;
        has_profile: boolean;
        recommendations: RecommendationItem[];
      }>('/sessions/recommendations'),
    create: (body: { spot_id: number }) =>
      request<BusinessSession & { feasibility: FeasibilityResult }>('/sessions', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    update: (id: number, body: { score: number; status: SessionStatus; review_note?: string }) =>
      request<BusinessSession>(`/sessions/${id}`, {
        method: 'PUT',
        body: JSON.stringify(body),
      }),
    delete: (id: number) =>
      request<{ session_id: number }>(`/sessions/${id}`, {
        method: 'DELETE',
      }),
  },

  stats: {
    get: () => request<DashboardStats>('/stats'),
  },

  rentals: {
    favorites: () => request<BusinessSpot[]>('/rentals/favorites'),
    addFavorite: (spotId: number) =>
      request<{ spot_id: number }>(`/rentals/favorites/${spotId}`, { method: 'POST' }),
    removeFavorite: (spotId: number) =>
      request<{ spot_id: number }>(`/rentals/favorites/${spotId}`, { method: 'DELETE' }),
    applications: () => request<RentalApplication[]>('/rentals/applications'),
    apply: (spotId: number, duration_months: number) =>
      request<{ application_id: number; spot_id: number; duration_months: number; status: string }>('/rentals/applications', {
        method: 'POST',
        body: JSON.stringify({ spot_id: spotId, duration_months }),
      }),
    reviewApplication: (applicationId: number, status: 'APPROVED' | 'REJECTED') =>
      request<{ application_id: number; status: string }>(
        `/rentals/applications/${applicationId}`,
        { method: 'PUT', body: JSON.stringify({ status }) }
      ),
    bills: () => request<RentalBill[]>('/rentals/bills'),
    submitPayment: (billId: number, paymentReference: string, proofDataUrl: string) =>
      request<{ bill_id: number }>(`/rentals/bills/${billId}/payment`, {
        method: 'POST',
        body: JSON.stringify({
          payment_reference: paymentReference,
          payment_proof_data_url: proofDataUrl,
        }),
      }),
    paymentProof: (billId: number) => requestBlob(`/rentals/bills/${billId}/proof`),
    verifyPayment: (billId: number, status: 'PAID' | 'REJECTED') =>
      request<{ bill_id: number; status: string }>(`/rentals/bills/${billId}/verify`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      }),
    revenueSummary: () => request<RentalRevenueSummary>('/rentals/admin/summary'),
    ownerRevenueSummary: () => request<RentalRevenueSummary>('/rentals/owner/summary'),
  },

  subscriptions: {
    fees: () => request<ApplicationFeeSettings>('/subscriptions/fees'),
    updateFees: (body: Pick<ApplicationFeeSettings, 'monthly_amount' | 'yearly_amount'>) =>
      request<ApplicationFeeSettings>('/subscriptions/fees', {
        method: 'PUT',
        body: JSON.stringify(body),
      }),
    mine: () => request<ApplicationSubscription[]>('/subscriptions/me'),
    checkout: (body: {
      spot_id: number;
      billing_period: SubscriptionBillingPeriod;
      payment_method: SubscriptionPaymentMethod;
    }) =>
      request<{
        subscription_id: number;
        order_id: string;
        redirect_url: string;
        token: string;
        amount: number;
        billing_period: SubscriptionBillingPeriod;
        payment_method: SubscriptionPaymentMethod;
      }>('/subscriptions/checkout', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
  },
};
