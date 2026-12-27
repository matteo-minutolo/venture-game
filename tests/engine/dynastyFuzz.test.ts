/**
 * Families that go on for as long as there is somebody: who is played dies as anybody does, and now and then on a day like any other, whoever comes next is gone on as, and something of everything is tried
 * meanwhile. The world stays whole, every day of it, and nobody dies without a sign. By hand: DYNASTY_YEARS and DYNASTY_SEEDS (from-to) for hundreds of years over many worlds.
 */
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { yearsBetween } from '../../src/engine/calendar';
import { setExtra } from '../../src/engine/columns';
import { dynastyStory } from '../../src/engine/dynastyStory';
import { PLAYED } from '../../src/engine/health';
import { checkInvariants } from '../../src/engine/invariants';
import { totalCash, transfer } from '../../src/engine/ledger';
import { applyCommand } from '../../src/engine/player';
import { hash01 } from '../../src/engine/rng';
import { deserialize, serialize } from '../../src/engine/save';
import * as succession from '../../src/engine/succession';
import { advanceDay } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Command, Ill, World } from '../../src/engine/types';
import { headerView, storyView } from '../../src/engine/views';
import { it as words } from '../../src/i18n/it';
import { moves as bonds } from './fuzz/bonds';
import { moves as chair } from './fuzz/chair';
import { moves as estates } from './fuzz/estate';
import { moves as family } from './fuzz/family';
import { moves as founding } from './fuzz/founding';
import { moves as holding } from './fuzz/holding';
import { moves as jobs } from './fuzz/jobs';
import { moves as mandate } from './fuzz/mandate';
import { moves as proposals } from './fuzz/proposals';
import { moves as trades } from './fuzz/trades';
import { moves as votes } from './fuzz/votes';
import { smallWorld, withPlayer } from './helpers';

vi.mock('../../src/engine/succession', { spy: true });
beforeAll(() => void (PLAYED.mayDie = true));
afterAll(() => void (PLAYED.mayDie = false));

const ALL = [votes, trades, proposals, chair, jobs, mandate, founding, bonds, family, holding, estates];
const YEARS = Number(process.env.DYNASTY_YEARS ?? 25);
const [FROM, TO] = (process.env.DYNASTY_SEEDS ?? '961-962').split('-').map(Number) as [number, number];

it.each(Array.from({ length: TO - FROM + 1 }, (_, i) => FROM + i))('seed %d', (seed) => {
  let w: World = withPlayer('large', { world: smallWorld(seed, 0.015) });
  const u = (...key: number[]) => hash01(seed, w.day, ...key, 9_967);
  const count = { killed: 0, own: 0, signs: 0 };
  // Every other one begins as a game of before, with somebody very old and nobody of theirs.
  if (seed % 2 === 0) {
    const me = w.persons[w.playerId!]!;
    me.birthDay = w.day - 150 * 366;
    setExtra(me, 'kin', { parents: [], partners: [], children: [] });
    w.dynasty!.grace = {};
  }
  const whole = (what: string) => {
    const problems = checkInvariants(w);
    if (problems.length > 0) throw new Error(`seed ${seed}, day ${w.day}, ${what}: ${problems.join('; ')}`);
  };
  const run = (cmd: Command) => {
    // In two worlds of three nobody retires: who is played dies there.
    if (cmd.c === 'retire' && seed % 3 !== 0) return;
    const before = totalCash(w), result = applyCommand(w, cmd);
    whole(JSON.stringify(cmd));
    if (cmd.c === 'chooseHeir' || cmd.c === 'retire') expect(totalCash(w)).toBe(before);
    if (!result.ok) expect(words.errors[result.error], result.error).toMatch(/\S/);
  };
  const end = w.day + Math.floor(365.2425 * YEARS);
  let ills: readonly Ill[] = [];
  while (w.day < end) {
    const isOn = w.passing === null && !w.player!.gameOver;
    if (isOn && u(1) < 1 / 200) transfer(w, WORLD, w.playerId!, 5_000_000_00, 'seed');
    // On a day like any other, now and then, whoever it is.
    const isKilled = isOn && u(2) < 1 / 9_000;
    if (isKilled) vi.mocked(succession.isHeadDead).mockImplementationOnce((one) => {
      one.persons[one.playerId!]!.deathDay = one.day;
      return true;
    });
    const { playerId } = w, heads = w.dynasty!.heads.length, before = w.persons[playerId!]!.ills ?? [];
    advanceDay(w);
    if (w.day % 7 === 0 || w.passing !== null || w.dynasty!.heads.length > heads) whole('the day over');
    const hasDied = w.passing?.deadId === playerId || (isOn && w.dynasty!.ended !== undefined);
    if (isKilled) count.killed++;
    else if (hasDied) {
      count.own++;
      // Very ill until that day, and ill before.
      expect(before.some(({ id }) => id === 'lastStretch')).toBe(true);
      const first = ills.find(({ id }) => id === 'serious')?.since ?? Infinity;
      expect(w.day - first).toBeGreaterThanOrEqual(yearsBetween((w.persons[playerId!] ?? w.past[playerId!])!.birthDay, w.day) >= 90 ? 58 : 180);
      count.signs++;
    }
    if (before.some(({ id }) => id === 'serious') || before.length === 0) ills = before;
    if (!w.player!.gameOver) {
      if (w.passing !== null) estates(w, run, u);
      else if (u(3) < 0.05) for (const [i, moves] of ALL.entries()) if (u(4, i) < 0.3 && !w.player!.gameOver && w.passing === null) moves(w, run, u);
      if (isOn && w.dynasty!.grace !== undefined && w.dynasty!.grace.came !== true && u(5) < 1 / 300) run({ c: 'recogniseHeirs', names: [{ firstName: 'Ada', sex: 'f' }, { firstName: 'Elio', sex: 'm' }] });
    }
    if (u(6) < 1 / 700 || w.passing !== null) {
      const text = serialize(w);
      w = deserialize(text);
      expect(serialize(w)).toBe(text);
    }
    if (w.player!.gameOver && w.day < end - 800) break;
  }
  // With the game over the world goes on by itself.
  if (w.player!.gameOver) for (let day = 0; day < 750; day++) advanceDay(w);
  whole('the end');
  const story = dynastyStory(w), { heads, ended } = w.dynasty!;
  expect(story.map(({ personId }) => personId)).toEqual(heads.map(({ personId }) => personId));
  expect(storyView(w, w.playerId!)!.chapters).toHaveLength(heads.length);
  expect(headerView(w, w.playerId!).gameOver).toBe(w.player!.gameOver);
  if (process.env.DYNASTY_YEARS !== undefined) process.stderr.write(`${seed}: until ${Math.round((w.day - w.startDay) / 365)}y, ${heads.length} heads (${heads.map(({ why }) => why[0]).join('')}), ${JSON.stringify(count)}, over ${w.player!.gameOver}, ended ${ended !== undefined}\n`);
}, 3_600_000);
