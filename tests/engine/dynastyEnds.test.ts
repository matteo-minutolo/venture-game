/** Games begun before anybody played could die, with somebody already old; the last of a line; and the story of all of them. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { traitsOf } from '../../src/engine/traits';
import { addMonths, isoFromDay, yearsBetween } from '../../src/engine/calendar';
import { setExtra } from '../../src/engine/columns';
import { dynastyStory } from '../../src/engine/dynastyStory';
import { PLAYED } from '../../src/engine/health';
import { checkInvariants } from '../../src/engine/invariants';
import { relationOf } from '../../src/engine/kin';
import { totalCash } from '../../src/engine/ledger';
import { endCompany } from '../../src/engine/lifecycle';
import { bringKin } from '../../src/engine/people';
import { applyCommand } from '../../src/engine/player';
import { deserialize, serialize } from '../../src/engine/save';
import { appointCeo } from '../../src/engine/team';
import { advanceDay, advanceDays } from '../../src/engine/tick';
import type { Command, Id, World } from '../../src/engine/types';
import { headerView, storyView } from '../../src/engine/views';
import { addFounded, mkCompany, mkPerson, smallWorld, withPlayer } from './helpers';

beforeEach(() => void (PLAYED.mayDie = true));
afterEach(() => void (PLAYED.mayDie = false));

const world = (seed = 941) => withPlayer('large', { world: smallWorld(seed, 0.02) });
/** One hundred and sixty years old, in a game of before, with nobody. */
function old(seed?: number): World {
  const w = world(seed), me = w.persons[w.playerId!]!;
  me.birthDay = w.day - Math.floor(160.5 * 365.2425);
  setExtra(me, 'kin', { parents: [], partners: [], children: [] });
  w.dynasty!.grace = {};
  return w;
}
const find = (w: World, ...names: [string, 'm' | 'f'][]) => applyCommand(w, { c: 'recogniseHeirs', names: names.map(([firstName, sex]) => ({ firstName, sex })) });
const told = (w: World, kind: string) => w.news.filter((one) => one.kind === kind);
/** Who is played dies at the end of the next day. */
function dieTomorrow(w: World): void {
  const { day } = w;
  while (w.day === day) {
    w.persons[w.playerId!]!.deathDay = w.day + 1;
    advanceDay(w);
  }
}

