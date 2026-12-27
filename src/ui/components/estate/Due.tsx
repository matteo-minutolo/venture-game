/** What is still to be paid of a tax, beside the figure of the wealth: at the top of every page, in Panoramica and among the accounts it is the same words. */
import type { CharacterView, TaxDueView } from '../../../engine/viewTypes';
import { estatePage } from '../../../i18n/estatePage';
import { fmtDate, fmtNames, fmtNumber } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import { moneyText } from './words';

const t = estatePage.due;

/** All of it, by whom it is for, and when the next part is due. */
export function owedOf(dues: readonly TaxDueView[]): { left: number; words: { names: string; date: string } } {
  return {
    left: dues.reduce((sum, { left }) => sum + left, 0), words: {
      names: fmtNames([...new Set(dues.map(({ from }) => from?.firstName ?? t.somebody))]),
      date: fmtDate(dues.reduce((first, { nextIso }) => (nextIso < first ? nextIso : first), dues[0]!.nextIso)),
    },
  };
}

/** For how long the cash lasts, the parts of the tax counted; null where it lasts as far as one can see. */
export function lastsText({ cash, cashLasts, taxDue, age }: CharacterView): string | null {
  const o = it.overview;
  if (cashLasts === null || cash < 0) return null;
  const { months, tax } = cashLasts;
  if (tax !== undefined) return `${fill(t.lastsTo, { date: fmtDate(tax.dayIso), part: moneyText(tax.part) })}${age < 18 ? ` ${t.lastsMinor}` : ''}`;
  if (months === 0) return o.runwayNone;
  const isOwed = taxDue !== undefined;
  return months === 1 ? (isOwed ? t.lastsOne : o.runwayOne) : fill(isOwed ? t.lasts : o.runway, { n: fmtNumber(months) });
}
