/**
 * What keeps the economy of a world within bounds for centuries: a sector has room for so
 * much and no more, products grow old, and nobody stays first for ever. All of it comes in
 * little by little (`ramp`), from nothing in the first decades: while it is nothing, no
 * number changes and nothing is drawn, as if this module were not there.
 * Only the figures are here; how a company comes to be overtaken is in challenges.ts.
 */
import { addMonths } from './calendar';
import type { LongParams } from './datapack';
import type { Company, Day, World } from './types';
import { companiesById } from './util';

export const DAYS_PER_MONTH = 365.2425 / 12;
/** Quality of an average product: age brings the best of them down towards it. */
const AVERAGE = 0.5;

const paramsOf = (w: World): LongParams => w.pack.params.model.long;

/** How far today is between the two, in years from when these rules began for this world: 0 before, 1 after. */
function progress(w: World, [from, to]: readonly [number, number]): number {
  const since = paramsOf(w).fromDay ?? w.startDay;
  // To the day: nothing yet on the last anniversary without.
  const first = addMonths(since, 12 * from);
  if (w.day <= first) return 0;
  return Math.min(1, (w.day - first) / (addMonths(since, 12 * to) - first));
}

/** What `ramp` said last, and of which day and numbers: every price asks for it, and it changes once a day. */
const ramps = new WeakMap<World, { day: Day; from: Day; over: LongParams['ramp']; value: number }>();

/** How much of what keeps the economy within bounds counts today, 0..1. */
export function ramp(w: World): number {
  const { fromDay, ramp: over } = paramsOf(w);
  const from = fromDay ?? w.startDay;
  const known = ramps.get(w);
  if (known !== undefined && known.day === w.day && known.from === from && known.over === over) return known.value;
  const value = progress(w, over);
  ramps.set(w, { day: w.day, from, over, value });
  return value;
}

/** The part of the long-run growth of markets that is left today: it fades to nothing. */
export const marketGrowthLeft = (w: World): number => 1 - progress(w, paramsOf(w).marketsFade);

/**
 * Notes, once a month and before anything reads it, the part of its market that the
 * companies of each sector sell for, all together. Kept in the world, and not worked out
 * when asked: prices read it, and must be the same after a game is saved and opened again.
 */
export function noteSectorShares(w: World): void {
  if (ramp(w) === 0) return;
  for (const { id } of w.pack.sectors) w.markets[id]!.sold = 0;
  for (const { sectorId, marketShare } of companiesById(w)) w.markets[sectorId]!.sold! += marketShare;
}

/** How empty a sector is, 0..1: nothing from `thinBelow` of its market sold, all when nobody sells. */
export function emptiness(w: World, sectorId: string): number {
  const { thinBelow } = paramsOf(w).room;
  const { sold } = w.markets[sectorId]!;
  return thinBelow > 0 && sold !== undefined ? Math.max(0, 1 - sold / thinBelow) : 0;
}

/**
 * Whether the company sells most of what its whole sector sells (`room.holdsUpFrom`), so that without it hardly anybody would be there to take its customers. Those with shares of it do not close it for a loss, and look for somebody to
 * buy it or to lead it better; without this the last of the large ones was gone in a day, with hundreds of millions in cash, and whoever was left, a hundredth of the sector, took from five to fifteen years to fill it again.
 */
export function holdsUpSector(w: World, c: Company): boolean {
  const { holdsUpFrom } = paramsOf(w).room, sold = w.markets[c.sectorId]?.sold;
  return holdsUpFrom !== undefined && sold !== undefined && c.marketShare > holdsUpFrom * sold;
}

/**
 * What the room left in the sector adds to the monthly growth of a company, or takes from
 * it. In a crowded one everybody loses customers to the others; room is taken by those
 * already on their way, and a start-up finds it neither easier nor harder, unless there
 * is hardly anybody left: then everyone who sells grows, and the sector comes back to life.
 */
export function roomPush(w: World, c: Company): number {
  const on = ramp(w);
  const { sold } = w.markets[c.sectorId]!;
  if (on === 0 || sold === undefined) return 0;
  const { from, push, max, thinPush } = paramsOf(w).room;
  const beyond = sold - from;
  const grown = c.stage === 'growth' || c.stage === 'mature' || c.stage === 'decline';
  const room = beyond > 0 || grown ? -Math.min(max, Math.max(-max, push * beyond)) : 0;
  return on * (room + thinPush * emptiness(w, c.sectorId));
}

/**
 * What that does to the price of a company: the room there is lasts for years and everybody
 * can see it, so that some months of it (`room.foreseen`) are paid for already. Without
 * it, whoever followed the sales in a sector filling up would find every price behind.
 */
export function roomOnPrice(w: World, c: Company): number {
  const push = roomPush(w, c);
  return push === 0 ? 1 : (1 + push) ** paramsOf(w).room.foreseen;
}

/** How many times the usual companies are born in the sector: more where there is hardly anybody. */
export function birthsFactor(w: World, sectorId: string): number {
  const on = ramp(w);
  return on === 0 ? 1 : 1 + on * paramsOf(w).room.thinBirths * emptiness(w, sectorId);
}

/** What age takes this month from the product of an established company: a part of what the idea it was born from has above the average. */
export function productAgeing(w: World, c: Company): number {
  const on = ramp(w);
  return on === 0 ? 0 : on * paramsOf(w).ageingM * c.maturity * Math.max(0, c.quality - c.polish - AVERAGE);
}

/** Part of its customers a company that has been overtaken loses this month, on top of the rest. */
export function customersLost(w: World, c: Company): number {
  const { challenge } = c;
  if (challenge === undefined || w.day < challenge.fallsOn || w.day >= challenge.endsOn) return 0;
  return paramsOf(w).overtaken.lossM * (1 - challenge.answer);
}

/**
 * What a challenge does to what the company goes for, from the day everybody sees it
 * coming: investors take for lost a part of the customers it usually costs. By what is
 * public alone, the usual length and not its own, from the day the fall is told, and not
 * how it is answering, so that the price tells nothing more. What the company has in cash
 * is not touched: it is worth what it is.
 */
export function challengeOnPrice(w: World, c: Company): number {
  const { challenge } = c;
  if (challenge === undefined) return 1;
  const { lossM, months: [least, most], foreseen } = paramsOf(w).overtaken;
  const usual = (least + most) / 2;
  const gone = challenge.fallen ? (w.day - challenge.fallsOn) / DAYS_PER_MONTH : 0;
  return (1 - lossM) ** (foreseen * Math.max(0, usual - gone));
}
