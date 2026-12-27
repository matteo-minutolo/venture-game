/**
 * Fame: how well a person is known for what they have done. Public, exact and the
 * same for everybody; it is `Person.repIndustry`, always read through `fameOf`. It
 * comes from results and drifts back to the centre. Nothing here writes a price or
 * a belief of the market: fame reaches a company through what later tasks read.
 */
import { abilityOf } from './abilities';
import { hash01 } from './rng';
import { richestPersons } from './rankings';
import { inStars, movedBy, noted } from './marks';
import type { TraitMark } from './marks';
import { leverOf } from './traits';
import { ABILITIES } from './types';
import type { Company, Id, World } from './types';
import { annualProfit, revenueByYear } from './valuation';

/** What tells the fame of a person from the other things drawn from the seed and their id. */
const FAME_DRAW = 8;
/** A year in post, before a year of the company counts as the CEO's. */
const DAYS_IN_POST = 365;

/** The fame of a person, 0..1; that of somebody average for nobody. */
export function fameOf(w: World, personId: Id | null | undefined): number {
  const person = personId == null ? undefined : w.persons[personId];
  return person === undefined ? w.pack.params.fame.centre : person.repIndustry;
}

/** Fame in stars, 1 to 5 by halves. */
export function fameStars(fame: number): number {
  return Math.round((1 + 4 * fame) * 2) / 2;
}

/**
 * What a fame brings in sales each month to a young company it leads: the rate that,
 * month upon month, makes the yearly gain of its stars (`team.effects.fameSalesY`).
 */
export function fameSalesM(w: World, fame: number): number {
  const table = w.pack.params.team.effects.fameSalesY;
  const at = Math.min(1, Math.max(0, fame)) * (table.length - 1);
  const star = Math.min(table.length - 2, Math.floor(at));
  const yearly = table[star]! + (at - star) * (table[star + 1]! - table[star]!);
  return (1 + yearly) ** (1 / 12) - 1;
}

/** What somebody new to the world starts with: from the seed and their id, never from the generator. */
export function initialFame(w: World, personId: Id): number {
  const [lo, hi] = w.pack.params.fame.initial;
  return lo + (hi - lo) * hash01(w.seed, personId, FAME_DRAW);
}

/**
 * Fame after a gain. Above `gainsShrinkAbove` each success adds less than the one before,
 * down to `gainAtTop` of it at the very top: the best known are heard of already, and five
 * stars take a long run of successes. A gain counts the same all at once or in many small ones.
 */
function gained(w: World, fame: number, gain: number): number {
  const { gainsShrinkAbove: knee, gainAtTop } = w.pack.params.fame;
  const rest = gain - Math.max(0, knee - fame);
  if (rest <= 0 || gainAtTop === 1) return Math.min(1, fame + gain);
  // The part that counts falls in a straight line from the knee to the top; it would come to nothing a little beyond it.
  const nothing = knee + (1 - knee) / (1 - gainAtTop);
  return Math.min(1, nothing - (nothing - Math.max(fame, knee)) * Math.exp(-rest / (nothing - knee)));
}

/** By how much something that happens to somebody changes their fame, within 0..1; what is lost is lost in full, however high. By character it counts more, or less. */
export function fameChange(w: World, personId: Id, delta: number): number {
  const fame = fameOf(w, personId);
  return moved(w, fame, delta * (1 + leverOf(w, personId, delta > 0 ? 'fameUp' : 'fameDown', null))) - fame;
}

const moved = (w: World, fame: number, delta: number) => (delta > 0 ? gained(w, fame, delta) : Math.max(0, fame + delta));

