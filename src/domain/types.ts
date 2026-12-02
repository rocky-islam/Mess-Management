/**
 * MessMate Domain Types
 * Shared models for Mobile Application & future Next.js Web Dashboard
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

export type UserRole = 'owner' | 'manager' | 'accountant' | 'member';

export type MembershipStatus = 'active' | 'suspended' | 'left' | 'pending';

export type MealPeriod = 'breakfast' | 'lunch' | 'dinner' | 'special' | 'custom';

export type MealBookingStatus = 'on' | 'off';

export type MealRecordStatus = 'booked' | 'finalized' | 'consumed';

export type WalletType = 'cash' | 'bazar' | 'emergency' | 'utility' | 'general' | 'custom';

export type TransactionType =
  | 'deposit'
  | 'advance'
  | 'expense'
  | 'transfer'
  | 'refund'
  | 'adjustment'
  | 'settlement_payout';

export type ExpenseCategory =
  | 'food'
  | 'rent'
  | 'electricity'
  | 'gas'
  | 'water'
  | 'internet'
  | 'cleaning'
  | 'maintenance'
  | 'transportation'
  | 'household_supplies'
  | 'emergency'
  | 'other';

export type SettlementStatus =
  | 'draft'
  | 'review'
  | 'disputed'
  | 'approved'
  | 'finalized'
  | 'locked';

export type RentProrationPolicy = 'daily' | 'full_month' | 'per_person' | 'room_based';

export type SharedExpensePolicy = 'equal' | 'presence_based' | 'custom_percentage';

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  phone_number?: string;
  blood_group?: string;
  emergency_contact?: string;
  avatar_url?: string;
  preferred_language: 'bn' | 'en';
  timezone: string;
  created_at: string;
  updated_at: string;
}

export interface Mess {
  id: string;
  name: string;
  slug: string;
  address?: string;
  logo_url?: string;
  timezone: string;
  currency: string;
  owner_id: string;
  created_at: string;
  updated_at: string;
  is_active: boolean;
}

export interface MessSettings {
  mess_id: string;
  breakfast_unit: number; // default 0.5
  lunch_unit: number; // default 1.0
  dinner_unit: number; // default 1.0
  breakfast_deadline_time: string; // e.g. "22:00" prev night
  lunch_deadline_time: string; // e.g. "09:00" morning
  dinner_deadline_time: string; // e.g. "16:00" afternoon
  rent_proration_policy: RentProrationPolicy;
  shared_expense_policy: SharedExpensePolicy;
  auto_lock_meals: boolean;
  notify_on_manager_override: boolean;
  guest_meal_rate_multiplier: number; // e.g. 1.0 or 1.2
  updated_at?: string;
}

export interface MessMember {
  id: string;
  mess_id: string;
  user_id: string;
  role: UserRole;
  status: MembershipStatus;
  joined_at: string;
  left_at?: string;
  room_number?: string;
  bed_number?: string;
  monthly_rent_poisha: number;
  profile?: UserProfile;
}

export interface MealTypeConfig {
  id: string;
  mess_id: string;
  name: string;
  period: MealPeriod;
  default_unit: number;
  deadline_time: string;
  is_active: boolean;
}

export interface MealBooking {
  id: string;
  mess_id: string;
  member_id: string;
  date: string; // YYYY-MM-DD
  breakfast: boolean;
  lunch: boolean;
  dinner: boolean;
  breakfast_units: number;
  lunch_units: number;
  dinner_units: number;
  total_units: number;
  is_locked: boolean;
  updated_by: string;
  updated_at: string;
}

export interface MealOverrideAudit {
  id: string;
  mess_id: string;
  member_id: string;
  date: string;
  meal_period: MealPeriod;
  old_status: MealBookingStatus;
  new_status: MealBookingStatus;
  changed_by: string; // Manager/Owner user ID
  reason: string;
  server_timestamp: string;
}

export interface GuestMeal {
  id: string;
  mess_id: string;
  member_id: string;
  date: string;
  meal_period: MealPeriod;
  guest_count: number;
  units_per_guest: number;
  total_units: number;
  assigned_to_member: boolean; // if false, shared among all
  guest_name?: string;
  notes?: string;
}

export interface Expense {
  id: string;
  mess_id: string;
  date: string;
  category: ExpenseCategory;
  title: string;
  amount_poisha: number; // Integer poisha (1 BDT = 100 poisha)
  payer_member_id: string;
  wallet_id?: string;
  receipt_url?: string;
  is_verified: boolean;
  notes?: string;
  created_at: string;
}

export interface BazarItem {
  name: string;
  quantity: number;
  unit: string; // kg, liter, piece, etc.
  unit_price_poisha: number;
  total_price_poisha: number;
}

export interface BazarRecord extends Expense {
  store_name?: string;
  items: BazarItem[];
}

export interface Wallet {
  id: string;
  mess_id: string;
  name: string;
  wallet_type: WalletType;
  balance_poisha: number;
  is_active: boolean;
}

export interface MemberDeposit {
  id: string;
  mess_id: string;
  member_id: string;
  date: string;
  amount_poisha: number;
  is_advance: boolean;
  wallet_id: string;
  notes?: string;
  created_at: string;
}

export interface MonthlySettlement {
  id: string;
  mess_id: string;
  month_year: string; // YYYY-MM
  status: SettlementStatus;
  total_food_expense_poisha: number;
  total_meal_units: number;
  calculated_meal_rate_poisha: number;
  total_common_expense_poisha: number;
  total_rent_poisha: number;
  finalized_by?: string;
  finalized_at?: string;
  notes?: string;
}

export interface SettlementMemberSummary {
  member_id: string;
  member_name: string;
  meal_units: number;
  food_cost_poisha: number;
  shared_utility_poisha: number;
  rent_poisha: number;
  custom_adjustments_poisha: number;
  total_debit_poisha: number; // total charges owed by member
  deposits_paid_poisha: number;
  expenses_paid_on_behalf_poisha: number;
  total_credit_poisha: number; // total money member provided
  previous_carried_balance_poisha: number;
  net_balance_poisha: number; // positive = owed to member, negative = member owes mess
}

export interface SmartDebtTransfer {
  from_member_id: string;
  from_member_name: string;
  to_member_id: string;
  to_member_name: string;
  amount_poisha: number;
}

export interface InventoryItem {
  id: string;
  mess_id: string;
  name: string;
  category: string;
  current_quantity: number;
  unit: string;
  minimum_threshold: number;
  last_purchase_price_poisha?: number;
  expiry_date?: string;
  updated_at: string;
}

export interface NotificationItem {
  id: string;
  mess_id: string;
  recipient_id: string;
  event_type: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  is_read: boolean;
  created_at: string;
}

export interface AuditLogEntry {
  id: string;
  mess_id: string;
  actor_id: string;
  action: string;
  entity_type: string;
  entity_id: string;
  old_data?: Record<string, unknown>;
  new_data?: Record<string, unknown>;
  reason?: string;
  created_at: string;
}

export interface BazarRosterItem {
  id: string;
  mess_id: string;
  member_id: string;
  member_name: string;
  date: string; // YYYY-MM-DD
  day_name_bn: string; // যেমন: "শুক্রবার"
  status: 'pending' | 'completed' | 'swapped';
  swapped_with_member_id?: string;
  swapped_with_name?: string;
  estimated_budget_poisha?: number;
  actual_spent_poisha?: number;
  notes?: string;
}

export interface DailyMealMenu {
  id: string;
  mess_id: string;
  date: string;
  breakfast_menu: string;
  lunch_menu: string;
  dinner_menu: string;
  special_notes?: string;
  cook_name: string;
}

export interface CookPortionGuide {
  meal_period: MealPeriod;
  headcount: number;
  rice_kg: number;
  meat_or_fish_kg: number;
  dal_grams: number;
  vegetable_kg: number;
  special_instruction: string;
}

export interface UtilityBillSplitItem {
  id: string;
  mess_id: string;
  month_year: string;
  member_id: string;
  member_name: string;
  room_bed: string;
  rent_poisha: number;
  wifi_poisha: number;
  electricity_poisha: number;
  gas_poisha: number;
  maid_poisha: number;
  other_poisha: number;
  total_due_poisha: number;
  is_paid: boolean;
  paid_at?: string;
}

export interface MessRule {
  id: string;
  mess_id: string;
  category: 'meal' | 'conduct' | 'visitors' | 'cleanliness' | 'bills';
  title: string;
  description: string;
  is_mandatory: boolean;
}

export interface MonthlyBudgetConfig {
  mess_id: string;
  month_year: string;
  target_food_budget_poisha: number;
  target_utility_budget_poisha: number;
  spent_food_poisha: number;
  spent_utility_poisha: number;
  warning_threshold_percent: number;
}

export interface DetailedMealLogEntry {
  id: string;
  date: string; // YYYY-MM-DD
  dateFormattedBn: string; // e.g. ২১ নভেম্বর ২০২৬ (শনিবার)
  memberId: string;
  memberName: string;
  role?: string;
  breakfast: boolean;
  lunch: boolean;
  dinner: boolean;
  breakfastUnits: number;
  lunchUnits: number;
  dinnerUnits: number;
  guestMealCount: number;
  guestMealUnits: number;
  totalUnits: number;
  estimatedCostPoisha: number;
  isLocked: boolean;
  notes?: string;
}

export interface MemberMealStat {
  memberId: string;
  memberName: string;
  roomNumber?: string;
  bedNumber?: string;
  breakfastCount: number;
  lunchCount: number;
  dinnerCount: number;
  totalMealUnits: number;
  guestMealCount: number;
  guestMealUnits: number;
  grandTotalUnits: number;
  estimatedCostPoisha: number;
  activeDaysCount: number;
  avgMealsPerDay: number;
}

export interface MealPeriodAnalytics {
  timeframe: 'daily' | 'weekly' | 'monthly' | 'yearly';
  startDate: string;
  endDate: string;
  label: string;
  totalMealsAllMembers: number;
  totalGuestMeals: number;
  currentMealRatePoisha: number;
  totalFoodCostPoisha: number;
  topConsumerName: string;
  topConsumerMeals: number;
  memberStats: MemberMealStat[];
  trendPoints: { label: string; mealsCount: number }[];
}

export interface MemberFullProfileData {
  member: MessMember;
  contact: {
    phone: string;
    email: string;
    bloodGroup?: string;
    emergencyContact?: string;
  };
  living: {
    roomNumber: string;
    bedNumber: string;
    monthlyRentPoisha: number;
    joinedDateFormatted: string;
  };
  meals: {
    todayStatus: {
      breakfast: boolean;
      lunch: boolean;
      dinner: boolean;
      totalUnits: number;
    };
    weeklyMeals: number;
    monthlyMeals: number;
    monthlyBreakfastCount: number;
    monthlyLunchCount: number;
    monthlyDinnerCount: number;
    monthlyGuestMealsCount: number;
    monthlyFoodCostPoisha: number;
    yearlyMeals: number;
    dailyLogs?: DetailedMealLogEntry[];
  };
  finance: {
    securityDepositPoisha: number;
    totalDepositsPoisha: number;
    totalChargesPoisha: number;
    netBalancePoisha: number;
    isSurplus: boolean;
  };
  duties: {
    nextBazarDate?: string;
    nextBazarDayBn?: string;
    completedBazarCount: number;
  };
}