describe('a character of a hundred and sixty', () => {
  it('has five years, told in the first month, and lives them', () => {
    const w = old();
    expect(told(w, 'yearsAhead')).toEqual([]);
    while (told(w, 'yearsAhead').length === 0) advanceDay(w);
    const { until } = w.dynasty!.grace!;
    expect([until, told(w, 'yearsAhead').map(({ data }) => data)]).toEqual([addMonths(w.day, 60), [{ date: isoFromDay(until!) }]]);
    advanceDays(w, 400);
    expect([told(w, 'yearsAhead').length, w.dynasty!.grace!.until, w.persons[w.playerId!]!.deathDay]).toEqual([1, until, null]);
    expect(checkInvariants(w)).toEqual([]);
  }, 60_000);

  it('finds up to three who come from them, once, grown and with nothing, brothers and sisters of one another', () => {
    const w = old(942), me = w.playerId!, before = totalCash(w), { nextId } = w;
    for (const [names, error] of [
      [[], 'notAllowed'], [[['Ada', 'f'], ['Ivo', 'm'], ['Eva', 'f'], ['Leo', 'm']], 'notAllowed'], [[['  ', 'f']], 'invalidName'], [[['x'.repeat(31), 'f']], 'invalidName'], [[['Ada', 'x']], 'notAllowed'],
    ] as [[string, 'm' | 'f'][], string][]) expect(find(w, ...names), JSON.stringify(names)).toEqual({ ok: false, error });
    expect(applyCommand(w, { c: 'recogniseHeirs', names: [null] } as unknown as Command)).toEqual({ ok: false, error: 'notAllowed' });
    expect(find(w, ['Ada', 'f'], [' Ivo ', 'm'], ['Eva', 'f'])).toEqual({ ok: true });
    const found = Object.values(w.persons).filter(({ kin }) => kin?.from === me);
    expect(found.map(({ firstName, sex, lastName }) => [firstName, sex, lastName])).toEqual([['Ada', 'f'], ['Ivo', 'm'], ['Eva', 'f']].map((one) => [...one, w.persons[me]!.lastName]));
    const ages = found.map(({ birthDay }) => yearsBetween(birthDay, w.day));
    expect([Math.min(...ages) >= 25, Math.max(...ages) <= 45, ages[0]! > ages[1]! && ages[1]! > ages[2]!]).toEqual([true, true, true]);
    expect([relationOf(w, me, found[0]!.id), relationOf(w, found[0]!.id, found[1]!.id), relationOf(w, found[1]!.id, me)]).toEqual(['descendant', 'sibling', 'ancestor']);
    for (const { id, look, gifts } of found) expect([w.cash[id] ?? 0, w.roles[id], look?.length, gifts?.length, traitsOf(w, id).length > 0]).toEqual([0, undefined, expect.any(Number), 5, true]);
    expect(new Set(found.map(({ look }) => look)).size).toBe(3);
    const [parent] = found[0]!.kin!.parents;
    expect(w.past[parent!]).toMatchObject({ fromId: me, look: expect.any(String) as unknown, childIds: found.map(({ id }) => id) });
    // It takes nothing of the world.
    expect([totalCash(w), w.nextId]).toEqual([before, nextId]);
    expect(find(w, ['Ugo', 'm'])).toEqual({ ok: false, error: 'nobodyToFind' });
    expect(told(w, 'descendantsCame')).toMatchObject([{ data: { n: 3, names: 'Ada, Ivo, Eva' } }]);
    expect(checkInvariants(w)).toEqual([]);
    const again = deserialize(serialize(w));
    expect([JSON.stringify(again), find(again, ['Ugo', 'm'])]).toEqual([JSON.stringify(w), { ok: false, error: 'nobodyToFind' }]);

    dieTomorrow(w);
    expect(w.passing!.playable.slice(0, 3)).toEqual(found.map(({ id }) => id));
    applyCommand(w, { c: 'chooseHeir', personId: found[1]!.id });
    expect([w.playerId, w.dynasty!.grace, find(w, ['Ugo', 'm'])]).toEqual([found[1]!.id, undefined, { ok: false, error: 'nobodyToFind' }]);
    advanceDays(w, 40);
    expect(checkInvariants(w)).toEqual([]);
  }, 60_000);

  it('nobody else has any to find', () => {
    expect(find(world(), ['Ada', 'f'])).toEqual({ ok: false, error: 'nobodyToFind' });
  });
});

describe('the last of the line', () => {
  it('closes the book: the game is over, the world goes on, and their pages can still be read, saved and opened', () => {
    const w = old(943), me = w.playerId!;
    advanceDays(w, 40);
    // Shares with what they had cost, and one that they founded and of which they had promised some.
    const c = addFounded(w);
    w.player!.founded![c.id]!.pool = 100;
    expect(checkInvariants(w)).toEqual([]);
    dieTomorrow(w);
    expect([w.passing, w.dynasty!.ended, w.player!.gameOver, w.dynasty!.heads.at(-1)!.to, w.playerId]).toEqual([null, w.day, true, w.day, me]);
    expect(told(w, 'dynastyEnded')).toMatchObject([{ personId: me }]);
    expect(checkInvariants(w)).toEqual([]);
    expect(applyCommand(w, { c: 'setLifestyle', level: 0 })).toEqual({ ok: false, error: 'gameOver' });
    const ended = w.day;
    // Beyond two new years, when the world lets go of its dead.
    for (let day = 0; day < 800; day++) advanceDay(w);
    expect(checkInvariants(w)).toEqual([]);
    expect([w.persons[me]?.deathDay, w.past[me]?.deathDay, w.dynasty!.ended]).toEqual([ended, ended, ended]);
    const again = deserialize(serialize(w));
    expect(JSON.stringify(again)).toBe(JSON.stringify(w));
    expect(headerView(again, me)).toMatchObject({ gameOver: true });
    expect(storyView(again, me)).toMatchObject({ endedIso: isoFromDay(ended), chapters: [{ person: { id: me }, diedIso: isoFromDay(ended) }] });
  }, 120_000);
});

