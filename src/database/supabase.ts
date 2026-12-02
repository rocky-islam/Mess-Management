/**
 * MessMate Supabase Client Configuration
 * Multi-tenant PostgreSQL backend client with AsyncStorage auth session persistence.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const LIVE_SUPABASE_URL = 'https://gpnhhqrcfyrswilivjkd.supabase.co';
export const LIVE_SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdwbmhocXJjZnlyc3dpbGl2amtkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTUxMTA2MjIsImV4cCI6MjExMDY4NjYyMn0._wufVRC7y1P_XoQtV7SY7L7tDgeHuL1aoI-dDzp4KJo';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || LIVE_SUPABASE_URL;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || LIVE_SUPABASE_ANON_KEY;

// In Node/Vitest automated test runners, use in-memory mock/fallback to avoid sandbox network timeouts
const isVitest = typeof process !== 'undefined' && (process.env?.VITEST === 'true' || process.env?.NODE_ENV === 'test') && !process.env?.ENABLE_LIVE_DB_TESTS;

export const isLiveSupabaseConfigured = !isVitest;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
