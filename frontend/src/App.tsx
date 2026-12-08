import { useCallback, useEffect, useState } from 'react';
import { AdminDashboardView } from './components/AdminDashboardView';
import { AdminApplicationFeeView } from './components/AdminApplicationFeeView';
import { AnalystPanelView } from './components/AnalystPanelView';
import { AuthGateModal } from './components/AuthGateModal';
import { AuthView } from './components/AuthView';
import { BusinessMapView } from './components/BusinessMapView';
import { CustomerDashboardView } from './components/CustomerDashboardView';
import { FeasibilityModal } from './components/FeasibilityModal';
import { HistoryView } from './components/HistoryView';
import { HomeView } from './components/HomeView';
import { InvestorDashboardView } from './components/InvestorDashboardView';
import { LocationBrowserView } from './components/LocationBrowserView';
import { Navbar, type PageTab } from './components/Navbar';
import { RecommendationsView } from './components/RecommendationsView';
import { TataKotaDashboardView } from './components/TataKotaDashboardView';
import { AuthProvider, useAuth } from './context/AuthContext';
import { api } from './services/api';
import type { BusinessSpot, BusinessZone, LatLngPoint, User, UserRole } from './types';

function BizMapAppShell() {
  const { user, isAuthenticated } = useAuth();
  const [activeTab, setActiveTab] = useState<PageTab>('home');
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'register'>('login');
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [authNoticeTone, setAuthNoticeTone] = useState<'info' | 'success'>('info');
  const [zones, setZones] = useState<BusinessZone[]>([]);
  const [spots, setSpots] = useState<BusinessSpot[]>([]);
  const [loadingGeo, setLoadingGeo] = useState(true);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [inspectingSpotId, setInspectingSpotId] = useState<number | null>(null);
  const [gatedSpot, setGatedSpot] = useState<BusinessSpot | null>(null);
  const [pendingSpotId, setPendingSpotId] = useState<number | null>(null);
  const [focusPoint, setFocusPoint] = useState<LatLngPoint | null>(null);
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0);
  const [roleAccessNotice, setRoleAccessNotice] = useState<string | null>(null);

  const loadGeoData = useCallback(async () => {
    setLoadingGeo(true);
    setGeoError(null);
    try {
      const [zData, sData] = await Promise.all([api.zones.list(), api.spots.list()]);
      setZones(zData);
      setSpots(sData);
    } catch (err) {
      setGeoError(err instanceof Error ? err.message : 'Gagal memuat data geospasial Sungailiat');
    } finally {
      setLoadingGeo(false);
    }
  }, []);

  useEffect(() => {
    loadGeoData();
  }, [isAuthenticated, loadGeoData]);

  const roleHomeTab: Record<UserRole, PageTab> = {
    PELAKU_USAHA: 'business',
    INVESTOR: 'investor',
    ANALYST: 'analyst',
    ADMIN: 'admin',
    TATA_KOTA: 'city',
  };

  // Proteksi rute berdasarkan peran pengguna
  const handleNavigate = (tab: PageTab) => {
    const requiredRoles: Partial<Record<PageTab, UserRole[]>> = {
      business: ['PELAKU_USAHA'],
      recommendations: ['PELAKU_USAHA'],
      investor: ['INVESTOR'],
      fees: ['ADMIN'],
      history: ['PELAKU_USAHA', 'ANALYST', 'ADMIN'],
      analyst: ['ANALYST'],
      admin: ['ADMIN'],
      city: ['TATA_KOTA'],
    };
    const allowedRoles = requiredRoles[tab];
    if (allowedRoles && !user) {
      setAuthInitialMode('login');
      setAuthNotice('Silakan masuk atau daftar untuk membuka dasbor sesuai peran Anda.');
      setAuthNoticeTone('info');
      setActiveTab('auth');
      return;
    }
    if (allowedRoles && user && !allowedRoles.includes(user.role)) {
      setRoleAccessNotice(`Menu tersebut hanya dapat dibuka oleh peran yang berwenang.`);
      setActiveTab(roleHomeTab[user.role]);
      return;
    }
    setRoleAccessNotice(null);
    if (tab === 'auth') {
      setAuthInitialMode('login');
      setAuthNotice(null);
      setAuthNoticeTone('info');
      setActiveTab('auth');
      return;
    }
    setActiveTab(tab);
  };

  const handleLogout = () => {
    setInspectingSpotId(null);
    setGatedSpot(null);
    setPendingSpotId(null);
    setFocusPoint(null);
    setAuthInitialMode('login');
    setAuthNoticeTone('success');
    setAuthNotice('Anda telah keluar dari akun. Silakan masuk kembali atau jelajahi peta.');
    setActiveTab('auth');
  };

  // Gerbang wajib login/daftar sebelum melihat rincian lengkap & evaluasi kios/lapak
  const handleInspectSpot = (spotOrId: number | BusinessSpot) => {
    const targetSpot =
      typeof spotOrId === 'number'
        ? spots.find((s) => s.spot_id === spotOrId) || null
        : spotOrId;

    if (!isAuthenticated) {
      if (targetSpot) {
        setGatedSpot(targetSpot);
      } else {
        setAuthInitialMode('login');
        setAuthNotice('Silakan masuk atau daftar akun terlebih dahulu untuk melihat detail kios.');
        setActiveTab('auth');
      }
      return;
    }

    const id = typeof spotOrId === 'number' ? spotOrId : spotOrId.spot_id;
    setInspectingSpotId(id);
  };

  const handleGoAuth = (mode: 'login' | 'register', targetSpot?: BusinessSpot | null) => {
    setAuthInitialMode(mode);
    setAuthNoticeTone('info');
    if (targetSpot) {
      setPendingSpotId(targetSpot.spot_id);
      setAuthNotice(
        `Silakan ${mode === 'login' ? 'masuk' : 'daftar'} untuk melihat informasi lengkap dan mengevaluasi kios ${targetSpot.spot_code}.`
      );
    } else {
      setAuthNotice(null);
    }
    setGatedSpot(null);
    setActiveTab('auth');
  };

  const handleAuthSuccess = (signedInUser: User) => {
    setAuthNotice(null);
    setAuthNoticeTone('info');
    setRoleAccessNotice(null);
    if (pendingSpotId && signedInUser.role === 'PELAKU_USAHA') {
      const targetId = pendingSpotId;
      setPendingSpotId(null);
      setActiveTab('map');
      setInspectingSpotId(targetId);
    } else {
      setPendingSpotId(null);
      setActiveTab(roleHomeTab[signedInUser.role]);
    }
  };

  const handleFocusOnMap = (point: LatLngPoint) => {
    setFocusPoint({ ...point });
    setActiveTab('map');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <Navbar activeTab={activeTab} onNavigate={handleNavigate} onLogout={handleLogout} />

      <main className="flex-1 pt-16">
        {roleAccessNotice && (
          <div className="mx-auto max-w-[1440px] px-4 pt-4 sm:px-6">
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
              {roleAccessNotice}
            </div>
          </div>
        )}
        {geoError && (
          <div className="mx-auto max-w-[1440px] px-4 pt-4 sm:px-6">
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
              {geoError}
            </div>
          </div>
        )}

        {activeTab === 'home' && (
          <HomeView
            zones={zones}
            spots={spots}
            onGoMap={() => setActiveTab('map')}
            onGoBrowser={() => setActiveTab('browser')}
            onGoAuth={(mode) => handleGoAuth(mode)}
            onNavigate={handleNavigate}
          />
        )}

        {activeTab === 'auth' && (
          <AuthView
            key={authInitialMode}
            initialMode={authInitialMode}
            noticeMessage={authNotice}
            noticeTone={authNoticeTone}
            onSuccess={handleAuthSuccess}
          />
        )}

        {activeTab === 'map' &&
          (loadingGeo && zones.length === 0 ? (
            <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6">
              <div className="h-[540px] w-full animate-pulse rounded-xl bg-slate-200" />
            </div>
          ) : (
            <BusinessMapView
              zones={zones}
              spots={spots}
              onInspectSpot={(id) => handleInspectSpot(id)}
              focusPoint={focusPoint}
            />
          ))}

        {activeTab === 'browser' && (
          <LocationBrowserView
            zones={zones}
            spots={spots}
            onInspectSpot={(id) => handleInspectSpot(id)}
            onFocusOnMap={handleFocusOnMap}
          />
        )}

        {activeTab === 'recommendations' && isAuthenticated && (
          <RecommendationsView
            onInspectSpot={(id) => handleInspectSpot(id)}
            onFocusOnMap={handleFocusOnMap}
          />
        )}

        {activeTab === 'history' && isAuthenticated && (
          <HistoryView zones={zones} refreshKey={historyRefreshKey} />
        )}

        {activeTab === 'business' && user?.role === 'PELAKU_USAHA' && (
          <CustomerDashboardView
            spots={spots}
            onFocusOnMap={(spot) => handleFocusOnMap(spot.location)}
          />
        )}

        {activeTab === 'investor' && user?.role === 'INVESTOR' && (
          <InvestorDashboardView zones={zones} onDataChanged={loadGeoData} />
        )}

        {activeTab === 'city' && user?.role === 'TATA_KOTA' && (
          <TataKotaDashboardView zones={zones} spots={spots} />
        )}

        {activeTab === 'analyst' && user?.role === 'ANALYST' && (
          <AnalystPanelView
            onUpdated={() => {
              setHistoryRefreshKey((k) => k + 1);
            }}
          />
        )}

        {activeTab === 'admin' && user?.role === 'ADMIN' && (
          <AdminDashboardView
            onDataChanged={() => {
              loadGeoData();
              setHistoryRefreshKey((k) => k + 1);
            }}
          />
        )}

        {activeTab === 'fees' && user?.role === 'ADMIN' && <AdminApplicationFeeView />}
      </main>

      <footer className="border-t border-slate-200 bg-white py-5 text-sm text-slate-600">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 sm:px-6">
          <p>
            <strong className="font-semibold text-[#0A1F44]">Sungailiat BizMap</strong> · Sistem
            Informasi Geospasial Bisnis Kota Sungailiat, Kabupaten Bangka
          </p>
          <p className="text-xs text-slate-500">
            Data spasial SRID 4326 · Peta dasar OpenStreetMap
          </p>
        </div>
      </footer>

      <AuthGateModal
        spot={gatedSpot}
        onClose={() => setGatedSpot(null)}
        onGoLogin={() => handleGoAuth('login', gatedSpot)}
        onGoRegister={() => handleGoAuth('register', gatedSpot)}
      />

      <FeasibilityModal
        spotId={inspectingSpotId}
        onClose={() => setInspectingSpotId(null)}
        onNeedAuth={() => {
          setInspectingSpotId(null);
          handleGoAuth('login');
        }}
        onSubmitted={() => {
          setHistoryRefreshKey((k) => k + 1);
        }}
      />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BizMapAppShell />
    </AuthProvider>
  );
}
