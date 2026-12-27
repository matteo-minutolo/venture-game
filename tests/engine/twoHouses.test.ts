/** Who is played may be of another great family by birth: they decide for that of the dynasty alone, whoever dies there, and whatever becomes of them. */
import { describe, expect, it } from 'vitest';
import { beginWedding } from '../../src/engine/household';
import { headAfter, isHouse } from '../../src/engine/houses';
import { checkInvariants } from '../../src/engine/invariants';
import { kinOf, stepsFrom } from '../../src/engine/kin';
import { letGoOfDead, rememberThoseWhoDied } from '../../src/engine/memory';
import { bringKin } from '../../src/engine/people';
import { applyCommand } from '../../src/engine/player';
import { deserialize, serialize } from '../../src/engine/save';
import { retirementBlock } from '../../src/engine/succession';
import { advanceDay, buryDead } from '../../src/engine/tick';
import type { Id, World } from '../../src/engine/types';
import { retirementView } from '../../src/engine/views';
import { addHouses, smallWorld, withPlayer } from './helpers';

const YEAR = 366;
/** As the player finds it the next time: opened again, sound and the same. */
function reopened(w: World): World {
  expect(checkInvariants(w)).toEqual([]);
  const text = serialize(w), again = deserialize(text);
  expect(checkInvariants(again)).toEqual([]);
  expect(serialize(again)).toBe(text);
  return again;
}
/** Somebody dies: who is played in the night, all others as on each 1 January. */
function dies(w: World, id: Id): World {
  if (id === w.playerId) {
    w.persons[id]!.deathDay = w.day + 1;
    advanceDay(w);
  } else {
    w.persons[id]!.deathDay = w.day;
    rememberThoseWhoDied(w, [id]);
    buryDead(w, id);
    letGoOfDead(w, [id]);
  }
  return reopened(w);
}
const goOn = (w: World, personId: Id): World => {
  expect(applyCommand(w, { c: 'chooseHeir', personId })).toEqual({ ok: true });
  return reopened(w);
};
/** The player has married the child, of age, of the head of another great family; and has died, and it goes on with who was left. */
function widowed() {
  let w = withPlayer('large', { world: smallWorld(794, 0.05) });
  w.day += 1;
  const { ally, heads: [head], children: [[spouse, brother]] } = addHouses(w), founder = w.playerId!, mine = w.dynasty!.familyId;
  w.persons[brother]!.birthDay = w.day - 22 * YEAR;
  w.persons[spouse]!.birthDay = w.day - 26 * YEAR;
  beginWedding(w, founder, spouse, { ownWorth: 0, warmth: 90 });
  w.wills[founder] = { day: w.day, heirId: spouse, shares: {}, cash: [], rest: [[spouse, 1000]] };
  w = goOn(dies(w, founder), spouse);
  expect([w.playerId, w.houses[mine]!.headId, w.houses[ally]!.headId]).toEqual([spouse, spouse, head]);
  return { w, ally, mine, head, spouse, brother };
}
const leads = (w: World, id: Id): Id[] => Object.keys(w.houses).map(Number).filter((familyId) => w.houses[familyId]!.headId === id);

describe('a widow, or a widower, of another great family is played', () => {
  it('and does not come to decide for that too, though the first of its children; whoever dies then, the game opens again', () => {
    const s = widowed(), { ally, mine, head, spouse, brother } = s;
    expect(kinOf(s.w, head).children).toEqual([spouse, brother]);
    expect(headAfter(s.w, ally, head)).toBe(brother);
    let w = dies(s.w, head);
    expect([leads(w, spouse), leads(w, brother)]).toEqual([[mine], [ally]]);
    w = dies(w, spouse);
    const { playable } = w.passing!;
    w = goOn(w, playable[0]!);
    expect(leads(w, w.playerId!)).toEqual([mine]);
    advanceDay(w);
    reopened(w);
  });

  it('that has nobody else left is one no more', () => {
    const s = widowed(), { ally, mine, head, spouse, brother } = s;
    let w = dies(s.w, brother);
    w = dies(w, head);
    expect([isHouse(w, ally), leads(w, spouse)]).toEqual([false, [mine]]);
  });

  it('and retires: the heir decides for the one, and somebody of it for the other', () => {
    const s = widowed(), { ally, mine, head, spouse, brother } = s;
    let w = dies(s.w, head);
    w.persons[spouse]!.birthDay = w.day - 70 * YEAR;
    w.wills[spouse] = { day: w.day, heirId: brother, shares: {}, cash: [], rest: [[brother, 1000]] };
    expect(retirementBlock(w)).toBeNull();
    expect(applyCommand(w, { c: 'retire', heirId: brother, tax: retirementView(w, spouse, brother)!.tax })).toEqual({ ok: true });
    w = reopened(w);
    expect([w.playerId, leads(w, brother), w.houses[ally]?.headId]).toEqual([brother, [mine], spouse]);
    advanceDay(w);
    reopened(w);
  });
});

it('whatever else who is played decides for goes to somebody else on the day they die, also with nobody to go on as', () => {
  for (const isLast of [false, true]) {
    const s = widowed(), { ally, mine, head, spouse } = s;
    let { w } = s;
    // One of whom nobody knows how they are a relative.
    const { id: far } = bringKin(w, { of: 'house', firstName: 'Zeno', lastName: 'Valli', sex: 'm', birthDay: w.day - 40 * YEAR, familyId: ally });
    if (isLast) for (const id of [...stepsFrom(w, spouse, Infinity).keys()]) if (w.persons[id]?.deathDay === null) w = dies(w, id);
    // As in a game where they had come to.
    w.houses[ally]!.headId = spouse;
    expect(checkInvariants(w)).toEqual([expect.stringContaining(`led by ${spouse}, who leads two`)]);
    w.persons[spouse]!.deathDay = w.day + 1;
    advanceDay(w);
    expect(w.dynasty!.ended !== undefined).toBe(isLast);
    expect([w.houses[ally]!.headId, w.houses[mine]?.headId]).toEqual(isLast ? [far, undefined] : [head, spouse]);
    expect(w.persons[head] === undefined).toBe(isLast);
    reopened(w);
  }
});
