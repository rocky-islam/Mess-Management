/**
 * MessMate Currency & Precision Math Engine
 * All monetary amounts are internally represented and stored as integer Poisha (1 BDT = 100 Poisha).
 * Eliminates JavaScript floating-point representation drift.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

export const POISHA_PER_TAKA = 100;

/**
 * Converts a Taka decimal value to integer Poisha with rounding to nearest Poisha.
 */
export function toPoisha(taka: number): number {
  if (!Number.isFinite(taka)) return 0;
  return Math.round(taka * POISHA_PER_TAKA);
}

/**
 * Converts integer Poisha to decimal Taka.
 */
export function toTaka(poisha: number): number {
  if (!Number.isFinite(poisha)) return 0;
  return poisha / POISHA_PER_TAKA;
}

/**
 * Formats integer Poisha into professional Bangladeshi Taka string format (e.g. ৳1,450.00).
 */
export function formatBDT(poisha: number, options?: { showSign?: boolean; showSymbol?: boolean }): string {
  const showSign = options?.showSign ?? false;
  const showSymbol = options?.showSymbol ?? true;

  const isNegative = poisha < 0;
  const absPoisha = Math.abs(poisha);
  const takaValue = absPoisha / POISHA_PER_TAKA;

  const formattedNumber = takaValue.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const symbol = showSymbol ? '৳' : '';
  const sign = isNegative ? '-' : showSign && poisha > 0 ? '+' : '';

  return `${sign}${symbol}${formattedNumber}`;
}

/**
 * Formats poisha into Bangla digits with Taka symbol (e.g. ৳১,৪৫০.০০).
 */
export function formatBanglaBDT(poisha: number): string {
  const english = formatBDT(poisha);
  const banglaDigits: Record<string, string> = {
    '0': '০',
    '1': '১',
    '2': '২',
    '3': '৩',
    '4': '৪',
    '5': '৫',
    '6': '৬',
    '7': '৭',
    '8': '৮',
    '9': '৯',
  };
  return english.replace(/[0-9]/g, (digit) => banglaDigits[digit] || digit);
}

/**
 * Validates that double-entry or multi-member ledger debits equal credits within allowable rounding discrepancy (max 1 poisha per member).
 */
export function assertLedgerBalanced(totalDebitsPoisha: number, totalCreditsPoisha: number, allowableTolerancePoisha: number = 0): boolean {
  const diff = Math.abs(totalDebitsPoisha - totalCreditsPoisha);
  return diff <= allowableTolerancePoisha;
}
