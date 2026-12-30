/** The month of a holding: what it costs, whom it pays, how large it is, and its accounts. Apart from holdings.ts, which valuation.ts loads and must not depend on all this. */
import { decidedBy } from './blocs';
import { followShares } from './board';
import { companiesOf } from './captable';
import { HISTORY_MONTHS } from './financials';
import { sellToStay } from './holdingMoney';
import { holdingCostsM, holdingsById, isHolding, isPaidBy, priceOfHolding, throughValue } from './holdings';
import { balance, transfer } from './ledger';
import { endCompany } from './lifecycle';
import { agreedPayM } from './mandate';
import { payTeamMonth, salaryFor, teamPayM } from './pay';
import { warnOfHolding } from './red';
import { hasDirectors, seatOf } from './roles';
import { isSpared } from './rounds';
import { WORLD } from './types';
import type { Cents, Company, Holding, Id, Stage, World } from './types';
import { marketValue, noteYear } from './valuation';

type Values = (c: Company) => number;

/** A size is lost only below this part of what it takes to come to it: a board that grows and shrinks with every month of the market would be of nobody. */
const KEEPS_FROM = 0.5;

/** How large a holding is, from what there is under it: its board, and what it pays, follow as those of any company of that stage. */
function sizeOf(w: World, c: Company, valueOf: Values): Stage {
  const under = throughValue(w, c.id, valueOf);
  const [growth, mature] = w.pack.params.holding.sizes;
  const reaches = (least: number, has: readonly Stage[]) => under >= least * (has.includes(c.stage) ? KEEPS_FROM : 1);
  if (reaches(mature, ['mature'])) return 'mature';
  return reaches(growth, ['growth', 'mature']) ? 'growth' : 'early';
}

/** The months told of those in which the player has no part: what is asked of any, the profit of a year and what it was worth a year ago; older ones are told year by year. */
const YEAR_OF_OTHERS = 13;

/** How many months of its accounts are kept: the groups of the world would weigh ten times as much with all of them. */
const monthsKept = (w: World, c: Company): number =>
  (w.playerId !== null && (c.ceoId === w.playerId || seatOf(c, w.playerId) !== null || decidedBy(w, c, w.playerId) > 0) ? HISTORY_MONTHS : YEAR_OF_OTHERS);

function stepMonth(w: World, c: Company & { holding: Holding }, valueOf: Values): void {
  c.stage = sizeOf(w, c, valueOf);
  // As for any company, but that one holding alone pays them: also where a board had granted it before they came to another.
  if (!isPaidBy(w, c.ceoId, c.id)) c.ceoPayM = 0;
  else if (!hasDirectors(c)) c.ceoPayM = agreedPayM(w, c) ?? salaryFor(w, c, c.ceoId, 'ceo');
  const costs = holdingCostsM(w, companiesOf(w, c.id).length), due = teamPayM(w, c);
  // Nobody takes a pay out of one that would then be short of what it owes in the months ahead (R205).
  const pay = balance(w, c.id) >= (w.pack.params.holding.reserveMonths + 1) * (costs + due) ? due : 0;
  c.costsM = costs + pay;
  transfer(w, c.id, WORLD, costs, 'costs');
  if (pay > 0) payTeamMonth(w, c);
  sellToStay(w, c);
  const { earnedM } = c.holding;
  c.holding.earnedM = 0;
  const cash = balance(w, c.id);
  c.history.push({ day: w.day, revenue: earnedM, profit: earnedM - c.costsM, cash, valuation: c.listed ? marketValue(w, c) : priceOfHolding(w, c, valueOf) });
  const kept = monthsKept(w, c);
  if (c.history.length > kept) c.history.splice(0, c.history.length - kept);
  noteYear(c);
  c.distressMonths = cash < 0 ? c.distressMonths + 1 : 0;
  // Only one with nothing left to sell is wound up: nobody is rid of what it owes and keeps what it has.
  if (c.distressMonths >= w.pack.params.distressGraceMonths && companiesOf(w, c.id).length === 0 && !isSpared(w, c)) endCompany(w, c.id, 'bankrupt');
  else {
    // Its size may have changed, and not who decides: those beneath have had their month already, or are about to.
    followShares(w, c);
    warnOfHolding(w, c);
  }
}

/** Each month, after the companies that work have had theirs. */
export function stepHoldingsMonth(w: World): void {
  // None of the companies that work changes while their holdings have their month: each is valued once, however many are above it.
  const known = new Map<Id, Cents>();
  const valueOf = (c: Company) => {
    if (!known.has(c.id)) known.set(c.id, marketValue(w, c));
    return known.get(c.id)!;
  };
  for (const c of holdingsById(w)) if (w.companies[c.id] === c && isHolding(c)) stepMonth(w, c, valueOf);
}
