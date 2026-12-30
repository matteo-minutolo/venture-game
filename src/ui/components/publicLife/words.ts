/** What the pages of public life say, from what the engine tells of it: nothing here is reckoned that the engine knows better. */
import type { Cents } from '../../../engine/types';
import { fmtNumber, fmtPay, withArticle } from '../../../i18n/format';
import { fill } from '../../../i18n/it';
import { publicPage as t } from '../../../i18n/publicPage';
import { fmtPart } from '../search/words';
import type { Brings, FaceOfferView, LifeInPublic, PopularityMove } from './wanted';

const NBSP = '\u00a0';
const EXACT_BELOW = 10_000;
const one = (n: number): string => (Math.round(n * 10) / 10).toString().replace('.', ',');

/** So many people: exact while they are few, then as one says it. */
export function peopleText(n: number): string {
  if (n < EXACT_BELOW) return fmtNumber(n);
  if (n < 999_500) return fill(t.thousand, { n: fmtNumber(n / 1000) }).replace(' ', NBSP);
  const millions = one(n / 1_000_000);
  return (millions === '1' ? t.oneMillion : fill(t.million, { n: millions })).replace(' ', NBSP);
}

export const followersText = (n: number): string => fill(n >= 999_500 ? t.millionFollowers : t.someFollowers, { n: peopleText(n) });

/** «Ti conosce molta gente»: from so many stars on. */
export const levelText = (stars: number): string => t.levels.find(([least]) => stars >= least)![1];

/** Since the last 1 January; null while there is none to compare with. */
export function sinceText({ followers, years }: Pick<LifeInPublic, 'followers' | 'years'>): { way: 'up' | 'down' | 'same'; text: string } | null {
  const last = years.at(-1);
  if (last === undefined) return null;
  const more = followers - last.followers, way = more > 0 ? 'up' : more < 0 ? 'down' : 'same';
  return { way, text: fill(t.since[way], { n: peopleText(Math.abs(more)) }) };
}

/** Which way they go, and why, in a sentence: only the reasons of the way that counts most. */
export function movesText(moves: readonly PopularityMove[]): string {
  const [first] = moves;
  if (first === undefined) return t.moves.still;
  const why = moves.filter(({ way }) => way === first.way).map((one) => fill(t.moves.why[one.way][one.why], { company: one.companyName ?? '' }));
  // «guidi Alfa, che conoscono in molti, e ti fai vedere».
  return fill(t.moves[first.way], { why: why.slice(0, 2).join(', e ') });
}

export const pointsText = (n: number): string => (n === 0 ? t.profile.takes.none : n === 1 ? t.profile.takes.one : fill(t.profile.takes.many, { n: fmtNumber(n) }));
/** What so much a month comes to: «In un anno», or in all of a longer contract. */
export const wholeText = (years: number): string => (years === 1 ? t.sign.whole.one : t.sign.whole.many);
/** An estimate is told as one: two figures of it, and the rest is nought. */
export const roughly = (sum: Cents): Cents => { const unit = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, Math.abs(sum)))) - 1); return Math.round(sum / unit) * unit; };
export const yearsText = (n: number): string => (n === 1 ? t.sign.years.one : fill(t.sign.years.many, { n: fmtNumber(n) }));

/** A part of what a company sells, by tenths of a hundredth: «2%», «1,5%». */
export const salesPart = (part: number): string => fmtPart(Math.round(part * 1000));

/** A part of the sales of a year, more: «fra il 2% e il 6%», «al massimo l’1%». */
export function bringsText({ low, high }: Brings): string {
  const [from, to] = [withArticle(salesPart(low)), withArticle(salesPart(high))];
  return low <= 0 || from === to ? `al massimo ${to}` : `fra ${from} e ${to}`;
}

/** What there is to gain now, and what to risk: the first that is so, for one is remembered and three are not. */
export function nowTexts(life: LifeInPublic, offers: readonly FaceOfferView[] | readonly Pick<FaceOfferView, 'companyName' | 'payM'>[], clash: string | null): { gain: string; risk: string } {
  const { deals, belief, clients } = life, n = t.now, best = [...offers].sort((a, b) => b.payM - a.payM)[0], feesM: Cents = deals.reduce((sum, { feeM }) => sum + feeM, 0);
  const choice = life.choices.find(({ presence }) => presence === life.presence), points = life.care === 'paid' ? choice?.attentionPaid ?? 0 : choice?.attention ?? 0;
  const gains = [
    best !== undefined && fill(offers.length === 1 ? n.offers.one : n.offers.many, { company: best.companyName, pay: fmtPay(best.payM), n: fmtNumber(offers.length) }),
    deals.length > 0 && fill(deals.length === 1 ? n.deals.one : n.deals.many, { pay: fmtPay(feesM), n: fmtNumber(deals.length) }),
    clients != null && fill(n.clients, { company: clients.companyName, part: salesPart(clients.partY) }),
  ].filter((text): text is string => text !== false);
  return {
    // An offer waits for them, and is said with what they have already; the rest is told below.
    gain: gains.length === 0 ? n.nothing : gains.slice(0, 2).join(' '),
    risk: clash !== null ? fill(n.clash, { company: clash }) : belief === 'low' ? n.low : belief === 'fair' ? n.fair : deals.length > 0 ? n.second
      : fill(n.little, { cost: points === 1 ? n.points.one : fill(n.points.many, { n: fmtNumber(points) }) }),
  };
}
