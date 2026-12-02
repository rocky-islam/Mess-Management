/**
 * MessMate Member Management & QR Code Invitation Service
 * Full lifecycle: Add Member, Role Assignment, Remove Member, and Leave Mess
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import { MessMember, UserRole, MemberFullProfileData } from '../domain/types';
import { storage } from '../offline/storage';
import { supabase, isLiveSupabaseConfigured } from '../database/supabase';
import { getInitialOrEmpty, isMessDemoCleared } from '../config/demo-data';
import { toPoisha } from '../domain/currency';
import { calculateMemberExit } from '../domain/proration-calculator';
import { showToast } from '../stores/toast-store';
import { generateUUID, isValidUUID } from '../utils/uuid';

export const INITIAL_MEMBERS: MessMember[] = [
  {
    id: '22222222-2222-2222-2222-222222222221',
    mess_id: '11111111-1111-1111-1111-111111111111',
    user_id: '00000000-0000-0000-0000-000000000001',
    role: 'owner',
    status: 'active',
    room_number: 'Room 301',
    bed_number: 'Bed A',
    monthly_rent_poisha: 600000, // ৳6,000
    joined_at: '2026-01-01T00:00:00Z',
    profile: {
      id: '00000000-0000-0000-0000-000000000001',
      email: 'rocky@messmate.com',
      full_name: 'Md Rocky Islam',
      phone_number: '+8801700000001',
      preferred_language: 'bn',
      timezone: 'Asia/Dhaka',
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    },
  },
  {
    id: '22222222-2222-2222-2222-222222222222',
    mess_id: '11111111-1111-1111-1111-111111111111',
    user_id: '00000000-0000-0000-0000-000000000002',
    role: 'manager',
    status: 'active',
    room_number: 'Room 301',
    bed_number: 'Bed B',
    monthly_rent_poisha: 600000,
    joined_at: '2026-01-01T00:00:00Z',
    profile: {
      id: '00000000-0000-0000-0000-000000000002',
      email: 'rahim@messmate.com',
      full_name: 'Rahim Khan',
      phone_number: '+8801700000002',
      preferred_language: 'bn',
      timezone: 'Asia/Dhaka',
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    },
  },
  {
    id: '22222222-2222-2222-2222-222222222223',
    mess_id: '11111111-1111-1111-1111-111111111111',
    user_id: '00000000-0000-0000-0000-000000000003',
    role: 'accountant',
    status: 'active',
    room_number: 'Room 302',
    bed_number: 'Bed A',
    monthly_rent_poisha: 550000,
    joined_at: '2026-02-01T00:00:00Z',
    profile: {
      id: '00000000-0000-0000-0000-000000000003',
      email: 'karim@messmate.com',
      full_name: 'Karim Ahmed',
      phone_number: '+8801700000003',
      preferred_language: 'en',
      timezone: 'Asia/Dhaka',
      created_at: '2026-02-01T00:00:00Z',
      updated_at: '2026-02-01T00:00:00Z',
    },
  },
  {
    id: '22222222-2222-2222-2222-222222222224',
    mess_id: '11111111-1111-1111-1111-111111111111',
    user_id: '00000000-0000-0000-0000-000000000004',
    role: 'member',
    status: 'active',
    room_number: 'Room 302',
    bed_number: 'Bed B',
    monthly_rent_poisha: 550000,
    joined_at: '2026-03-01T00:00:00Z',
    profile: {
      id: '00000000-0000-0000-0000-000000000004',
      email: 'hasan@messmate.com',
      full_name: 'Hasan Mahmud',
      phone_number: '+8801700000004',
      preferred_language: 'bn',
      timezone: 'Asia/Dhaka',
      created_at: '2026-03-01T00:00:00Z',
      updated_at: '2026-03-01T00:00:00Z',
    },
  },
];

class MemberService {
  async getMembers(messId: string): Promise<MessMember[]> {
    if (isLiveSupabaseConfigured) {
      try {
        const fetchPromise = supabase
          .from('memberships')
          .select('*, profile:profiles(*)')
          .eq('mess_id', messId)
          .neq('status', 'left');

        const timeoutPromise = new Promise<{ data: any; error: any }>((_, reject) =>
          setTimeout(() => reject(new Error('network_timeout')), 5000)
        );

        const { data, error } = await Promise.race([fetchPromise, timeoutPromise]);

        if (!error && data) {
          await storage.set(`members_${messId}`, data);
          return data as MessMember[];
        }
      } catch {
        // Fall back cleanly to local cache
      }
    }

    const cached = await storage.get<MessMember[]>(`members_${messId}`);
    if (cached !== null && cached !== undefined) {
      return cached.filter((m) => m.status !== 'left');
    }

    // Custom messes should NEVER show demo members!
    if (messId !== '11111111-1111-1111-1111-111111111111') {
      return [];
    }

    const cleared = await isMessDemoCleared(messId);
    if (cleared) return [];

    return getInitialOrEmpty(INITIAL_MEMBERS);
  }

  async addMember(params: {
    messId: string;
    fullName: string;
    email: string;
    phoneNumber?: string;
    role: UserRole;
    roomNumber?: string;
    bedNumber?: string;
    monthlyRentTaka: number;
    password?: string;
  }): Promise<MessMember> {
    const { messId, fullName, email, phoneNumber, role, roomNumber, bedNumber, monthlyRentTaka, password } = params;

    const newUserId = generateUUID();
    const newMemberId = generateUUID();
    const validMessId = isValidUUID(messId) ? messId : '11111111-1111-1111-1111-111111111111';

    const newMember: MessMember = {
      id: newMemberId,
      mess_id: validMessId,
      user_id: newUserId,
      role,
      status: 'active',
      room_number: roomNumber || 'Room 303',
      bed_number: bedNumber || 'Bed A',
      monthly_rent_poisha: toPoisha(monthlyRentTaka),
      joined_at: new Date().toISOString(),
      profile: {
        id: newUserId,
        email,
        full_name: fullName,
        phone_number: phoneNumber,
        preferred_language: 'bn',
        timezone: 'Asia/Dhaka',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    };

    const members = await this.getMembers(validMessId);
    members.push(newMember);
    await storage.set(`members_${validMessId}`, members);

    // Save auth credentials for member login
    const memberPass = password?.trim() || '123456';
    await storage.set(`user_auth_${email.toLowerCase().trim()}`, {
      email: email.toLowerCase().trim(),
      password: memberPass,
      fullName: fullName.trim(),
      messId: validMessId,
      memberId: newMemberId,
      role,
    });

    if (isLiveSupabaseConfigured) {
      try {
        if (password) {
          await supabase.auth.signUp({
            email,
            password: memberPass,
            options: { data: { full_name: fullName, phone_number: phoneNumber } },
          }).catch(() => { });
        }

        // 1. Upsert Profile
        const { error: pErr } = await supabase.from('profiles').upsert({
          id: newUserId,
          email: email.toLowerCase().trim(),
          full_name: fullName.trim(),
          phone_number: phoneNumber || null,
          preferred_language: 'bn',
          timezone: 'Asia/Dhaka',
        }, { onConflict: 'id' });
        if (pErr) console.warn('Supabase profile sync note:', pErr.message);

        // 2. Upsert Membership
        const { error: mErr } = await supabase.from('memberships').upsert({
          id: newMemberId,
          mess_id: validMessId,
          user_id: newUserId,
          role,
          room_number: roomNumber || 'Room 303',
          bed_number: bedNumber || 'Bed A',
          monthly_rent_poisha: toPoisha(monthlyRentTaka),
          status: 'active',
        }, { onConflict: 'id' });
        if (mErr) console.warn('Supabase membership sync note:', mErr.message);
      } catch (err: any) {
        console.warn('Supabase sync note in addMember:', err?.message);
      }
    }

    showToast(`মেম্বার ${fullName} সফলভাবে যুক্ত হয়েছেন! (পাসওয়ার্ড: ${memberPass})`, 'success');
    return newMember;
  }

  async resetMemberPassword(messId: string, memberId: string, newPassword: string): Promise<{ success: boolean; error?: string }> {
    const members = await this.getMembers(messId);
    const member = members.find((m) => m.id === memberId);
    if (!member || !member.profile?.email) {
      showToast('মেম্বার খুঁজে পাওয়া যায়নি।', 'error');
      return { success: false, error: 'মেম্বার খুঁজে পাওয়া যায়নি।' };
    }
    const email = member.profile.email.toLowerCase().trim();
    await storage.set(`user_auth_${email}`, {
      email,
      password: newPassword,
      fullName: member.profile.full_name,
      messId,
      memberId,
      role: member.role,
    });
    showToast(`${member.profile.full_name}-এর পাসওয়ার্ড সফলভাবে রিসেট করা হয়েছে!`, 'success');
    return { success: true };
  }

  async removeMember(messId: string, memberId: string, reason: string): Promise<boolean> {
    const members = await this.getMembers(messId);
    const updated = members.filter((m) => m.id !== memberId);
    await storage.set(`members_${messId}`, updated);

    if (isLiveSupabaseConfigured) {
      try {
        await supabase.from('memberships').update({ status: 'left', left_at: new Date().toISOString() }).eq('id', memberId);
      } catch {
        // ignore
      }
    }

    showToast(`মেম্বারকে সফলভাবে অপসারণ করা হয়েছে। কারণ: ${reason}`, 'warning');
    return true;
  }

  async getMemberById(messId: string, memberId: string): Promise<MessMember | null> {
    const members = await this.getMembers(messId);
    return members.find((m) => m.id === memberId) || null;
  }

  async getMemberFullProfile(messId: string, memberId: string): Promise<MemberFullProfileData | null> {
    const member = await this.getMemberById(messId, memberId);
    if (!member) return null;

    const name = member.profile?.full_name || 'সদস্য';
    const defaultBlood = name.includes('Rocky') ? 'B+' : name.includes('Arif') || name.includes('আরিফ') ? 'A+' : name.includes('Rahim') ? 'O+' : 'AB+';
    const extraKey = `member_extra_${memberId}`;
    const extra = await storage.get<{ bloodGroup?: string; emergencyContact?: string }>(extraKey);

    const { mealService } = await import('./meal-service');
    const { financeService } = await import('./finance-service');

    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    const joinedStr = member.joined_at ? member.joined_at.split('T')[0] : todayStr;
    const currentMonthPrefix = todayStr.slice(0, 7);

    const todayBookings = await mealService.getBookingsForDate(messId, todayStr);
    const todayB = todayBookings.find(
      (b) => b.member_id === memberId || (member.user_id && b.member_id === member.user_id)
    );
    const todayStatus = {
      breakfast: todayB ? todayB.breakfast : true,
      lunch: todayB ? todayB.lunch : true,
      dinner: todayB ? todayB.dinner : true,
      totalUnits: todayB ? todayB.total_units : 2.5,
    };

    let actualMonthlyMeals = 0;
    let actualBreakfast = 0;
    let actualLunch = 0;
    let actualDinner = 0;
    let guestMealsCount = 0;
    const currentDay = now.getDate();

    for (let d = 1; d <= currentDay; d++) {
      const dStr = `${currentMonthPrefix}-${String(d).padStart(2, '0')}`;
      if (dStr < joinedStr) continue;

      const dBookings = await mealService.getBookingsForDate(messId, dStr);
      const bk = dBookings.find(
        (b) => b.member_id === memberId || (member.user_id && b.member_id === member.user_id)
      );
      if (bk) {
        if (bk.breakfast) actualBreakfast++;
        if (bk.lunch) actualLunch++;
        if (bk.dinner) actualDinner++;
        actualMonthlyMeals += bk.total_units || 0;
      } else if (dStr === todayStr) {
        if (todayStatus.breakfast) actualBreakfast++;
        if (todayStatus.lunch) actualLunch++;
        if (todayStatus.dinner) actualDinner++;
        actualMonthlyMeals += todayStatus.totalUnits;
      }

      const dGuests = await mealService.getGuestMealsForDate(messId, dStr);
      const mGuests = dGuests.filter(
        (g) => g.member_id === memberId || (member.user_id && g.member_id === member.user_id)
      );
      for (const g of mGuests) {
        guestMealsCount += g.guest_count;
      }
    }

    actualMonthlyMeals = parseFloat(actualMonthlyMeals.toFixed(1));
    const weeklyMeals = Math.min(actualMonthlyMeals, parseFloat(actualMonthlyMeals.toFixed(1)));
    const mealRatePoisha = 5385;
    const monthlyFoodCostPoisha = Math.round(actualMonthlyMeals * mealRatePoisha);

    const deposits = await financeService.getDeposits(messId);
    const memberDeposits = deposits
      .filter((d: any) => d.member_id === memberId || (member.user_id && d.member_id === member.user_id))
      .reduce((sum: number, d: any) => sum + (d.amount_poisha || 0), 0);

    const rentPoisha = member.monthly_rent_poisha || 0;
    const totalChargesPoisha = monthlyFoodCostPoisha + rentPoisha;
    const netBalancePoisha = memberDeposits - totalChargesPoisha;

    return {
      member,
      contact: {
        phone: member.profile?.phone_number || '+8801700000001',
        email: member.profile?.email || 'member@messmate.com',
        bloodGroup: extra?.bloodGroup || member.profile?.blood_group || defaultBlood,
        emergencyContact: extra?.emergencyContact || member.profile?.emergency_contact || '+8801811223344 (অভিভাবক)',
      },
      living: {
        roomNumber: member.room_number || 'Room 302',
        bedNumber: member.bed_number || 'Bed A',
        monthlyRentPoisha: member.monthly_rent_poisha || 550000,
        joinedDateFormatted: new Date(member.joined_at || todayStr).toLocaleDateString('bn-BD', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        }),
      },
      meals: {
        todayStatus,
        weeklyMeals,
        monthlyMeals: actualMonthlyMeals,
        monthlyBreakfastCount: actualBreakfast,
        monthlyLunchCount: actualLunch,
        monthlyDinnerCount: actualDinner,
        monthlyGuestMealsCount: guestMealsCount,
        monthlyFoodCostPoisha,
        yearlyMeals: actualMonthlyMeals,
      },
      finance: {
        securityDepositPoisha: memberDeposits > 0 ? memberDeposits : rentPoisha,
        totalDepositsPoisha: memberDeposits,
        totalChargesPoisha,
        netBalancePoisha: Math.abs(netBalancePoisha),
        isSurplus: netBalancePoisha >= 0,
      },
      duties: {
        nextBazarDate: todayStr,
        nextBazarDayBn: 'আজ',
        completedBazarCount: 0,
      },
    };
  }

  async leaveMess(params: {
    messId: string;
    memberId: string;
    memberName: string;
    leaveDay: number;
    securityDepositTaka: number;
    accumulatedFoodCostTaka: number;
  }): Promise<{ netRefundTaka: number; explanation: string }> {
    const { messId, memberId, memberName, leaveDay, securityDepositTaka, accumulatedFoodCostTaka } = params;

    const proration = calculateMemberExit({
      leaveDay,
      totalDaysInMonth: 30,
      fullMonthlyRentPoisha: toPoisha(6000),
      commonUtilitiesSharePoisha: toPoisha(2000),
      accumulatedFoodCostPoisha: toPoisha(accumulatedFoodCostTaka),
      refundableSecurityDepositPoisha: toPoisha(securityDepositTaka),
      remainingMealDepositPoisha: 0,
      rentPolicy: 'daily',
    });

    const members = await this.getMembers(messId);
    const updated = members.map((m) => (m.id === memberId ? { ...m, status: 'left' as const, left_at: new Date().toISOString() } : m));
    await storage.set(`members_${messId}`, updated);

    showToast(`মেস ত্যাগের হিসাব সম্পন্ন: ${proration.netRefundOrDuePoisha >= 0 ? 'ফেরত পাবেন' : 'বকেয়া দিতে হবে'} ৳${Math.abs(proration.netRefundOrDuePoisha / 100)}`, 'info');

    return {
      netRefundTaka: proration.netRefundOrDuePoisha / 100,
      explanation: proration.explanation,
    };
  }

  async updateMemberProfile(params: {
    messId: string;
    memberId: string;
    userId: string;
    fullName: string;
    phoneNumber?: string;
    bloodGroup?: string;
    emergencyContact?: string;
    roomNumber?: string;
    bedNumber?: string;
    monthlyRentTaka?: number;
  }): Promise<{ success: boolean; message: string }> {
    const {
      messId,
      memberId,
      userId,
      fullName,
      phoneNumber,
      bloodGroup,
      emergencyContact,
      roomNumber,
      bedNumber,
      monthlyRentTaka,
    } = params;

    const monthlyRentPoisha = monthlyRentTaka ? Math.round(monthlyRentTaka * 100) : undefined;

    // Save extra profile attributes
    const extraKey = `member_extra_${memberId}`;
    const prevExtra = (await storage.get<{ bloodGroup?: string; emergencyContact?: string }>(extraKey)) || {};
    await storage.set(extraKey, {
      ...prevExtra,
      ...(bloodGroup !== undefined ? { bloodGroup } : {}),
      ...(emergencyContact !== undefined ? { emergencyContact } : {}),
    });

    // 1. Update in Supabase
    if (isLiveSupabaseConfigured) {
      try {
        if (userId && isValidUUID(userId)) {
          const updatePayload: any = {
            full_name: fullName.trim(),
            phone_number: phoneNumber?.trim() || null,
            updated_at: new Date().toISOString(),
          };
          if (bloodGroup !== undefined) updatePayload.blood_group = bloodGroup;
          if (emergencyContact !== undefined) updatePayload.emergency_contact = emergencyContact;

          await supabase
            .from('profiles')
            .update(updatePayload)
            .eq('id', userId);
        }

        if (memberId && isValidUUID(memberId)) {
          await supabase
            .from('memberships')
            .update({
              room_number: roomNumber || null,
              bed_number: bedNumber || null,
              ...(monthlyRentPoisha !== undefined ? { monthly_rent_poisha: monthlyRentPoisha } : {}),
            })
            .eq('id', memberId);
        }
      } catch (err: any) {
        console.warn('Failed to update member in cloud:', err?.message);
      }
    }

    // 2. Update in local storage
    const members = (await storage.get<MessMember[]>(`members_${messId}`)) || [];
    const idx = members.findIndex((m) => m.id === memberId);
    if (idx >= 0) {
      members[idx] = {
        ...members[idx],
        room_number: roomNumber || members[idx].room_number,
        bed_number: bedNumber || members[idx].bed_number,
        monthly_rent_poisha: monthlyRentPoisha ?? members[idx].monthly_rent_poisha,
        profile: members[idx].profile
          ? {
              ...members[idx].profile!,
              full_name: fullName.trim(),
              phone_number: phoneNumber?.trim() || members[idx].profile!.phone_number,
              blood_group: bloodGroup || members[idx].profile!.blood_group,
              emergency_contact: emergencyContact || members[idx].profile!.emergency_contact,
              updated_at: new Date().toISOString(),
            }
          : undefined,
      };
      await storage.set(`members_${messId}`, members);
    }

    // 3. Update auth store if this is current user
    const { useAuthStore } = await import('../stores/auth-store');
    const currentUser = useAuthStore.getState().user;
    if (currentUser && currentUser.id === userId) {
      await useAuthStore.getState().setUser({
        ...currentUser,
        full_name: fullName.trim(),
        phone_number: phoneNumber?.trim() || currentUser.phone_number,
        updated_at: new Date().toISOString(),
      });
    }

    showToast('প্রোফাইলের তথ্য সফলভাবে আপডেট হয়েছে!', 'success');
    return { success: true, message: 'Member profile updated successfully.' };
  }

  private signPayload(messId: string, expiresAt: string): string {
    const raw = `${messId}:${expiresAt}:messmate_secret_key`;
    let hash = 0;
    for (let i = 0; i < raw.length; i++) {
      hash = (hash << 5) - hash + raw.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash).toString(36);
  }

  generateQrInvitationPayload(messId: string, messName: string, joinCode?: string): string {
    const expiresAt = new Date(Date.now() + 86400000 * 30).toISOString(); // 30 days
    const signature = this.signPayload(messId, expiresAt);
    const token = `mm_invite_${messId}_${Date.now()}`;
    const code = joinCode || `MM-${(messName || 'DHANMONDI').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10)}`;
    return JSON.stringify({
      app: 'MessMate',
      messId,
      messName,
      code,
      token,
      expiresAt,
      signature,
    });
  }

  async parseAndValidateInviteToken(
    scannedPayload: string
  ): Promise<{ valid: boolean; messId?: string; messName?: string; code?: string; error?: string }> {
    if (!scannedPayload || !scannedPayload.trim()) {
      return { valid: false, error: 'কিউআর কোড খালি পাওয়া গেছে।' };
    }

    const trimmed = scannedPayload.trim();

    // 1. Try parsing JSON format
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      try {
        const data = JSON.parse(trimmed);
        if (data.app !== 'MessMate' || !data.messId || !data.token) {
          return { valid: false, error: 'Invalid QR code. Not a MessMate invitation.' };
        }
        if (data.expiresAt && new Date(data.expiresAt).getTime() < Date.now()) {
          return { valid: false, error: 'This invitation token has expired.' };
        }
        if (data.signature && data.expiresAt) {
          const expectedSig = this.signPayload(data.messId, data.expiresAt);
          if (data.signature !== expectedSig) {
            return { valid: false, error: 'Tampered invitation token detected. Signature verification failed.' };
          }
        }
        return {
          valid: true,
          messId: data.messId,
          messName: data.messName || 'MessMate Mess',
          code: data.code || 'MM-DHANMONDI',
        };
      } catch {
        return { valid: false, error: 'Unable to parse QR code format.' };
      }
    }

    // 2. Direct string / code (e.g. "MM-DHANMONDI" or "Dhanmondi Bachelor Haven")
    return {
      valid: true,
      messId: '11111111-1111-1111-1111-111111111111',
      messName: trimmed,
      code: trimmed,
    };
  }
}

export const memberService = new MemberService();
