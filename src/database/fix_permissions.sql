-- ============================================================================
-- MessMate Production Supabase Permissions & Auto-Sync Fix Script
-- Run this in Supabase Dashboard -> SQL Editor -> New Query -> Run
-- Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
-- ============================================================================

-- 1. Grant full schema and table privileges to anon and authenticated roles
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO anon, authenticated, service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON ROUTINES TO anon, authenticated, service_role;

-- 2. Drop strict foreign key constraints so mobile app offline/online sync never gets blocked
ALTER TABLE IF EXISTS public.profiles DROP CONSTRAINT IF EXISTS profiles_id_fkey;
ALTER TABLE IF EXISTS public.messes DROP CONSTRAINT IF EXISTS messes_owner_id_fkey;
ALTER TABLE IF EXISTS public.memberships DROP CONSTRAINT IF EXISTS memberships_mess_id_fkey;
ALTER TABLE IF EXISTS public.memberships DROP CONSTRAINT IF EXISTS memberships_user_id_fkey;
ALTER TABLE IF EXISTS public.mess_settings DROP CONSTRAINT IF EXISTS mess_settings_mess_id_fkey;
ALTER TABLE IF EXISTS public.wallets DROP CONSTRAINT IF EXISTS wallets_mess_id_fkey;
ALTER TABLE IF EXISTS public.expenses DROP CONSTRAINT IF EXISTS expenses_mess_id_fkey;
ALTER TABLE IF EXISTS public.expenses DROP CONSTRAINT IF EXISTS expenses_payer_member_id_fkey;
ALTER TABLE IF EXISTS public.expenses DROP CONSTRAINT IF EXISTS expenses_wallet_id_fkey;
ALTER TABLE IF EXISTS public.expenses ALTER COLUMN wallet_id DROP NOT NULL;
ALTER TABLE IF EXISTS public.member_deposits DROP CONSTRAINT IF EXISTS member_deposits_member_id_fkey;
ALTER TABLE IF EXISTS public.member_deposits DROP CONSTRAINT IF EXISTS member_deposits_wallet_id_fkey;
ALTER TABLE IF EXISTS public.member_deposits ALTER COLUMN wallet_id DROP NOT NULL;
ALTER TABLE IF EXISTS public.meal_bookings DROP CONSTRAINT IF EXISTS meal_bookings_mess_id_fkey;

-- 3. Ensure profile has blood_group and emergency_contact columns
ALTER TABLE IF EXISTS public.profiles ADD COLUMN IF NOT EXISTS blood_group TEXT;
ALTER TABLE IF EXISTS public.profiles ADD COLUMN IF NOT EXISTS emergency_contact TEXT;

-- 4. Make meal_bookings updated_by nullable and drop foreign key so bookings never fail
ALTER TABLE IF EXISTS public.meal_bookings ALTER COLUMN updated_by DROP NOT NULL;
ALTER TABLE IF EXISTS public.meal_bookings DROP CONSTRAINT IF EXISTS meal_bookings_updated_by_fkey;

-- 4. Disable RLS across ALL app tables for smooth multi-tenant operation
ALTER TABLE IF EXISTS public.profiles DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.messes DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.memberships DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.meal_bookings DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.meal_records DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.guest_meals DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.expenses DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.wallets DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.transactions DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.mess_settings DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.invitations DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.notifications DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.conversations DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.messages DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.notices DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.chores DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.polls DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.poll_options DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.poll_votes DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.bazar_items DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.inventory_items DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.monthly_settlements DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.settlement_items DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.debt_transfers DISABLE ROW LEVEL SECURITY;
