/**
 * MessMate Internationalization (i18n) Store
 * Complete Bangla (বাংলা) and English localization dictionaries.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import { create } from 'zustand';
import { storage } from '../offline/storage';

export type Language = 'bn' | 'en';

export const translations = {
  en: {
    appName: 'MessMate',
    tagline: 'Smart Bachelor Mess & Shared Living Management',
    developerBy: 'Developed by Md Rocky Islam',
    developerWebsite: 'https://mdrockyislam.vercel.app',
    nav: {
      dashboard: 'Dashboard',
      meals: 'Meals',
      grocery: 'Grocery',
      finance: 'Finance',
      community: 'Community',
      more: 'More',
    },
    dashboard: {
      welcome: 'Welcome Back',
      todayMeals: "Today's Meals",
      mealRate: 'Meal Rate',
      myBalance: 'My Balance',
      totalMeals: 'Total Meals',
      quickActions: 'Quick Actions',
      activeMembers: 'Active Members',
      bookingDeadline: 'Booking Deadline',
      recentActivity: 'Recent Mess Activity',
      statusOn: 'ON',
      statusOff: 'OFF',
      bookMeal: 'Book Meal',
      addBazar: 'Add Bazar',
      addExpense: 'Add Expense',
      settlementDraft: 'Settlement Draft',
    },
    meals: {
      title: 'Meal Management',
      breakfast: 'Breakfast',
      lunch: 'Lunch',
      dinner: 'Dinner',
      lockStatus: 'Locked Status',
      overrideMeal: 'Manager Override',
      dailyMatrix: 'Daily Member Meal Sheet',
      units: 'Units',
      cost: 'Food Cost',
      reason: 'Reason for override',
      deadlinePassed: 'Booking deadline has passed. Contact manager for emergency changes.',
    },
    grocery: {
      title: 'Bazar & Inventory',
      bazarList: 'Recent Purchases',
      inventory: 'Kitchen Stock',
      smartPrediction: 'Smart Prediction',
      lowStockAlert: 'Low Stock Alert',
      requiredQty: 'Required',
      inStock: 'In Stock',
      suggestedPurchase: 'Suggested to Buy',
      estimatedCost: 'Est. Cost',
    },
    finance: {
      title: 'Financial Management',
      expenses: 'Expenses',
      wallets: 'Wallets',
      deposits: 'Member Deposits',
      smartDebt: 'Smart Debt Settlement',
      monthlySettlement: 'Monthly Settlement',
      netBalance: 'Net Balance',
      oweMoney: 'Owes Mess',
      isOwed: 'Receives Back',
      settled: 'All Settled',
    },
    community: {
      title: 'Mess Community',
      groupChat: 'Group Chat',
      noticeBoard: 'Notice Board',
      polls: 'Member Polls',
      complaints: 'Complaints',
      chores: 'Kitchen & Chore Duties',
      send: 'Send',
      typeMessage: 'Type a message...',
    },
    settings: {
      title: 'Settings & More',
      profile: 'User Profile',
      language: 'Language (ভাষা)',
      theme: 'Theme Mode',
      qrInvite: 'QR Mess Invite',
      reports: 'Reports & Export',
      aiAssistant: 'AI Mess Assistant',
      receiptScanner: 'Receipt OCR',
      about: 'About MessMate',
      developerAttribution: 'Developer Attribution',
      logout: 'Log Out',
    },
  },
  bn: {
    appName: 'মেসমেট (MessMate)',
    tagline: 'স্মার্ট ব্যাচেলর মেস ও রুমমেট ম্যানেজমেন্ট',
    developerBy: 'ডেভেলপ করেছেন: মোঃ রকি ইসলাম',
    developerWebsite: 'https://mdrockyislam.vercel.app',
    nav: {
      dashboard: 'হোম',
      meals: 'মিল',
      grocery: 'বাজার',
      finance: 'হিসাব',
      community: 'কমিউনিটি',
      more: 'অন্যান্য',
    },
    dashboard: {
      welcome: 'স্বাগতম',
      todayMeals: 'আজকের মিল',
      mealRate: 'বর্তমান মিল রেট',
      myBalance: 'আমার ব্যালেন্স',
      totalMeals: 'মোট মিল সংখ্যা',
      quickActions: 'কুইক অ্যাকশন',
      activeMembers: 'সক্রিয় মেম্বার',
      bookingDeadline: 'মিল বুকিংয়ের সময়সীমা',
      recentActivity: 'মেসের সাম্প্রতিক কার্যক্রম',
      statusOn: 'অন (ON)',
      statusOff: 'অফ (OFF)',
      bookMeal: 'মিল বুক করুন',
      addBazar: 'বাজার যোগ করুন',
      addExpense: 'খরচ যোগ করুন',
      settlementDraft: 'মাসিক হিসাব বিবরণী',
    },
    meals: {
      title: 'দৈনিক মিল ব্যবস্থাপনা',
      breakfast: 'সকালের নাস্তা',
      lunch: 'দুপুরের খাবার',
      dinner: 'রাতের খাবার',
      lockStatus: 'লক অবস্থা',
      overrideMeal: 'ম্যানেজার ওভাররাইড',
      dailyMatrix: 'মেম্বারদের মিল তালিকা',
      units: 'ইউনিট',
      cost: 'খাবার খরচ',
      reason: 'পরিবর্তনের কারণ',
      deadlinePassed: 'মিল পরিবর্তনের সময় পার হয়ে গেছে। জরুরি প্রয়োজনে ম্যানেজারের সাথে যোগাযোগ করুন।',
    },
    grocery: {
      title: 'বাজার ও রান্নাঘর ইনভেন্টরি',
      bazarList: 'বাজারের খরচসমূহ',
      inventory: 'রান্নাঘরের মজুদ',
      smartPrediction: 'স্মার্ট বাজার প্রেডিকশন',
      lowStockAlert: 'মজুদ কমে গেছে!',
      requiredQty: 'প্রয়োজনীয় পরিমাণ',
      inStock: 'বর্তমান মজুদ',
      suggestedPurchase: 'কেনার পরামর্শ',
      estimatedCost: 'আনুমানিক মূল্য',
    },
    finance: {
      title: 'আর্থিক হিসাব ও ওয়ালেট',
      expenses: 'খরচসমূহ',
      wallets: 'ওয়ালেট তহবিল',
      deposits: 'জমা/অ্যাডভান্স',
      smartDebt: 'স্মার্ট লেনদেন সমন্বয়',
      monthlySettlement: 'মাসিক ফাইনাল হিসাব',
      netBalance: 'নেট ব্যালেন্স',
      oweMoney: 'মেস পাবে (বকেয়া)',
      isOwed: 'মেম্বার ফেরত পাবে',
      settled: 'সব হিসাব পরিশোধিত',
    },
    community: {
      title: 'মেস কমিউনিটি',
      groupChat: 'গ্রুপ চ্যাট',
      noticeBoard: 'নোটিশ বোর্ড',
      polls: 'ভোট / পোল',
      complaints: 'অভিযোগ ও মতামত',
      chores: 'রান্না ও দায়িত্ব বণ্টন',
      send: 'পাঠান',
      typeMessage: 'মেসেজ লিখুন...',
    },
    settings: {
      title: 'সেটিংস ও অন্যান্য',
      profile: 'প্রোফাইল',
      language: 'ভাষা (Language)',
      theme: 'থিম মোড',
      qrInvite: 'কিউআর কোড আমন্ত্রণ',
      reports: 'রিপোর্ট ও এক্সপোর্ট',
      aiAssistant: 'এআই মেস অ্যাসিস্ট্যান্ট',
      receiptScanner: 'রিসিপ্ট স্ক্যানার (OCR)',
      about: 'মেসমেট পরিচিতি',
      developerAttribution: 'ডেভেলপার পরিচিতি',
      logout: 'লগআউট',
    },
  },
};

interface I18nState {
  language: Language;
  t: typeof translations.en;
  setLanguage: (lang: Language) => Promise<void>;
  toggleLanguage: () => Promise<void>;
  initializeI18n: () => Promise<void>;
}

export const useI18nStore = create<I18nState>((set, get) => ({
  language: 'bn',
  t: translations.bn,

  setLanguage: async (language) => {
    await storage.set('preferred_language', language);
    set({ language, t: translations[language] });
  },

  toggleLanguage: async () => {
    const next = get().language === 'bn' ? 'en' : 'bn';
    await get().setLanguage(next);
  },

  initializeI18n: async () => {
    const cached = await storage.get<Language>('preferred_language');
    if (cached && (cached === 'bn' || cached === 'en')) {
      set({ language: cached, t: translations[cached] });
    }
  },
}));
