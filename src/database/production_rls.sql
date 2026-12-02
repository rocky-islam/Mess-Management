-- ============================================================================
-- MessMate Production Hardened Row Level Security (RLS) Policies
-- Enforces Multi-Tenant Data Isolation, Role-Based Access, and Full Transparency
-- Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
-- ============================================================================

-- 1. PROFILES POLICY
DROP POLICY IF EXISTS "public_profiles" ON public.profiles;

CREATE POLICY "profiles_select_policy" ON public.profiles
    FOR SELECT TO authenticated
    USING (
        id = auth.uid() OR
        id IN (
            SELECT m2.user_id FROM public.memberships m1
            JOIN public.memberships m2 ON m1.mess_id = m2.mess_id
            WHERE m1.user_id = auth.uid() AND m1.status = 'active'
        )
    );

CREATE POLICY "profiles_update_policy" ON public.profiles
    FOR UPDATE TO authenticated
    USING (id = auth.uid())
    WITH CHECK (id = auth.uid());

-- 2. MESSES POLICY
DROP POLICY IF EXISTS "public_messes" ON public.messes;

CREATE POLICY "messes_select_policy" ON public.messes
    FOR SELECT TO authenticated
    USING (
        id IN (SELECT mess_id FROM public.memberships WHERE user_id = auth.uid() AND status = 'active')
    );

CREATE POLICY "messes_update_policy" ON public.messes
    FOR UPDATE TO authenticated
    USING (
        owner_id = auth.uid() OR
        id IN (SELECT mess_id FROM public.memberships WHERE user_id = auth.uid() AND role IN ('owner', 'manager') AND status = 'active')
    );

-- 3. MEMBERSHIPS POLICY
DROP POLICY IF EXISTS "public_memberships" ON public.memberships;

CREATE POLICY "memberships_select_policy" ON public.memberships
    FOR SELECT TO authenticated
    USING (
        mess_id IN (SELECT mess_id FROM public.memberships WHERE user_id = auth.uid() AND status = 'active')
    );

CREATE POLICY "memberships_insert_update_policy" ON public.memberships
    FOR ALL TO authenticated
    USING (
        mess_id IN (SELECT mess_id FROM public.memberships WHERE user_id = auth.uid() AND role IN ('owner', 'manager') AND status = 'active')
    );

-- 4. MEAL BOOKINGS POLICY
DROP POLICY IF EXISTS "public_bookings" ON public.meal_bookings;

CREATE POLICY "meal_bookings_select_policy" ON public.meal_bookings
    FOR SELECT TO authenticated
    USING (
        mess_id IN (SELECT mess_id FROM public.memberships WHERE user_id = auth.uid() AND status = 'active')
    );

CREATE POLICY "meal_bookings_update_policy" ON public.meal_bookings
    FOR ALL TO authenticated
    USING (
        mess_id IN (SELECT mess_id FROM public.memberships WHERE user_id = auth.uid() AND status = 'active')
    );

-- 5. EXPENSES & WALLETS POLICY
DROP POLICY IF EXISTS "public_expenses" ON public.expenses;
DROP POLICY IF EXISTS "public_wallets" ON public.wallets;

CREATE POLICY "expenses_policy" ON public.expenses
    FOR ALL TO authenticated
    USING (
        mess_id IN (SELECT mess_id FROM public.memberships WHERE user_id = auth.uid() AND status = 'active')
    );

CREATE POLICY "wallets_policy" ON public.wallets
    FOR ALL TO authenticated
    USING (
        mess_id IN (SELECT mess_id FROM public.memberships WHERE user_id = auth.uid() AND status = 'active')
    );

-- 6. COMMUNITY CHAT & NOTICES
DROP POLICY IF EXISTS "public_messages" ON public.messages;
DROP POLICY IF EXISTS "public_notices" ON public.notices;

CREATE POLICY "messages_policy" ON public.messages
    FOR ALL TO authenticated
    USING (
        conversation_id IN (
            SELECT c.id FROM public.conversations c
            JOIN public.memberships m ON c.mess_id = m.mess_id
            WHERE m.user_id = auth.uid() AND m.status = 'active'
        )
    );

CREATE POLICY "notices_policy" ON public.notices
    FOR ALL TO authenticated
    USING (
        mess_id IN (SELECT mess_id FROM public.memberships WHERE user_id = auth.uid() AND status = 'active')
    );
