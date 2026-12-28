/** Games begun before anybody played could die, with somebody already old; the last of a line; and the story of all of them. */
import { describe, expect, it } from 'vitest';
import { traitsOf } from '../../src/engine/traits';
import { addMonths, isoFromDay, yearsBetween } from '../../src/engine/calendar';
import { setExtra } from '../../src/engine/columns';
import { dynastyStory } from '../../src/engine/dynastyStory';
import { checkInvariants } from '../../src/engine/invariants';
import { relationOf } from '../../src/engine/kin';
import { totalCash } from '../../src/engine/ledger';
import { endCompany } from '../../src/engine/lifecycle';
import { letGoOfDead, rememberThoseWhoDied } from '../../src/engine/memory';
import { bringKin } from '../../src/engine/people';
import { applyCommand } from '../../src/engine/player';
import { deserialize, serialize } from '../../src/engine/save';
import { appointCeo } from '../../src/engine/team';
import { advanceDay, advanceDays, buryDead } from '../../src/engine/tick';
import type { Command, Id, World } from '../../src/engine/types';
import { estateView, familyView, headerView, storyView } from '../../src/engine/views';
import { alertsOf } from '../../src/worker/alerts';
import { addFounded, mkCompany, mkPerson, smallWorld, withPlayer } from './helpers';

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

describe('that nobody would go on is told while there is time', () => {
  const asked = (w: World) => familyView(w, w.playerId!)!.asks.filter(({ kind }) => kind === 'heirs');
  /** The days on which the notice comes, and stops time. */
  const days = (w: World, howMany: number) => Array.from({ length: howMany }, () => {
    advanceDay(w);
    const { stops, notices } = alertsOf(w);
    return notices.some((one) => one.kind === 'family' && one.asks.some(({ kind }) => kind === 'heirs')) ? [w.day, stops] : [];
  }).filter((one) => one.length > 0);

  it('on the first day of the game, once, and stands on the page until somebody is found', () => {
    const w = old(951), me = w.playerId!;
    // The page says so as soon as the game is opened.
    expect(asked(w)).toMatchObject([{ mine: true, person: { id: me }, untilIso: null }]);
    expect(estateView(w, me)!.arrivals).toEqual({ most: 3, ages: [25, 45], wouldEnd: true });
    // Something done before the day is over does not take the notice away.
    expect(applyCommand(w, { c: 'setLifestyle', level: 0 })).toEqual({ ok: true });
    const first = w.day + 1;
    expect(days(w, 420)).toEqual([[first, true]]);
    expect([w.dynasty!.grace!.told, asked(w).length]).toEqual([first, 1]);
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
    expect(find(w, ['Ada', 'f'])).toEqual({ ok: true });
    expect([asked(w), familyView(w, me)!.arrivals, estateView(w, me)!.arrivals]).toEqual([[], null, null]);
    expect(days(w, 60)).toEqual([]);
  }, 60_000);

  it('again at the first sign of illness, and never twice in a year', () => {
    const w = old(952), me = w.playerId!;
    advanceDays(w, 40);
    w.dynasty!.grace!.until = w.day;
    const fall = (id: 'serious' | 'lastStretch', care = 0) => {
      // As health.ts does on the first of a month.
      const day = addMonths(w.day - Number(isoFromDay(w.day).slice(8)) + 1, 1);
      while (w.day < day - 1) advanceDay(w);
      setExtra(w.persons[me]!, 'ills', [{ id, since: day, until: day + 200, care: care as 0 }]);
      return [days(w, 1), day] as const;
    };
    // Told forty days ago.
    expect(fall('serious')[0]).toEqual([]);
    w.dynasty!.grace!.told = w.day - 400;
    const [again, day] = fall('serious');
    expect(again).toEqual([[day, true]]);
    expect(fall('lastStretch')[0]).toEqual([]);
  }, 60_000);

  it('of who has somebody nothing is said, until they have nobody left', () => {
    const w = old(953), me = w.persons[w.playerId!]!;
    const son = bringKin(w, { firstName: 'Leo', lastName: me.lastName, sex: 'm', birthDay: w.day - 50 * 366, familyId: me.familyId, kin: { parents: [me.id], partners: [], children: [] } }).id;
    setExtra(me, 'kin', { parents: [], partners: [], children: [son] });
    expect([asked(w), familyView(w, me.id)!.arrivals]).toEqual([[], { most: 3, ages: [25, 45], wouldEnd: false }]);
    expect(days(w, 45)).toEqual([]);
    w.persons[son]!.deathDay = w.day;
    rememberThoseWhoDied(w, [son]);
    buryDead(w, son);
    letGoOfDead(w, [son]);
    expect(days(w, 40)).toHaveLength(1);
    // Nor in a game where nobody is to be found, or once the game is over.
    expect(familyView(world(954), world(954).playerId!)!.arrivals).toBeNull();
  }, 60_000);
});

