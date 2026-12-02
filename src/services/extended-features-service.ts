/**
 * MessMate Extended Features Service
 * Covers: Bazar Duty Roster, Cook Portion Guide, Utility/Rent Splitter,
 * Monthly Budget Tracker, Mess Rules, and Personal Spending Insights.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import {
  BazarRosterItem,
  DailyMealMenu,
  CookPortionGuide,
  UtilityBillSplitItem,
  MessRule,
  MonthlyBudgetConfig,
  MealPeriod,
} from '../domain/types';
import { storage } from '../offline/storage';
import { toPoisha, formatBDT } from '../domain/currency';
import { showToast } from '../stores/toast-store';
import { getInitialOrEmpty, isMessDemoCleared } from '../config/demo-data';
import { supabase, isLiveSupabaseConfigured } from '../database/supabase';
import { dispatchMessAuditBroadcast } from './audit-notification-service';

export const INITIAL_BAZAR_ROSTER: BazarRosterItem[] = [
  {
    id: 'roster_1',
    mess_id: '11111111-1111-1111-1111-111111111111',
    member_id: '22222222-2222-2222-2222-222222222221',
    member_name: 'Md Rocky Islam',
    date: new Date().toISOString().split('T')[0],
    day_name_bn: 'আজ (শুক্রবার)',
    status: 'completed',
    estimated_budget_poisha: 250000, // ৳2,500
    actual_spent_poisha: 245000,
    notes: 'সকালের তাজা রুই মাছ, শাকসবজি ও তেল কেনা হয়েছে।',
  },
  {
    id: 'roster_2',
    mess_id: '11111111-1111-1111-1111-111111111111',
    member_id: '22222222-2222-2222-2222-222222222222',
    member_name: 'Rahim Khan',
    date: new Date(Date.now() + 86400000).toISOString().split('T')[0],
    day_name_bn: 'আগামীকাল (শনিবার)',
    status: 'pending',
    estimated_budget_poisha: 200000, // ৳2,000
    notes: 'ব্রয়লার মুরগি, আলু, মসুর ডাল ও পেঁয়াজ কেনা হবে।',
  },
  {
    id: 'roster_3',
    mess_id: '11111111-1111-1111-1111-111111111111',
    member_id: '22222222-2222-2222-2222-222222222223',
    member_name: 'Karim Ahmed',
    date: new Date(Date.now() + 86400000 * 2).toISOString().split('T')[0],
    day_name_bn: 'রবিবার',
    status: 'pending',
    estimated_budget_poisha: 180000, // ৳1,800
    notes: 'ডিম, কাঁচামরিচ, আদা-রসুন ও মসলাপাতি।',
  },
  {
    id: 'roster_4',
    mess_id: '11111111-1111-1111-1111-111111111111',
    member_id: '22222222-2222-2222-2222-222222222224',
    member_name: 'Hasan Mahmud',
    date: new Date(Date.now() + 86400000 * 3).toISOString().split('T')[0],
    day_name_bn: 'সোমবার',
    status: 'pending',
    estimated_budget_poisha: 220000,
    notes: 'গরুর মাংস অথবা তাজা মাছ ও কাঁচা বাজার।',
  },
];

export const INITIAL_MEAL_MENU: DailyMealMenu = {
  id: 'menu_today',
  mess_id: '11111111-1111-1111-1111-111111111111',
  date: new Date().toISOString().split('T')[0],
  breakfast_menu: 'ডিম ভুনা, পাতলা ডাল ও গরম পরোটা/রুটি',
  lunch_menu: 'রুই মাছের ঝোল, আলুভর্তা, পাতলা মসুর ডাল ও সাদা ভাত',
  dinner_menu: 'সোনালী মুরগির ভুনা, পটলের দোলমা ও গরম ভাত',
  special_notes: 'লবণের পরিমাণ কম রাখতে হবে, তেল সীমিত ব্যবহার করতে হবে।',
  cook_name: 'রহিমা খালা',
};

export const INITIAL_UTILITY_SPLITS: UtilityBillSplitItem[] = [
  {
    id: 'util_1',
    mess_id: '11111111-1111-1111-1111-111111111111',
    month_year: '2026-11',
    member_id: '22222222-2222-2222-2222-222222222221',
    member_name: 'Md Rocky Islam',
    room_bed: 'Room 301 (Bed A)',
    rent_poisha: 600000, // ৳6,000
    wifi_poisha: 25000,  // ৳250
    electricity_poisha: 45000, // ৳450
    gas_poisha: 27000,   // ৳270
    maid_poisha: 100000, // ৳1,000
    other_poisha: 5000,  // ৳50
    total_due_poisha: 802000, // ৳8,020
    is_paid: true,
    paid_at: '2026-11-05T10:00:00Z',
  },
  {
    id: 'util_2',
    mess_id: '11111111-1111-1111-1111-111111111111',
    month_year: '2026-11',
    member_id: '22222222-2222-2222-2222-222222222222',
    member_name: 'Rahim Khan',
    room_bed: 'Room 301 (Bed B)',
    rent_poisha: 600000,
    wifi_poisha: 25000,
    electricity_poisha: 45000,
    gas_poisha: 27000,
    maid_poisha: 100000,
    other_poisha: 5000,
    total_due_poisha: 802000,
    is_paid: true,
    paid_at: '2026-11-04T12:30:00Z',
  },
  {
    id: 'util_3',
    mess_id: '11111111-1111-1111-1111-111111111111',
    month_year: '2026-11',
    member_id: '22222222-2222-2222-2222-222222222223',
    member_name: 'Karim Ahmed',
    room_bed: 'Room 302 (Bed A)',
    rent_poisha: 550000, // ৳5,500
    wifi_poisha: 25000,
    electricity_poisha: 45000,
    gas_poisha: 27000,
    maid_poisha: 100000,
    other_poisha: 5000,
    total_due_poisha: 752000, // ৳7,520
    is_paid: false,
  },
  {
    id: 'util_4',
    mess_id: '11111111-1111-1111-1111-111111111111',
    month_year: '2026-11',
    member_id: '22222222-2222-2222-2222-222222222224',
    member_name: 'Hasan Mahmud',
    room_bed: 'Room 302 (Bed B)',
    rent_poisha: 550000,
    wifi_poisha: 25000,
    electricity_poisha: 45000,
    gas_poisha: 27000,
    maid_poisha: 100000,
    other_poisha: 5000,
    total_due_poisha: 752000,
    is_paid: false,
  },
];

export const INITIAL_MESS_RULES: MessRule[] = [
  {
    id: 'rule_1',
    mess_id: '11111111-1111-1111-1111-111111111111',
    category: 'meal',
    title: 'মিল বুকিং ও বন্ধের ডেডলাইন',
    description: 'সকালের নাস্তা রাত ১০টা, দুপুরের খাবার সকাল ৯টা এবং রাতের খাবার বিকাল ৪টার মধ্যে অবশ্যই অন/অফ করতে হবে। সময় পার হলে ম্যানেজার ছাড়া পরিবর্তন করা যাবে না।',
    is_mandatory: true,
  },
  {
    id: 'rule_2',
    mess_id: '11111111-1111-1111-1111-111111111111',
    category: 'conduct',
    title: 'ফ্ল্যাটে ধূমপান ও মাদক সম্পূর্ণ নিষিদ্ধ',
    description: 'মেসের ফ্ল্যাট, বারান্দা বা ছাদে কোনো ধরনের ধূমপান, মাদক সেবন বা উচ্চস্বরে গান বাজিয়ে পরিবেশ নষ্ট করা যাবে না।',
    is_mandatory: true,
  },
  {
    id: 'rule_3',
    mess_id: '11111111-1111-1111-1111-111111111111',
    category: 'visitors',
    title: 'গেস্ট ও মেহমান রাখার নিয়ম',
    description: 'বহিরাগত কোনো অতিথি বা মেহমান রাতে রাখতে হলে কমপক্ষে ২৪ ঘণ্টা পূর্বে গ্রুপে জানাতে হবে এবং গেস্ট মিল বুকিং করতে হবে।',
    is_mandatory: true,
  },
  {
    id: 'rule_4',
    mess_id: '11111111-1111-1111-1111-111111111111',
    category: 'conduct',
    title: 'রাত ১১:০০ টায় প্রধান গেট বন্ধ',
    description: 'মেসের প্রধান দরজা রাত ১১:০০ টায় লক করা হবে। বিশেষ প্রয়োজনে দেরি হলে পূর্বেই ম্যানেজার বা রুমমেটকে অবহিত করতে হবে।',
    is_mandatory: true,
  },
  {
    id: 'rule_5',
    mess_id: '11111111-1111-1111-1111-111111111111',
    category: 'bills',
    title: 'মাসের ১-৫ তারিখের মধ্যে ভাড়া ও ইউটিলিটি পরিশোধ',
    description: 'প্রতি মাসের ৫ তারিখের মধ্যে মেসের সিট ভাড়া, ওয়াইফাই, বুয়া ও কারেন্ট বিল পরিশোধ করা বাধ্যতামূলক।',
    is_mandatory: true,
  },
  {
    id: 'rule_6',
    mess_id: '11111111-1111-1111-1111-111111111111',
    category: 'cleanliness',
    title: 'কিচেন ও রুমের পরিষ্কার-পরিচ্ছন্নতা',
    description: 'খাওয়ার পর টেবিল ও থালা-বাসন পরিষ্কার রাখা এবং প্রতি শুক্রবার কিচেন পরিচ্ছন্নতার দায়িত্ব সবার।',
    is_mandatory: false,
  },
];

export const INITIAL_BUDGET_CONFIG: MonthlyBudgetConfig = {
  mess_id: '11111111-1111-1111-1111-111111111111',
  month_year: '2026-11',
  target_food_budget_poisha: 2500000, // ৳25,000
  target_utility_budget_poisha: 1200000, // ৳12,000
  spent_food_poisha: 1145000, // ৳11,450 (45.8%)
  spent_utility_poisha: 900000, // ৳9,000 (75%)
  warning_threshold_percent: 80,
};

class ExtendedFeaturesService {
  // 1. BAZAR ROSTER
  async getBazarRoster(messId: string): Promise<BazarRosterItem[]> {
    const cached = await storage.get<BazarRosterItem[]>(`bazar_roster_${messId}`);
    if (cached !== null && cached !== undefined) {
      return cached;
    }

    const cleared = await isMessDemoCleared(messId);
    if (cleared) return [];

    return getInitialOrEmpty(INITIAL_BAZAR_ROSTER);
  }

  async swapBazarDutyWithMember(
    messId: string,
    rosterId: string,
    targetMemberId: string,
    targetMemberName: string,
    reason?: string
  ): Promise<BazarRosterItem[]> {
    const list = await this.getBazarRoster(messId);
    const sourceItem = list.find((i) => i.id === rosterId);

    if (!sourceItem) {
      showToast('বাজারের শিডিউল পাওয়া যায়নি!', 'error');
      return list;
    }

    const previousMemberName = sourceItem.member_name;

    // Check if target member also has an upcoming duty in the list
    const targetItem = list.find(
      (i) => i.member_id === targetMemberId && i.id !== rosterId && i.status !== 'completed'
    );

    if (targetItem) {
      // Direct two-way swap between upcoming duties
      targetItem.member_id = sourceItem.member_id;
      targetItem.member_name = previousMemberName;
      targetItem.status = 'swapped';
      targetItem.swapped_with_name = targetMemberName;
      if (reason) targetItem.notes = `বদল: ${reason}`;

      sourceItem.member_id = targetMemberId;
      sourceItem.member_name = targetMemberName;
      sourceItem.status = 'swapped';
      sourceItem.swapped_with_name = previousMemberName;
      if (reason) sourceItem.notes = `বদল: ${reason}`;

      await storage.set(`bazar_roster_${messId}`, list);
      await dispatchMessAuditBroadcast({
        messId,
        actorName: previousMemberName,
        eventType: 'duty_swapped',
        title: 'বাজারের দায়িত্ব অদলবদল (Duty Swap)',
        description: `${previousMemberName} ও ${targetMemberName}-এর বাজারের শিডিউল অদলবদল করা হয়েছে।${reason ? ` কারণ: ${reason}` : ''}`,
        oldValue: previousMemberName,
        newValue: targetMemberName,
      });
      showToast(`${previousMemberName} এবং ${targetMemberName}-এর বাজারের দিন সফলভাবে অদলবদল হয়েছে!`, 'success');
      return list;
    }

    // Direct assignment / swap with target member
    sourceItem.member_id = targetMemberId;
    sourceItem.member_name = targetMemberName;
    sourceItem.status = 'swapped';
    sourceItem.swapped_with_name = previousMemberName;
    if (reason) {
      sourceItem.notes = sourceItem.notes ? `${sourceItem.notes} (বদল: ${reason})` : `বদল: ${reason}`;
    }

    await storage.set(`bazar_roster_${messId}`, list);
    await dispatchMessAuditBroadcast({
      messId,
      actorName: previousMemberName,
      eventType: 'duty_swapped',
      title: 'বাজারের দায়িত্ব হস্তান্তর',
      description: `${previousMemberName}-এর বাজারের দায়িত্ব ${targetMemberName}-কে অর্পণ করা হয়েছে।${reason ? ` কারণ: ${reason}` : ''}`,
      oldValue: previousMemberName,
      newValue: targetMemberName,
    });
    showToast(`${previousMemberName}-এর বাজারের দায়িত্ব ${targetMemberName}-কে অর্পণ করা হয়েছে!`, 'success');
    return list;
  }

  async addBazarRosterItem(
    messId: string,
    item: Omit<BazarRosterItem, 'id' | 'mess_id'>
  ): Promise<BazarRosterItem[]> {
    const list = [...(await this.getBazarRoster(messId))];
    const newItem: BazarRosterItem = {
      ...item,
      id: `roster_${Date.now()}`,
      mess_id: messId,
      status: item.status || 'pending',
    };
    list.push(newItem);
    // Sort chronologically
    list.sort((a, b) => (a.date || '').localeCompare(b.date || ''));

    await storage.set(`bazar_roster_${messId}`, list);
    showToast(`${newItem.member_name}-এর বাজারের শিডিউল যুক্ত হয়েছে!`, 'success');
    return list;
  }

  async deleteBazarRosterItem(messId: string, rosterId: string): Promise<BazarRosterItem[]> {
    const list = await this.getBazarRoster(messId);
    const item = list.find((i) => i.id === rosterId);
    const updated = list.filter((i) => i.id !== rosterId);

    await storage.set(`bazar_roster_${messId}`, updated);
    showToast(`${item?.member_name || ''}-এর বাজারের শিডিউল মুছে ফেলা হয়েছে!`, 'info');
    return updated;
  }

  async swapBazarDuty(
    messId: string,
    rosterId1: string,
    rosterId2: string
  ): Promise<BazarRosterItem[]> {
    const list = await this.getBazarRoster(messId);
    const item1 = list.find((i) => i.id === rosterId1);
    const item2 = list.find((i) => i.id === rosterId2);

    if (item1 && item2) {
      const tempMemberId = item1.member_id;
      const tempMemberName = item1.member_name;

      item1.member_id = item2.member_id;
      item1.member_name = item2.member_name;
      item1.status = 'swapped';
      item1.swapped_with_name = tempMemberName;

      item2.member_id = tempMemberId;
      item2.member_name = tempMemberName;
      item2.status = 'swapped';
      item2.swapped_with_name = item1.member_name;

      await storage.set(`bazar_roster_${messId}`, list);
      showToast(`${item1.member_name} এবং ${item2.member_name}-এর বাজারের দিন সফলভাবে অদলবদল হয়েছে!`, 'success');
    }
    return list;
  }

  async markBazarCompleted(
    messId: string,
    rosterId: string,
    spentTaka: number
  ): Promise<BazarRosterItem[]> {
    const list = await this.getBazarRoster(messId);
    const item = list.find((i) => i.id === rosterId);
    if (item) {
      item.status = 'completed';
      item.actual_spent_poisha = toPoisha(spentTaka);
      await storage.set(`bazar_roster_${messId}`, list);
      showToast(`${item.member_name}-এর বাজার সম্পন্ন হয়েছে এবং খরচের হিসাব আপডেট করা হয়েছে!`, 'success');
    }
    return list;
  }

  // 2. DAILY MEAL MENU & COOK PORTION GUIDE
  async getDailyMealMenu(messId: string, date: string): Promise<DailyMealMenu> {
    const cached = await storage.get<DailyMealMenu>(`meal_menu_${messId}_${date}`);
    return cached || { ...INITIAL_MEAL_MENU, date };
  }

  async updateDailyMealMenu(
    messId: string,
    date: string,
    menu: Partial<DailyMealMenu>
  ): Promise<DailyMealMenu> {
    const current = await this.getDailyMealMenu(messId, date);
    const updated: DailyMealMenu = {
      ...current,
      ...menu,
      id: current.id || `menu_${messId}_${date}`,
      mess_id: messId,
      date,
    };
    await storage.set(`meal_menu_${messId}_${date}`, updated);
    showToast('মিল মেনু সফলভাবে সংরক্ষিত হয়েছে!', 'success');
    return updated;
  }

  async deleteDailyMealMenu(messId: string, date: string): Promise<DailyMealMenu> {
    const blankMenu: DailyMealMenu = {
      id: `menu_${messId}_${date}_cleared`,
      mess_id: messId,
      date,
      breakfast_menu: 'নির্ধারিত হয়নি',
      lunch_menu: 'নির্ধারিত হয়নি',
      dinner_menu: 'নির্ধারিত হয়নি',
      special_notes: 'আজকের কোনো বিশেষ রান্নার নির্দেশনা নেই।',
      cook_name: 'নির্ধারিত হয়নি',
    };
    await storage.set(`meal_menu_${messId}_${date}`, blankMenu);
    showToast('মিল মেনু সফলভাবে মুছে ফেলা হয়েছে!', 'info');
    return blankMenu;
  }

  calculateCookPortionGuide(period: MealPeriod, headcount: number): CookPortionGuide {
    const count = Math.max(1, headcount);

    if (period === 'breakfast') {
      return {
        meal_period: 'breakfast',
        headcount: count,
        rice_kg: parseFloat((count * 0.08).toFixed(2)), // খিচুড়ির জন্য
        meat_or_fish_kg: 0,
        dal_grams: count * 30,
        vegetable_kg: parseFloat((count * 0.07).toFixed(2)),
        special_instruction: `${count} জনের নাস্তার জন্য ${count * 2}টি রুটি বা খিচুড়ি এবং ডিম।`,
      };
    }

    // Lunch & Dinner calculation
    return {
      meal_period: period,
      headcount: count,
      rice_kg: parseFloat((count * 0.125).toFixed(2)), // ~125g unbooked rice per person
      meat_or_fish_kg: parseFloat((count * 0.16).toFixed(2)), // ~160g meat/fish
      dal_grams: count * 25, // 25g dal
      vegetable_kg: parseFloat((count * 0.12).toFixed(2)),
      special_instruction: `${count} জনের জন্য ${parseFloat((count * 0.125).toFixed(2))} কেজি চালের ভাত ও ${count} পিস মাছ/মাংস।`,
    };
  }

  // 3. UTILITY & RENT BILL SPLITTER
  async getUtilitySplits(messId: string, monthYear: string): Promise<UtilityBillSplitItem[]> {
    const cached = await storage.get<UtilityBillSplitItem[]>(`utility_splits_${messId}_${monthYear}`);
    return cached && cached.length > 0 ? cached : INITIAL_UTILITY_SPLITS;
  }

  async toggleUtilityPaid(
    messId: string,
    monthYear: string,
    splitId: string
  ): Promise<UtilityBillSplitItem[]> {
    const list = await this.getUtilitySplits(messId, monthYear);
    const item = list.find((i) => i.id === splitId);
    if (item) {
      item.is_paid = !item.is_paid;
      item.paid_at = item.is_paid ? new Date().toISOString() : undefined;
      await storage.set(`utility_splits_${messId}_${monthYear}`, list);
      showToast(
        `${item.member_name}-এর ভাড়া ও বিল ${item.is_paid ? 'পরিশোধিত' : 'বকেয়া'} হিসেবে চিহ্নিত করা হয়েছে!`,
        item.is_paid ? 'success' : 'info'
      );
    }
    return list;
  }

  // 4. MONTHLY BUDGET & FORECAST
  async getMonthlyBudget(messId: string, monthYear: string): Promise<MonthlyBudgetConfig> {
    const cached = await storage.get<MonthlyBudgetConfig>(`budget_${messId}_${monthYear}`);
    return cached || { ...INITIAL_BUDGET_CONFIG, month_year: monthYear };
  }

  async updateMonthlyBudget(
    messId: string,
    monthYear: string,
    foodBudgetTaka: number,
    utilityBudgetTaka: number
  ): Promise<MonthlyBudgetConfig> {
    const current = await this.getMonthlyBudget(messId, monthYear);
    const updated: MonthlyBudgetConfig = {
      ...current,
      target_food_budget_poisha: toPoisha(foodBudgetTaka),
      target_utility_budget_poisha: toPoisha(utilityBudgetTaka),
    };
    await storage.set(`budget_${messId}_${monthYear}`, updated);
    showToast('মাসিক বাজেট সফলভাবে নির্ধারণ করা হয়েছে!', 'success');
    return updated;
  }

  // 5. MESS RULES
  async getMessRules(messId: string): Promise<MessRule[]> {
    const cached = await storage.get<MessRule[]>(`rules_${messId}`);
    if (cached !== null && cached !== undefined) {
      return cached;
    }

    const cleared = await isMessDemoCleared(messId);
    if (cleared) return [];

    return getInitialOrEmpty(INITIAL_MESS_RULES);
  }

  async addMessRule(messId: string, rule: Omit<MessRule, 'id' | 'mess_id'>): Promise<MessRule[]> {
    const list = [...(await this.getMessRules(messId))];
    const newRule: MessRule = {
      ...rule,
      id: `rule_${Date.now()}`,
      mess_id: messId,
    };
    list.push(newRule);
    await storage.set(`rules_${messId}`, list);
    await dispatchMessAuditBroadcast({
      messId,
      actorName: 'মেস প্রশাসন',
      eventType: 'notice_posted',
      title: 'মেসের নতুন নিয়ম যুক্ত হয়েছে',
      description: `"${rule.title}" নিয়মটি সংযোজন করা হয়েছে: ${rule.description}`,
      newValue: rule.title,
    });
    showToast(`মেসের নতুন নিয়ম "${rule.title}" যোগ করা হয়েছে!`, 'success');
    return list;
  }

  async updateMessRule(messId: string, ruleId: string, updates: Partial<MessRule>): Promise<MessRule[]> {
    const list = await this.getMessRules(messId);
    const updated = list.map((r) => (r.id === ruleId ? { ...r, ...updates } : r));
    await storage.set(`rules_${messId}`, updated);
    const target = updated.find((r) => r.id === ruleId);
    if (target) {
      await dispatchMessAuditBroadcast({
        messId,
        actorName: 'মেস প্রশাসন',
        eventType: 'rule_updated',
        title: 'মেসের নিয়ম পরিমার্জন / আপডেট',
        description: `"${target.title}" নিয়মটি সফলভাবে আপডেট করা হয়েছে।`,
        newValue: target.title,
      });
      showToast(`নিয়ম "${target.title}" আপডেট করা হয়েছে!`, 'success');
    }
    return updated;
  }

  async deleteMessRule(messId: string, ruleId: string): Promise<MessRule[]> {
    const list = await this.getMessRules(messId);
    const target = list.find((r) => r.id === ruleId);
    const updated = list.filter((r) => r.id !== ruleId);
    await storage.set(`rules_${messId}`, updated);
    if (target) {
      await dispatchMessAuditBroadcast({
        messId,
        actorName: 'মেস প্রশাসন',
        eventType: 'notice_posted',
        title: 'মেসের নিয়ম অপসারণ',
        description: `"${target.title}" নিয়মটি মেস থেকে অপসারিত হয়েছে।`,
        oldValue: target.title,
      });
    }
    showToast(`নিয়ম "${target?.title || ''}" সফলভাবে মুছে ফেলা হয়েছে!`, 'info');
    return updated;
  }

  // 6. PERSONAL SPENDING INSIGHTS
  async getMemberPersonalInsights(messId: string, memberId: string) {
    const { memberService } = await import('./member-service');
    const { mealService } = await import('./meal-service');
    const { financeService } = await import('./finance-service');

    const member = await memberService.getMemberById(messId, memberId);
    const memberName = member?.profile?.full_name || 'সদস্য';
    const monthName = new Date().toLocaleDateString('bn-BD', { month: 'long', year: 'numeric' });

    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    const joinedStr = member?.joined_at ? member.joined_at.split('T')[0] : todayStr;
    const currentMonthPrefix = todayStr.slice(0, 7);

    let totalMealsConsumed = 0;
    let guestMealsCount = 0;
    const currentDay = now.getDate();

    for (let day = 1; day <= currentDay; day++) {
      const dayStr = `${currentMonthPrefix}-${String(day).padStart(2, '0')}`;
      if (dayStr < joinedStr) continue;

      const dayBookings = await mealService.getBookingsForDate(messId, dayStr);
      const b = dayBookings.find(
        (bk) => bk.member_id === memberId || (member?.user_id && bk.member_id === member.user_id)
      );
      if (b) {
        totalMealsConsumed += b.total_units || 0;
      } else if (dayStr === todayStr) {
        totalMealsConsumed += 2.5;
      }

      const dayGuests = await mealService.getGuestMealsForDate(messId, dayStr);
      const mGuests = dayGuests.filter(
        (g) => g.member_id === memberId || (member?.user_id && g.member_id === member.user_id)
      );
      for (const g of mGuests) {
        guestMealsCount += g.guest_count;
      }
    }

    totalMealsConsumed = parseFloat(totalMealsConsumed.toFixed(1));

    const expenses = await financeService.getExpenses(messId);
    const foodExpenses = expenses
      .filter((e) => e.category === 'food')
      .reduce((sum, e) => sum + e.amount_poisha, 0);

    const members = await memberService.getMembers(messId);
    const activeMemCount = Math.max(1, members.length);
    const estTotalMessMeals = Math.max(1, totalMealsConsumed * activeMemCount);
    const mealRatePoisha = foodExpenses > 0 ? Math.round(foodExpenses / estTotalMessMeals) : 5385;

    const foodCostPoisha = Math.round(totalMealsConsumed * mealRatePoisha);
    const guestMealsCostPoisha = Math.round(guestMealsCount * 1.0 * mealRatePoisha);

    const seatRentPoisha = member?.monthly_rent_poisha || 0;
    const utilitySharePoisha = Math.round(seatRentPoisha * 0.1);

    const totalChargedPoisha = foodCostPoisha + guestMealsCostPoisha + seatRentPoisha + utilitySharePoisha;

    const deposits = await financeService.getDeposits(messId);
    const memberDeposits = deposits
      .filter((d: any) => d.member_id === memberId || (member?.user_id && d.member_id === member.user_id))
      .reduce((sum: number, d: any) => sum + (d.amount_poisha || 0), 0);

    const netDiff = memberDeposits - totalChargedPoisha;

    return {
      memberName,
      monthName,
      totalMealsConsumed,
      foodCostPoisha,
      guestMealsCount,
      guestMealsCostPoisha,
      seatRentPoisha,
      utilitySharePoisha,
      totalChargedPoisha,
      totalDepositedPoisha: memberDeposits,
      netSurplusPoisha: Math.abs(netDiff),
      isSurplus: netDiff >= 0,
    };
  }
}

export const extendedFeaturesService = new ExtendedFeaturesService();
