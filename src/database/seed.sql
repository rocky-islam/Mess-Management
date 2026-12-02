-- ============================================================================
-- MessMate Development Seed Data
-- Realistic Bachelor Mess in Dhanmondi, Dhaka with Active Records
-- Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
-- ============================================================================

DO $$
DECLARE
    v_rocky_id UUID := '00000000-0000-0000-0000-000000000001'::UUID;
    v_rahim_id UUID := '00000000-0000-0000-0000-000000000002'::UUID;
    v_karim_id UUID := '00000000-0000-0000-0000-000000000003'::UUID;
    v_hasan_id UUID := '00000000-0000-0000-0000-000000000004'::UUID;

    v_mess_id UUID := '11111111-1111-1111-1111-111111111111'::UUID;
    v_mem_rocky UUID := '22222222-2222-2222-2222-222222222221'::UUID;
    v_mem_rahim UUID := '22222222-2222-2222-2222-222222222222'::UUID;
    v_mem_karim UUID := '22222222-2222-2222-2222-222222222223'::UUID;
    v_mem_hasan UUID := '22222222-2222-2222-2222-222222222224'::UUID;

    v_wallet_cash UUID := '33333333-3333-3333-3333-333333333331'::UUID;
    v_wallet_bazar UUID := '33333333-3333-3333-3333-333333333332'::UUID;
    v_conv_id UUID := '44444444-4444-4444-4444-444444444441'::UUID;
BEGIN
    -- 1. Profiles
    INSERT INTO public.profiles (id, email, full_name, phone_number, preferred_language, timezone)
    VALUES
        (v_rocky_id, 'rocky@messmate.com', 'Md Rocky Islam', '+8801700000001', 'bn', 'Asia/Dhaka'),
        (v_rahim_id, 'rahim@messmate.com', 'Rahim Khan', '+8801700000002', 'bn', 'Asia/Dhaka'),
        (v_karim_id, 'karim@messmate.com', 'Karim Ahmed', '+8801700000003', 'en', 'Asia/Dhaka'),
        (v_hasan_id, 'hasan@messmate.com', 'Hasan Mahmud', '+8801700000004', 'bn', 'Asia/Dhaka')
    ON CONFLICT (id) DO UPDATE SET full_name = EXCLUDED.full_name;

    -- 2. Mess & Settings
    INSERT INTO public.messes (id, name, slug, address, timezone, currency, owner_id)
    VALUES (v_mess_id, 'Dhanmondi Bachelor Haven', 'dhanmondi-haven', 'House 42, Road 9/A, Dhanmondi, Dhaka', 'Asia/Dhaka', 'BDT', v_rocky_id)
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.mess_settings (
        mess_id, breakfast_unit, lunch_unit, dinner_unit,
        breakfast_deadline_time, lunch_deadline_time, dinner_deadline_time,
        rent_proration_policy, shared_expense_policy
    ) VALUES (
        v_mess_id, 0.50, 1.00, 1.00, '22:00:00', '09:00:00', '16:00:00', 'daily', 'equal'
    ) ON CONFLICT (mess_id) DO NOTHING;

    -- 3. Memberships
    INSERT INTO public.memberships (id, mess_id, user_id, role, status, room_number, bed_number, monthly_rent_poisha)
    VALUES
        (v_mem_rocky, v_mess_id, v_rocky_id, 'owner', 'active', 'Room 301', 'Bed A', 600000),
        (v_mem_rahim, v_mess_id, v_rahim_id, 'manager', 'active', 'Room 301', 'Bed B', 600000),
        (v_mem_karim, v_mess_id, v_karim_id, 'accountant', 'active', 'Room 302', 'Bed A', 550000),
        (v_mem_hasan, v_mess_id, v_hasan_id, 'member', 'active', 'Room 302', 'Bed B', 550000)
    ON CONFLICT (id) DO NOTHING;

    -- 4. Wallets
    INSERT INTO public.wallets (id, mess_id, name, wallet_type, balance_poisha)
    VALUES
        (v_wallet_cash, v_mess_id, 'Cash In Hand', 'cash', 850000), -- ৳8,500
        (v_wallet_bazar, v_mess_id, 'Bazar Fund (bKash)', 'bazar', 1200000) -- ৳12,000
    ON CONFLICT (id) DO NOTHING;

    -- 5. Conversation & Welcome Notice
    INSERT INTO public.conversations (id, mess_id, name, is_group)
    VALUES (v_conv_id, v_mess_id, 'Dhanmondi Haven Group', TRUE)
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.notices (mess_id, title, content, is_pinned, created_by)
    VALUES (
        v_mess_id,
        'Welcome to MessMate!',
        'Welcome to MessMate Smart Living app. Please ensure your meal bookings are updated before daily deadlines (Breakfast: 10:00 PM previous night, Lunch: 9:00 AM, Dinner: 4:00 PM).',
        TRUE,
        v_rocky_id
    );

    -- 6. Inventory Essentials
    INSERT INTO public.inventory_items (mess_id, name, category, current_quantity, unit, minimum_threshold, last_purchase_price_poisha)
    VALUES
        (v_mess_id, 'Miniket Rice (মিনিকেট চাল)', 'Staples', 25.0, 'kg', 5.0, 7500),
        (v_mess_id, 'Soybean Oil (তীর সয়াবিন তেল)', 'Oils', 5.0, 'liter', 2.0, 19000),
        (v_mess_id, 'Red Lentils (মসুর ডাল)', 'Grains', 3.5, 'kg', 1.0, 14000),
        (v_mess_id, 'Onion (দেশি পেঁয়াজ)', 'Vegetables', 4.0, 'kg', 2.0, 9000);
END $$;
