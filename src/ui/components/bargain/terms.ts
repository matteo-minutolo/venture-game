/** What is being bargained about, in words and in figures that one can choose: the pay, and the part of a company. */
import type { AskTerms } from '../../../engine/types';
import type { BargainView } from '../../../engine/viewTypes';
import { bargain as t } from '../../../i18n/bargain';
import type { Payer } from '../../../i18n/bargain';
import { fmtNumber, fmtPay, fmtStars, parseAmount, withArticle } from '../../../i18n/format';
import { fill } from '../../../i18n/it';
import { fmtPart } from '../search/words';

export type What = keyof AskTerms;

/** «€ 5.700 al mese e il 28% dell’azienda». */
export function termsText({ payM, sharesPermille }: AskTerms): string {
  const words = { pay: fmtPay(payM), part: withArticle(fmtPart(sharesPermille)) };
  return fill(payM === 0 ? t.terms.part : sharesPermille === 0 ? t.terms.pay : t.terms.both, words);
}

/** What is written is what they say already, but for cents that nobody sees: then it is that. */
export const orTheirs = (what: What, value: number, theirs: number): number => (written(what, value) === written(what, theirs) ? theirs : value);

export const isSame = (a: AskTerms, b: AskTerms): boolean => a.payM === b.payM && a.sharesPermille === b.sharesPermille;

/** A line of the proposal: how far it goes, and by what steps. */
export interface Line { what: What; min: number; max: number; step: number }

/** By how many steps, more or less, one goes from an end to the other. */
const STEPS = 20;
const EUROS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1_000].map((n) => n * 100), PERMILLES = [1, 5, 10];
const stepOf = (width: number, steps: readonly number[]): number => steps.find((step) => width / step <= STEPS) ?? steps.at(-1)!;

/** From what nobody would go beyond to what they say today: and further only where the one may be given in exchange for the other. */
export function linesOf({ theirs, first, least, most }: BargainView, payer: Payer): Line[] {
  const isTrade = first.payM > 0 && first.sharesPermille > 0;
  return (['payM', 'sharesPermille'] as const).filter((what) => first[what] > 0).map((what) => {
    const [min, max] = payer === 'us' ? [least[what], isTrade ? most[what] : theirs[what]] : [isTrade ? least[what] : theirs[what], most[what]];
    const step = stepOf(max - min, what === 'payM' ? EUROS : PERMILLES), isLow = min === least[what];
    // From a round figure, the same for who writes it and for who moves it; and in whole euros, as they are written.
    return { what, min: isLow ? Math.ceil(min / step) * step : what === 'payM' ? Math.ceil(min / 100) * 100 : min, max: what === 'payM' ? Math.floor(max / 100) * 100 : max, step };
  });
}

/** How much of the way to as far as one may go a first proposal begins with: where it is still likely, or nearly. */
const AT_FIRST = 0.3;

/** Where a proposal begins: some of the way from what they say to as far as one may go, or half of it to what has been named already. */
export function beginning(view: BargainView, payer: Payer): AskTerms {
  const { theirs, mine, least, most, first } = view, end = payer === 'us' ? least : most;
  const at = (what: What): number => {
    if (first[what] === 0) return 0;
    const { step } = linesOf(view, payer).find((line) => line.what === what)!, isSecond = mine !== null && mine[what] !== theirs[what], to = isSecond ? mine[what] : end[what];
    const grain = what === 'payM' ? step / 2 : step, half = Math.round((theirs[what] + (isSecond ? 0.5 : AT_FIRST) * (to - theirs[what])) / grain) * grain;
    return Math.min(Math.max(half, Math.min(theirs[what], to)), Math.max(theirs[what], to));
  };
  return { payM: at('payM'), sharesPermille: at('sharesPermille') };
}

export const written = (what: What, value: number): string => (what === 'payM' ? fmtNumber(Math.round(value / 100)) : fmtStars(value / 10));
export const figure = (what: What, value: number): string => (what === 'payM' ? fmtPay(value) : fmtPart(value));

/** Reads what is written in the field; null for what is no figure. */
export function read(what: What, text: string): number | null {
  if (what === 'payM') return parseAmount(text);
  const found = /^\s*(\d{1,3})(?:[.,](\d))?\s*%?\s*$/.exec(text);
  return found === null ? null : Number(found[1]) * 10 + Number(found[2] ?? 0);
}
