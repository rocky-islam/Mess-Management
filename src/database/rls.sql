-- ============================================================================
-- MessMate Row Level Security (RLS) Policies
-- Strict Multi-Tenant Isolation with Role-Based Permissions
-- Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
-- ============================================================================

-- Helper functions to check membership and roles securely
CREATE OR REPLACE FUNCTION public.current_user_has_mess_role(
    p_mess_id UUID,
    p_allowed_roles user_role[]
) RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1
        FROM public.memberships
        WHERE mess_id = p_mess_id
          AND user_id = auth.uid()
          AND status = 'active'
          AND role = ANY(p_allowed_roles)
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.is_mess_member(p_mess_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1
        FROM public.memberships
        WHERE mess_id = p_mess_id
          AND user_id = auth.uid()
          AND status = 'active'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Enable RLS across all application tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mess_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_overrides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guest_meals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bazar_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.member_deposits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.monthly_settlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settlement_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.debt_transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shopping_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shopping_list_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.polls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.poll_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.poll_votes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- 1. PROFILES
CREATE POLICY profiles_select_all ON public.profiles FOR SELECT USING (true);
CREATE POLICY profiles_update_own ON public.profiles FOR UPDATE USING (id = auth.uid());

-- 2. MESSES & SETTINGS
CREATE POLICY messes_select_member ON public.messes FOR SELECT USING (public.is_mess_member(id) OR owner_id = auth.uid());
CREATE POLICY messes_insert_auth ON public.messes FOR INSERT WITH CHECK (owner_id = auth.uid());
CREATE POLICY messes_update_owner ON public.messes FOR UPDATE USING (owner_id = auth.uid());

CREATE POLICY mess_settings_select ON public.mess_settings FOR SELECT USING (public.is_mess_member(mess_id));
CREATE POLICY mess_settings_update ON public.mess_settings FOR UPDATE USING (public.current_user_has_mess_role(mess_id, ARRAY['owner', 'manager']::user_role[]));

-- 3. MEMBERSHIPS
CREATE POLICY memberships_select ON public.memberships FOR SELECT USING (public.is_mess_member(mess_id));
CREATE POLICY memberships_manage ON public.memberships FOR ALL USING (public.current_user_has_mess_role(mess_id, ARRAY['owner', 'manager']::user_role[]));

-- 4. MEAL BOOKINGS
-- All mess members can view shared meal records
CREATE POLICY meal_bookings_select ON public.meal_bookings FOR SELECT USING (public.is_mess_member(mess_id));

-- Members can insert/update their own bookings before deadline
CREATE POLICY meal_bookings_insert_own ON public.meal_bookings FOR INSERT WITH CHECK (
    public.is_mess_member(mess_id) AND
    (
        member_id IN (SELECT id FROM public.memberships WHERE user_id = auth.uid() AND mess_id = meal_bookings.mess_id)
        OR public.current_user_has_mess_role(mess_id, ARRAY['owner', 'manager']::user_role[])
    )
);

CREATE POLICY meal_bookings_update_member ON public.meal_bookings FOR UPDATE USING (
    (
        member_id IN (SELECT id FROM public.memberships WHERE user_id = auth.uid() AND mess_id = meal_bookings.mess_id)
        AND is_locked = FALSE
    )
    OR public.current_user_has_mess_role(mess_id, ARRAY['owner', 'manager']::user_role[])
);

-- 5. MEAL OVERRIDES (Audited)
CREATE POLICY meal_overrides_select ON public.meal_overrides FOR SELECT USING (public.is_mess_member(mess_id));
CREATE POLICY meal_overrides_insert ON public.meal_overrides FOR INSERT WITH CHECK (
    public.current_user_has_mess_role(mess_id, ARRAY['owner', 'manager']::user_role[])
);

-- 6. EXPENSES, WALLETS & DEPOSITS
CREATE POLICY expenses_select ON public.expenses FOR SELECT USING (public.is_mess_member(mess_id));
CREATE POLICY expenses_insert ON public.expenses FOR INSERT WITH CHECK (public.is_mess_member(mess_id));
CREATE POLICY expenses_manage ON public.expenses FOR UPDATE USING (public.current_user_has_mess_role(mess_id, ARRAY['owner', 'manager', 'accountant']::user_role[]));

CREATE POLICY wallets_select ON public.wallets FOR SELECT USING (public.is_mess_member(mess_id));
CREATE POLICY wallets_manage ON public.wallets FOR ALL USING (public.current_user_has_mess_role(mess_id, ARRAY['owner', 'manager', 'accountant']::user_role[]));

CREATE POLICY deposits_select ON public.member_deposits FOR SELECT USING (public.is_mess_member(mess_id));
CREATE POLICY deposits_manage ON public.member_deposits FOR ALL USING (public.current_user_has_mess_role(mess_id, ARRAY['owner', 'manager', 'accountant']::user_role[]));

-- 7. SETTLEMENTS
CREATE POLICY settlements_select ON public.monthly_settlements FOR SELECT USING (public.is_mess_member(mess_id));
CREATE POLICY settlements_manage ON public.monthly_settlements FOR ALL USING (public.current_user_has_mess_role(mess_id, ARRAY['owner', 'manager']::user_role[]));

CREATE POLICY settlement_items_select ON public.settlement_items FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.monthly_settlements ms WHERE ms.id = settlement_items.settlement_id AND public.is_mess_member(ms.mess_id))
);

-- 8. COMMUNICATIONS
CREATE POLICY conversations_select ON public.conversations FOR SELECT USING (public.is_mess_member(mess_id));
CREATE POLICY messages_select ON public.messages FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.conversations c WHERE c.id = messages.conversation_id AND public.is_mess_member(c.mess_id))
);
CREATE POLICY messages_insert ON public.messages FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.conversations c WHERE c.id = messages.conversation_id AND public.is_mess_member(c.mess_id))
);

-- 9. NOTIFICATIONS & AUDIT LOGS
CREATE POLICY notifications_select_own ON public.notifications FOR SELECT USING (recipient_id = auth.uid());
CREATE POLICY notifications_update_own ON public.notifications FOR UPDATE USING (recipient_id = auth.uid());

CREATE POLICY audit_logs_select ON public.audit_logs FOR SELECT USING (public.is_mess_member(mess_id));
