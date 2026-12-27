/** Companies whose cash is below zero, for the player who has something to lose: told on the first day, with what it takes to get out of it. */
import { companiesDecidedBy, decidedBy, voiceOf } from './blocs';
import { addMonths, ymd } from './calendar';
import { companiesOf } from './captable';
import { isHoldingId } from './holdingIds';
import { isDecidingExit } from './governance';
import { holdingCostsM, isHolding } from './holdings';
import { lossAhead } from './financials';
import { foundedOf } from './founded';
import { addMoneyTerms, burnSeen, costsAhead } from './founding';
import { isByIdea } from './ideaWorth';
import { estimate, eyesOn } from './knowledge';
import { balance } from './ledger';
import { URGENT_RUNWAY_MONTHS } from './mandate';
import type { Cents, Company, Day, Id, World } from './types';
import { isRaising, MOST_MONTHS_BELOW, sparedUntil } from './rounds';
import { addWorkNews } from './workIds';

const MONTHS_A_YEAR = 12;
/** How often a holding short of money is spoken of: as any company they lead; and in its last month. */
const REMIND_DAYS = 85, LAST_CALL_DAYS = 25;

/** Why the end of the company matters to the player: they founded it, or decide on more than half of it, by themself and through holdings; null if neither. */
export function mineIs(w: World, c: Company): 'founded' | 'most' | null {
  if (w.playerId === null) return null;
  if (foundedOf(w, c.id) !== null) return 'founded';
  return 2 * decidedBy(w, c, w.playerId) > c.sharesOutstanding ? 'most' : null;
}

/**
 * Whether the player leads the company, founded it, or decides on more than a third of it and can stop its increases alone: such a company is not
 * kept alive by votes that come to nothing.
 */
export const isPlayersCare = (w: World, c: Company): boolean =>
  w.playerId !== null && (c.ceoId === w.playerId || foundedOf(w, c.id) !== null || 3 * decidedBy(w, c, w.playerId) > c.sharesOutstanding);

export interface RedNeeds {
  total: Cents;
  owed: Cents;
  costs: Cents;
}

export interface Red {
  /**
   * What it takes for the month to close above zero, which alone starts the count afresh (`total`): what it owes today, 0 if it is above
   * zero, and about what it loses in that month (`costs`), of which it may have some. Exact debts for who sees its accounts, enough by the
   * estimate for the others; null if that does not tell.
   */
  needs: RedNeeds | null;
  /** The day on which the month closes: the money must be there before. */
  dueDay: Day;
  /** The day on which it fails if it is still below zero and nobody puts money in: after the round that is open, or the vote on one, if that keeps it from failing. */
  failsDay: Day;
}

/** For the sum that is to save it: how much its sales may fall in a month, and its costs grow, more than they do in nearly all. */
const SALES_FALL = 0.15;
const COSTS_MARGIN = 1.02;

/** About what it loses until the month closes: by its own accounts for who sees them, or else by what they make of them. */
function lossOfMonth(w: World, obs: Id, c: Company): Cents {
  const { low, high } = estimate(w, eyesOn(w, obs, c), c, 'profitY');
  if (low === high) return Math.ceil(COSTS_MARGIN * lossAhead(w, c, SALES_FALL));
  return costsAhead(w, c, Math.max(burnSeen(w, obs, c), Math.ceil(-low / 12)))[0] ?? 0;
}

/**
 * Of a company that the player leads, founded or has most of, and that is below zero, or has closed a month there and would close this one
 * there too: what they put in is lost if it does not last till then. Null otherwise.
 */
