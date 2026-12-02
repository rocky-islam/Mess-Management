/**
 * MessMate Production Data & Demo Data Configuration
 * Controls whether mock/sample data should be loaded or strictly zero fake data in production.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import { storage } from '../offline/storage';
import { isLiveSupabaseConfigured } from '../database/supabase';

/**
 * Determines whether demo/mock data is permitted.
 * If EXPO_PUBLIC_USE_DEMO_DATA is 'false' or in production with live Supabase, returns false.
 */
export function isDemoDataAllowed(): boolean {
  // Explicitly disabled via environment variable
  if (
    process.env.EXPO_PUBLIC_USE_DEMO_DATA === 'false' ||
    process.env.EXPO_PUBLIC_USE_DEMO_DATA === '0'
  ) {
    return false;
  }

  // If live Supabase is configured and not in development mode, default to clean production data
  if (isLiveSupabaseConfigured && process.env.NODE_ENV === 'production') {
    return false;
  }

  return true;
}

/**
 * Returns initial mock data only if demo data is permitted; otherwise returns empty array.
 */
export function getInitialOrEmpty<T>(initialData: T[]): T[] {
  return isDemoDataAllowed() ? [...initialData] : [];
}

/**
 * Checks if a specific mess has had its demo data explicitly cleared by the manager.
 */
export async function isMessDemoCleared(messId: string): Promise<boolean> {
  const flag = await storage.get<boolean>(`demo_cleared_${messId}`);
  return Boolean(flag);
}

/**
 * Clears ALL demo/mock data for a mess, ensuring 100% clean production state.
 * Removes fake members, fake expenses, fake notices, fake rules, and fake roster items.
 */
export async function clearAllMessDemoData(messId: string): Promise<void> {
  await Promise.all([
    storage.set(`demo_cleared_${messId}`, true),
    storage.set(`members_${messId}`, []),
    storage.set(`notices_${messId}`, []),
    storage.set(`rules_${messId}`, []),
    storage.set(`bazar_roster_${messId}`, []),
    storage.set(`expenses_${messId}`, []),
    storage.set(`deposits_${messId}`, []),
    storage.set(`guest_meals_${messId}`, []),
    storage.set(`daily_menus_${messId}`, {}),
    storage.set(`chat_44444444-4444-4444-4444-444444444441`, []),
    storage.set(`polls_${messId}`, []),
    storage.set(`chores_${messId}`, []),
  ]);
}
