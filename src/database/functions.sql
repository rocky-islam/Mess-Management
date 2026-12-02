-- ============================================================================
-- MessMate Stored Procedures & Triggers
-- Server-Authoritative Logic, Meal Deadline Enforcement, and Auditing
-- Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
-- ============================================================================

-- Function: Override Meal with Mandatory Transparency & Audit Notification
CREATE OR REPLACE FUNCTION public.rpc_override_member_meal(
    p_mess_id UUID,
    p_member_id UUID,
    p_date DATE,
    p_meal_period TEXT,
    p_new_status TEXT,
    p_reason TEXT
) RETURNS JSONB AS $$
DECLARE
    v_old_status TEXT := 'off';
    v_booking RECORD;
    v_actor_id UUID := auth.uid();
    v_actor_name TEXT;
    v_member_name TEXT;
    v_member_user_id UUID;
BEGIN
    -- Verify caller is Owner or Manager
    IF NOT public.current_user_has_mess_role(p_mess_id, ARRAY['owner', 'manager']::user_role[]) THEN
        RAISE EXCEPTION 'Unauthorized: Only Mess Owner or Manager can override locked meal bookings.';
    END IF;

    -- Validate reason
    IF length(trim(p_reason)) < 3 THEN
        RAISE EXCEPTION 'A valid reason is required for meal override.';
    END IF;

    -- Fetch member profile
    SELECT p.full_name, m.user_id INTO v_member_name, v_member_user_id
    FROM public.memberships m
    JOIN public.profiles p ON p.id = m.user_id
    WHERE m.id = p_member_id;

    -- Fetch actor name
    SELECT full_name INTO v_actor_name
    FROM public.profiles
    WHERE id = v_actor_id;

    -- Fetch existing booking or create
    SELECT * INTO v_booking
    FROM public.meal_bookings
    WHERE mess_id = p_mess_id AND member_id = p_member_id AND date = p_date;

    IF FOUND THEN
        IF p_meal_period = 'breakfast' THEN
            v_old_status := CASE WHEN v_booking.breakfast THEN 'on' ELSE 'off' END;
            UPDATE public.meal_bookings
            SET breakfast = (p_new_status = 'on'),
                total_units = (CASE WHEN p_new_status = 'on' THEN breakfast_units ELSE 0 END) +
                              (CASE WHEN lunch THEN lunch_units ELSE 0 END) +
                              (CASE WHEN dinner THEN dinner_units ELSE 0 END),
                updated_by = v_actor_id,
                updated_at = NOW()
            WHERE id = v_booking.id;
        ELSIF p_meal_period = 'lunch' THEN
            v_old_status := CASE WHEN v_booking.lunch THEN 'on' ELSE 'off' END;
            UPDATE public.meal_bookings
            SET lunch = (p_new_status = 'on'),
                total_units = (CASE WHEN breakfast THEN breakfast_units ELSE 0 END) +
                              (CASE WHEN p_new_status = 'on' THEN lunch_units ELSE 0 END) +
                              (CASE WHEN dinner THEN dinner_units ELSE 0 END),
                updated_by = v_actor_id,
                updated_at = NOW()
            WHERE id = v_booking.id;
        ELSIF p_meal_period = 'dinner' THEN
            v_old_status := CASE WHEN v_booking.dinner THEN 'on' ELSE 'off' END;
            UPDATE public.meal_bookings
            SET dinner = (p_new_status = 'on'),
                total_units = (CASE WHEN breakfast THEN breakfast_units ELSE 0 END) +
                              (CASE WHEN lunch THEN lunch_units ELSE 0 END) +
                              (CASE WHEN p_new_status = 'on' THEN dinner_units ELSE 0 END),
                updated_by = v_actor_id,
                updated_at = NOW()
            WHERE id = v_booking.id;
        END IF;
    ELSE
        -- Insert new booking record
        INSERT INTO public.meal_bookings (
            mess_id, member_id, date, breakfast, lunch, dinner, total_units, updated_by
        ) VALUES (
            p_mess_id,
            p_member_id,
            p_date,
            (p_meal_period = 'breakfast' AND p_new_status = 'on'),
            (p_meal_period = 'lunch' AND p_new_status = 'on'),
            (p_meal_period = 'dinner' AND p_new_status = 'on'),
            CASE
                WHEN p_meal_period = 'breakfast' AND p_new_status = 'on' THEN 0.5
                WHEN p_new_status = 'on' THEN 1.0
                ELSE 0
            END,
            v_actor_id
        );
    END IF;

    -- Record in meal_overrides audit table
    INSERT INTO public.meal_overrides (
        mess_id, member_id, date, meal_period, old_status, new_status, changed_by, reason
    ) VALUES (
        p_mess_id, p_member_id, p_date, p_meal_period, v_old_status, p_new_status, v_actor_id, p_reason
    );

    -- Notify all active members of the mess for transparency
    INSERT INTO public.notifications (
        mess_id, recipient_id, event_type, title, body, data
    )
    SELECT
        p_mess_id,
        m.user_id,
        'meal_override',
        'Meal Status Override: ' || v_member_name,
        v_actor_name || ' changed ' || v_member_name || '''s ' || initcap(p_meal_period) || ' from ' || upper(v_old_status) || ' to ' || upper(p_new_status) || ' for date ' || to_char(p_date, 'YYYY-MM-DD') || '. Reason: ' || p_reason,
        jsonb_build_object(
            'member_id', p_member_id,
            'date', p_date,
            'meal_period', p_meal_period,
            'new_status', p_new_status,
            'changed_by', v_actor_id
        )
    FROM public.memberships m
    WHERE m.mess_id = p_mess_id AND m.status = 'active';

    -- Also publish system message to mess group conversation
    INSERT INTO public.messages (conversation_id, sender_id, content, is_system_message)
    SELECT
        c.id,
        NULL,
        '📢 [System] ' || v_actor_name || ' overridden ' || v_member_name || '''s ' || initcap(p_meal_period) || ' (' || upper(v_old_status) || ' ➔ ' || upper(p_new_status) || ') on ' || to_char(p_date, 'YYYY-MM-DD') || '. Reason: ' || p_reason,
        TRUE
    FROM public.conversations c
    WHERE c.mess_id = p_mess_id AND c.is_group = TRUE
    LIMIT 1;

    RETURN jsonb_build_object(
        'success', TRUE,
        'old_status', v_old_status,
        'new_status', p_new_status,
        'message', 'Meal overridden and audit notification dispatched to all members.'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
