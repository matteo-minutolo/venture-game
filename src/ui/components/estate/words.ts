/** How the pages of what one leaves say names, parts and sums. */
import type { Cents } from '../../../engine/types';
import type { EstateNowView, LifePerson } from '../../../engine/viewTypes';
import { fmtNumber, fmtPct, fmtPctWithArticle, fmtShortMoney } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';

export type Sex = 'm' | 'f';
/** `{him|her}` by the sex of whom it is about, and then the words in braces. */
export const say = (line: string, sex: Sex, words: Record<string, string> = {}): string =>
  fill(line.replace(/\{([^{}|]*)\|([^{}|]*)\}/g, (_, him: string, her: string) => (sex === 'f' ? her : him)), words);

export const nameOf = ({ firstName, lastName }: Pick<LifePerson, 'firstName' | 'lastName'>): string => `${firstName} ${lastName}`;
/** An amount as people say it: «€ 4,3 mln». */
export const moneyText = (c: Cents): string => (c === 0 ? `${it.format.currency}\u00a00` : `${it.format.currency}\u00a0${fmtShortMoney(c)}`);
const MILLION = 1_000_000_00;
/** The words of the one rule of the tax: «1 milione di euro», «il 5%». */
export const ruleOf = ({ exempt, rate }: EstateNowView['taxRule']): Record<'exempt' | 'rate', string> => ({
  exempt: exempt % MILLION === 0 && exempt > 0 ? `${fmtNumber(exempt / MILLION)} ${exempt === MILLION ? 'milione' : 'milioni'} di euro` : moneyText(exempt), rate: fmtPctWithArticle(rate),
});
/** A part, 0..1, in whole hundredths where that says it, and never a whole that is not one. */
export function partText(part: number): string {
  const n = part * 100;
  if (n > 0 && n < 1) return fmtPct(part);
  return `${n > 99 && n < 99.9999 ? 99 : fmtNumber(Math.round(n))}%`;
}
export const yearOf = (iso: string): string => iso.slice(0, 4);

const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
/** «2 aprile 1991»: where a day is worth its whole name. */
export function longDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  return `${day === 1 ? '1º' : day} ${MONTHS[month! - 1]} ${year}`;
}
