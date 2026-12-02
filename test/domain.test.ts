/**
 * MessMate Domain Unit Tests
 * Rigorous tests for financial calculations, meal rates, debt reconciliation, and proration.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import { describe, it, expect } from 'vitest';
import { toPoisha, toTaka, formatBDT, assertLedgerBalanced } from '../src/domain/currency';
import { calculateMealRate, calculateMemberFoodCost, aggregateMemberMealRecord } from '../src/domain/meal-calculator';
import { calculateSmartDebtSettlement } from '../src/domain/debt-engine';
import { computeMonthlySettlement } from '../src/domain/settlement-calculator';
import { calculateMidMonthJoining, calculateMemberExit } from '../src/domain/proration-calculator';
import { predictGroceryRequirements } from '../src/domain/grocery-prediction';

describe('1. Currency & Precision Integer Poisha Engine', () => {
  it('accurately converts Taka to integer Poisha and back without float drift', () => {
    expect(toPoisha(100)).toBe(10000);
    expect(toPoisha(1250.75)).toBe(125075);
    expect(toPoisha(0.01)).toBe(1);
    expect(toPoisha(0.004)).toBe(0); // rounds down
    expect(toPoisha(0.005)).toBe(1); // rounds up
    expect(toTaka(125075)).toBe(1250.75);
  });

  it('formats BDT currency with proper signs and decimals', () => {
    expect(formatBDT(125000)).toBe('৳1,250.00');
    expect(formatBDT(-50000)).toBe('-৳500.00');
    expect(formatBDT(75000, { showSign: true })).toBe('+৳750.00');
  });

  it('validates ledger balance tolerance', () => {
    expect(assertLedgerBalanced(10000, 10000)).toBe(true);
    expect(assertLedgerBalanced(10000, 10002, 2)).toBe(true);
    expect(assertLedgerBalanced(10000, 10010, 2)).toBe(false);
  });
});

describe('2. Meal Rate & Food Cost Engine', () => {
  it('calculates meal rate accurately in integer Poisha', () => {
    // 15,000 BDT total expense (1,500,000 poisha) over 300 meal units = 5,000 poisha/unit (50 BDT)
    const result = calculateMealRate(1500000, 300);
    expect(result.mealRatePoisha).toBe(5000);
    expect(result.mealRateTaka).toBe(50.0);
    expect(result.remainderPoisha).toBe(0);
  });

  it('handles fractional meal rate remainders without lost poisha', () => {
    // 10,000 BDT (1,000,000 poisha) over 300 meal units = 3333.33 -> 3333 poisha
    const result = calculateMealRate(1000000, 300);
    expect(result.mealRatePoisha).toBe(3333);
    // 3333 * 300 = 999900 poisha, remainder = 100 poisha
    expect(result.remainderPoisha).toBe(100);
  });

  it('handles zero meal edge cases gracefully without division by zero', () => {
    const result = calculateMealRate(100000, 0);
    expect(result.mealRatePoisha).toBe(0);
    expect(result.mealRateTaka).toBe(0);
  });

  it('aggregates weighted meal units including breakfast (0.5), lunch (1.0), dinner (1.0), and guest', () => {
    const record = aggregateMemberMealRecord({
      breakfastCount: 20, // 20 * 0.5 = 10
      lunchCount: 15, // 15 * 1.0 = 15
      dinnerCount: 15, // 15 * 1.0 = 15
      guestUnits: 2.5,
    });
    expect(record.breakfastUnits).toBe(10);
    expect(record.lunchUnits).toBe(15);
    expect(record.dinnerUnits).toBe(15);
    expect(record.totalUnits).toBe(42.5);

    const cost = calculateMemberFoodCost(record.totalUnits, 5000); // 42.5 * 50 BDT = 2,125 BDT = 212,500 poisha
    expect(cost).toBe(212500);
  });
});

describe('3. Smart Debt Settlement Engine (Minimal Cash Transfers)', () => {
  it('correctly settles 3-member bachelor mess debt with minimum transfers', () => {
    // Rocky should receive ৳3,000 (+300,000 poisha)
    // Rahim owes ৳2,000 (-200,000 poisha)
    // Karim owes ৳1,000 (-100,000 poisha)
    const members = [
      { memberId: 'rocky', memberName: 'Md Rocky Islam', netBalancePoisha: 300000 },
      { memberId: 'rahim', memberName: 'Rahim Khan', netBalancePoisha: -200000 },
      { memberId: 'karim', memberName: 'Karim Ahmed', netBalancePoisha: -100000 },
    ];

    const transfers = calculateSmartDebtSettlement(members);

    expect(transfers).toHaveLength(2);
    expect(transfers[0]).toEqual({
      from_member_id: 'rahim',
      from_member_name: 'Rahim Khan',
      to_member_id: 'rocky',
      to_member_name: 'Md Rocky Islam',
      amount_poisha: 200000, // ৳2,000
    });
    expect(transfers[1]).toEqual({
      from_member_id: 'karim',
      from_member_name: 'Karim Ahmed',
      to_member_id: 'rocky',
      to_member_name: 'Md Rocky Islam',
      amount_poisha: 100000, // ৳1,000
    });
  });

  it('handles balanced / settled mess with zero transfers', () => {
    const members = [
      { memberId: 'rocky', memberName: 'Md Rocky Islam', netBalancePoisha: 0 },
      { memberId: 'rahim', memberName: 'Rahim Khan', netBalancePoisha: 0 },
    ];
    const transfers = calculateSmartDebtSettlement(members);
    expect(transfers).toHaveLength(0);
  });
});

describe('4. Monthly Settlement Multi-Member Ledger Reconciliation', () => {
  it('generates fully balanced settlement where debits equal credits', () => {
    const result = computeMonthlySettlement({
      monthYear: '2026-11',
      totalFoodExpensePoisha: 1500000, // ৳15,000
      totalCommonExpensePoisha: 600000, // ৳6,000 (wifi, electricity, maid)
      totalDaysInMonth: 30,
      sharedExpensePolicy: 'equal',
      members: [
        {
          memberId: 'm1',
          memberName: 'Rocky',
          mealUnits: 50,
          monthlyRentPoisha: 500000,
          activePresenceDays: 30,
          depositsPaidPoisha: 800000, // ৳8,000 deposited
          outOfPocketExpensesPoisha: 1000000, // ৳10,000 paid for grocery out of pocket
          previousCarriedBalancePoisha: 0,
        },
        {
          memberId: 'm2',
          memberName: 'Rahim',
          mealUnits: 50,
          monthlyRentPoisha: 500000,
          activePresenceDays: 30,
          depositsPaidPoisha: 700000,
          outOfPocketExpensesPoisha: 500000,
          previousCarriedBalancePoisha: 0,
        },
        {
          memberId: 'm3',
          memberName: 'Karim',
          mealUnits: 50,
          monthlyRentPoisha: 500000,
          activePresenceDays: 30,
          depositsPaidPoisha: 600000,
          outOfPocketExpensesPoisha: 0,
          previousCarriedBalancePoisha: 0,
        },
      ],
    });

    expect(result.totalMealUnits).toBe(150);
    expect(result.calculatedMealRatePoisha).toBe(10000); // ৳100/unit
    expect(result.isBalanced).toBe(true);
    expect(result.memberSummaries).toHaveLength(3);

    // Each member has:
    // Food cost: 50 * 100 BDT = 5,000 BDT (500,000 poisha)
    // Shared utility: 6,000 BDT / 3 = 2,000 BDT (200,000 poisha)
    // Rent: 5,000 BDT (500,000 poisha)
    // Total debit per member: 12,000 BDT (1,200,000 poisha)
    const rocky = result.memberSummaries.find((s) => s.member_id === 'm1')!;
    // Rocky credit: 8,000 + 10,000 = 18,000 BDT (1,800,000 poisha). Net: +6,000 BDT (+600,000 poisha)
    expect(rocky.net_balance_poisha).toBe(600000);

    const rahim = result.memberSummaries.find((s) => s.member_id === 'm2')!;
    // Rahim credit: 7,000 + 5,000 = 12,000 BDT (1,200,000 poisha). Net: 0
    expect(rahim.net_balance_poisha).toBe(0);

    const karim = result.memberSummaries.find((s) => s.member_id === 'm3')!;
    // Karim credit: 6,000 BDT (600,000 poisha). Net: -6,000 BDT (-600,000 poisha)
    expect(karim.net_balance_poisha).toBe(-600000);

    // Net sum: +600,000 + 0 - 600,000 = 0!
    const netSum = result.memberSummaries.reduce((acc, cur) => acc + cur.net_balance_poisha, 0);
    expect(netSum).toBe(0);
  });
});

describe('5. Member Proration Engine (Mid-Month Joining & Leaving)', () => {
  it('correctly prorates rent and utilities for a member joining on day 16 of a 30-day month', () => {
    const result = calculateMidMonthJoining({
      joinDay: 16, // 15 active days
      totalDaysInMonth: 30,
      fullMonthlyRentPoisha: 600000, // ৳6,000/month
      estimatedCommonUtilitiesPoisha: 300000, // ৳3,000/month
      securityDepositPaidPoisha: 600000, // ৳6,000 deposit
      advanceMealDepositPaidPoisha: 300000, // ৳3,000 meal advance
      rentPolicy: 'daily',
    });

    expect(result.activeDays).toBe(15);
    expect(result.proratedRentPoisha).toBe(300000); // ৳3,000 (half month)
    expect(result.proratedUtilitiesPoisha).toBe(150000); // ৳1,500 (half month)
    expect(result.totalChargesPoisha).toBe(450000); // ৳4,500
    // Total paid: 6,000 + 3,000 = 9,000. Balance after charges: 9,000 - 4,500 = +4,500 BDT (450,000 poisha)
    expect(result.netRefundOrDuePoisha).toBe(450000);
  });

  it('calculates exit statement for a member leaving on day 10', () => {
    const result = calculateMemberExit({
      leaveDay: 10,
      totalDaysInMonth: 30,
      fullMonthlyRentPoisha: 600000, // ৳6,000
      commonUtilitiesSharePoisha: 300000, // ৳3,000
      accumulatedFoodCostPoisha: 120000, // ৳1,200 eaten
      refundableSecurityDepositPoisha: 600000, // ৳6,000 deposit
      remainingMealDepositPoisha: 0,
      rentPolicy: 'daily',
    });

    expect(result.activeDays).toBe(10);
    expect(result.proratedRentPoisha).toBe(200000); // 10/30 of 6,000 = ৳2,000
    expect(result.proratedUtilitiesPoisha).toBe(100000); // 10/30 of 3,000 = ৳1,000
    // Total charges: 2,000 + 1,000 + 1,200 = ৳4,200 (420,000 poisha)
    expect(result.totalChargesPoisha).toBe(420000);
    // Refund from deposit: 6,000 - 4,200 = ৳1,800 (180,000 poisha)
    expect(result.netRefundOrDuePoisha).toBe(180000);
  });
});

describe('6. Smart Grocery Prediction Engine', () => {
  it('forecasts realistic grocery quantities and accounts for in-stock inventory', () => {
    const result = predictGroceryRequirements({
      expectedMealUnits: 50,
      daysForecasted: 5,
      currentInventory: {
        rice: 2.0, // 2kg rice in stock
      },
    });

    expect(result.items.length).toBeGreaterThan(0);
    const rice = result.items.find((i) => i.itemName.includes('Rice'))!;
    // 50 meals * 0.12kg * 1.10 buffer = 6.6kg. In stock: 2.0kg. Missing: 4.6kg. Suggested: 5.0kg.
    expect(rice.availableStock).toBe(2.0);
    expect(rice.missingQuantity).toBe(4.6);
    expect(rice.suggestedPurchase).toBe(5.0);
    expect(result.totalEstimatedCostPoisha).toBeGreaterThan(0);
  });
});
