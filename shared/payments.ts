import type { Payment } from './types.js';

export const FUNDING_LABEL: Record<Payment['funding'], string> = {
  savings: 'Savings', wages: 'Wages', pension: 'Pension or retirement', loan: 'Loan',
  credit_card: 'Credit card', home: 'Selling or remortgaging a home',
  family: 'Borrowing from family', other: 'Other',
};

export const RISKY_FUNDING = ['pension', 'loan', 'home'];

export const money = (currency: string, n: number) =>
  currency + n.toLocaleString('en-GB', { maximumFractionDigits: 2 });

function ordinal(n: number) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function analysePayments(payments: Payment[]) {
  const sorted = [...payments].sort((a, b) => a.date.localeCompare(b.date));
  const n = sorted.length;
  if (!n) return { sorted, message: '', warnings: [] as string[], rising: false, weekly: false, risky: false };

  const first = sorted[0];
  const last = sorted[n - 1];
  const sameCurrency = sorted.every((p) => p.currency === first.currency);
  const total = sorted.reduce((s, p) => s + p.amount, 0);

  const message = n === 1
    ? `You have logged 1 payment of ${money(first.currency, first.amount)}.`
    : `This is your ${ordinal(n)} payment to this person. The first was ${money(first.currency, first.amount)} and the latest is ${money(last.currency, last.amount)}.` +
      (sameCurrency ? ` Together that is ${money(first.currency, total)}.` : '');

  const rising = n >= 2 && sameCurrency && last.amount >= first.amount * 2;
  const gaps = sorted.slice(1).map((p, i) => (Date.parse(p.date) - Date.parse(sorted[i].date)) / 86_400_000);
  const weekly = gaps.length >= 2 && gaps.filter((g) => g >= 5 && g <= 9).length >= Math.ceil(gaps.length * 0.6);
  const risky = sorted.some((p) => RISKY_FUNDING.includes(p.funding));

  const warnings: string[] = [];
  if (rising) warnings.push('The amounts are getting bigger.');
  if (weekly) warnings.push('The payments follow a weekly pattern.');
  if (risky) warnings.push('Some of this money came from a pension, a loan or a home.');

  return { sorted, message, warnings, rising, weekly, risky };
}
