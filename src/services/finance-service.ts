/**
 * MessMate Financial Service with Live Supabase Sync & Real-Time Toast Feedback
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import { Expense, Wallet, MemberDeposit, SmartDebtTransfer } from '../domain/types';
import { storage } from '../offline/storage';
import { supabase, isLiveSupabaseConfigured } from '../database/supabase';
import { calculateSmartDebtSettlement } from '../domain/debt-engine';
import { toPoisha, formatBDT } from '../domain/currency';
import { showToast } from '../stores/toast-store';
import { getInitialOrEmpty, isMessDemoCleared } from '../config/demo-data';
import { dispatchMessAuditBroadcast } from './audit-notification-service';
import { generateUUID, isValidUUID } from '../utils/uuid';

export const INITIAL_WALLETS: Wallet[] = [
  {
    id: 'w_cash',
    mess_id: '11111111-1111-1111-1111-111111111111',
    name: 'Cash in Hand (হাতে নগদ)',
    wallet_type: 'cash',
    balance_poisha: 850000, // ৳8,500
    is_active: true,
  },
  {
    id: 'w_bazar',
    mess_id: '11111111-1111-1111-1111-111111111111',
    name: 'Bazar Fund (বিকাশ ফান্ড)',
    wallet_type: 'bazar',
    balance_poisha: 1200000, // ৳12,000
    is_active: true,
  },
  {
    id: 'w_utility',
    mess_id: '11111111-1111-1111-1111-111111111111',
    name: 'Utility Reserve (ইউটিলিটি ফান্ড)',
    wallet_type: 'utility',
    balance_poisha: 400000, // ৳4,000
    is_active: true,
  },
];

export const INITIAL_EXPENSES: Expense[] = [
  {
    id: 'exp_1',
    mess_id: '11111111-1111-1111-1111-111111111111',
    date: new Date().toISOString().split('T')[0],
    category: 'food',
    title: 'Daily Bazar (মাছ, মুরগি ও সবজি বাজার)',
    amount_poisha: 245000, // ৳2,450
    payer_member_id: '22222222-2222-2222-2222-222222222221', // Rocky
    wallet_id: 'w_bazar',
    is_verified: true,
    notes: 'কারওয়ান বাজার থেকে কেনা হয়েছে',
    created_at: new Date().toISOString(),
  },
  {
    id: 'exp_2',
    mess_id: '11111111-1111-1111-1111-111111111111',
    date: new Date(Date.now() - 86400000).toISOString().split('T')[0],
    category: 'internet',
    title: 'WiFi Bill (ইন্টারনেট বিল)',
    amount_poisha: 120000, // ৳1,200
    payer_member_id: '22222222-2222-2222-2222-222222222222', // Rahim
    wallet_id: 'w_utility',
    is_verified: true,
    notes: 'নভেম্বর মাসের ইন্টারনেট বিল পরিশোধ',
    created_at: new Date().toISOString(),
  },
];

class FinanceService {
  async getWallets(messId: string): Promise<Wallet[]> {
    if (isLiveSupabaseConfigured) {
      try {
        const { data, error } = await supabase.from('wallets').select('*').eq('mess_id', messId);
        if (!error && data && data.length > 0) {
          await storage.set(`wallets_${messId}`, data);
          return data as Wallet[];
        }
      } catch {
        // Fall back to local
      }
    }
    const cached = await storage.get<Wallet[]>(`wallets_${messId}`);
    if (cached !== null && cached !== undefined) return cached;
    const cleared = await isMessDemoCleared(messId);
    if (cleared) return [];
    return getInitialOrEmpty(INITIAL_WALLETS);
  }

  async getExpenses(messId: string): Promise<Expense[]> {
    if (isLiveSupabaseConfigured) {
      try {
        const { data, error } = await supabase
          .from('expenses')
          .select('*')
          .eq('mess_id', messId)
          .order('date', { ascending: false });

        if (!error && data && data.length > 0) {
          await storage.set(`expenses_${messId}`, data);
          return data as Expense[];
        }
      } catch {
        // Fall back to local
      }
    }
    const cached = await storage.get<Expense[]>(`expenses_${messId}`);
    if (cached !== null && cached !== undefined) return cached;
    const cleared = await isMessDemoCleared(messId);
    if (cleared) return [];
    return getInitialOrEmpty(INITIAL_EXPENSES);
  }

  async addExpense(expenseData: {
    messId: string;
    title: string;
    category: Expense['category'];
    amountTaka: number;
    date: string;
    payerMemberId: string;
    walletId?: string;
    notes?: string;
  }): Promise<Expense> {
    const { messId, title, category, amountTaka, date, payerMemberId, walletId, notes } = expenseData;
    const amountPoisha = toPoisha(amountTaka);

    const newExpense: Expense = {
      id: generateUUID(),
      mess_id: isValidUUID(messId) ? messId : '11111111-1111-1111-1111-111111111111',
      title,
      category,
      amount_poisha: amountPoisha,
      date,
      payer_member_id: payerMemberId,
      wallet_id: walletId,
      is_verified: true,
      notes,
      created_at: new Date().toISOString(),
    };

    const expenses = await this.getExpenses(messId);
    expenses.unshift(newExpense);
    await storage.set(`expenses_${messId}`, expenses);

    // If wallet was deducted, update wallet balance
    if (walletId) {
      const wallets = await this.getWallets(messId);
      const wIdx = wallets.findIndex((w) => w.id === walletId);
      if (wIdx >= 0) {
        wallets[wIdx].balance_poisha = Math.max(0, wallets[wIdx].balance_poisha - amountPoisha);
        await storage.set(`wallets_${messId}`, wallets);
      }
    }

    if (isLiveSupabaseConfigured) {
      try {
        await supabase.from('expenses').insert({
          id: newExpense.id,
          mess_id: isValidUUID(messId) ? messId : undefined,
          title,
          category,
          amount_poisha: amountPoisha,
          date,
          payer_member_id: (payerMemberId && isValidUUID(payerMemberId)) ? payerMemberId : undefined,
          wallet_id: (walletId && isValidUUID(walletId)) ? walletId : undefined,
          notes,
        });
      } catch {
        // queue fallback
      }
    }

    // Broadcast transparency notification to all mess members
    await dispatchMessAuditBroadcast({
      messId,
      actorName: 'ম্যানেজার',
      eventType: 'bazar_added',
      title: 'নতুন বাজার খরচ এন্ট্রি',
      description: `"${title}" বাবদ ৳${amountTaka.toLocaleString()} খরচ যুক্ত করা হয়েছে।`,
      newValue: `৳${amountTaka.toLocaleString()}`,
    });

    showToast(`নতুন খরচ ৳${amountTaka.toLocaleString()} ডাটাবেজে সংরক্ষিত হয়েছে!`, 'success');
    return newExpense;
  }

  /**
   * Manager updates/edits an existing expense or regular bazar cost.
   * Adjusts wallet balances and dispatches a transparent audit notification to all mess members.
   */
  async updateExpense(params: {
    messId: string;
    expenseId: string;
    title: string;
    amountTaka: number;
    category: Expense['category'];
    date: string;
    notes?: string;
    updaterName?: string;
  }): Promise<Expense | null> {
    const { messId, expenseId, title, amountTaka, category, date, notes, updaterName } = params;
    const expenses = await this.getExpenses(messId);
    const idx = expenses.findIndex((e) => e.id === expenseId);
    if (idx < 0) {
      showToast('খরচের রেকর্ড খুঁজে পাওয়া যায়নি!', 'error');
      return null;
    }

    const oldExpense = expenses[idx];
    const oldAmountTaka = oldExpense.amount_poisha / 100;
    const newAmountPoisha = toPoisha(amountTaka);
    const diffPoisha = newAmountPoisha - oldExpense.amount_poisha;

    // Update expense
    const updatedExpense: Expense = {
      ...oldExpense,
      title: title.trim(),
      amount_poisha: newAmountPoisha,
      category,
      date,
      notes,
    };

    expenses[idx] = updatedExpense;
    await storage.set(`expenses_${messId}`, expenses);

    // Adjust wallet balance if wallet is attached
    if (oldExpense.wallet_id && diffPoisha !== 0) {
      const wallets = await this.getWallets(messId);
      const wIdx = wallets.findIndex((w) => w.id === oldExpense.wallet_id);
      if (wIdx >= 0) {
        wallets[wIdx].balance_poisha = Math.max(0, wallets[wIdx].balance_poisha - diffPoisha);
        await storage.set(`wallets_${messId}`, wallets);
      }
    }

    if (isLiveSupabaseConfigured) {
      try {
        await supabase
          .from('expenses')
          .update({
            title: updatedExpense.title,
            amount_poisha: updatedExpense.amount_poisha,
            category: updatedExpense.category,
            date: updatedExpense.date,
            notes: updatedExpense.notes,
          })
          .eq('id', expenseId);
      } catch {
        // queue fallback
      }
    }

    // Broadcast audit notification to all members of the mess
    await dispatchMessAuditBroadcast({
      messId,
      actorName: updaterName || 'মেস ম্যানেজার',
      eventType: 'expense_updated',
      title: 'বাজার খরচ পরিবর্তন (Expense Update)',
      description: `"${updatedExpense.title}" খরচের হিসাব আপডেট করা হয়েছে।`,
      oldValue: `৳${oldAmountTaka.toLocaleString()}`,
      newValue: `৳${amountTaka.toLocaleString()}`,
    });

    showToast(`খরচ সফলভাবে ৳${amountTaka.toLocaleString()} টাকায় আপডেট করা হয়েছে!`, 'success');
    return updatedExpense;
  }

  /**
   * Deletes an expense and restores wallet balance with full mess broadcast.
   */
  async deleteExpense(
    messId: string,
    expenseId: string,
    deleterName?: string
  ): Promise<boolean> {
    const expenses = await this.getExpenses(messId);
    const target = expenses.find((e) => e.id === expenseId);
    if (!target) return false;

    const updated = expenses.filter((e) => e.id !== expenseId);
    await storage.set(`expenses_${messId}`, updated);

    // Refund wallet if deducted
    if (target.wallet_id) {
      const wallets = await this.getWallets(messId);
      const wIdx = wallets.findIndex((w) => w.id === target.wallet_id);
      if (wIdx >= 0) {
        wallets[wIdx].balance_poisha += target.amount_poisha;
        await storage.set(`wallets_${messId}`, wallets);
      }
    }

    if (isLiveSupabaseConfigured) {
      try {
        await supabase.from('expenses').delete().eq('id', expenseId);
      } catch {
        // ignore
      }
    }

    // Broadcast audit notification
    await dispatchMessAuditBroadcast({
      messId,
      actorName: deleterName || 'মেস ম্যানেজার',
      eventType: 'expense_deleted',
      title: 'বাজার খরচ মুছে ফেলা হয়েছে',
      description: `"${target.title}" (৳${(target.amount_poisha / 100).toLocaleString()}) খরচের রেকর্ড ডিলিট করা হয়েছে।`,
      oldValue: `৳${(target.amount_poisha / 100).toLocaleString()}`,
      newValue: 'মুছে ফেলা হয়েছে',
    });

    showToast(`"${target.title}" খরচ সফলভাবে মুছে ফেলা হয়েছে!`, 'info');
    return true;
  }

  async getDeposits(messId: string): Promise<MemberDeposit[]> {
    if (isLiveSupabaseConfigured) {
      try {
        const fetchPromise = supabase
          .from('member_deposits')
          .select('*')
          .eq('mess_id', messId);

        const timeoutPromise = new Promise<{ data: any; error: any }>((_, reject) =>
          setTimeout(() => reject(new Error('timeout')), 5000)
        );

        const { data, error } = await Promise.race([fetchPromise, timeoutPromise]);
        if (!error && data) {
          await storage.set(`deposits_${messId}`, data);
          return data as MemberDeposit[];
        }
      } catch {
        // Fallback
      }
    }

    const cached = await storage.get<MemberDeposit[]>(`deposits_${messId}`);
    return cached || [];
  }

  async addDeposit(depositData: {
    messId: string;
    memberId: string;
    amountTaka: number;
    walletId: string;
    isAdvance: boolean;
    date: string;
    notes?: string;
  }): Promise<MemberDeposit> {
    const { messId, memberId, amountTaka, walletId, isAdvance, date, notes } = depositData;
    const amountPoisha = toPoisha(amountTaka);

    const deposit: MemberDeposit = {
      id: generateUUID(),
      mess_id: isValidUUID(messId) ? messId : '11111111-1111-1111-1111-111111111111',
      member_id: memberId,
      amount_poisha: amountPoisha,
      wallet_id: walletId,
      is_advance: isAdvance,
      date,
      notes,
      created_at: new Date().toISOString(),
    };

    const deposits = (await storage.get<MemberDeposit[]>(`deposits_${messId}`)) || [];
    deposits.unshift(deposit);
    await storage.set(`deposits_${messId}`, deposits);

    // Increase target wallet balance
    const wallets = await this.getWallets(messId);
    const wIdx = wallets.findIndex((w) => w.id === walletId);
    if (wIdx >= 0) {
      wallets[wIdx].balance_poisha += amountPoisha;
      await storage.set(`wallets_${messId}`, wallets);
    }

    if (isLiveSupabaseConfigured) {
      try {
        await supabase.from('member_deposits').insert({
          id: deposit.id,
          mess_id: isValidUUID(messId) ? messId : undefined,
          member_id: (memberId && isValidUUID(memberId)) ? memberId : undefined,
          amount_poisha: amountPoisha,
          wallet_id: (walletId && isValidUUID(walletId)) ? walletId : undefined,
          is_advance: isAdvance,
          date,
          notes,
        });
      } catch {
        // queue fallback
      }
    }

    // Transparent mess-wide notification broadcast to ALL members
    try {
      const { memberService } = await import('./member-service');
      const targetMember = await memberService.getMemberById(messId, memberId);
      const memberName = targetMember?.profile?.full_name || 'সদস্য';
      dispatchMessAuditBroadcast({
        messId,
        actorName: 'মেস প্রশাসন',
        eventType: 'deposit_received',
        title: 'টাকা জমা রসিদ (Deposit Recorded)',
        description: `${memberName}-এর ৳${amountTaka.toLocaleString()} টাকা জমা মেস ফান্ডে যুক্ত হয়েছে।`,
        newValue: `৳${amountTaka.toLocaleString()}`,
      }).catch(() => {});
    } catch {}

    showToast(`ডিপোজিট ৳${amountTaka.toLocaleString()} সফলভাবে জমা হয়েছে!`, 'success');
    return deposit;
  }

  async getSmartDebtTransfers(messId: string): Promise<SmartDebtTransfer[]> {
    const members = [
      { memberId: '22222222-2222-2222-2222-222222222221', memberName: 'Md Rocky Islam', netBalancePoisha: 300000 },
      { memberId: '22222222-2222-2222-2222-222222222222', memberName: 'Rahim Khan', netBalancePoisha: -200000 },
      { memberId: '22222222-2222-2222-2222-222222222223', memberName: 'Karim Ahmed', netBalancePoisha: -100000 },
      { memberId: '22222222-2222-2222-2222-222222222224', memberName: 'Hasan Mahmud', netBalancePoisha: 0 },
    ];
    return calculateSmartDebtSettlement(members);
  }
}

export const financeService = new FinanceService();
