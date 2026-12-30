/** A dynasty played by somebody who tries everything: heirs of any age, from three on, who come after who dies on any day, or retires; everything is done, or refused in words, and the world stays whole. */
import { expect, it, vi } from 'vitest';
import { setExtra } from '../../src/engine/columns';
import { checkInvariants } from '../../src/engine/invariants';
import { totalCash, transfer } from '../../src/engine/ledger';
import { applyCommand } from '../../src/engine/player';
import { hash01 } from '../../src/engine/rng';
import { deserialize, serialize } from '../../src/engine/save';
import * as health from '../../src/engine/health';
import { isMonthStart } from '../../src/engine/calendar';
import * as succession from '../../src/engine/succession';
import { beginPopularity } from '../../src/engine/publicLife';
import { advanceDay } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Command, World } from '../../src/engine/types';
import { it as words } from '../../src/i18n/it';
import { moves as bonds } from './fuzz/bonds';
import { moves as chair } from './fuzz/chair';
import { moves as estates } from './fuzz/estate';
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
import { addLegacy, smallWorld, withPlayer } from './helpers';

vi.mock('../../src/engine/health', { spy: true });
vi.mock('../../src/engine/succession', { spy: true });

/**
 * Who is played dies on the next day: as it will be, on the first of a month, among those whom health.ts says have died; and, for there to be other days, at the end of any other.
 */
function dieTomorrow(w: World): void {
  const me = w.playerId!;
  if (isMonthStart(w.day + 1)) vi.mocked(health.stepHealthMonth).mockImplementationOnce((one) => {
    one.persons[me]!.deathDay = one.day;
    return [me];
  });
  else vi.mocked(succession.isHeadDead).mockImplementationOnce((one) => {
    one.persons[me]!.deathDay = one.day;
    return true;
  });
}

const ALL = [votes, trades, proposals, chair, jobs, mandate, setbacks, founding, study, life, bonds, family, holding, estates, houses, publicLife];
const DAYS = Number(process.env.SUCCESSION_DAYS ?? 400);

it.each([[841, false], [842, false], [843, false], [844, true]])('seed %d, and public life: %s', (seed, isPublic) => {
  let w: World = withPlayer('large', { world: smallWorld(seed, 0.04) });
  if (isPublic) { w.pack.params.publicLife.reach = 'world'; beginPopularity(w); }
  const { daughter } = addLegacy(w);
  // The first who comes after is three years old.
  w.persons[daughter]!.birthDay = w.day - 3 * 366;
  const { asks: _asks, ...rest } = w.persons[daughter]!.upbringing!;
  setExtra(w.persons[daughter]!, 'upbringing', _asks === undefined ? rest : { ...rest, since: w.day + 1_000 });
  const done: Record<string, number> = {};
  const run = (cmd: Command) => {
    const before = totalCash(w), result = applyCommand(w, cmd);
    const problems = checkInvariants(w);
    if (problems.length > 0) throw new Error(`day ${w.day}, after ${JSON.stringify(cmd)}: ${problems.join('; ')}`);
    if (cmd.c === 'chooseHeir' || cmd.c === 'retire') expect(totalCash(w)).toBe(before);
    if (result.ok) done[cmd.c] = (done[cmd.c] ?? 0) + 1;
    else expect(words.errors[result.error], result.error).toMatch(/\S/);
  };
  for (let day = 0; day < DAYS; day++) {
    const u = (...key: number[]) => hash01(w.seed, w.day, ...key, 9_973);
    // Money to go on with, whoever they are: it is not what is asked here.
    if (day % 100 === 0 && w.passing === null) transfer(w, WORLD, w.playerId!, 40_000_000_00, 'seed');
    if (w.passing === null && !w.player!.gameOver && (day === 30 || (day > 30 && u(1) < 1 / 250)) && succession.heirsToPlay(w, w.playerId!, []).length > 0) {
      dieTomorrow(w);
      if (day === 30) w.wills = { [w.playerId!]: { day: w.day, heirId: daughter, shares: {}, cash: [], rest: [] } };
    }
    advanceDay(w);
    const problems = checkInvariants(w);
    if (problems.length > 0) throw new Error(`day ${w.day}: ${JSON.stringify([w.playerId, w.passing, w.dynasty])} ${problems.join('; ')}`);
    if (day === 30) expect(w.passing!.playable[0]).toBe(daughter);
    for (const moves of ALL) if (!w.player!.gameOver) moves(w, run, u);
    if (day % 97 === 0) {
      const text = serialize(w);
      w = deserialize(text);
      expect(serialize(w)).toBe(text);
      // The spies keep every world they were ever called with.
      vi.clearAllMocks();
    }
  }
  expect(w.dynasty!.heads.length).toBeGreaterThan(1);
  if (process.env.SUCCESSION_DAYS !== undefined) process.stderr.write(`${seed}: ${w.dynasty!.heads.length} heads, over ${w.player!.gameOver}, ${JSON.stringify(done)}\n`);
}, 600_000);
