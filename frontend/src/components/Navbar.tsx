import { LogOut, MapPin, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { getRoleLabel } from '../utils/formatters';

export type PageTab =
  | 'home'
  | 'map'
  | 'browser'
  | 'recommendations'
  | 'history'
  | 'investor'
  | 'fees'
  | 'analyst'
  | 'admin'
  | 'business'
  | 'city'
  | 'auth';

interface NavbarProps {
  activeTab: PageTab;
  onNavigate: (tab: PageTab) => void;
  onLogout?: () => void;
}

export function Navbar({ activeTab, onNavigate, onLogout }: NavbarProps) {
  const { user, isAuthenticated, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const navItems: Array<{ id: PageTab; label: string }> = [
    { id: 'home', label: 'Beranda' },
    { id: 'map', label: 'Peta Bisnis' },
    { id: 'browser', label: 'Jelajah Lokasi' },
  ];

  if (user?.role === 'PELAKU_USAHA') {
    navItems.push({ id: 'business', label: 'Dasbor Pelaku Usaha' });
    navItems.push({ id: 'recommendations', label: 'Rekomendasi Lokasi' });
    navItems.push({ id: 'history', label: 'Riwayat Evaluasi' });
  } else if (user?.role === 'INVESTOR') {
    navItems.push({ id: 'investor', label: 'Dasbor Pemilik Tempat' });
  } else if (user?.role === 'ANALYST') {
    navItems.push({ id: 'analyst', label: 'Panel Analis' });
    navItems.push({ id: 'history', label: 'Riwayat Evaluasi' });
  } else if (user?.role === 'ADMIN') {
    navItems.push({ id: 'admin', label: 'Dasbor Admin' });
    navItems.push({ id: 'fees', label: 'Biaya Aplikasi' });
    navItems.push({ id: 'history', label: 'Riwayat Evaluasi' });
  } else if (user?.role === 'TATA_KOTA') {
    navItems.push({ id: 'city', label: 'Dasbor Tata Kota' });
  }

  const handleSelect = (tab: PageTab) => {
    onNavigate(tab);
    setMobileOpen(false);
  };

  const handleLogoutClick = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
      setMobileOpen(false);
      if (onLogout) {
        onLogout();
      } else {
        handleSelect('auth');
      }
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-40 h-16 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-6">
        {/* Zona 1: Brand wordmark + logo pin peta */}
        <button
          type="button"
          onClick={() => handleSelect('home')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-lg"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0A1F44] text-sky-400">
            <MapPin className="h-5 w-5" />
          </span>
          <span className="text-lg font-bold tracking-tight text-[#0A1F44]">
            Sungailiat BizMap
          </span>
        </button>

        {/* Zona 2: Tautan navigasi satu baris */}
        <nav className="hidden md:flex items-center gap-6">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`relative py-2 text-base font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'text-[#0A1F44] font-semibold'
                    : 'text-slate-600 hover:text-[#0A1F44]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-sky-600 rounded-full" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zona 3: Satu aksi utama */}
        <div className="hidden md:flex items-center gap-3 shrink-0">
          {isAuthenticated && user ? (
            <div className="flex items-center gap-3">
              <div className="text-right leading-tight">
                <p className="text-sm font-semibold text-slate-900 max-w-[160px] truncate">
                  {user.full_name}
                </p>
                <p className="text-xs text-slate-500">{getRoleLabel(user.role)}</p>
              </div>
              <button
                type="button"
                onClick={handleLogoutClick}
                disabled={loggingOut}
                aria-label="Keluar dari akun"
                title="Keluar dari akun"
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-rose-200 bg-rose-50/70 px-4 text-sm font-semibold text-rose-700 hover:bg-rose-100 hover:border-rose-300 hover:text-rose-800 active:scale-[0.98] disabled:opacity-60 transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="h-4 w-4 shrink-0 pointer-events-none" />
                {loggingOut ? 'Keluar...' : 'Keluar'}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => handleSelect('auth')}
              className="inline-flex h-11 items-center justify-center rounded-lg bg-[#0A1F44] px-5 text-base font-semibold text-white hover:bg-[#132f63] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Masuk / Daftar
            </button>
          )}
        </div>

        {/* Tombol menu mobile */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Buka menu navigasi"
          className="flex md:hidden h-11 w-11 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Drawer Navigasi Mobile */}
      {mobileOpen && (
        <div className="md:hidden border-b border-slate-200 bg-white px-4 py-4 shadow-lg">
          <div className="flex flex-col gap-2">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`w-full rounded-lg px-4 py-3 text-left text-base font-medium ${
                  activeTab === item.id
                    ? 'bg-sky-50 text-[#0A1F44] font-semibold'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </button>
            ))}
            <div className="mt-2 border-t border-slate-100 pt-3">
              {isAuthenticated && user ? (
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{user.full_name}</p>
                    <p className="text-xs text-slate-500">{getRoleLabel(user.role)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogoutClick}
                    disabled={loggingOut}
                    aria-label="Keluar dari akun"
                    className="inline-flex h-10 items-center gap-2 rounded-lg border border-rose-200 bg-rose-50/70 px-4 text-sm font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60 cursor-pointer"
                  >
                    <LogOut className="h-4 w-4 shrink-0 pointer-events-none" />
                    {loggingOut ? 'Keluar...' : 'Keluar'}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => handleSelect('auth')}
                  className="w-full h-11 rounded-lg bg-[#0A1F44] text-base font-semibold text-white"
                >
                  Masuk / Daftar
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