describe('in a game with nobody to find', () => {
  /** Alone, of that age. */
  const alone = (years: number, seed = 951) => {
    const w = world(seed), me = w.persons[w.playerId!]!;
    me.birthDay = w.day - Math.floor(years * 365.2425) - 3;
    setExtra(me, 'kin', { parents: [], partners: [], children: [] });
    setExtra(me, 'ills', undefined);
    return w;
  };
  const days = (w: World) => told(w, 'lineEnds').map(({ day }) => day);

  it('it is told that the story would end, on the first of the month, once a year at most, and time stops for it', () => {
    const w = alone(62);
    let stopped = 0;
    for (let i = 0; i < 800; i++) {
      const before = days(w).length;
      advanceDay(w);
      if (days(w).length > before) {
        w.settings.autoPauseOnDecision = true;
        expect(alertsOf(w).stops).toBe(true);
        stopped++;
      }
    }
    expect(stopped).toBe(3);
    const [first, second, third] = days(w);
    expect([second, third]).toEqual([addMonths(first!, 12), addMonths(first!, 24)]);
    expect(estateView(w, w.playerId!)!.isLast).toBe(true);
    expect(checkInvariants(w)).toEqual([]);
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
  }, 60_000);

  it('to who has a life before them once; to a child in other words; and to nobody with somebody who would go on', () => {
    const young = alone(30), child = alone(9);
    advanceDays(young, 500);
    expect(days(young)).toHaveLength(1);
    advanceDays(child, 40);
    expect(told(child, 'lineEnds').map(({ data }) => data)).toEqual([{ minor: 1 }]);
    const w = world(952);
    advanceDays(w, 60);
    expect([days(w), estateView(w, w.playerId!)!.isLast]).toEqual([[], false]);
  }, 60_000);
});

it('three months before a part of the tax that the cash is not enough for, it is told: what it takes, what there is, and the day', () => {
  const w = world(953), me = w.playerId!, short = () => told(w, 'taxShort').map(({ day, data }) => ({ day, ...data }));
  const nextDay = addMonths(w.day, 7);
  w.taxDue.push({ personId: me, fromId: me + 1, left: 90_000_000_00, parts: 3, nextDay });
  while (short().length === 0 && w.day < nextDay) advanceDay(w);
  expect(short()).toEqual([{ day: expect.any(Number) as unknown, part: 30_000_000_00, cash: expect.any(Number) as unknown, date: isoFromDay(nextDay), none: 1 }]);
  const [{ day }] = short() as [{ day: number }];
  expect([day <= addMonths(nextDay, -2), day >= addMonths(nextDay, -3)]).toEqual([true, true]);
  w.settings.autoPauseOnDecision = true;
  if (w.day === day) expect(alertsOf(w).stops).toBe(true);
  // Once for each part, and not at all where there is enough.
  while (w.day < addMonths(nextDay, -1)) advanceDay(w);
  expect(short()).toHaveLength(1);
  const rich = world(953);
  rich.taxDue.push({ personId: rich.playerId!, fromId: me + 1, left: 3_00, parts: 3, nextDay });
  while (rich.day < nextDay) advanceDay(rich);
  expect(told(rich, 'taxShort')).toEqual([]);
}, 60_000);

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
