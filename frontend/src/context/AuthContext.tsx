import React, { createContext, useCallback, useContext, useState } from 'react';
import { api, setAuthToken } from '../services/api';
import type { InvestorProfile, User, UserRole } from '../types';

interface AuthContextValue {
  user: User | null;
  investor: InvestorProfile | null;
  isAuthenticated: boolean;
  login: (username: string, phoneNumber: string, password: string, expectedRole?: UserRole) => Promise<User>;
  register: (payload: {
    full_name: string;
    username: string;
    phone_number: string;
    password: string;
    role: Extract<User['role'], 'PELAKU_USAHA' | 'INVESTOR'>;
    budget?: number;
    preferred_sector?: string;
  }) => Promise<User>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  setInvestorProfile: (profile: InvestorProfile | null) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [investor, setInvestor] = useState<InvestorProfile | null>(null);

  const login = useCallback(
    async (username: string, phoneNumber: string, password: string, expectedRole?: UserRole) => {
      const result = await api.auth.login({
        username,
        phone_number: phoneNumber,
        password,
      });
      if (expectedRole && result.user.role !== expectedRole) {
        const roleLabels: Record<UserRole, string> = {
          PELAKU_USAHA: 'Pelaku Usaha',
          INVESTOR: 'Pemilik Tempat (Investor)',
          ANALYST: 'Analis',
          ADMIN: 'Admin',
          TATA_KOTA: 'Tata Kota',
        };
        throw new Error(`Akun ini terdaftar sebagai ${roleLabels[result.user.role]}. Pilih peran yang sesuai.`);
      }
      setAuthToken(result.token);
      setUser(result.user);
      setInvestor(result.investor);
      return result.user;
    },
    []
  );

  const register = useCallback(
    async (payload: {
      full_name: string;
      username: string;
      phone_number: string;
      password: string;
      role: Extract<User['role'], 'PELAKU_USAHA' | 'INVESTOR'>;
      budget?: number;
      preferred_sector?: string;
    }) => {
      const result = await api.auth.register(payload);
      setAuthToken(result.token);
      setUser(result.user);
      setInvestor(result.investor);
      return result.user;
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await api.auth.logout();
    } catch {
      // Tetap lanjutkan pembersihan sesi lokal meski offline
    } finally {
      setAuthToken(null);
      setUser(null);
      setInvestor(null);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    const result = await api.auth.me();
    setUser(result.user);
    setInvestor(result.investor);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        investor,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
        refreshProfile,
        setInvestorProfile: setInvestor,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider');
  }
  return ctx;
}
