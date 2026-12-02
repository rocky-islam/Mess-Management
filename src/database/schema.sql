-- ============================================================================
-- MessMate Complete PostgreSQL Database Schema
-- Production Schema with Multi-Tenancy, Role-Based Access, and Integer Poisha Precision
-- Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
-- ============================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. AUTHENTICATION & PROFILES
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    full_name TEXT NOT NULL,
    phone_number TEXT,
    avatar_url TEXT,
    preferred_language TEXT NOT NULL DEFAULT 'bn' CHECK (preferred_language IN ('bn', 'en')),
    timezone TEXT NOT NULL DEFAULT 'Asia/Dhaka',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. MESS TENANCY & SETTINGS
CREATE TABLE IF NOT EXISTS public.messes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    slug TEXT UNIQUE,
    address TEXT,
    logo_url TEXT,
    timezone TEXT NOT NULL DEFAULT 'Asia/Dhaka',
    currency TEXT NOT NULL DEFAULT 'BDT',
    owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.mess_settings (
    mess_id UUID PRIMARY KEY REFERENCES public.messes(id) ON DELETE CASCADE,
    breakfast_unit NUMERIC(3, 2) NOT NULL DEFAULT 0.50,
    lunch_unit NUMERIC(3, 2) NOT NULL DEFAULT 1.00,
    dinner_unit NUMERIC(3, 2) NOT NULL DEFAULT 1.00,
    breakfast_deadline_time TIME NOT NULL DEFAULT '22:00:00',
    lunch_deadline_time TIME NOT NULL DEFAULT '09:00:00',
    dinner_deadline_time TIME NOT NULL DEFAULT '16:00:00',
    rent_proration_policy TEXT NOT NULL DEFAULT 'daily' CHECK (rent_proration_policy IN ('daily', 'full_month', 'per_person', 'room_based')),
    shared_expense_policy TEXT NOT NULL DEFAULT 'equal' CHECK (shared_expense_policy IN ('equal', 'presence_based', 'custom_percentage')),
    auto_lock_meals BOOLEAN NOT NULL DEFAULT TRUE,
    notify_on_manager_override BOOLEAN NOT NULL DEFAULT TRUE,
    guest_meal_rate_multiplier NUMERIC(3, 2) NOT NULL DEFAULT 1.00,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. MEMBERSHIPS & ROLES
CREATE TYPE user_role AS ENUM ('owner', 'manager', 'accountant', 'member');
CREATE TYPE membership_status AS ENUM ('active', 'suspended', 'left', 'pending');

CREATE TABLE IF NOT EXISTS public.memberships (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    mess_id UUID NOT NULL REFERENCES public.messes(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    role user_role NOT NULL DEFAULT 'member',
    status membership_status NOT NULL DEFAULT 'active',
    room_number TEXT,
    bed_number TEXT,
    monthly_rent_poisha BIGINT NOT NULL DEFAULT 0,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    left_at TIMESTAMPTZ,
    UNIQUE(mess_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.invitations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    mess_id UUID NOT NULL REFERENCES public.messes(id) ON DELETE CASCADE,
    invitation_token TEXT UNIQUE NOT NULL,
    created_by UUID NOT NULL REFERENCES public.profiles(id),
    expires_at TIMESTAMPTZ NOT NULL,
    max_uses INT NOT NULL DEFAULT 1,
    uses_count INT NOT NULL DEFAULT 0,
    is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. MEAL MANAGEMENT
CREATE TABLE IF NOT EXISTS public.meal_bookings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    mess_id UUID NOT NULL REFERENCES public.messes(id) ON DELETE CASCADE,
    member_id UUID NOT NULL REFERENCES public.memberships(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    breakfast BOOLEAN NOT NULL DEFAULT TRUE,
    lunch BOOLEAN NOT NULL DEFAULT TRUE,
    dinner BOOLEAN NOT NULL DEFAULT TRUE,
    breakfast_units NUMERIC(3, 2) NOT NULL DEFAULT 0.50,
    lunch_units NUMERIC(3, 2) NOT NULL DEFAULT 1.00,
    dinner_units NUMERIC(3, 2) NOT NULL DEFAULT 1.00,
    total_units NUMERIC(4, 2) NOT NULL DEFAULT 2.50,
    is_locked BOOLEAN NOT NULL DEFAULT FALSE,
    updated_by UUID NOT NULL REFERENCES public.profiles(id),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(mess_id, member_id, date)
);

CREATE TABLE IF NOT EXISTS public.meal_overrides (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    mess_id UUID NOT NULL REFERENCES public.messes(id) ON DELETE CASCADE,
    member_id UUID NOT NULL REFERENCES public.memberships(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    meal_period TEXT NOT NULL CHECK (meal_period IN ('breakfast', 'lunch', 'dinner')),
    old_status TEXT NOT NULL CHECK (old_status IN ('on', 'off')),
    new_status TEXT NOT NULL CHECK (new_status IN ('on', 'off')),
    changed_by UUID NOT NULL REFERENCES public.profiles(id),
    reason TEXT NOT NULL,
    server_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.guest_meals (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    mess_id UUID NOT NULL REFERENCES public.messes(id) ON DELETE CASCADE,
    member_id UUID NOT NULL REFERENCES public.memberships(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    meal_period TEXT NOT NULL CHECK (meal_period IN ('breakfast', 'lunch', 'dinner', 'special')),
    guest_count INT NOT NULL DEFAULT 1,
    units_per_guest NUMERIC(3, 2) NOT NULL DEFAULT 1.00,
    total_units NUMERIC(4, 2) NOT NULL DEFAULT 1.00,
    assigned_to_member BOOLEAN NOT NULL DEFAULT TRUE,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. FINANCIAL MANAGEMENT (Wallets, Expenses, Deposits)
CREATE TABLE IF NOT EXISTS public.wallets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    mess_id UUID NOT NULL REFERENCES public.messes(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    wallet_type TEXT NOT NULL DEFAULT 'general' CHECK (wallet_type IN ('cash', 'bazar', 'emergency', 'utility', 'general', 'custom')),
    balance_poisha BIGINT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.expenses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    mess_id UUID NOT NULL REFERENCES public.messes(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    category TEXT NOT NULL CHECK (category IN (
        'food', 'rent', 'electricity', 'gas', 'water', 'internet',
        'cleaning', 'maintenance', 'transportation', 'household_supplies', 'emergency', 'other'
    )),
    title TEXT NOT NULL,
    amount_poisha BIGINT NOT NULL CHECK (amount_poisha > 0),
    payer_member_id UUID NOT NULL REFERENCES public.memberships(id),
    wallet_id UUID REFERENCES public.wallets(id),
    receipt_url TEXT,
    is_verified BOOLEAN NOT NULL DEFAULT TRUE,
    notes TEXT,
    created_by UUID NOT NULL REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.bazar_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    expense_id UUID NOT NULL REFERENCES public.expenses(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    quantity NUMERIC(6, 2) NOT NULL,
    unit TEXT NOT NULL,
    unit_price_poisha BIGINT NOT NULL,
    total_price_poisha BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.member_deposits (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    mess_id UUID NOT NULL REFERENCES public.messes(id) ON DELETE CASCADE,
    member_id UUID NOT NULL REFERENCES public.memberships(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    amount_poisha BIGINT NOT NULL CHECK (amount_poisha > 0),
    is_advance BOOLEAN NOT NULL DEFAULT FALSE,
    wallet_id UUID NOT NULL REFERENCES public.wallets(id),
    notes TEXT,
    created_by UUID NOT NULL REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. MONTHLY SETTLEMENT & DEBT TRANSFERS
CREATE TABLE IF NOT EXISTS public.monthly_settlements (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    mess_id UUID NOT NULL REFERENCES public.messes(id) ON DELETE CASCADE,
    month_year TEXT NOT NULL, -- 'YYYY-MM'
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'review', 'disputed', 'approved', 'finalized', 'locked')),
    total_food_expense_poisha BIGINT NOT NULL DEFAULT 0,
    total_meal_units NUMERIC(6, 2) NOT NULL DEFAULT 0,
    calculated_meal_rate_poisha BIGINT NOT NULL DEFAULT 0,
    total_common_expense_poisha BIGINT NOT NULL DEFAULT 0,
    total_rent_poisha BIGINT NOT NULL DEFAULT 0,
    finalized_by UUID REFERENCES public.profiles(id),
    finalized_at TIMESTAMPTZ,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(mess_id, month_year)
);

CREATE TABLE IF NOT EXISTS public.settlement_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    settlement_id UUID NOT NULL REFERENCES public.monthly_settlements(id) ON DELETE CASCADE,
    member_id UUID NOT NULL REFERENCES public.memberships(id) ON DELETE CASCADE,
    meal_units NUMERIC(6, 2) NOT NULL DEFAULT 0,
    food_cost_poisha BIGINT NOT NULL DEFAULT 0,
    shared_utility_poisha BIGINT NOT NULL DEFAULT 0,
    rent_poisha BIGINT NOT NULL DEFAULT 0,
    custom_adjustments_poisha BIGINT NOT NULL DEFAULT 0,
    total_debit_poisha BIGINT NOT NULL DEFAULT 0,
    deposits_paid_poisha BIGINT NOT NULL DEFAULT 0,
    expenses_paid_on_behalf_poisha BIGINT NOT NULL DEFAULT 0,
    total_credit_poisha BIGINT NOT NULL DEFAULT 0,
    previous_carried_balance_poisha BIGINT NOT NULL DEFAULT 0,
    net_balance_poisha BIGINT NOT NULL DEFAULT 0, -- positive = refund, negative = due
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.debt_transfers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    settlement_id UUID NOT NULL REFERENCES public.monthly_settlements(id) ON DELETE CASCADE,
    from_member_id UUID NOT NULL REFERENCES public.memberships(id),
    to_member_id UUID NOT NULL REFERENCES public.memberships(id),
    amount_poisha BIGINT NOT NULL CHECK (amount_poisha > 0),
    is_settled BOOLEAN NOT NULL DEFAULT FALSE,
    settled_at TIMESTAMPTZ,
    payment_reference TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. GROCERY & INVENTORY
CREATE TABLE IF NOT EXISTS public.inventory_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    mess_id UUID NOT NULL REFERENCES public.messes(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    current_quantity NUMERIC(6, 2) NOT NULL DEFAULT 0,
    unit TEXT NOT NULL,
    minimum_threshold NUMERIC(6, 2) NOT NULL DEFAULT 0,
    last_purchase_price_poisha BIGINT,
    expiry_date DATE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.shopping_lists (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    mess_id UUID NOT NULL REFERENCES public.messes(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    target_date DATE,
    is_completed BOOLEAN NOT NULL DEFAULT FALSE,
    assigned_member_id UUID REFERENCES public.memberships(id),
    created_by UUID NOT NULL REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.shopping_list_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    shopping_list_id UUID NOT NULL REFERENCES public.shopping_lists(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    quantity NUMERIC(6, 2) NOT NULL,
    unit TEXT NOT NULL,
    is_bought BOOLEAN NOT NULL DEFAULT FALSE,
    estimated_price_poisha BIGINT
);

-- 8. HOUSEHOLD, ROOMS & CHORES
CREATE TABLE IF NOT EXISTS public.rooms (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    mess_id UUID NOT NULL REFERENCES public.messes(id) ON DELETE CASCADE,
    room_number TEXT NOT NULL,
    capacity INT NOT NULL DEFAULT 2,
    monthly_rent_poisha BIGINT NOT NULL DEFAULT 0,
    notes TEXT
);

CREATE TABLE IF NOT EXISTS public.chores (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    mess_id UUID NOT NULL REFERENCES public.messes(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    assigned_member_id UUID NOT NULL REFERENCES public.memberships(id),
    due_date DATE NOT NULL,
    is_completed BOOLEAN NOT NULL DEFAULT FALSE,
    chore_type TEXT NOT NULL DEFAULT 'cooking' CHECK (chore_type IN ('cooking', 'shopping', 'cleaning', 'maintenance')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. COMMUNICATION & NOTICES
CREATE TABLE IF NOT EXISTS public.conversations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    mess_id UUID NOT NULL REFERENCES public.messes(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    is_group BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
    sender_id UUID REFERENCES public.profiles(id), -- NULL for system messages
    content TEXT NOT NULL,
    is_system_message BOOLEAN NOT NULL DEFAULT FALSE,
    media_url TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.notices (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    mess_id UUID NOT NULL REFERENCES public.messes(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
    created_by UUID NOT NULL REFERENCES public.profiles(id),
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.polls (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    mess_id UUID NOT NULL REFERENCES public.messes(id) ON DELETE CASCADE,
    question TEXT NOT NULL,
    is_multiple_choice BOOLEAN NOT NULL DEFAULT FALSE,
    is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,
    created_by UUID NOT NULL REFERENCES public.profiles(id),
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.poll_options (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    poll_id UUID NOT NULL REFERENCES public.polls(id) ON DELETE CASCADE,
    option_text TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.poll_votes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    poll_option_id UUID NOT NULL REFERENCES public.poll_options(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(poll_option_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.complaints (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    mess_id UUID NOT NULL REFERENCES public.messes(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,
    submitted_by UUID REFERENCES public.profiles(id),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'investigating', 'resolved', 'dismissed')),
    resolution_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. NOTIFICATIONS & AUDIT LOGS
CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    mess_id UUID NOT NULL REFERENCES public.messes(id) ON DELETE CASCADE,
    recipient_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    event_type TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    data JSONB,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    mess_id UUID NOT NULL REFERENCES public.messes(id) ON DELETE CASCADE,
    actor_id UUID NOT NULL REFERENCES public.profiles(id),
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id UUID NOT NULL,
    old_data JSONB,
    new_data JSONB,
    reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- INDEXES for High-Performance Queries
CREATE INDEX IF NOT EXISTS idx_memberships_mess_user ON public.memberships(mess_id, user_id);
CREATE INDEX IF NOT EXISTS idx_meal_bookings_lookup ON public.meal_bookings(mess_id, date);
CREATE INDEX IF NOT EXISTS idx_expenses_mess_date ON public.expenses(mess_id, date);
CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON public.notifications(recipient_id, is_read);
CREATE INDEX IF NOT EXISTS idx_audit_logs_mess ON public.audit_logs(mess_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_conversation ON public.messages(conversation_id, created_at ASC);
