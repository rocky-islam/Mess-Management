/**
 * MessMate Multi-Mess State Store (Zustand)
 * Supports multiple mess memberships and instant switching between messes.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import { create } from 'zustand';
import { Mess, MessMember, MessSettings, UserRole, UserProfile } from '../domain/types';
import { storage } from '../offline/storage';

interface MessState {
  activeMess: Mess | null;
  activeMembership: MessMember | null;
  userMesses: Mess[];
  settings: MessSettings | null;
  isLoading: boolean;
  setActiveMess: (mess: Mess, membership?: MessMember) => Promise<void>;
  setUserMesses: (messes: Mess[]) => void;
  updateSettings: (settings: MessSettings) => void;
  updateMessDetails: (details: Partial<Mess>) => void;
  initializeMess: () => Promise<void>;
}

export const DEMO_MESS: Mess = {
  id: '11111111-1111-1111-1111-111111111111',
  name: 'Dhanmondi Bachelor Haven',
  slug: 'dhanmondi-haven',
  address: 'House 42, Road 9/A, Dhanmondi, Dhaka',
  timezone: 'Asia/Dhaka',
  currency: 'BDT',
  owner_id: '00000000-0000-0000-0000-000000000001',
  is_active: true,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

export const DEMO_SETTINGS: MessSettings = {
  mess_id: DEMO_MESS.id,
  breakfast_unit: 0.5,
  lunch_unit: 1.0,
  dinner_unit: 1.0,
  breakfast_deadline_time: '22:00',
  lunch_deadline_time: '09:00',
  dinner_deadline_time: '16:00',
  rent_proration_policy: 'daily',
  shared_expense_policy: 'equal',
  auto_lock_meals: true,
  notify_on_manager_override: true,
  guest_meal_rate_multiplier: 1.0,
  updated_at: new Date().toISOString(),
};

export const DEMO_MEMBERSHIP: MessMember = {
  id: '22222222-2222-2222-2222-222222222221',
  mess_id: DEMO_MESS.id,
  user_id: '00000000-0000-0000-0000-000000000001',
  role: 'owner',
  status: 'active',
  room_number: 'Room 301',
  bed_number: 'Bed A',
  monthly_rent_poisha: 600000, // ৳6,000
  joined_at: new Date().toISOString(),
};

export const useMessStore = create<MessState>((set) => ({
  activeMess: null,
  activeMembership: null,
  userMesses: [],
  settings: null,
  isLoading: false,

  setActiveMess: async (mess, membership) => {
    if (mess) {
      await storage.set('active_mess_id', mess.id);
      await storage.set(`mess_details_${mess.id}`, mess);
      if (membership) {
        await storage.set(`membership_${mess.id}`, membership);
      }
    } else {
      await storage.remove('active_mess_id');
    }
    set({
      activeMess: mess,
      activeMembership: membership ?? null,
      isLoading: false,
    });
  },

  setUserMesses: (messes) => set({ userMesses: messes }),

  updateSettings: (settings) => set({ settings }),

  updateMessDetails: (details) =>
    set((state) => {
      const updatedMess = state.activeMess ? { ...state.activeMess, ...details } : null;
      if (updatedMess) {
        storage.set(`mess_details_${updatedMess.id}`, updatedMess);
      }
      return { activeMess: updatedMess };
    }),

  initializeMess: async () => {
    set({ isLoading: true });
    const cachedUser = await storage.get<UserProfile>('auth_user');
    if (!cachedUser) {
      set({
        activeMess: null,
        activeMembership: null,
        settings: null,
        userMesses: [],
        isLoading: false,
      });
      return;
    }
    const cachedId = await storage.get<string>('active_mess_id');
    const cachedMess = cachedId ? await storage.get<Mess>(`mess_details_${cachedId}`) : null;
    const cachedMembership = cachedId ? await storage.get<MessMember>(`membership_${cachedId}`) : null;
    const cachedSettings = cachedId ? await storage.get<MessSettings>(`mess_settings_${cachedId}`) : null;

    set({
      activeMess: cachedMess || null,
      activeMembership: cachedMembership || null,
      settings: cachedSettings || null,
      userMesses: cachedMess ? [cachedMess] : [],
      isLoading: false,
    });
  },
}));
