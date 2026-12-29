/** What the player asks of somebody: on what terms, how likely a yes is, what it leaves, and that no more is told than they may know. */
import { describe, expect, it } from 'vitest';
import { note, opinionOf, setTie, tieWith } from '../../src/engine/bonds';
import { gesturesFor } from '../../src/engine/gestures';
import type { Gesture } from '../../src/engine/gestures';
import { checkInvariants } from '../../src/engine/invariants';
import { balance, transfer } from '../../src/engine/ledger';
import { applyCommand } from '../../src/engine/player';
import { attentionOf } from '../../src/engine/roles';
import { advanceDays } from '../../src/engine/tick';
import { ABILITIES, WORLD } from '../../src/engine/types';
import type { CommandResult, GestureKind, Id, World } from '../../src/engine/types';
import { gestureViews } from '../../src/engine/views/life';
import { addFamily, mkBoard, mkCompany, mkPerson, smallWorld, withPlayer } from './helpers';

const DAYS_A_MONTH = 31;

/** A player and somebody they have met, of plain character; with a world around if asked. */
const scene = (world?: World) => {
  const w = withPlayer('medium', world === undefined ? {} : { world });
  const me = w.playerId!;
  const other = mkPerson(w).id;
  w.persons[me]!.traits = [];
  w.persons[other]!.traits = [];
  w.player!.met[other] = w.day;
  return { w, me, other };
};
const of = (w: World, id: Id, how: GestureKind): Gesture => gesturesFor(w, id).find((one) => one.how === how)!;
const ask = (w: World, id: Id, how: GestureKind, one = of(w, id, how)): CommandResult => {
  const { ability, via, cost } = one;
  return applyCommand(w, { c: 'approach', personId: id, how, ability, via, cost });
};
/** So much liked, or not, that the answer is all but sure. */
const think = (w: World, from: Id, weight: number) => note(w, from, w.playerId!, 'event', undefined, { weight, cardId: 'x' });
const answers = (w: World) => w.news.filter(({ kind }) => kind === 'approached').map(({ data }) => data);
/** The first month in which they answer so; nothing else happens meanwhile. */
const untilAnswered = (w: World, id: Id, how: GestureKind, result: 'yes' | 'no') => {
  for (let i = 0; i < 100; i++) {
    const before = structuredClone(w);
    expect(ask(w, id, how)).toEqual({ ok: true });
    if (answers(w).at(-1)!.result === result) return before;
    Object.assign(w, before);
    w.day += DAYS_A_MONTH;
  }
  throw new Error('never');
};

