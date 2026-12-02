/**
 * MessMate Member Joining and Leaving Proration Engine
 * Accurately calculates prorated rent, utilities, and deposit refunds when members join or leave mid-month.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import { RentProrationPolicy } from './types';

export interface ProrationResult {
  activeDays: number;
  totalDaysInMonth: number;
  proratedRentPoisha: number;
  proratedUtilitiesPoisha: number;
  totalChargesPoisha: number;
  securityDepositPoisha: number;
  outstandingMealsCostPoisha: number;
  netRefundOrDuePoisha: number; // Positive = refund to member, Negative = member owes mess
  explanation: string;
}

/**
 * Calculates financial statement for a member joining mid-month.
 */
export function calculateMidMonthJoining(params: {
  joinDay: number; // 1-31
  totalDaysInMonth: number;
  fullMonthlyRentPoisha: number;
  estimatedCommonUtilitiesPoisha: number;
  securityDepositPaidPoisha: number;
  advanceMealDepositPaidPoisha: number;
  rentPolicy: RentProrationPolicy;
}): ProrationResult {
  const {
    joinDay,
    totalDaysInMonth,
    fullMonthlyRentPoisha,
    estimatedCommonUtilitiesPoisha,
    securityDepositPaidPoisha,
    advanceMealDepositPaidPoisha,
    rentPolicy,
  } = params;

  // Active days including joining date
  const activeDays = Math.max(0, totalDaysInMonth - joinDay + 1);

  let proratedRentPoisha = fullMonthlyRentPoisha;
  if (rentPolicy === 'daily') {
    proratedRentPoisha = Math.round((fullMonthlyRentPoisha / totalDaysInMonth) * activeDays);
  }

  const proratedUtilitiesPoisha = Math.round(
    (estimatedCommonUtilitiesPoisha / totalDaysInMonth) * activeDays
  );

  const totalChargesPoisha = proratedRentPoisha + proratedUtilitiesPoisha;
  const totalPaidPoisha = securityDepositPaidPoisha + advanceMealDepositPaidPoisha;
  const netRefundOrDuePoisha = totalPaidPoisha - totalChargesPoisha;

  return {
    activeDays,
    totalDaysInMonth,
    proratedRentPoisha,
    proratedUtilitiesPoisha,
    totalChargesPoisha,
    securityDepositPoisha: securityDepositPaidPoisha,
    outstandingMealsCostPoisha: 0,
    netRefundOrDuePoisha,
    explanation: `Member joined on day ${joinDay} of ${totalDaysInMonth} (${activeDays} active days). Prorated rent: ${proratedRentPoisha / 100} BDT, Utilities: ${proratedUtilitiesPoisha / 100} BDT.`,
  };
}

/**
 * Calculates final exit statement for a member leaving the mess.
 */
export function calculateMemberExit(params: {
  leaveDay: number; // 1-31
  totalDaysInMonth: number;
  fullMonthlyRentPoisha: number;
  commonUtilitiesSharePoisha: number;
  accumulatedFoodCostPoisha: number;
  refundableSecurityDepositPoisha: number;
  remainingMealDepositPoisha: number;
  rentPolicy: RentProrationPolicy;
}): ProrationResult {
  const {
    leaveDay,
    totalDaysInMonth,
    fullMonthlyRentPoisha,
    commonUtilitiesSharePoisha,
    accumulatedFoodCostPoisha,
    refundableSecurityDepositPoisha,
    remainingMealDepositPoisha,
    rentPolicy,
  } = params;

  const activeDays = Math.min(leaveDay, totalDaysInMonth);

  let proratedRentPoisha = fullMonthlyRentPoisha;
  if (rentPolicy === 'daily') {
    proratedRentPoisha = Math.round((fullMonthlyRentPoisha / totalDaysInMonth) * activeDays);
  }

  const proratedUtilitiesPoisha = Math.round(
    (commonUtilitiesSharePoisha / totalDaysInMonth) * activeDays
  );

  const totalChargesPoisha =
    proratedRentPoisha + proratedUtilitiesPoisha + accumulatedFoodCostPoisha;
  const totalCreditsPoisha = refundableSecurityDepositPoisha + remainingMealDepositPoisha;
  const netRefundOrDuePoisha = totalCreditsPoisha - totalChargesPoisha;

  return {
    activeDays,
    totalDaysInMonth,
    proratedRentPoisha,
    proratedUtilitiesPoisha,
    totalChargesPoisha,
    securityDepositPoisha: refundableSecurityDepositPoisha,
    outstandingMealsCostPoisha: accumulatedFoodCostPoisha,
    netRefundOrDuePoisha,
    explanation: `Member leaving on day ${leaveDay} after ${activeDays} active days. Security deposit credit: ${refundableSecurityDepositPoisha / 100} BDT minus accumulated charges. Final ${netRefundOrDuePoisha >= 0 ? 'Refund' : 'Due'}: ${Math.abs(netRefundOrDuePoisha) / 100} BDT.`,
  };
}
