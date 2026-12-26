/** A sale of the player's shares against what they paid, in the figures of a dialog or of a card. */
import type { ReactNode } from 'react';
import type { LockedSharesView } from '../../engine/viewTypes';
import { fmtDate, fmtExactMoney, fmtHeld, fmtShares, fmtSignedPct } from '../../i18n/format';
import { founding } from '../../i18n/founding';
import { fill, it } from '../../i18n/it';
import type { SaleFigures } from '../deals';

const t = it.sale;

export interface SaleFact {
  label: string;
  value: ReactNode;
  help?: string;
}

/** Green for more than was paid, red for less. */
const toneOf = (x: number) => (x > 0 ? 'gain' : x < 0 ? 'loss' : undefined);

const toned = (x: number, text: string) => <span className={toneOf(x)}>{text}</span>;

/** What the shares cost: each of them on average, and those that would go. */
export function costFacts(f: SaleFigures): SaleFact[] {
  const each = f.avgCost === null ? t.noCost : fill(t.perShare, { amount: fmtExactMoney(f.avgCost) });
  return [
    { label: t.avgCost, help: t.avgCostHelp, value: each },
    { label: t.costOfSold, help: t.costOfSoldHelp, value: fmtExactMoney(f.costOfSold) },
  ];
}

/** Why there is no yearly return, where there is none. */
function yearlyFact(f: SaleFigures, costDays: number | null): SaleFact {
  if (f.yearly !== null) {
    const value = toned(f.yearly, fill(t.yearlyValue, { pct: fmtSignedPct(f.yearly) }));
    return { label: t.yearly, help: t.yearlyHelp, value };
  }
  return costDays === null
    ? { label: t.yearly, help: t.yearlyUnknownHelp, value: t.yearlyUnknown }
    : { label: t.yearly, help: t.yearlyTooSoonHelp, value: t.yearlyTooSoon };
}

/**
 * What is gained or lost on what was paid: in euro under the given name, as a part
 * of the cost and as a yearly rate. Shares that cost nothing have only the first.
 */
export function gainFacts(f: SaleFigures, costDays: number | null, names: { gain: string; loss: string }): SaleFact[] {
  const amount: SaleFact = {
    label: f.gain < 0 ? names.loss : names.gain,
    help: t.gainHelp,
    value: toned(f.gain, fmtExactMoney(Math.abs(f.gain))),
  };
  if (f.gainPct === null) return [amount];
  return [amount, { label: t.gainPct, value: toned(f.gainPct, fmtSignedPct(f.gainPct)) }, yearlyFact(f, costDays)];
}

/** What the shares have paid in dividends, which no gain counts; `always` says so even of none. */
export function dividendFact(dividends: number, always = false): SaleFact[] {
  if (dividends === 0 && !always) return [];
  return [{ label: t.dividends, help: t.dividendsHelp, value: dividends === 0 ? t.noDividends : fmtExactMoney(dividends) }];
}

/** The tax of a sale; of a gain that past losses cover, why there is none. */
export function taxText(f: SaleFigures): string {
  if (f.tax > 0) return fmtExactMoney(f.tax);
  return f.gain > 0 ? t.noTaxLosses : it.action.noTax;
}

/** Which shares may not be sold yet, and from when; null if they all may. */
export const lockedText = (locked: LockedSharesView | null): string | null =>
  locked && fill(locked.why === 'founder' ? founding.locked : it.action.locked, { shares: fmtShares(locked.shares), date: fmtDate(locked.untilIso) });

/** For how long the shares have been the player's; nothing for whoever has none. */
export function heldFact(heldDays: number | null, heldSinceIso: string | null): SaleFact[] {
  if (heldDays === null || heldSinceIso === null) return [];
  return [{
    label: t.held,
    help: fill(t.heldSince, { date: fmtDate(heldSinceIso) }),
    value: fill(t.heldValue, { time: fmtHeld(heldDays) }),
  }];
}