export function redOf(w: World, obs: Id, c: Company): Red | null {
  // A holding below zero sells what it has (books.ts): it has no month of sales to wait for.
  if (isHolding(c) || obs !== w.playerId || (balance(w, c.id) >= 0 && c.distressMonths === 0) || (c.ceoId !== obs && mineIs(w, c) === null)) return null;
  const { low } = estimate(w, eyesOn(w, obs, c), c, 'cash');
  const costs = lossOfMonth(w, obs, c);
  const isAbove = balance(w, c.id) >= 0;
  if (isAbove && low >= costs) return null;
  // Their own money buys whole shares: the sum is one that is all taken.
  const step = isByIdea(w, c) ? addMoneyTerms(w, obs, c)?.pricePerShare ?? 100 : 100;
  const [owed, total] = [isAbove ? 0 : Math.ceil(-low), Math.ceil((costs - low) / step) * step];
  const thisMonth = w.day - ymd(w.day).d + 1;
  // Each month closed below zero counts, and the last of them ends it (`stepDistressMonth`).
  let closings = Math.max(1, w.pack.params.distressGraceMonths - c.distressMonths);
  const last = Math.max(1, MOST_MONTHS_BELOW + 1 - c.distressMonths);
  const until = sparedUntil(w, obs, c);
  while (until !== null && closings < last && addMonths(thisMonth, closings) < until) closings += 1;
  return {
    needs: isAbove || low < 0 ? { total, owed, costs: Math.max(costs, total - owed) } : null,
    dueDay: addMonths(thisMonth, 1),
    failsDay: addMonths(thisMonth, closings),
  };
}

/** What is left of the money of a holding that has less than some months of it, and what happens when there is none: nobody hears of it from its sales, for it has none (R222). */
export interface HoldingRed {
  /** How far below zero it is. */
  owed: Cents;
  /** What it lacks to last a year. */
  forYear: Cents;
  /** It has something to sell: then on that day it does, and at a poor price; else it fails. */
  sells: boolean;
  day: Day;
}

/** Of a holding that cannot pay for so many months ahead; null for any other. As if nothing more came in, which is what it is told for. */
export function holdingRedOf(w: World, c: Company): HoldingRed | null {
  if (!isHolding(c)) return null;
  const cash = balance(w, c.id), works = companiesOf(w, c.id).length, costsM = holdingCostsM(w, works), monthStart = w.day - ymd(w.day).d + 1;
  if (cash >= URGENT_RUNWAY_MONTHS * costsM) return null;
  // It pays at each month's start; and one below zero sells, or is counted a month nearer its end, at the next.
  const shortAfter = cash < 0 ? 1 : Math.floor(cash / costsM) + 1, { distressGraceMonths: grace } = w.pack.params;
  const after = works > 0 ? shortAfter : cash < 0 ? Math.max(1, grace - c.distressMonths) : shortAfter + grace - 1;
  return { owed: Math.max(0, -cash), forYear: MONTHS_A_YEAR * costsM - cash, sells: works > 0, day: addMonths(monthStart, after) };
}

/** Whether what becomes of the holding is for the player to think of: they decide for it, lead it, or have most of it. */
export const isPlayersHolding = (w: World, c: Company): boolean =>
  w.playerId !== null && w.player?.gameOver === false && (c.ceoId === w.playerId || voiceOf(w, c.id) === w.playerId || mineIs(w, c) !== null);

/** At each month's end: tells the player of a holding of theirs with little money, once a quarter while it lasts, and again in the last month before it has to sell or fails. */
export function warnOfHolding(w: World, c: Company): void {
  if (!isPlayersHolding(w, c) || isRaising(w, c.id) || isDecidingExit(w, c.id)) return;
  const red = holdingRedOf(w, c);
  if (red === null) return;
  const every = red.day <= addMonths(w.day, 1) ? LAST_CALL_DAYS : REMIND_DAYS;
  if (w.news.some(({ kind, companyId, day }) => kind === 'shortOfCash' && companyId === c.id && w.day - day < every)) return;
  addWorkNews(w, { kind: 'shortOfCash', companyId: c.id, personId: w.playerId, data: { holding: red.sells ? 'sells' : 'fails', until: red.day, ...(red.owed > 0 && { belowZero: 1 }) } }, true);
}

/** At the end of each day: tells of each company of theirs that is below zero and was not. */
export function stepRedDay(w: World): void {
  const { player, playerId } = w;
  if (!player || playerId === null || player.gameOver) return;
  const ids = new Set([...companiesDecidedBy(w, playerId).filter((id) => !isHoldingId(id)), ...Object.keys(player.founded ?? {}).map(Number)]);
  const red = [...ids].filter((id) => {
    const c = w.companies[id];
    return c !== undefined && balance(w, id) < 0 && mineIs(w, c) !== null;
  }).sort((a, b) => a - b);
  for (const id of red) {
    if (!player.inRed?.includes(id)) addWorkNews(w, { kind: 'shortOfCash', companyId: id, personId: playerId, data: { belowZero: 1 } }, true);
  }
  if (red.length > 0) player.inRed = red;
  else delete player.inRed;
}