describe('the story', () => {
  it('says of each what they were worth, what they founded, led and lost, and nothing of the others', () => {
    const w = world(944), me = w.playerId!, me0 = w.persons[me]!;
    advanceDays(w, 60);
    const son = bringKin(w, { firstName: 'Leo', lastName: me0.lastName, sex: 'm', birthDay: w.day - 30 * 366, familyId: me0.familyId, kin: { parents: [me], partners: [], children: [] } }).id;
    setExtra(me0, 'kin', { parents: [], partners: [], ...me0.kin, children: [son] });
    const [led, lost] = [mkCompany(w, { stage: 'growth', ceoId: mkPerson(w).id }), mkCompany(w, { stage: 'growth', ceoId: mkPerson(w).id })];
    // As of any company that was theirs: of a small one of others nobody remembers who led it.
    for (const c of [led, lost]) {
      w.player!.everHeld[c.id] = w.day;
      appointCeo(w, c, me, 'dismissed');
    }
    advanceDays(w, 40);
    endCompany(w, lost.id, 'bankrupt');
    advanceDays(w, 40);
    const last = w.player!.netWorthHistory.at(-1)!;
    dieTomorrow(w);
    const passedOn = w.day;
    applyCommand(w, { c: 'chooseHeir', personId: son });
    advanceDays(w, 70);
    const [first, second] = dynastyStory(w);
    expect(first).toMatchObject({ personId: me, why: 'founded', fromDay: w.dynasty!.heads[0]!.from, toDay: passedOn, worth: { first: w.player!.netWorthHistory[0]!.value, last: last.value }, founded: [], lost: [lost.id] });
    expect(first!.led).toEqual(expect.arrayContaining([led.id, lost.id]));
    expect(second).toMatchObject({ personId: son, why: 'inherited', fromDay: passedOn, toDay: null, founded: [], led: [], lost: [] });
    expect(second!.worth).toEqual({ first: w.player!.netWorthHistory.find(({ day }) => day > passedOn)!.value, last: w.player!.netWorthHistory.at(-1)!.value });
  }, 60_000);

  it('of three hundred years, twelve heads: no year is missing, and it takes no time', () => {
    const w = world(945), { startDay } = w, years = (n: number) => addMonths(startDay, 12 * n);
    const heads = Array.from({ length: 12 }, (_, i): Id => (i === 11 ? w.playerId! : mkPerson(w).id));
    w.day = years(300);
    w.dynasty!.founderId = heads[0]!;
    w.dynasty!.heads = heads.map((personId, i) => ({ personId, from: years(25 * i), to: i === 11 ? null : years(25 * (i + 1)), why: i === 0 ? 'founded' : 'inherited' }));
    w.player!.longWorth = Array.from({ length: 299 }, (_, i) => ({ day: years(i + 1), value: 1_000 * (i + 1) }));
    w.player!.netWorthHistory = [];
    void storyView(w, w.playerId!);
    const from = performance.now(), story = dynastyStory(w), took = performance.now() - from;
    expect(took).toBeLessThan(50);
    expect(story.map(({ worth }) => worth)).toEqual(heads.map((_, i) => ({ first: 1_000 * (25 * i + 1), last: 1_000 * Math.min(299, 25 * (i + 1)) })));
    for (const [i, { toDay }] of story.entries()) expect(toDay).toBe(story[i + 1]?.fromDay ?? null);
  });
});
