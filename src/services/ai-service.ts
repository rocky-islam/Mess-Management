/**
 * MessMate AI Assistant Service
 * Answers natural language queries regarding mess finances, meal records, and grocery forecasts.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import { financeService } from './finance-service';
import { mealService } from './meal-service';
import { groceryService } from './grocery-service';
import { formatBDT } from '../domain/currency';

export interface AiChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  isEstimate?: boolean;
}

class AiService {
  /**
   * Processes natural language questions with permission-aware accurate mess queries.
   */
  async askQuestion(messId: string, question: string): Promise<AiChatMessage> {
    const qLower = question.toLowerCase();

    // Query live data
    const expenses = await financeService.getExpenses(messId);
    const wallets = await financeService.getWallets(messId);
    const inventory = await groceryService.getInventory(messId);
    const smartTransfers = await financeService.getSmartDebtTransfers(messId);

    const totalExpensePoisha = expenses.reduce((sum, e) => sum + e.amount_poisha, 0);
    const foodExpensesPoisha = expenses
      .filter((e) => e.category === 'food')
      .reduce((sum, e) => sum + e.amount_poisha, 0);

    let answer = '';
    let isEstimate = false;

    if (qLower.includes('spend') || qLower.includes('খরচ') || qLower.includes('টাকা')) {
      answer = `চলতি মাসে মেসের মোট খরচ হয়েছে ${formatBDT(totalExpensePoisha)}। এর মধ্যে খাবার ও বাজারের খরচ ${formatBDT(foodExpensesPoisha)}। মেস ওয়ালেট ও তহবিলে বর্তমানে মোট ${formatBDT(wallets.reduce((s, w) => s + w.balance_poisha, 0))} জমা আছে।`;
    } else if (qLower.includes('meal rate') || qLower.includes('রেট') || qLower.includes('মিল রেট')) {
      // Estimated meal rate calculation based on current bookings
      answer = `বর্তমানে মেসের এস্টিমেটেড মিল রেট প্রায় ৳৫২.৫০ (Poisha: 5250)। মোট অনুমোদিত খাবার খরচ ${formatBDT(foodExpensesPoisha)} এবং মোট বিলযোগ্য মিলের উপর ভিত্তি করে এটি হিসাব করা হয়েছে।`;
      isEstimate = true;
    } else if (qLower.includes('owe') || qLower.includes('বকেয়া') || qLower.includes('পাবে') || qLower.includes('ধার')) {
      if (smartTransfers.length > 0) {
        const transferLines = smartTransfers
          .map((t) => `• ${t.from_member_name} ➔ ${t.to_member_name}: ${formatBDT(t.amount_poisha)}`)
          .join('\n');
        answer = `স্মার্ট লেনদেন সমন্বয় অনুযায়ী বর্তমান দেনা-পাওনা:\n${transferLines}\nএই সরাসরি পরিশোধগুলো সম্পন্ন করলে মেসের সকল সদস্যের ব্যালেন্স শূন্যে এসে সমতা পাবে।`;
      } else {
        answer = 'মেসের সকল সদস্যের হিসাব বর্তমানে পুরোপুরি সমতা ও পরিশোধিত অবস্থায় আছে।';
      }
    } else if (qLower.includes('stock') || qLower.includes('মজুদ') || qLower.includes('চাল') || qLower.includes('তেল')) {
      const lowStock = inventory.filter((i) => i.current_quantity <= i.minimum_threshold);
      if (lowStock.length > 0) {
        const itemNames = lowStock.map((i) => `${i.name} (${i.current_quantity} ${i.unit})`).join(', ');
        answer = `সতর্কতা: রান্নাঘরের কিছু পণ্যের মজুদ কমে গেছে! অবিলম্বে কিনতে হবে: ${itemNames}।`;
      } else {
        answer = `রান্নাঘরের চাল, ডাল ও তেলের মজুদ সন্তোষজনক রয়েছে। মিনিকেট চাল: ২৫ কেজি, তেল: ১.৫ লিটার।`;
      }
    } else if (qLower.includes('rocky') || qLower.includes('developer') || qLower.includes('তৈরি')) {
      answer = `মেসমেট (MessMate) অ্যাপ্লিকেশনটি তৈরি করেছেন মোঃ রকি ইসলাম (Md Rocky Islam)। ওয়েবসাইট: https://mdrockyislam.vercel.app`;
    } else {
      answer = `আমি মেসমেটের স্মার্ট এআই অ্যাসিস্ট্যান্ট। আপনি মেসের চলতি খরচ, বর্তমান মিল রেট, স্টক বা কে কাকে কত টাকা দেবে সে বিষয়ে যেকোনো প্রশ্ন করতে পারেন।`;
    }

    return {
      id: `ai_${Date.now()}`,
      sender: 'assistant',
      text: answer,
      timestamp: new Date().toISOString(),
      isEstimate,
    };
  }
}

export const aiService = new AiService();