describe('time together', () => {
  it('costs money and attention for a month, is kept in mind, and the player is told', () => {
    const { w, me, other } = scene();
    think(w, other, 30);
    const before = untilAnswered(w, other, 'time', 'yes');
    const [cash, busy] = [balance(before, me), attentionOf(before, me)];
    const { each } = w.pack.params.bonds.gestures;
    const cost = each.time.cost[w.player!.lifestyle];
    expect(cash - balance(w, me)).toBe(cost);
    expect(attentionOf(w, me) - busy).toBe(each.time.attention);
    expect(opinionOf(w, other, me) - opinionOf(before, other, me)).toBe(8);
    expect(answers(w)).toEqual([{ ask: 'time', result: 'yes', spent: cost }]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('a no costs nothing, but they are not to be asked again for six months', () => {
    const { w, me, other } = scene();
    think(w, other, -60);
    const before = untilAnswered(w, other, 'time', 'no');
    expect([balance(w, me), attentionOf(w, me)]).toEqual([balance(before, me), attentionOf(before, me)]);
    expect(answers(w)).toEqual([{ ask: 'time', result: 'no' }]);
    expect(ask(w, other, 'time')).toEqual({ ok: false, error: 'askedLately' });
    w.day += 5 * DAYS_A_MONTH;
    expect(of(w, other, 'time').block).toBe('askedLately');
    w.day += DAYS_A_MONTH;
    expect(of(w, other, 'time').block).toBeNull();
  });

  it('two in a month and no more, whoever they are', () => {
    const { w } = scene();
    const [a, b, c] = [0, 1, 2].map(() => mkPerson(w).id) as [Id, Id, Id];
    for (const id of [a, b, c]) w.player!.met[id] = w.day;
    expect([ask(w, a, 'time'), ask(w, b, 'time'), ask(w, c, 'time')]).toEqual([{ ok: true }, { ok: true }, { ok: false, error: 'enoughThisMonth' }]);
    w.day += DAYS_A_MONTH;
    expect(ask(w, c, 'time')).toEqual({ ok: true });
  });

  it('makes friends of who thinks very well of the player and has known them for two years', () => {
    const { w, other } = scene();
    think(w, other, 70);
    untilAnswered(w, other, 'time', 'yes');
    expect(tieWith(w, other)).toBeNull();
    w.day += 2 * 366;
    think(w, other, 30);
    untilAnswered(w, other, 'time', 'yes');
    expect(tieWith(w, other)?.tie).toBe('friend');
    expect(w.news.at(-1)).toMatchObject({ kind: 'tieChanged', data: { tie: 'friend', how: 'made', why: 'gesture' } });
  });

  it('says how near a friendship is, as far as the player can tell, and never of who is a friend, a rival or of the family', () => {
    const { w, me, other } = scene();
    const now = (id = other) => gestureViews(w, me, id).find(({ how }) => how === 'time')?.friendship;
    expect(now()).toBe('distant');
    expect(gestureViews(w, me, other).filter(({ how, friendship }) => how !== 'time' && friendship !== undefined)).toEqual([]);
    think(w, other, 9);
    expect(now()).toBe('distant');
    think(w, other, 11);
    expect(now()).toBe('recent');
    w.player!.met[other] = w.day - 731;
    expect(now()).toBe('possible');
    // With whom they have spent time in the last year counts, but for that person: two others are many.
    const others = [mkPerson(w).id, mkPerson(w).id, mkPerson(w).id];
    note(w, other, me, 'timeTogether');
    note(w, others[0]!, me, 'timeTogether');
    expect(now()).toBe('possible');
    note(w, others[1]!, me, 'timeTogether');
    expect(now()).toBe('spread');
    w.day += 366;
    expect(now()).toBe('possible');
    think(w, other, 60);
    expect(now()).toBe('near');
    setTie(w, other, 'friend', 'gesture');
    expect(now()).toBeUndefined();
    w.player!.met[others[2]!] = w.day - 900;
    think(w, others[2]!, -90);
    expect(tieWith(w, others[2]!)?.tie).toBe('rival');
    expect(now(others[2]!)).toBeUndefined();
    const { son } = addFamily(w);
    w.player!.met[son] = w.day - 900;
    expect(now(son)).toBeUndefined();
  });

  it('that a friendship is a step away is true: who says yes is a friend', () => {
    const { w, other } = scene();
    think(w, other, 75);
    w.player!.met[other] = w.day - 900;
    untilAnswered(w, other, 'time', 'yes');
    expect(tieWith(w, other)?.tie).toBe('friend');
  });

  it('is asked on the terms that were shown, and with money for it', () => {
    const { w, me, other } = scene();
    const one = of(w, other, 'time');
    expect(ask(w, other, 'time', { ...one, cost: one.cost + 1 })).toEqual({ ok: false, error: 'termsChanged' });
    transfer(w, me, WORLD, balance(w, me), 'living');
    expect(ask(w, other, 'time')).toEqual({ ok: false, error: 'insufficientCash' });
    expect(answers(w)).toEqual([]);
  });
});

describe('who is of the family of the player', () => {
  it('of a child nothing is asked, whatever they have in mind of the player: nor do they become a rival', () => {
    const { w, me } = scene();
    const { daughter } = addFamily(w);
    think(w, daughter, 40);
    expect(w.player!.met[daughter]).toBe(w.day);
    expect(gesturesFor(w, daughter)).toEqual([]);
    expect(applyCommand(w, { c: 'approach', personId: daughter, how: 'time', ability: null, via: null, cost: 300_00 }).ok).toBe(false);
    think(w, daughter, -100);
    think(w, daughter, -60);
    expect(opinionOf(w, daughter, me)).toBeLessThan(-50);
    expect(tieWith(w, daughter)).toBeNull();
  });

  it('time together makes no friend of who is a son or a husband already', () => {
    const { w, other } = scene();
    const { son, spouse } = addFamily(w);
    for (const id of [other, son, spouse]) {
      think(w, id, 90);
      w.player!.met[id] = w.day - 900;
    }
    w.pack.params.bonds.gestures.aMonth = 9;
    for (const id of [other, son, spouse]) {
      untilAnswered(w, id, 'time', 'yes');
      expect(tieWith(w, id)?.tie ?? null).toBe(id === other ? 'friend' : null);
    }
  }, 30_000);
});

describe('peace', () => {
  it('is only for a quarrel, and ends a rivalry', () => {
    const { w, me, other } = scene();
    expect(of(w, other, 'peace').block).toBe('noQuarrel');
    note(w, other, me, 'pushedOut');
    expect(tieWith(w, other)?.tie).toBe('rival');
    expect(of(w, other, 'peace')).toMatchObject({ block: null, likely: 'risky' });
    untilAnswered(w, other, 'peace', 'yes');
    expect(tieWith(w, other)).toBeNull();
    expect(opinionOf(w, other, me)).toBeLessThan(0);
  });
});

describe('a mentor', () => {
  /** Somebody at the top of a company, much better at finance than the player and at nothing else, as far as anybody can tell. */
  const teacher = () => {
    const { w, me, other } = scene();
    w.persons[me]!.abilities = Array(2 * ABILITIES.length).fill(0.3);
    w.persons[other]!.abilities = ABILITIES.map((ability) => (ability === 'finance' ? 1 : 0)).concat(ABILITIES.map(() => 1));
    return { w, me, other };
  };

  it('is asked for what they are better at, as the player sees it; and agrees only if they think well of the player', () => {
    const { w, other } = teacher();
    const lessons = () => gesturesFor(w, other).filter(({ how }) => how === 'mentor');
    expect(lessons()).toMatchObject([{ ability: 'finance', block: null, likely: 'risky' }]);
    // Below what it takes, never, in whatever month.
    for (let i = 0; i < 40; i++) {
      const again = structuredClone(w);
      again.day += i * DAYS_A_MONTH;
      expect(ask(again, other, 'mentor')).toEqual({ ok: true });
      expect(tieWith(again, other)).toBeNull();
    }
    think(w, other, 80);
    expect(lessons()).toMatchObject([{ likely: 'likely' }]);
    untilAnswered(w, other, 'mentor', 'yes');
    expect(tieWith(w, other)).toMatchObject({ tie: 'mentor', teaches: 'finance' });
    expect(answers(w).at(-1)).toEqual({ ask: 'mentor', result: 'yes', ability: 'finance' });
    w.day += 200;
    expect(lessons()).toMatchObject([{ block: 'hasMentor' }]);
  });

  it('nobody teaches what they are no better at', () => {
    const { w, me, other } = teacher();
    w.persons[me]!.abilities = Array(2 * ABILITIES.length).fill(1);
    expect(of(w, other, 'mentor')).toMatchObject({ ability: null, block: 'nothingToTeach' });
    expect(applyCommand(w, { c: 'approach', personId: other, how: 'mentor', ability: 'finance', via: null, cost: 0 })).toEqual({ ok: false, error: 'nothingToTeach' });
  });
});

describe('an introduction', () => {
  it('to somebody never met comes from who works with them, who is the one asked', () => {
    const { w, me, other } = scene();
    const boss = mkPerson(w).id;
    const c = mkCompany(w, { ceoId: boss });
    expect(gesturesFor(w, boss)).toMatchObject([{ how: 'introduction', via: null, block: 'noWay' }]);
    expect(ask(w, boss, 'introduction')).toEqual({ ok: false, error: 'noWay' });
    mkBoard(w, c, [other]);
    think(w, other, 40);
    expect(gesturesFor(w, boss)).toMatchObject([{ how: 'introduction', via: other, likely: 'likely', block: null }]);
    untilAnswered(w, boss, 'introduction', 'yes');
    expect(w.player!.met[boss]).toBe(w.day);
    expect(w.player!.favours).toEqual({ [other]: w.day });
    expect(answers(w).at(-1)).toMatchObject({ ask: 'introduction', result: 'yes', viaId: other });
    expect(gesturesFor(w, boss).map(({ how }) => how)).toEqual(['time', 'peace', 'mentor']);
    expect(applyCommand(w, { c: 'approach', personId: boss, how: 'introduction', ability: null, via: other, cost: 0 })).toEqual({ ok: false, error: 'noWay' });
    expect(gesturesFor(w, me)).toEqual([]);
  });
});

it('the answer is the same however many times it is asked again after a reload', () => {
  const { w, other } = scene();
  const results = Array.from({ length: 12 }, (_, day) => {
    const again = structuredClone(w);
    again.day += day;
    ask(again, other, 'time');
    return answers(again).at(-1)!.result;
  });
  expect(new Set(results).size).toBe(1);
});

it('the word given beforehand goes with how often they say yes', () => {
  const share = (weight: number) => {
    const { w } = scene();
    let yes = 0;
    let likely = '';
    for (let i = 0; i < 300; i++) {
      const { id } = mkPerson(w);
      w.persons[id]!.traits = [];
      think(w, id, weight);
      w.player!.favours = {};
      likely = of(w, id, 'time').likely;
      ask(w, id, 'time', of(w, id, 'time'));
      yes += answers(w).at(-1)!.result === 'yes' ? 1 : 0;
      if (tieWith(w, id) !== null) setTie(w, id, null, 'card');
    }
    return [likely, yes / 300];
  };
  expect(share(20)).toEqual(['likely', expect.closeTo(0.95, 1)]);
  expect(share(-20)).toEqual(['open', expect.closeTo(0.55, 1)]);
  expect(share(-49)).toEqual(['risky', expect.closeTo(0.25, 1)]);
});

it('nobody is asked anything once the game is over, nor the dead, nor while relations count for nothing', () => {
  const { w, me, other } = scene();
  expect(gesturesFor(w, other)).toHaveLength(3);
  const dead = structuredClone(w);
  dead.persons[other]!.deathDay = dead.day;
  expect(gesturesFor(dead, other)).toEqual([]);
  expect(applyCommand(dead, { c: 'approach', personId: other, how: 'time', ability: null, via: null, cost: 0 })).toEqual({ ok: false, error: 'notFound' });
  const old = structuredClone(w);
  delete old.persons[me]!.traits;
  old.pack.params.traits.reach = 'player';
  expect(gesturesFor(old, other)).toEqual([]);
  w.player!.gameOver = true;
  expect(gesturesFor(w, other)).toEqual([]);
});

it('what was taken of their attention is given back after a month', () => {
  const { w, me, other } = scene(smallWorld(760, 0.02));
  think(w, other, 40);
  untilAnswered(w, other, 'time', 'yes');
  const busy = attentionOf(w, me);
  advanceDays(w, 32);
  expect(attentionOf(w, me)).toBe(busy - w.pack.params.bonds.gestures.each.time.attention);
});
