/** For how many months some money pays for what a company is about to spend: the one count wherever the months of an idea are shown. It knows nothing of the world. */
import type { Cents } from './types';

/** Whole months that money pays for; with `orMore`, at least so many. */
export interface MoneyMonths {
  months: number;
  orMore: boolean;
}

/** `costsAhead`: what the company will have spent in all at the end of each of the next months. */
export function monthsPaid(costsAhead: readonly Cents[], money: Cents): MoneyMonths {
  const at = costsAhead.findIndex((spent) => spent > money);
  return at < 0 ? { months: costsAhead.length, orMore: true } : { months: at, orMore: false };
}

/** How many more months a sum buys to a company with that much in the till: from zero, once its debt is paid. Null if it spends nothing. */
export function monthsAdded({ cash, costsAhead }: { cash: Cents; costsAhead: readonly Cents[] }, sum: Cents): MoneyMonths | null {
  if (costsAhead.length === 0) return null;
  const { months, orMore } = monthsPaid(costsAhead, cash + sum);
  return { months: months - monthsPaid(costsAhead, cash).months, orMore };
}
