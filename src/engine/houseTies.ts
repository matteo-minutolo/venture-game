/**
 * Alliances and feuds between great families: how each begins, what keeps it alive, how it ends, and the only thing that comes of it, how inclined one is towards the other (`houseLean`), read by bonds.ts inside
 * what everybody asks already. No action is there because of a tie: it tips what would have been decided anyway, and never against a clear interest.
 */
import { addMonths } from './calendar';
import { tellHouse } from './greatHouses';
import { houseOf, isHouse } from './houses';
import type { CommandResult, ErrorCode, HouseCommand, HouseReason, HouseTie, Id, World } from './types';

const refuse = (error: ErrorCode): CommandResult => ({ ok: false, error });

export function tieBetween(w: World, one: Id, other: Id): HouseTie | null {
  const [a, b] = one < other ? [one, other] : [other, one];
  return w.houseTies.find((tie) => tie.a === a && tie.b === b) ?? null;
}

/** Those of a family, with the other of each. */
export const tiesWith = (w: World, familyId: Id): { withId: Id; tie: HouseTie }[] =>
  w.houseTies.flatMap((tie) => (tie.a === familyId ? [{ withId: tie.b, tie }] : tie.b === familyId ? [{ withId: tie.a, tie }] : []));

/**
 * What there is between their families adds to how inclined the first is towards the second: `HouseParams.ties.lean`, below zero for a feud; nothing if there is nothing, or if they are of the same. `thinks`: what
 * the first thinks of the second, where somebody keeps it: who thinks enough the other way has a mind of their own.
 */
export function houseLean(w: World, from: Id, to: Id, thinks = 0): number {
  // Of almost every world and almost everybody: asked many times a day.
  if (w.houseTies.length === 0) return 0;
  const one = houseOf(w, from), other = one === null ? null : houseOf(w, to);
  if (one === null || other === null || one === other) return 0;
  const tie = tieBetween(w, one, other);
  if (tie === null) return 0;
  const { lean, ownMind } = w.pack.params.houses.ties, way = tie.kind === 'alliance' ? 1 : -1;
  return thinks * way <= -ownMind ? 0 : way * lean;
}

/** From today the two are allies, or at feud: in place of what there was between them, if it was something else; and if it was the same, for as long again from today. Nothing between who is no great family. */
export function makeTie(w: World, one: Id, other: Id, kind: HouseTie['kind'], why: HouseReason, personIds: readonly Id[] = []): boolean {
  if (one === other || !isHouse(w, one) || !isHouse(w, other)) return false;
  const { allianceYears, feudYears } = w.pack.params.houses.ties, until = addMonths(w.day, 12 * (kind === 'alliance' ? allianceYears : feudYears));
  const before = tieBetween(w, one, other);
  if (before?.kind === kind) {
    before.until = Math.max(before.until, until);
    return true;
  }
  const [a, b] = one < other ? [one, other] : [other, one];
  w.houseTies = [...w.houseTies.filter((tie) => tie !== before), { a, b, kind, since: w.day, until, why, personIds: [...personIds] }].sort((x, y) => x.a - y.a || x.b - y.b);
  tellHouse(w, kind === 'alliance' ? 'allianceMade' : 'feudBegun', a, { why }, { withId: b });
  return true;
}

/** There is nothing between the two any more. */
export function endTie(w: World, tie: HouseTie, how: 'time' | 'peace' | 'gone'): void {
  if (!w.houseTies.includes(tie)) return;
  w.houseTies = w.houseTies.filter((one) => one !== tie);
  tellHouse(w, 'houseTieOver', tie.a, { tie: tie.kind, how }, { withId: tie.b });
}

export function endTiesOf(w: World, familyId: Id): void {
  for (const { tie } of tiesWith(w, familyId)) endTie(w, tie, 'gone');
}

/**
 * Each first of the month: what has come to its end is over. STUB of Task 25 for the rest: a marriage that goes on between the two keeps an alliance alive, and years as partners begin one; and who calls `makeTie`,
 * from where a company is taken against votes, a head is sent away, a marriage ends, an heir feels left out.
 */
export function stepTiesMonth(w: World): void {
  for (const tie of w.houseTies) if (tie.until <= w.day) endTie(w, tie, 'time');
}

/** STUB of Task 25. What can be told already is: to whom one may not ask. */
export function carryOutTie(w: World, playerId: Id, cmd: HouseCommand): CommandResult {
  const mine = houseOf(w, playerId), { familyId } = cmd;
  if (mine === null || familyId === mine || !isHouse(w, familyId)) return refuse('notAHouse');
  const tie = tieBetween(w, mine, familyId);
  if (cmd.c === 'offerPeace') return refuse(tie?.kind === 'feud' ? 'wontHear' : 'noFeud');
  return refuse(tie === null ? 'nothingInCommon' : 'houseTied');
}
