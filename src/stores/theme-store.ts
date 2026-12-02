/**
 * MessMate Theme Store (Zustand)
 * Premium fintech & household aesthetic with deep green accent palette (#0F5132).
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import { create } from 'zustand';
import { storage } from '../offline/storage';

export type ThemeMode = 'light' | 'dark';

export interface ThemeColors {
  primary: string; // Deep Green (#0F5132)
  primaryDark: string; // #0A3622
  primaryLight: string; // #198754
  accent: string; // Mint / Emerald (#20C997)
  background: string;
  surface: string;
  card: string;
  text: string;
  textSecondary: string;
  border: string;
  badgeBg: string;
  badgeText: string;
  success: string;
  warning: string;
  error: string;
}

export const lightColors: ThemeColors = {
  primary: '#0F5132',
  primaryDark: '#0A3622',
  primaryLight: '#198754',
  accent: '#20C997',
  background: '#F8FAF9',
  surface: '#FFFFFF',
  card: '#FFFFFF',
  text: '#111827',
  textSecondary: '#6B7280',
  border: '#E5E7EB',
  badgeBg: '#D1E7DD',
  badgeText: '#0F5132',
  success: '#10B981',
  warning: '#F59E0B',
  error: '#EF4444',
};

export const darkColors: ThemeColors = {
  primary: '#198754',
  primaryDark: '#0F5132',
  primaryLight: '#20C997',
  accent: '#34D399',
  background: '#121815',
  surface: '#1A231F',
  card: '#222D28',
  text: '#F9FAFB',
  textSecondary: '#9CA3AF',
  border: '#2E3D36',
  badgeBg: '#133E2B',
  badgeText: '#A3E635',
  success: '#34D399',
  warning: '#FBBF24',
  error: '#F87171',
};

interface ThemeState {
  mode: ThemeMode;
  colors: ThemeColors;
  setMode: (mode: ThemeMode) => Promise<void>;
  toggleMode: () => Promise<void>;
  initializeTheme: () => Promise<void>;
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  mode: 'light',
  colors: lightColors,

  setMode: async (mode) => {
    await storage.set('theme_mode', mode);
    set({ mode, colors: mode === 'dark' ? darkColors : lightColors });
  },

  toggleMode: async () => {
    const nextMode = get().mode === 'light' ? 'dark' : 'light';
    await get().setMode(nextMode);
  },

  initializeTheme: async () => {
    const cached = await storage.get<ThemeMode>('theme_mode');
    if (cached && (cached === 'light' || cached === 'dark')) {
      set({ mode: cached, colors: cached === 'dark' ? darkColors : lightColors });
    }
  },
}));
