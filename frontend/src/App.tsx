import { useCallback, useEffect, useState } from 'react';
import { AdminDashboardView } from './components/AdminDashboardView';
import { AnalystPanelView } from './components/AnalystPanelView';
import { AuthGateModal } from './components/AuthGateModal';
import { AuthView } from './components/AuthView';
import { BusinessMapView } from './components/BusinessMapView';
import { FeasibilityModal } from './components/FeasibilityModal';
import { HistoryView } from './components/HistoryView';
import { HomeView } from './components/HomeView';
import { LocationBrowserView } from './components/LocationBrowserView';
import { Navbar, type PageTab } from './components/Navbar';
import { RecommendationsView } from './components/RecommendationsView';
import { AuthProvider, useAuth } from './context/AuthContext';
import { api } from './services/api';
import type { BusinessSpot, BusinessZone, LatLngPoint } from './types';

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
  }, [loadGeoData]);

  // Proteksi rute berdasarkan peran pengguna
  const handleNavigate = (tab: PageTab) => {
    if (tab === 'auth') {
      setAuthInitialMode('login');
      setAuthNotice(null);
      setAuthNoticeTone('info');
      setActiveTab('auth');
      return;
    }
    if (tab === 'recommendations' && user?.role !== 'INVESTOR' && user?.role !== 'CUSTOMER') {
      setAuthInitialMode('login');
      setAuthNoticeTone('info');
      setAuthNotice('Silakan masuk sebagai Pelanggan atau Investor untuk melihat rekomendasi lokasi.');
      setActiveTab('auth');
      return;
    }
    if (tab === 'analyst' && user?.role !== 'ANALYST') {
      setAuthInitialMode('login');
      setAuthNoticeTone('info');
      setAuthNotice('Silakan masuk sebagai Analis untuk mengakses panel penilaian.');
      setActiveTab('auth');
      return;
    }
    if (tab === 'admin' && user?.role !== 'ADMIN') {
      setAuthInitialMode('login');
      setAuthNoticeTone('info');
      setAuthNotice('Silakan masuk sebagai Admin Tata Kota untuk membuka dasbor admin.');
      setActiveTab('auth');
      return;
    }
    if (tab === 'history' && !isAuthenticated) {
      setAuthInitialMode('login');
      setAuthNoticeTone('info');
      setAuthNotice('Silakan masuk terlebih dahulu untuk melihat riwayat evaluasi.');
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

  const handleAuthSuccess = () => {
    setAuthNotice(null);
    setAuthNoticeTone('info');
    if (pendingSpotId) {
      const targetId = pendingSpotId;
      setPendingSpotId(null);
      setActiveTab('map');
      setInspectingSpotId(targetId);
    } else {
      setActiveTab('home');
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