/** Changes the fame of a living person by something that has happened to them; of the player, says which of their traits have made more or less of it. */
export function bumpFame(w: World, personId: Id, delta: number): TraitMark[] {
  const person = w.persons[personId];
  if (person === undefined || person.deathDay !== null) return [];
  const before = person.repIndustry;
  const after = () => moved(w, before, delta * (1 + leverOf(w, personId, delta > 0 ? 'fameUp' : 'fameDown', null)));
  const marks = personId === w.playerId ? noted(w, 'fame', movedBy(w, () => inStars(after()))) : [];
  person.repIndustry = after();
  return marks;
}

/** Lead fame of a company, 0..1: mostly its CEO's, partly its Chair's (the CEO again without a Chair). */
export function leadFame(w: World, c: Company): number {
  const { chairFameWeight } = w.pack.params.team.effects;
  const ceo = fameOf(w, c.ceoId);
  const chairId = c.board?.chairId ?? null;
  return chairId === null ? ceo : (1 - chairFameWeight) * ceo + chairFameWeight * fameOf(w, chairId);
}

export type FameEvent = 'ipo' | 'soldWell' | 'bankrupt' | 'liquidated';

/**
 * What happens to a company is the doing of those at its top: all of it the CEO's,
 * part of it the Chair's and each executive's. Whoever holds two of those posts
 * counts once, for the higher one. Of the player it says which of their traits have told on it.
 */
export function onCompanyEvent(w: World, c: Company, event: FameEvent): TraitMark[] {
  const { events, chairShare, execShare } = w.pack.params.fame;
  const change = events[event];
  const counted = [c.ceoId];
  const marks = bumpFame(w, c.ceoId, change);
  const also = (personId: Id, share: number): void => {
    if (counted.includes(personId)) return;
    counted.push(personId);
    marks.push(...bumpFame(w, personId, share * change));
  };
  const chairId = c.board?.chairId ?? null;
  if (chairId !== null) also(chairId, chairShare);
  for (const exec of Object.values(c.execs)) if (exec !== null) also(exec.personId, execShare);
  return marks;
}

/** Whether the company has had a good year under who has led it for all of it: no trouble, and a profit or more sales. */
export function hasLedWell(w: World, c: Company): boolean {
  if (w.day - c.ceoSinceDay < DAYS_IN_POST) return false;
  const sales = revenueByYear(c.history);
  return c.distressMonths === 0 && (annualProfit(c) > 0 || (sales !== null && sales.last > sales.before));
}

/** What a year at the head of the company brings its CEO, once they have led it for a year. */
function yearAtTheHead(w: World, c: Company): number {
  if (w.day - c.ceoSinceDay < DAYS_IN_POST) return 0;
  const { healthyCeo, doubled } = w.pack.params.fame.yearly;
  const sales = revenueByYear(c.history);
  const twice = sales !== null && sales.last >= 2 * sales.before;
  return (hasLedWell(w, c) ? healthyCeo : 0) + (twice ? doubled : 0);
}

/**
 * Each 1 January: what the year brought to those who lead companies and to the
 * richest, then everybody's drift towards the centre, then a point of the player's
 * career. It draws nothing at random.
 */
export function stepFameYear(w: World): void {
  const { fame } = w.pack.params;
  for (const id of w.companyIds) {
    const c = w.companies[id]!;
    const gain = yearAtTheHead(w, c);
    if (gain !== 0) bumpFame(w, c.ceoId, gain);
  }
  for (const { personId } of richestPersons(w, Math.max(1, Math.round(fame.richListPerCompany * w.companyIds.length)))) {
    bumpFame(w, personId, fame.yearly.richList);
  }
  // Each on their own: the order does not matter.
  for (const person of Object.values(w.persons)) {
    // With time alone it goes the same way for all.
    if (person.deathDay === null) person.repIndustry = moved(w, person.repIndustry, fame.driftY * (fame.centre - person.repIndustry));
  }
  if (w.playerId !== null && w.player !== null) {
    const { playerId: personId } = w;
    w.player.careerHistory.push({ day: w.day, personId, fame: fameOf(w, personId), abilities: ABILITIES.map((ability) => abilityOf(w, personId, ability).now) });
  }
}
