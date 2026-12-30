/**
 * The world is whole after every command of the player, not only after every day: a
 * game can be saved at any moment. A player with a lot of money does a bit of
 * everything in a real world, and the invariants are checked after each command.
 */
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { loadDataPack } from '../../src/engine/datapack';
import { checkInvariants } from '../../src/engine/invariants';
import { transfer } from '../../src/engine/ledger';
import { addPlayer, applyCommand } from '../../src/engine/player';
import { hash01 } from '../../src/engine/rng';
import { deserialize, serialize } from '../../src/engine/save';
import { advanceDay } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Command, World } from '../../src/engine/types';
import { createWorld } from '../../src/engine/worldgen';
import { moves as bonds } from './fuzz/bonds';
import { moves as chair } from './fuzz/chair';
import { moves as character } from './fuzz/character';
import { moves as estate } from './fuzz/estate';
import { moves as houses } from './fuzz/houses';
import { moves as family } from './fuzz/family';
import { moves as founding } from './fuzz/founding';
import { moves as holding } from './fuzz/holding';
import { moves as jobs } from './fuzz/jobs';
import { moves as life } from './fuzz/life';
import { moves as mandate } from './fuzz/mandate';
import { moves as proposals } from './fuzz/proposals';
import { moves as publicLife } from './fuzz/publicLife';
import { moves as setbacks } from './fuzz/setbacks';
import { moves as study } from './fuzz/study';
import { moves as trades } from './fuzz/trades';
import { moves as votes } from './fuzz/votes';
import { PLAYER } from './helpers';

/** What the player does each day, in this order: a new kind of command joins with a file of its own in `fuzz/`. */
const TOPICS = [votes, trades, proposals, chair, jobs, mandate, setbacks, founding, study, character, life, bonds, family, holding, estate, houses, publicLife];

/** Plays `days` days; returns how many commands of each kind were carried out, and what the player ended with. */
function play(seed: number, days: number, offersPerYear?: number, isPublic = false) {
  const pack = loadDataPack(rawFittizioIt);
  if (isPublic) pack.params.publicLife.reach = 'world';
  const w: World = createWorld(pack, { seed, scale: 0.04 });
  if (offersPerYear !== undefined) w.pack.params.jobs.offersPerYear = offersPerYear;
  const player = addPlayer(w, { ...PLAYER, start: 'large' });
  transfer(w, WORLD, player, 200_000_000_00, 'seed');
  w.pack.params.lifestyles = [0, 0, 0];
  // Known by many: or nobody would want them.
  if (isPublic) Object.assign(w.persons[player]!, { repPublic: 0.8 });
  const done: Record<string, number> = {};
  let boardVotes = 0;
  let withDelegates = 0;
  const u = (...key: number[]) => hash01(w.seed, w.day, ...key, 991);
  const SAVED: readonly Command['c'][] = ['foundCompany', 'setLogo', 'addOwnMoney', 'closeCompany', 'startCourse', 'leaveCourse', 'meetSomebody', 'marry', 'separate', 'foundHolding', 'contribute', 'handUp', 'mergeHoldings', 'dissolveHolding', 'takeBranch'];
  const run = (cmd: Command) => {
    const motion = cmd.c === 'castVote' ? w.motions[cmd.motionId] : undefined;
    const before = Object.keys(motion?.votes ?? {}).length;
    const result = applyCommand(w, cmd);
    expect(checkInvariants(w), `day ${w.day}, after ${JSON.stringify(cmd)}`).toEqual([]);
    // What a founder or a student leaves behind must be able to be saved there and then, and come back the same.
    if (SAVED.includes(cmd.c)) expect(JSON.stringify(deserialize(serialize(w))), cmd.c).toBe(JSON.stringify(w));
    if (!result.ok) return;
    done[cmd.c] = (done[cmd.c] ?? 0) + 1;
    if (motion?.body !== 'board') return;
    boardVotes += 1;
    if (Object.keys(motion.votes).length - before > 1) withDelegates += 1;
  };

  for (let d = 0; d < days && !w.player!.gameOver; d++) {
    advanceDay(w);
    // After every day too: what the day settles of the player's (offers answered, bids, rounds closed) must leave the world whole.
    expect(checkInvariants(w), `day ${w.day}`).toEqual([]);
    for (const moves of TOPICS) moves(w, run, u);
  }
  const seats = Object.values(w.companies)
    .flatMap((c) => c.board?.seats ?? []).filter((seat) => seat.personId === player || seat.holderId === player);
  return { w, done, boardVotes, withDelegates, seats: seats.length, delegates: seats.filter((seat) => seat.personId !== player).length };
}

