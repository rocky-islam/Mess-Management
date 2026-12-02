/**
 * MessMate Auth State Store (Zustand)
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import { create } from 'zustand';
import { UserProfile } from '../domain/types';
import { storage } from '../offline/storage';

interface AuthState {
  user: UserProfile | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  setUser: (user: UserProfile | null) => Promise<void>;
  logout: () => Promise<void>;
  initializeAuth: () => Promise<void>;
}

// Default initial profile for demonstration or offline development
export const DEMO_USER: UserProfile = {
  id: '00000000-0000-0000-0000-000000000001',
  email: 'rocky@messmate.com',
  full_name: 'Md Rocky Islam',
  phone_number: '+8801700000001',
  preferred_language: 'bn',
  timezone: 'Asia/Dhaka',
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isLoading: true,
  isAuthenticated: false,

  setUser: async (user) => {
    if (user) {
      await storage.set('auth_user', user);
      set({ user, isAuthenticated: true, isLoading: false });
    } else {
      await storage.remove('auth_user');
      set({ user: null, isAuthenticated: false, isLoading: false });
    }
  },

  logout: async () => {
    await storage.remove('auth_user');
    await storage.remove('active_mess_id');
    set({ user: null, isAuthenticated: false, isLoading: false });
  },

  initializeAuth: async () => {
    set({ isLoading: true });
    const cachedUser = await storage.get<UserProfile>('auth_user');
    if (cachedUser) {
      set({ user: cachedUser, isAuthenticated: true, isLoading: false });
    } else {
      set({ user: null, isAuthenticated: false, isLoading: false });
    }
  },
}));
