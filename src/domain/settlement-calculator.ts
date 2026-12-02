/**
 * MessMate Monthly Settlement & Reconciliation Engine
 * Server-authoritative calculations balancing total debits and credits across all mess members.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import { SettlementMemberSummary, SharedExpensePolicy } from './types';
import { calculateMealRate, calculateMemberFoodCost } from './meal-calculator';

export interface SettlementInputMember {
  memberId: string;
  memberName: string;
  mealUnits: number;
  monthlyRentPoisha: number;
  activePresenceDays: number;
  depositsPaidPoisha: number;
  outOfPocketExpensesPoisha: number;
  previousCarriedBalancePoisha: number; // positive = credit carried, negative = due carried
  customAdjustmentsPoisha?: number;
}

export interface MonthlySettlementCalculation {
  monthYear: string;
  totalFoodExpensePoisha: number;
  totalCommonExpensePoisha: number;
  totalRentPoisha: number;
  totalMealUnits: number;
  calculatedMealRatePoisha: number;
  memberSummaries: SettlementMemberSummary[];
  totalLedgerDebitPoisha: number;
  totalLedgerCreditPoisha: number;
  isBalanced: boolean;
  discrepancyPoisha: number;
}

/**
 * Computes full monthly settlement ledger and individual member balance statements.
 */
export function computeMonthlySettlement(params: {
  monthYear: string;
  totalFoodExpensePoisha: number;
  totalCommonExpensePoisha: number;
  totalDaysInMonth: number;
  sharedExpensePolicy: SharedExpensePolicy;
  members: SettlementInputMember[];
}): MonthlySettlementCalculation {
  const {
    monthYear,
    totalFoodExpensePoisha,
    totalCommonExpensePoisha,
    totalDaysInMonth,
    sharedExpensePolicy,
    members,
  } = params;

  // 1. Calculate overall meal units and meal rate
  const totalMealUnits = members.reduce((sum, m) => sum + m.mealUnits, 0);
  const { mealRatePoisha } = calculateMealRate(totalFoodExpensePoisha, totalMealUnits);

  // 2. Calculate shared common expense shares
  const totalPresenceDays = members.reduce((sum, m) => sum + m.activePresenceDays, 0);

  const memberSummaries: SettlementMemberSummary[] = [];
  let totalLedgerDebitPoisha = 0;
  let totalLedgerCreditPoisha = 0;
  let totalRentPoisha = 0;

  for (const m of members) {
    // Food cost
    const foodCostPoisha = calculateMemberFoodCost(m.mealUnits, mealRatePoisha);

    // Common utility share
    let sharedUtilityPoisha = 0;
    if (sharedExpensePolicy === 'presence_based' && totalPresenceDays > 0) {
      sharedUtilityPoisha = Math.round(
        (totalCommonExpensePoisha * m.activePresenceDays) / totalPresenceDays
      );
    } else if (members.length > 0) {
      sharedUtilityPoisha = Math.round(totalCommonExpensePoisha / members.length);
    }

    // Rent
    const rentPoisha = m.monthlyRentPoisha;
    totalRentPoisha += rentPoisha;

    const customAdj = m.customAdjustmentsPoisha ?? 0;

    // Total Charges (Debit) owed by this member for the month
    const totalDebitPoisha = foodCostPoisha + sharedUtilityPoisha + rentPoisha + customAdj;

    // Total Money Provided (Credit) by this member
    const totalCreditPoisha =
      m.depositsPaidPoisha + m.outOfPocketExpensesPoisha + m.previousCarriedBalancePoisha;

    // Net Balance = Credit - Debit
    const netBalancePoisha = totalCreditPoisha - totalDebitPoisha;

    totalLedgerDebitPoisha += totalDebitPoisha;
    totalLedgerCreditPoisha += totalCreditPoisha;

    memberSummaries.push({
      member_id: m.memberId,
      member_name: m.memberName,
      meal_units: m.mealUnits,
      food_cost_poisha: foodCostPoisha,
      shared_utility_poisha: sharedUtilityPoisha,
      rent_poisha: rentPoisha,
      custom_adjustments_poisha: customAdj,
      total_debit_poisha: totalDebitPoisha,
      deposits_paid_poisha: m.depositsPaidPoisha,
      expenses_paid_on_behalf_poisha: m.outOfPocketExpensesPoisha,
      total_credit_poisha: totalCreditPoisha,
      previous_carried_balance_poisha: m.previousCarriedBalancePoisha,
      net_balance_poisha: netBalancePoisha,
    });
  }

  // Multi-member ledger balance check: Net balances sum to zero
  const netSum = memberSummaries.reduce((sum, s) => sum + s.net_balance_poisha, 0);
  const discrepancyPoisha = Math.abs(netSum);
  const isBalanced = discrepancyPoisha <= members.length; // Within 1 poisha per member rounding margin

  return {
    monthYear,
    totalFoodExpensePoisha,
    totalCommonExpensePoisha,
    totalRentPoisha,
    totalMealUnits,
    calculatedMealRatePoisha: mealRatePoisha,
    memberSummaries,
    totalLedgerDebitPoisha,
    totalLedgerCreditPoisha,
    isBalanced,
    discrepancyPoisha,
  };
}
