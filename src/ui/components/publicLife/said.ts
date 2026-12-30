/** What is said of who is played, in words: whether it is true, what it takes, and what each answer may bring and risk. The same on its card and on the page of public life. */
import type { LifeOptionView, SaidLoss, SaidView } from '../../../engine/viewTypes';
import { fmtDate, fmtNames, fmtNumber, withArticle } from '../../../i18n/format';
import { fill } from '../../../i18n/it';
import { said as t } from '../../../i18n/publicLife';
import { followersText } from '../../../i18n/publicPage';
import { roughly, salesPart } from './words';

/** What somebody is paid has no day of its own: it is so today. */
export const truthText = ({ kind, dateIso, isBeyond }: SaidView): string => {
  const isPay = kind === 'highPay', words = { date: fmtDate(dateIso) };
  return isBeyond === true ? (isPay ? t.isMorePay : fill(t.isMore, words)) : isPay ? t.isPay : fill(t.isTrue, words);
};

/** Fewer than these are not worth a figure. */
const SOME_FOLLOWERS = 100;
/** How much it is talked about, and what it takes from who says nothing. */
export function costText({ weight, cost: { followers, companies, months } }: SaidView): string {
  const of = t.costs, what = [
    followers < SOME_FOLLOWERS ? of.someFollowers : fill(of.followers, { n: followersText(roughly(followers)) }), of.belief,
    ...(companies.length === 0 ? [] : [fill(of.clients, { months: fmtNumber(months), companies: fmtNames(companies.map(({ name }) => name)) })]),
  ];
  return `${t.weight[weight]} ${fill(t.cost, { what: what.length === 2 ? what.join(' e ') : `${what.slice(0, -1).join(', ')} e, ${what.at(-1)!}` })}`;
}

const TIMES = [[0, 'none'], [0.4, 'third'], [0.7, 'half'], [0.9, 'almost'], [1.05, 'same'], [1.3, 'more'], [1.75, 'halfMore']] as const;
const timesText = (times: number): string => t.times[TIMES.find(([most]) => times <= most)?.[1] ?? 'double'];
/** Against what silence takes; null for what is no answer to anything said. */
export const answerText = ({ answer }: Pick<LifeOptionView, 'answer'>): string | null =>
  (answer === undefined ? null : answer.bad === null ? t.silence : fill(answer.good === 0 ? t.endsNone : t.ends, { good: timesText(answer.good), bad: timesText(answer.bad) }));

/** «circa lo 0,3%», of what it sells, each month. */
export const lossPart = ({ lostM }: SaidLoss): string => (lostM < 0.0005 ? 'pochissimo' : `circa ${withArticle(salesPart(lostM))}`);
