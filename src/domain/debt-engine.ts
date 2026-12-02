/**
 * MessMate Smart Debt Settlement Engine
 * Implements minimal cash-transfer settlement algorithm.
 * Transforms an array of member net balances into the fewest possible direct peer-to-peer payments.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import { SmartDebtTransfer } from './types';

export interface MemberBalanceInput {
  memberId: string;
  memberName: string;
  netBalancePoisha: number; // Positive: creditor (owed money), Negative: debtor (owes money)
}

/**
 * Computes the optimal, minimal peer-to-peer transfers required to settle all debts in the mess.
 * Uses a greedy bipartite reconciliation heuristic.
 */
export function calculateSmartDebtSettlement(
  members: MemberBalanceInput[]
): SmartDebtTransfer[] {
  // Separate into debtors (owe money) and creditors (owed money)
  // Deep clone to avoid mutating input objects
  const debtors = members
    .filter((m) => m.netBalancePoisha < 0)
    .map((m) => ({
      memberId: m.memberId,
      memberName: m.memberName,
      remainingDebtPoisha: Math.abs(m.netBalancePoisha),
    }))
    .sort((a, b) => b.remainingDebtPoisha - a.remainingDebtPoisha); // Largest debtor first

  const creditors = members
    .filter((m) => m.netBalancePoisha > 0)
    .map((m) => ({
      memberId: m.memberId,
      memberName: m.memberName,
      remainingCreditPoisha: m.netBalancePoisha,
    }))
    .sort((a, b) => b.remainingCreditPoisha - a.remainingCreditPoisha); // Largest creditor first

  const transfers: SmartDebtTransfer[] = [];

  let debtorIdx = 0;
  let creditorIdx = 0;

  while (debtorIdx < debtors.length && creditorIdx < creditors.length) {
    const debtor = debtors[debtorIdx];
    const creditor = creditors[creditorIdx];

    if (debtor.remainingDebtPoisha === 0) {
      debtorIdx++;
      continue;
    }
    if (creditor.remainingCreditPoisha === 0) {
      creditorIdx++;
      continue;
    }

    // Settle the minimum of the debtor's remaining debt and creditor's remaining credit
    const transferAmount = Math.min(debtor.remainingDebtPoisha, creditor.remainingCreditPoisha);

    if (transferAmount > 0) {
      transfers.push({
        from_member_id: debtor.memberId,
        from_member_name: debtor.memberName,
        to_member_id: creditor.memberId,
        to_member_name: creditor.memberName,
        amount_poisha: transferAmount,
      });

      debtor.remainingDebtPoisha -= transferAmount;
      creditor.remainingCreditPoisha -= transferAmount;
    }

    if (debtor.remainingDebtPoisha === 0) {
      debtorIdx++;
    }
    if (creditor.remainingCreditPoisha === 0) {
      creditorIdx++;
    }
  }

  return transfers;
}