describe('invariants hold after every command', () => {
  it.each([62, 64])('in a real world where the player does a bit of everything (seed %i)', (seed) => {
    const { done, boardVotes, withDelegates } = play(seed, 300);
    // The game was really played: hundreds of commands, votes on boards among them, some cast for several seats.
    const all = Object.values(done).reduce((sum, n) => sum + n, 0);
    expect(all).toBeGreaterThan(300);
    for (const c of ['castVote', 'subscribeRound', 'tradeListed', 'offerBuyPrivate', 'proposeCourse'] as const) {
      expect(done[c] ?? 0, c).toBeGreaterThan(0);
    }
    expect(boardVotes).toBeGreaterThan(10);
    expect(withDelegates).toBeGreaterThan(0);
  }, 300_000);

  it('on the boards where the player sits: standing, naming, putting off, ordering, leaving', () => {
    // An item that may be put off is rare: in one world alone there may be none.
    const games = [play(703, 500).done, play(716, 500).done];
    for (const c of ['standForChair', 'proposeMotion', 'deferItem', 'orderItems', 'leaveSeat'] as const) {
      expect(games.reduce((sum, done) => sum + (done[c] ?? 0), 0), c).toBeGreaterThan(0);
    }
  }, 300_000);

  it('in the posts they are offered, ask for and leave', () => {
    // Few offers come to who is not well known: here somebody thinks of them each month.
    const games = [play(708, 500, 12).done, play(713, 500, 12).done];
    for (const c of ['answerJobOffer', 'applyFor', 'withdrawApplication', 'resign', 'retakeSeat'] as const) {
      expect(games.reduce((sum, done) => sum + (done[c] ?? 0), 0), c).toBeGreaterThan(0);
    }
  }, 300_000);

  it('as a founder, of companies that they lead or have led, and close', () => {
    // One may be closed at once only while it is all theirs: in some worlds that never falls on a day on which they would.
    const games = [play(720, 500).done, play(721, 500).done];
    for (const c of ['foundCompany', 'setLogo', 'addOwnMoney', 'closeCompany'] as const) {
      expect(games.reduce((sum, done) => sum + (done[c] ?? 0), 0), c).toBeGreaterThan(0);
    }
  }, 300_000);

  it('as somebody who meets people, courts, marries and parts', () => {
    // It takes most of a year to come to a wedding: few of those end within the same game.
    const games = [play(715, 500).done, play(716, 500).done];
    for (const c of ['meetSomebody', 'court', 'marry', 'separate'] as const) {
      expect(games.reduce((sum, done) => sum + (done[c] ?? 0), 0), c).toBeGreaterThan(0);
    }
  }, 300_000);

  it('as a student, who now and then leaves', () => {
    const { w, done } = play(713, 700);
    for (const c of ['startCourse', 'leaveCourse'] as const) expect(done[c] ?? 0, c).toBeGreaterThan(0);
    expect(w.persons[w.playerId!]!.studied?.length ?? 0).toBeGreaterThan(0);
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
  }, 300_000);

  it('as somebody known by everybody, who sells their face and buys that of others', () => {
    const games = [play(722, 500, undefined, true).done, play(724, 500, undefined, true).done];
    for (const c of ['setProfile', 'nameTerms', 'signFace', 'keepFace', 'leaveFace'] as const) {
      expect(games.reduce((sum, done) => sum + (done[c] ?? 0), 0), c).toBeGreaterThan(0);
    }
  }, 300_000);

  it('and the same commands give the same world', () => {
    const [a, b] = [play(63, 120), play(63, 120)];
    expect(JSON.stringify(a.w)).toBe(JSON.stringify(b.w));
  }, 300_000);
});
