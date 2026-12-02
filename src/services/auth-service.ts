/**
 * MessMate Authentication & Mess Onboarding Service
 * Handles Manager Registration, Mess Creation, Member Sign-in, and Demo Profile Switching.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import { supabase, isLiveSupabaseConfigured } from '../database/supabase';
import { storage } from '../offline/storage';
import { UserProfile, Mess, MessMember, MessSettings, UserRole } from '../domain/types';
import { useAuthStore, DEMO_USER } from '../stores/auth-store';
import { useMessStore, DEMO_MESS, DEMO_MEMBERSHIP, DEMO_SETTINGS } from '../stores/mess-store';
import { showToast } from '../stores/toast-store';
import { toPoisha } from '../domain/currency';
import { INITIAL_MEMBERS, memberService } from './member-service';
import { generateUUID } from '../utils/uuid';

export interface ManagerRegisterParams {
  fullName: string;
  email: string;
  phoneNumber?: string;
  password?: string;
  messName: string;
  messAddress: string;
  roomNumber?: string;
  bedNumber?: string;
  monthlyRentTaka?: number;
}

export interface MemberRegisterParams {
  fullName: string;
  email: string;
  phoneNumber?: string;
  password?: string;
  messCode?: string;
  roomNumber?: string;
  bedNumber?: string;
  monthlyRentTaka?: number;
}

class AuthService {
  /**
   * Registers a new Manager, creates their Mess, and sets up owner membership & initial wallets.
   */
  async registerManagerAndCreateMess(params: ManagerRegisterParams): Promise<{ success: boolean; message: string }> {
    const {
      fullName,
      email,
      phoneNumber,
      password,
      messName,
      messAddress,
      roomNumber = 'Room 101',
      bedNumber = 'Bed A',
      monthlyRentTaka = 6000,
    } = params;

    const newUserId = generateUUID();
    const newMessId = generateUUID();
    const newMemberId = generateUUID();

    // 1. Create Profile
    const profile: UserProfile = {
      id: newUserId,
      email,
      full_name: fullName,
      phone_number: phoneNumber || '',
      preferred_language: 'bn',
      timezone: 'Asia/Dhaka',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    // 2. Create Mess
    const slug = messName.toLowerCase().replace(/[^a-z0-9]/g, '-').slice(0, 30) || 'my-mess';
    const mess: Mess = {
      id: newMessId,
      name: messName,
      slug,
      address: messAddress,
      timezone: 'Asia/Dhaka',
      currency: 'BDT',
      owner_id: newUserId,
      is_active: true,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    // 3. Create Owner Membership
    const membership: MessMember = {
      id: newMemberId,
      mess_id: newMessId,
      user_id: newUserId,
      role: 'owner',
      status: 'active',
      room_number: roomNumber,
      bed_number: bedNumber,
      monthly_rent_poisha: toPoisha(monthlyRentTaka),
      joined_at: new Date().toISOString(),
      profile,
    };

    // 4. Default Settings
    const settings: MessSettings = {
      mess_id: newMessId,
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

    // 5. Default Wallets with valid UUIDs
    const initialWallets = [
      { id: generateUUID(), mess_id: newMessId, name: 'হাতে নগদ (Cash in Hand)', wallet_type: 'cash', balance_poisha: 0, is_active: true },
      { id: generateUUID(), mess_id: newMessId, name: 'বাজার ফান্ড (বিকাশ/নগদ)', wallet_type: 'bazar', balance_poisha: 0, is_active: true },
      { id: generateUUID(), mess_id: newMessId, name: 'ইউটিলিটি ফান্ড (Utility Reserve)', wallet_type: 'utility', balance_poisha: 0, is_active: true },
    ];

    // Persist to Live Supabase if configured
    if (isLiveSupabaseConfigured && password) {
      try {
        const { data: authData, error: authErr } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: fullName, phone_number: phoneNumber },
          },
        });

        if (authErr && !authErr.message.includes('already registered')) {
          console.warn('Supabase Auth error:', authErr.message);
        }

        const realUserId = authData?.user?.id || newUserId;
        profile.id = realUserId;
        mess.owner_id = realUserId;
        membership.user_id = realUserId;

        // Upsert into tables
        await supabase.from('profiles').upsert(profile);
        await supabase.from('messes').insert(mess);
        await supabase.from('memberships').insert({
          id: newMemberId,
          mess_id: newMessId,
          user_id: realUserId,
          role: 'owner',
          room_number: roomNumber,
          bed_number: bedNumber,
          monthly_rent_poisha: toPoisha(monthlyRentTaka),
        });
        await supabase.from('mess_settings').upsert(settings);
        await supabase.from('wallets').insert(initialWallets);
      } catch (err: any) {
        console.warn('Cloud sync error, falling back to local persistent store:', err?.message);
      }
    }

    // Save locally
    const existingMesses = (await storage.get<Mess[]>('all_messes')) || [DEMO_MESS];
    if (!existingMesses.find((m) => m.id === newMessId)) {
      existingMesses.push(mess);
      await storage.set('all_messes', existingMesses);
    }

    await storage.set('auth_user', profile);
    await storage.set('active_mess_id', newMessId);
    await storage.set(`wallets_${newMessId}`, initialWallets);
    await storage.set(`members_${newMessId}`, [membership]);
    await storage.set(`user_auth_${email.toLowerCase().trim()}`, {
      email: email.toLowerCase().trim(),
      password: password || '123456',
      fullName,
      messId: newMessId,
      memberId: newMemberId,
      role: 'owner',
    });

    // Update global stores
    await useAuthStore.getState().setUser(profile);
    await useMessStore.getState().setActiveMess(mess, membership);
    useMessStore.getState().updateSettings(settings);

    showToast(`স্বাগতম ${fullName}! আপনার মেস "${messName}" সফলভাবে তৈরি হয়েছে।`, 'success');
    return { success: true, message: 'Manager account & Mess created successfully.' };
  }

  /**
   * Finds a mess by its exact or partial name, slug, or mess invite code (e.g. "MM-SMT", "SMT", "MM-DHANMONDI")
   */
  async findMessByNameOrCode(query: string): Promise<Mess | null> {
    const raw = query.trim();
    if (!raw) return null;
    const q = raw.toLowerCase();
    const cleanQ = q.replace(/^mm-/, '').trim();

    // Default alias check
    if (cleanQ === 'dhanmondi' || cleanQ === 'dhanmondi-haven') {
      return DEMO_MESS;
    }

    // 1. Search Live Supabase First (with timeout guard)!
    if (isLiveSupabaseConfigured) {
      try {
        const fetchPromise = supabase
          .from('messes')
          .select('*')
          .or(`slug.ilike.${cleanQ},name.ilike.${raw},slug.ilike.${q}`)
          .limit(1);

        const timeoutPromise = new Promise<{ data: any; error: any }>((_, reject) =>
          setTimeout(() => reject(new Error('network_timeout')), 2000)
        );

        const { data: exact, error: exactErr } = await Promise.race([fetchPromise, timeoutPromise]);

        if (!exactErr && exact && exact.length > 0) {
          return exact[0] as Mess;
        }

        // B. Partial match
        const partialPromise = supabase
          .from('messes')
          .select('*')
          .or(`name.ilike.%${cleanQ}%,slug.ilike.%${cleanQ}%,name.ilike.%${raw}%`)
          .limit(1);

        const { data: partial, error: partErr } = await Promise.race([partialPromise, timeoutPromise]);

        if (!partErr && partial && partial.length > 0) {
          return partial[0] as Mess;
        }
      } catch (err) {
        // Fall back cleanly to local storage if network times out
      }
    }

    // 2. Local storage fallback
    const allMesses = (await storage.get<Mess[]>('all_messes')) || [DEMO_MESS];

    let match = allMesses.find(
      (m) =>
        m.name.toLowerCase() === q ||
        m.slug.toLowerCase() === cleanQ ||
        `mm-${m.slug.toLowerCase()}` === q ||
        m.id.toLowerCase() === q
    );
    if (match) return match;

    match = allMesses.find(
      (m) =>
        m.name.toLowerCase().includes(cleanQ) ||
        cleanQ.includes(m.name.toLowerCase())
    );
    if (match) return match;

    return null;
  }

  /**
   * Registers a normal Member and joins an existing Mess via Mess Name or Mess Code.
   * Strict validation ensures member is ONLY added to their requested mess.
   */
  async registerMemberAndJoinMess(params: MemberRegisterParams): Promise<{ success: boolean; message: string }> {
    const {
      fullName,
      email,
      phoneNumber = '',
      password = '123456',
      messCode = '',
      roomNumber = 'Room 303',
      bedNumber = 'Bed A',
      monthlyRentTaka = 5500,
    } = params;

    if (!messCode || !messCode.trim()) {
      showToast('মেসের নাম অথবা জয়েন কোড অবশ্যই দিতে হবে!', 'error');
      return { success: false, message: 'মেসের নাম অথবা জয়েন কোড অবশ্যই দিতে হবে!' };
    }

    // Resolve target mess by Name or Code!
    const targetMess = await this.findMessByNameOrCode(messCode.trim());
    if (!targetMess) {
      const errMsg = `"${messCode}" নামের বা কোডের কোনো মেস পাওয়া যায়নি! অনুগ্রহ করে সঠিক মেসের নাম বা কোড লিখুন।`;
      showToast(errMsg, 'error');
      return { success: false, message: errMsg };
    }

    const targetMessId = targetMess.id;
    const newUserId = generateUUID();

    const profile: UserProfile = {
      id: newUserId,
      email: email.toLowerCase().trim(),
      full_name: fullName.trim(),
      phone_number: phoneNumber,
      preferred_language: 'bn',
      timezone: 'Asia/Dhaka',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    try {
      const newMember = await memberService.addMember({
        messId: targetMessId,
        fullName: fullName.trim(),
        email: email.toLowerCase().trim(),
        phoneNumber,
        role: 'member',
        roomNumber,
        bedNumber,
        monthlyRentTaka,
        password,
      });

      // Save user auth and profile
      await storage.set('auth_user', profile);
      await storage.set('active_mess_id', targetMessId);
      await storage.set(`user_auth_${email.toLowerCase().trim()}`, {
        email: email.toLowerCase().trim(),
        password: password || '123456',
        fullName: fullName.trim(),
        messId: targetMessId,
        memberId: newMember.id,
        role: 'member',
      });

      await useAuthStore.getState().setUser(profile);
      await useMessStore.getState().setActiveMess(targetMess, newMember);

      showToast(`স্বাগতম ${fullName}! আপনি সফলভাবে "${targetMess.name}"-এ যোগ দিয়েছেন।`, 'success');
      return { success: true, message: `Member account created & joined ${targetMess.name} successfully.` };
    } catch (err: any) {
      showToast(err?.message || 'মেম্বার রেজিস্টার করতে সমস্যা হয়েছে।', 'error');
      return { success: false, message: err?.message || 'Failed to register member' };
    }
  }

  /**
   * Leaves the current mess: updates membership status to 'left', clears active session, and logs out.
   */
  async leaveMess(messId: string, memberId: string): Promise<{ success: boolean; message: string }> {
    try {
      if (isLiveSupabaseConfigured) {
        await supabase
          .from('memberships')
          .update({ status: 'left', left_at: new Date().toISOString() })
          .eq('id', memberId);
      }

      // Update local storage
      const members = (await storage.get<MessMember[]>(`members_${messId}`)) || [];
      const updated = members.filter((m) => m.id !== memberId);
      await storage.set(`members_${messId}`, updated);

      // Clear active mess session
      await storage.remove('active_mess_id');
      await storage.remove('auth_user');

      // Clear Zustand store
      await useMessStore.getState().setActiveMess(null as any, null as any);
      useAuthStore.getState().logout();

      showToast('আপনি সফলভাবে মেস ত্যাগ করেছেন।', 'info');
      return { success: true, message: 'Successfully left the mess.' };
    } catch (err: any) {
      showToast(err?.message || 'মেস ত্যাগ করতে সমস্যা হয়েছে।', 'error');
      return { success: false, message: err?.message || 'Failed to leave mess' };
    }
  }

  /**
   * Resets password for an individual user by email
   */
  async resetPassword(email: string, newPassword: string): Promise<{ success: boolean; message: string }> {
    const cleanEmail = email.toLowerCase().trim();
    if (!cleanEmail || !newPassword) {
      showToast('ইমেইল এবং নতুন পাসওয়ার্ড অবশ্যই দিতে হবে।', 'error');
      return { success: false, message: 'Email and password required' };
    }

    if (newPassword.length < 6) {
      showToast('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।', 'warning');
      return { success: false, message: 'Password must be at least 6 characters' };
    }

    // Check local user auth
    const existingAuth = await storage.get<any>(`user_auth_${cleanEmail}`);
    await storage.set(`user_auth_${cleanEmail}`, {
      ...(existingAuth || {}),
      email: cleanEmail,
      password: newPassword,
      updated_at: new Date().toISOString(),
    });

    if (isLiveSupabaseConfigured) {
      try {
        await supabase.auth.updateUser({ password: newPassword });
      } catch {
        // ignore
      }
    }

    showToast('পাসওয়ার্ড সফলভাবে পরিবর্তন করা হয়েছে! নতুন পাসওয়ার্ড দিয়ে লগইন করুন।', 'success');
    return { success: true, message: 'Password reset successful.' };
  }

  /**
   * Log in existing manager or member via Email and Password
   */
  async login(email: string, password?: string): Promise<{ success: boolean; message: string }> {
    const cleanEmail = email.toLowerCase().trim();
    const cleanPassword = password?.trim() || '';

    if (isLiveSupabaseConfigured && cleanPassword) {
      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password: cleanPassword,
        });

        if (!error && data.user) {
          const { data: prof } = await supabase.from('profiles').select('*').eq('id', data.user.id).single();
          const userProfile: UserProfile = prof || {
            id: data.user.id,
            email: data.user.email || cleanEmail,
            full_name: data.user.user_metadata?.full_name || 'User',
            preferred_language: 'bn',
            timezone: 'Asia/Dhaka',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          };

          const { data: membs } = await supabase
            .from('memberships')
            .select('*, mess:messes(*)')
            .eq('user_id', data.user.id)
            .eq('status', 'active');

          if (membs && membs.length > 0) {
            const firstMemb = membs[0];
            await useAuthStore.getState().setUser(userProfile);
            if (firstMemb.mess) {
              await useMessStore.getState().setActiveMess(firstMemb.mess, firstMemb);
            }
            showToast(`স্বাগতম, ${userProfile.full_name}!`, 'success');
            return { success: true, message: 'Logged in successfully.' };
          }
        }
      } catch {
        // Fall back to local check
      }
    }

    // 1. Check local registered user credentials (Manager-created or Self-registered)
    const localAuth = await storage.get<any>(`user_auth_${cleanEmail}`);
    if (localAuth) {
      if (cleanPassword && localAuth.password && localAuth.password !== cleanPassword) {
        showToast('ভুল পাসওয়ার্ড! অনুগ্রহ করে সঠিক পাসওয়ার্ড লিখুন।', 'error');
        return { success: false, message: 'Incorrect password' };
      }

      // Find member in active mess
      const messId = localAuth.messId || (useMessStore.getState().activeMess?.id) || DEMO_MESS.id;
      const members = await memberService.getMembers(messId);
      const foundMem = members.find((m) => m.profile?.email?.toLowerCase().trim() === cleanEmail);

      const userProfile: UserProfile = {
        id: localAuth.memberId || `usr_${Date.now()}`,
        email: cleanEmail,
        full_name: localAuth.fullName || foundMem?.profile?.full_name || 'মেস মেম্বার',
        preferred_language: 'bn',
        timezone: 'Asia/Dhaka',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      await useAuthStore.getState().setUser(userProfile);
      const activeMess = useMessStore.getState().activeMess || DEMO_MESS;
      await useMessStore.getState().setActiveMess(activeMess, foundMem || DEMO_MEMBERSHIP);
      showToast(`স্বাগতম ${userProfile.full_name}!`, 'success');
      return { success: true, message: 'Logged in successfully.' };
    }

    // 2. Check all members in active mess (added by manager)
    const activeMess = useMessStore.getState().activeMess || DEMO_MESS;
    const allMembers = await memberService.getMembers(activeMess.id);
    const matchedMember = allMembers.find((m) => m.profile?.email?.toLowerCase().trim() === cleanEmail);
    if (matchedMember && matchedMember.profile) {
      await useAuthStore.getState().setUser(matchedMember.profile);
      await useMessStore.getState().setActiveMess(activeMess, matchedMember);
      showToast(`স্বাগতম ${matchedMember.profile.full_name}!`, 'success');
      return { success: true, message: 'Logged in successfully.' };
    }

    // 3. Fallback: match by demo members
    const matchedDemo = INITIAL_MEMBERS.find((m) => m.profile?.email?.toLowerCase().trim() === cleanEmail);
    if (matchedDemo && matchedDemo.profile) {
      await useAuthStore.getState().setUser(matchedDemo.profile);
      await useMessStore.getState().setActiveMess(DEMO_MESS, matchedDemo);
      showToast(`স্বাগতম ${matchedDemo.profile.full_name} (${matchedDemo.role.toUpperCase()})!`, 'success');
      return { success: true, message: 'Logged in as demo user.' };
    }

    showToast('এই ইমেইলের কোনো মেস মেম্বারশিপ বা অ্যাকাউন্ট পাওয়া যায়নি।', 'warning');
    return { success: false, message: 'User not found.' };
  }

  /**
   * Fast Demo Profile Switcher for instantaneous testing across roles
   */
  async switchDemoRole(role: 'owner' | 'manager' | 'member'): Promise<void> {
    const target = INITIAL_MEMBERS.find((m) => m.role === role) || INITIAL_MEMBERS[0];
    if (target.profile) {
      await useAuthStore.getState().setUser(target.profile);
      await useMessStore.getState().setActiveMess(DEMO_MESS, target);
      showToast(`এখন আপনি "${target.profile.full_name}" (${role.toUpperCase()}) হিসেবে দেখছেন`, 'info');
    }
  }
}

export const authService = new AuthService();
