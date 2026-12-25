/**
 * A stretch of a saved game, played by a player who does a little of everything, always the same:
 * what two engines make of the same save can then be compared. It asks everything of the engine it is
 * given, so that it can run with one that was published before.
 */
import { createHash } from 'node:crypto';
import type { Command, CommandResult, World } from '../../src/engine/types';

export interface AnyEngine {
  deserialize: (text: string) => World;
  serialize: (w: World) => string;
  advanceDays: (w: World, days: number) => unknown;
  applyCommand: (w: World, command: Command) => CommandResult;
}

/** What versions after 8 have added to a world: left out, for it to be compared with one of version 8. */
const ADDED_TO_WORLD = ['nextWorkId', 'setbacks'];
const ADDED_TO_PLAYER = ['jobOffers', 'applications', 'delegated', 'seenSetbacks'];

/** Everything there is in the world but its data pack and the number of its version. */
export function fingerprintOf8(w: World): string {
  const without = (record: object, fields: string[]) => Object.fromEntries(Object.entries(record).filter(([key]) => !fields.includes(key)));
  const player = w.player === null ? null : without(w.player, ADDED_TO_PLAYER);
  return createHash('sha256').update(JSON.stringify({ ...without(w, ADDED_TO_WORLD), pack: null, version: 0, player })).digest('hex');
}

/** What the player does on the nth day; the answers are part of what is compared. */
function movesOf(w: World, n: number): Command[] {
  const moves: Command[] = [];
  const me = w.playerId!;
  for (const motionId of w.attention.motionIds) moves.push({ c: 'castVote', motionId, vote: motionId % 3 === 0 ? 'no' : 'yes' });
  const mine = w.companyIds.filter((id) => (w.companies[id]!.shares[me] ?? 0) > 0);
  const seated = w.companyIds.filter((id) => w.companies[id]!.board?.seats.some(({ personId }) => personId === me));
  const listed = w.companyIds.filter((id) => w.companies[id]!.listed);
  if (n % 30 === 5 && listed.length > 0) {
    moves.push({ c: 'tradeListed', companyId: listed[n % listed.length]!, side: 'buy', shares: 5 });
    for (const companyId of mine) moves.push({ c: 'tradeListed', companyId, side: 'sell', shares: 2 });
  }
  for (const bidId of w.attention.bidIds) moves.push(bidId % 2 === 0 ? { c: 'refuseBid', bidId } : { c: 'acceptBid', bidId, shares: 1 });
  if (n % 90 === 20) for (const companyId of mine) moves.push({ c: 'proposeMotion', companyId, kind: 'dividend' });
  if (n % 90 === 50) for (const companyId of mine) moves.push({ c: 'proposeCourse', companyId, course: n % 180 === 50 ? 'growth' : 'profit' });
  if (n === 100) for (const companyId of mine) moves.push({ c: 'proposeMotion', companyId, kind: 'replaceCeo' });
  if (n % 7 === 0) {
    for (const id of seated) for (const motionId of w.companies[id]!.pendingMotionIds.slice(0, 1)) moves.push({ c: 'deferItem', motionId });
  }
  if (n === 300 || n === 420) for (const companyId of seated) moves.push({ c: 'leaveSeat', companyId, what: 'chair' });
  if (n === 330) for (const companyId of seated) moves.push({ c: 'standForChair', companyId });
  if (n === 600) for (const companyId of seated) moves.push({ c: 'leaveSeat', companyId, what: 'seat' });
  return moves;
}

/**
 * Plays that many days of the save, saving and opening it again every so many: the world it comes to, and what
 * the player was answered. `first` is done to the world as soon as it is opened.
 */
export function playOn(
  engine: AnyEngine, text: string, days: number, reloadEvery: number | null, first: (w: World) => void = () => {},
): { w: World; answers: Record<string, number> } {
  let w = engine.deserialize(text);
  first(w);
  const answers: Record<string, number> = {};
  for (let n = 1; n <= days; n++) {
    for (const command of movesOf(w, n)) {
      const result = engine.applyCommand(w, command);
      const key = `${command.c} ${result.ok ? 'ok' : result.error}`;
      answers[key] = (answers[key] ?? 0) + 1;
    }
    engine.advanceDays(w, 1);
    if (reloadEvery !== null && n % reloadEvery === 0) w = engine.deserialize(engine.serialize(w));
  }
  return { w, answers };
}
