/** The month of a holding: what it costs, whom it pays, how large it is, and its accounts. Apart from holdings.ts, which valuation.ts loads and must not depend on all this. */
import { syncBoard } from './board';
import { companiesOf } from './captable';
import { HISTORY_MONTHS } from './financials';
import { holdingCostsM, holdingsById, isHolding, isPaidBy, throughValue } from './holdings';
import { balance, transfer } from './ledger';
import { keepsPay } from './mandate';
import { payTeamMonth, salaryFor, teamPayM } from './pay';
import { hasDirectors } from './roles';
import { WORLD } from './types';
import type { Company, Holding, Stage, World } from './types';
import { marketValue, noteYear } from './valuation';

/** A size is lost only below this part of what it takes to come to it: a board that grows and shrinks with every month of the market would be of nobody. */
const KEEPS_FROM = 0.5;

/** How large a holding is, from what there is under it: its board, and what it pays, follow as those of any company of that stage. */
function sizeOf(w: World, c: Company): Stage {
  const under = throughValue(w, c.id, (one) => marketValue(w, one));
  const [growth, mature] = w.pack.params.holding.sizes;
  const reaches = (least: number, has: readonly Stage[]) => under >= least * (has.includes(c.stage) ? KEEPS_FROM : 1);
  if (reaches(mature, ['mature'])) return 'mature';
  return reaches(growth, ['growth', 'mature']) ? 'growth' : 'early';
}

function stepMonth(w: World, c: Company & { holding: Holding }): void {
  c.stage = sizeOf(w, c);
  // As for any company, but that one holding alone pays them: also where a board had granted it before they came to another.
  if (!isPaidBy(w, c.ceoId, c.id)) c.ceoPayM = 0;
  else if (!hasDirectors(c) && !keepsPay(w, c)) c.ceoPayM = salaryFor(w, c, c.ceoId, 'ceo');
  const pay = teamPayM(w, c);
  const costs = holdingCostsM(w, companiesOf(w, c.id).length);
  c.costsM = costs + pay;
  transfer(w, c.id, WORLD, costs, 'costs');
  payTeamMonth(w, c);
  const { earnedM } = c.holding;
  c.holding.earnedM = 0;
  const cash = balance(w, c.id);
  c.history.push({ day: w.day, revenue: earnedM, profit: earnedM - c.costsM, cash, valuation: marketValue(w, c) });
  if (c.history.length > HISTORY_MONTHS) c.history.splice(0, c.history.length - HISTORY_MONTHS);
  noteYear(c);
  syncBoard(w, c);
}

/** Each month, after the companies that work have had theirs. */
export function stepHoldingsMonth(w: World): void {
  for (const c of holdingsById(w)) if (w.companies[c.id] === c && isHolding(c)) stepMonth(w, c);
}
