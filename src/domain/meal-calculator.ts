/**
 * MessMate Meal Calculation Engine
 * Handles meal rate calculations, unit weightings, guest meals, and individual food cost breakdowns.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

export interface MealCalculationResult {
  totalFoodExpensePoisha: number;
  totalBillableMealUnits: number;
  mealRatePoisha: number; // in poisha per 1.0 meal unit
  mealRateTaka: number;
  remainderPoisha: number;
}

export interface MemberMealCostBreakdown {
  memberId: string;
  breakfastCount: number;
  lunchCount: number;
  dinnerCount: number;
  breakfastUnits: number;
  lunchUnits: number;
  dinnerUnits: number;
  guestMealUnits: number;
  totalMealUnits: number;
  foodCostPoisha: number;
}

/**
 * Calculates the exact mess meal rate in integer Poisha based on total approved food expenses and total billable meal units.
 */
export function calculateMealRate(
  totalFoodExpensePoisha: number,
  totalBillableMealUnits: number
): MealCalculationResult {
  if (totalBillableMealUnits <= 0 || totalFoodExpensePoisha <= 0) {
    return {
      totalFoodExpensePoisha: Math.max(0, totalFoodExpensePoisha),
      totalBillableMealUnits: Math.max(0, totalBillableMealUnits),
      mealRatePoisha: 0,
      mealRateTaka: 0,
      remainderPoisha: 0,
    };
  }

  // Exact poisha rate per 1.0 unit (rounded to nearest poisha)
  const mealRatePoisha = Math.round(totalFoodExpensePoisha / totalBillableMealUnits);
  const mealRateTaka = mealRatePoisha / 100;
  const distributedExpense = Math.round(mealRatePoisha * totalBillableMealUnits);
  const remainderPoisha = totalFoodExpensePoisha - distributedExpense;

  return {
    totalFoodExpensePoisha,
    totalBillableMealUnits,
    mealRatePoisha,
    mealRateTaka,
    remainderPoisha,
  };
}

/**
 * Calculates a member's individual food expense from their billable meal units.
 */
export function calculateMemberFoodCost(mealUnits: number, mealRatePoisha: number): number {
  if (mealUnits <= 0 || mealRatePoisha <= 0) return 0;
  return Math.round(mealUnits * mealRatePoisha);
}

/**
 * Aggregates meal units for a given member including regular meals, weighted custom units, and guest meals.
 */
export function aggregateMemberMealRecord(params: {
  breakfastCount: number;
  lunchCount: number;
  dinnerCount: number;
  breakfastUnit?: number; // default 0.5
  lunchUnit?: number; // default 1.0
  dinnerUnit?: number; // default 1.0
  guestUnits?: number;
}): {
  breakfastUnits: number;
  lunchUnits: number;
  dinnerUnits: number;
  totalUnits: number;
} {
  const bUnit = params.breakfastUnit ?? 0.5;
  const lUnit = params.lunchUnit ?? 1.0;
  const dUnit = params.dinnerUnit ?? 1.0;
  const guest = params.guestUnits ?? 0;

  const breakfastUnits = params.breakfastCount * bUnit;
  const lunchUnits = params.lunchCount * lUnit;
  const dinnerUnits = params.dinnerCount * dUnit;
  const totalUnits = Number((breakfastUnits + lunchUnits + dinnerUnits + guest).toFixed(2));

  return {
    breakfastUnits,
    lunchUnits,
    dinnerUnits,
    totalUnits,
  };
}
