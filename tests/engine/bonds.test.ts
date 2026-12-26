/** What people keep in mind of the player, what they think of them for it, and what they become to each other. */
import { describe, expect, it } from 'vitest';
import { closeBondsOf, mentorHelp, MOST_BONDS, MOST_NOTES, note, opinionOf, seenOpinion, setTie, tieWith, tiltOf } from '../../src/engine/bonds';
import { gesturesFor, stepTies } from '../../src/engine/gestures';
import { checkInvariants } from '../../src/engine/invariants';
import { prunePeople, rememberThoseWhoDied } from '../../src/engine/memory';
import { foldPlayerNews } from '../../src/engine/news';
import { hash01 } from '../../src/engine/rng';
import { WITH_CAUSE } from '../../src/engine/remembered';
import { deserialize, serialize } from '../../src/engine/save';
import { buryDead } from '../../src/engine/tick';
import { NOTE_KINDS } from '../../src/engine/types';
import type { NoteKind, World } from '../../src/engine/types';
import { personView } from '../../src/engine/views';
import { mkPerson, smallWorld, withPlayer } from './helpers';

const scene = () => {
  const w = withPlayer('medium');
  return { w, me: w.playerId!, other: mkPerson(w).id };
};

it('a note opens a bond from who has it to whom it is about, and the player has met them', () => {
  const { w, me, other } = scene();
  note(w, other, me, 'familyFriend');
  expect(w.bonds).toEqual({ [other]: [{ to: me, since: w.day, notes: [['familyFriend', w.day, expect.any(Number), null]] }] });
  expect(w.bonds[other]![0]!.notes[0]![2]).toBeGreaterThan(0);
  expect(w.player!.met[other]).toBe(w.day);
  w.day += 10;
  note(w, other, me, 'dismissed', 77);
  const [bond] = w.bonds[other]!;
  expect(bond!.since).toBe(w.day - 10);
  expect(bond!.notes[1]).toEqual(['dismissed', w.day, expect.any(Number), 77]);
  expect(bond!.notes[1]![2]).toBeLessThan(0);
  expect(checkInvariants(w)).toEqual([]);
});

it('nobody keeps anything in mind of themself, of the dead or of who is not there, nor do they', () => {
  const { w, me, other } = scene();
  w.persons[other]!.deathDay = w.day;
  for (const [from, to] of [[me, me], [other, me], [me, other], [me, 9999], [9999, me]] as const) note(w, from, to, 'hired');
  expect(w.bonds).toEqual({});
});

it('never keeps more than so many people: the weakest go first, on either side', () => {
  const { w, me } = scene();
  const { people } = w.pack.params.bonds;
  const first = mkPerson(w).id;
  note(w, me, first, 'votedWith');
  Object.assign(w.bonds[me]![0]!, { tie: 'friend', tieSince: w.day });
  for (let i = 0; i < MOST_BONDS + 5; i++) note(w, me, mkPerson(w).id, 'votedWith');
  expect(w.bonds[me]).toHaveLength(MOST_BONDS);
  // Who is a friend stays.
  expect(w.bonds[me]!.some(({ to }) => to === first)).toBe(true);

  const { w: other, me: player } = scene();
  const [friend, light, heavy] = [mkPerson(other).id, mkPerson(other).id, mkPerson(other).id];
  setTie(other, friend, 'friend', 'card');
  note(other, light, player, 'votedWith');
  note(other, heavy, player, 'savedCompany');
  for (let i = 0; i < people; i++) note(other, mkPerson(other).id, player, 'hired');
  expect(Object.keys(other.bonds)).toHaveLength(people);
  expect(other.bonds[light]).toBeUndefined();
  expect(other.bonds[friend]).toHaveLength(1);
  expect(other.bonds[heavy]).toHaveLength(1);
  // They have met all the same.
  expect(other.player!.met[light]).toBeDefined();
  expect(checkInvariants(other)).toEqual([]);
});

it('three hundred years of a player who is always busy weigh little, and every bond is sound', () => {
  const { w, me } = scene();
  const people = Array.from({ length: 700 }, () => mkPerson(w).id);
  const kinds = NOTE_KINDS.filter((kind) => kind !== 'event');
  // One thing done to somebody every three days.
  for (let i = 0; i < 36_500; i++) {
    note(w, people[Math.floor(hash01(i, 1) * people.length)]!, me, kinds[Math.floor(hash01(i, 2) * kinds.length)]!, Math.floor(hash01(i, 3) * 5_000));
    w.day += 3;
  }
  expect(Object.keys(w.bonds).length).toBe(w.pack.params.bonds.people);
  expect(checkInvariants(w)).toEqual([]);
  // A hundred thousand characters are a third of a hundredth of the largest save.
  expect(JSON.stringify(w.bonds).length).toBeLessThan(100_000);
}, 30_000);

it('of a player who has met everybody not all are remembered for ever: the last to die, and the latest ties', () => {
  const w = withPlayer('medium', { world: smallWorld(760, 0.02) });
  const { people } = w.pack.params.bonds;
  const ids = Array.from({ length: people + 20 }, () => mkPerson(w, { repIndustry: 0.1 }).id);
  const famous = mkPerson(w, { repIndustry: 0.9 }).id;
  for (const [i, id] of [famous, ...ids].entries()) {
    w.day += i % 2;
    if (id === famous) w.player!.met[id] = w.day;
    else setTie(w, id, 'friend', 'card');
    w.persons[id]!.deathDay = w.day;
    rememberThoseWhoDied(w, [id]);
    buryDead(w, id);
  }
  prunePeople(w);
  // As long as the news name them, everybody.
  expect(ids.every((id) => w.past[id] !== undefined)).toBe(true);
  w.day += 12 * 366;
  foldPlayerNews(w);
  // Each has one that began and one that ended.
  expect(w.news.filter(({ kind }) => kind === 'tieChanged').map(({ personId }) => personId)).toEqual(ids.slice(-50).flatMap((id) => [id, id]));
  w.news = [];
  prunePeople(w);
  expect(ids.filter((id) => w.past[id] !== undefined)).toEqual(ids.slice(-people));
  expect(w.past[famous]).toBeDefined();
});

const DAYS = 365.2425;

describe('an opinion', () => {
  /** With characters that go neither well nor badly together. */
  const plain = () => {
    const all = scene();
    all.w.persons[all.me]!.traits = [];
    all.w.persons[all.other]!.traits = [];
    return all;
  };
  const later = (w: World, days: number, ask: () => number) => {
    const { day } = w;
    w.day += days;
    const value = ask();
    w.day = day;
    return value;
  };

  it('is the sum of its reasons, whatever they are, and within its bounds', () => {
    const { w, me } = scene();
    const kinds = NOTE_KINDS.filter((kind) => kind !== 'event');
    for (let i = 0; i < 300; i++) {
      const { id } = mkPerson(w);
      const n = 1 + (i % 12);
      for (let k = 0; k < n; k++) {
        const kind = kinds[Math.floor(hash01(i, k) * kinds.length)]!;
        note(w, id, me, kind, k % 3);
        if (k % 4 === 0) note(w, id, me, 'event', undefined, { weight: Math.round(200 * hash01(i, k, 1) - 100), cardId: 'x' });
        w.day += Math.floor(400 * hash01(i, k, 2));
      }
      const { value, reasons } = seenOpinion(w, id)!;
      expect(reasons.reduce((sum, one) => sum + one.value, 0)).toBe(value);
      expect(Math.abs(value)).toBeLessThanOrEqual(100);
      expect(Number.isInteger(value) && Number.isInteger(opinionOf(w, id, me))).toBe(true);
      expect(reasons.every((one) => one.value !== 0)).toBe(true);
      expect(reasons.map((one) => Math.abs(one.value))).toEqual(reasons.map((one) => Math.abs(one.value)).sort((a, b) => b - a));
      expect(w.bonds[id]![0]!.notes.length).toBeLessThanOrEqual(MOST_NOTES);
    }
    expect(checkInvariants(w)).toEqual([]);
  });

  it('fades to nothing in a straight line, exactly on its day', () => {
    const { w, me, other } = plain();
    const { weights, years } = w.pack.params.bonds;
    note(w, other, me, 'savedCompany');
    const ask = () => opinionOf(w, other, me);
    const all = years.savedCompany * DAYS;
    expect(ask()).toBe(weights.savedCompany);
    expect(later(w, Math.round(all / 2), ask)).toBe(weights.savedCompany / 2);
    // The last day on which it rounds to one, and the first on which it does not.
    const last = Math.floor(all * (1 - 0.5 / weights.savedCompany));
    expect([later(w, last, ask), later(w, last + 1, ask), later(w, 20 * all, ask)]).toEqual([1, 0, 0]);
  });

  it('lasts longer in who does not forget, and of who is not forgotten', () => {
    const at = (theirs: string[], mine: string[]) => {
      const { w, me, other } = plain();
      note(w, other, me, 'dismissed');
      w.persons[other]!.traits = theirs;
      w.persons[me]!.traits = mine;
      w.day += Math.round(w.pack.params.bonds.years.dismissed * DAYS / 2);
      w.player!.knownTraits[other] = theirs.length;
      return seenOpinion(w, other)!.reasons.find(({ kind }) => kind === 'dismissed')?.value ?? 0;
    };
    const [loyal, plainly, careless] = [at([], ['leale']), at([], []), at([], ['spregiudicato'])];
    expect(loyal).toBeLessThan(plainly);
    expect(plainly).toBeLessThan(careless);
    expect(at(['leale'], ['leale'])).toBeLessThan(loyal);
  });

  it('of the same thing done again grows less each time, and never beyond a limit', () => {
    const { w, me, other } = plain();
    const { weights, again } = w.pack.params.bonds;
    const steps = Array.from({ length: 40 }, () => {
      note(w, other, me, 'timeTogether');
      return opinionOf(w, other, me);
    });
    expect(steps.slice(0, 3)).toEqual([8, 12, 14]);
    expect(Math.max(...steps)).toBeLessThanOrEqual(weights.timeTogether / (1 - again));
    expect(w.bonds[other]![0]!.notes.length).toBeLessThanOrEqual(MOST_NOTES);
  });

  it('is as large after two notes have become one', () => {
    const { w, me, other } = plain();
    note(w, other, me, 'savedCompany');
    w.day += 500;
    const ask = () => opinionOf(w, other, me);
    for (let i = 0; i < 7; i++) note(w, other, me, 'event', undefined, { weight: 3 + i, cardId: `c${i}` });
    const before = ask();
    const before300 = later(w, 300, ask);
    note(w, other, me, 'event', undefined, { weight: 20, cardId: 'last' });
    expect(w.bonds[other]![0]!.notes).toHaveLength(MOST_NOTES);
    expect(ask()).toBe(before + 20);
    // 20 less what 300 days of 5 years take off, within the rounding of each of the reasons.
    expect(Math.abs(later(w, 300, ask) - before300 - 20 * (1 - 300 / (5 * DAYS)))).toBeLessThanOrEqual(4);
    expect(w.bonds[other]![0]!.notes.map(([kind]) => kind)).toContain('savedCompany');
  });

  it('starts from how the two characters go together, and is colder for who is hard to get on with', () => {
    const of = (theirs: string[], mine: string[]) => {
      const { w, me, other } = scene();
      w.persons[me]!.traits = mine;
      w.persons[other]!.traits = theirs;
      expect(opinionOf(w, other, me)).toBe(0);
      w.player!.met[other] = w.day;
      return opinionOf(w, other, me);
    };
    expect(of(['prudente'], ['prudente'])).toBe(5);
    expect(of(['prudente'], ['temerario'])).toBe(-5);
    expect(of(['conviviale'], [])).toBe(5);
    for (const cold of ['negoziatore', 'instancabile', 'avido', 'schietto']) expect(of([], [cold])).toBe(-15);
    for (const warm of ['accomodante', 'conviviale', 'generoso', 'diplomatico']) expect(of([], [warm])).toBe(15);
    // Never more than so much, however many they are.
    expect(of(['conviviale', 'prudente', 'generoso'], ['conviviale', 'prudente', 'generoso'])).toBe(15);
    // And the good that the cold do counts for less, the bad for more.
    const after = (kind: 'hired' | 'dismissed', mine: string[]) => {
      const { w, me, other } = plain();
      w.persons[me]!.traits = mine;
      note(w, other, me, kind);
      return seenOpinion(w, other)!.reasons.find((one) => one.kind === kind)!.value;
    };
    expect([after('hired', ['avido']), after('hired', [])]).toEqual([17, 20]);
    expect([after('dismissed', ['avido']), after('dismissed', [])]).toEqual([-75, -65]);
  });

  it('is told to the player as if the traits they have not discovered were not there (R178)', () => {
    const told = (traits: string[], known: number) => {
      const { w, me, other } = scene();
      w.persons[me]!.traits = ['conviviale', 'leale'];
      w.persons[other]!.traits = traits;
      for (const kind of ['timeTogether', 'dismissed', 'votedWith', 'votedWith', 'hired'] as const) {
        note(w, other, me, kind);
        w.day += 200;
      }
      if (known > 0) w.player!.knownTraits[other] = known;
      return { seen: seenOpinion(w, other), view: personView(w, me, other)!.opinion, gestures: gesturesFor(w, other), written: w.bonds[other], real: opinionOf(w, other, me) };
    };
    const [one, another] = [told(['leale', 'conviviale', 'generoso'], 0), told(['spregiudicato', 'instancabile', 'avido'], 0)];
    expect(one.real).not.toBe(another.real);
    expect({ ...one, real: 0 }).toEqual({ ...another, real: 0 });
    // Once discovered they count.
    expect(told(['leale', 'conviviale', 'generoso'], 3).seen!.value).toBe(one.real);
    // The first alone, which is the same for both.
    const [these, those] = [told(['leale', 'conviviale'], 1), told(['leale', 'instancabile'], 1)];
    expect(these.seen).toEqual(those.seen);
    expect(these.real).not.toBe(those.real);
  });

  it('is of nobody else, of nobody who has not met the player, and of nobody at all while relations count for nothing', () => {
    const { w, me, other } = scene();
    expect([opinionOf(w, other, me), seenOpinion(w, other)]).toEqual([0, null]);
    note(w, other, me, 'hired');
    expect(opinionOf(w, me, other)).toBe(0);
    expect(seenOpinion(w, me)).toBeNull();
    delete w.persons[me]!.traits;
    w.pack.params.traits.reach = 'player';
    expect([opinionOf(w, other, me), seenOpinion(w, other), tiltOf(w, other, me)]).toEqual([0, null, 0]);
  });
});

describe('how inclined they are', () => {
  it('is mostly what they think, and the rest how much more famous the player is; of who has never met them only that', () => {
    const { w, me, other } = scene();
    w.persons[me]!.traits = [];
    w.persons[other]!.traits = [];
    w.persons[me]!.repIndustry = w.persons[other]!.repIndustry = 0.25;
    expect(tiltOf(w, other, me)).toBe(0);
    note(w, other, me, 'hired');
    expect(tiltOf(w, other, me)).toBeCloseTo(0.7 * 0.2, 10);
    w.persons[me]!.repIndustry = 1;
    expect(tiltOf(w, other, me)).toBeCloseTo(0.7 * 0.2 + 0.3, 10);
    expect(tiltOf(w, mkPerson(w).id, me)).toBeGreaterThan(0);
    // Whoever is more famous than the player does not look down on them for it.
    w.persons[me]!.repIndustry = 0;
    expect(tiltOf(w, other, me)).toBeCloseTo(0.7 * 0.2, 10);
    expect(tiltOf(w, me, other)).toBe(0);
  });
});

describe('ties', () => {
  const told = (w: World) => w.news.filter(({ kind }) => kind === 'tieChanged').map(({ data }) => `${data.tie} ${data.how} ${data.why}`);

  it('who is much offended becomes a rival, once: by one serious thing, or by more than one', () => {
    const after = (...kinds: NoteKind[]) => {
      const { w, me, other } = scene();
      w.persons[me]!.traits = ['avido'];
      w.persons[other]!.traits = [];
      for (const kind of kinds) note(w, other, me, kind);
      return { opinion: opinionOf(w, other, me), told: told(w) };
    };
    expect(after('hardDeal')).toEqual({ opinion: -38, told: [] });
    expect(after('hardDeal', 'votedAgainst').told).toEqual(['rival made affront']);
    expect(after('pushedOut', 'dismissed').told).toEqual(['rival made affront']);
  });

  it('who is sent away without cause may become a rival for that alone; who is sent away for a reason never does', () => {
    const after = (mine: string[], theirs: string[], part?: number) => {
      const { w, me, other } = scene();
      w.persons[me]!.traits = mine;
      w.persons[other]!.traits = theirs;
      note(w, other, me, 'dismissed', undefined, undefined, part);
      return { opinion: opinionOf(w, other, me), told: told(w) };
    };
    // By somebody neither easy nor hard to get on with, and by somebody they liked.
    expect(after([], [])).toEqual({ opinion: -65, told: ['rival made affront'] });
    expect(after(['generoso'], [])).toMatchObject({ told: [] });
    // For a reason, and by who is as hard to get on with, and as unlike them, as can be.
    expect(after([], [], WITH_CAUSE)).toEqual({ opinion: -26, told: [] });
    expect(after(['avido', 'temerario'], ['generoso', 'prudente'], WITH_CAUSE).told).toEqual([]);
  });

  it('a friend who becomes a mentor is a friend all the while, and afterwards', () => {
    const { w, other } = scene();
    setTie(w, other, 'friend', 'card');
    const since = w.day;
    w.day += 100;
    expect(setTie(w, other, 'mentor', 'gesture', 'finance')).toBe(true);
    expect(tieWith(w, other)).toEqual({ tie: 'mentor', since: w.day, teaches: 'finance' });
    expect(deserialize(serialize(w)).bonds).toEqual(w.bonds);
    expect(setTie(w, other, 'friend', 'card')).toBe(false);
    setTie(w, other, null, 'learnt');
    expect(tieWith(w, other)).toEqual({ tie: 'friend', since });
    expect(told(w)).toEqual(['friend made card', 'mentor made gesture', 'mentor ended learnt']);
    // Not if they fell out.
    setTie(w, other, 'mentor', 'gesture', 'finance');
    setTie(w, other, null, 'cooled');
    expect(tieWith(w, other)).toBeNull();
    // And who teaches may become a friend.
    setTie(w, other, 'mentor', 'gesture', 'finance');
    expect(setTie(w, other, 'friend', 'gesture')).toBe(true);
    expect(tieWith(w, other)?.tie).toBe('mentor');
    setTie(w, other, 'rival', 'affront');
    expect(w.bonds[other]![0]).not.toHaveProperty('friendSince');
    expect(checkInvariants(w)).toEqual([]);
  });

  it('a mentor who dies is a mentor no more: the player is told, learns by themself, and may ask somebody else', () => {
    const { w, me, other } = scene();
    setTie(w, other, 'mentor', 'card', 'finance');
    expect([mentorHelp(w, me, 'finance'), mentorHelp(w, me, 'lead'), mentorHelp(w, other, 'finance')]).toEqual([0.25, 0, 0]);
    w.persons[other]!.deathDay = w.day;
    buryDead(w, other);
    expect(told(w).at(-1)).toBe('mentor ended died');
    expect(mentorHelp(w, me, 'finance')).toBe(0);
    expect(setTie(w, mkPerson(w).id, 'mentor', 'card', 'lead')).toBe(true);
  });

  it('a pupil learns from the player', () => {
    const { w, me, other } = scene();
    setTie(w, other, 'pupil', 'card', 'lead');
    expect([mentorHelp(w, other, 'lead'), mentorHelp(w, other, 'finance'), mentorHelp(w, me, 'lead')]).toEqual([0.25, 0, 0]);
  });

  it('end with the month in which they no longer think well of the player, or have nothing left to teach', () => {
    const { w, me, other } = scene();
    w.persons[me]!.traits = [];
    w.persons[other]!.traits = [];
    note(w, other, me, 'hired');
    w.persons[other]!.abilities = Array(10).fill(1);
    w.persons[me]!.abilities = Array(10).fill(0.2);
    setTie(w, other, 'mentor', 'card', 'finance');
    stepTies(w);
    expect(tieWith(w, other)?.tie).toBe('mentor');
    w.persons[me]!.abilities = Array(10).fill(1);
    stepTies(w);
    expect(told(w).at(-1)).toBe('mentor ended learnt');
    setTie(w, other, 'friend', 'card');
    note(w, other, me, 'brokeWord');
    stepTies(w);
    expect(told(w).at(-1)).toBe('friend ended cooled');
  });

  it('two mentors, or a tie on what the player keeps in mind, are no sound save', () => {
    const { w, me, other } = scene();
    const third = mkPerson(w).id;
    setTie(w, other, 'mentor', 'card', 'finance');
    note(w, third, me, 'hired');
    Object.assign(w.bonds[third]![0]!, { tie: 'mentor', tieSince: w.day });
    note(w, me, third, 'hired');
    Object.assign(w.bonds[me]![0]!, { tie: 'friend', tieSince: w.day });
    expect(checkInvariants(w)).toEqual(['bonds of the player: a tie, which only the others keep', 'the player has more than one mentor']);
    delete w.bonds[me];
    delete w.bonds[third];
    Object.assign(w.bonds[other]![0]!, { tie: 'rival', friendSince: w.day });
    delete w.bonds[other]![0]!.teaches;
    expect(() => deserialize(serialize(w))).toThrow(/friendSince/);
  });
});

it('peace makes up for a quarrel and no more: nobody is better liked for having quarrelled', () => {
  const { w, me, other } = scene();
  w.persons[me]!.traits = [];
  w.persons[other]!.traits = [];
  for (let i = 0; i < 6; i++) {
    note(w, other, me, 'votedAgainst');
    note(w, other, me, 'madePeace');
    for (let month = 0; month < 40; month++) {
      expect(opinionOf(w, other, me)).toBeLessThanOrEqual(0);
      w.day += 30;
    }
  }
});

it('ends on both sides the day somebody dies, with what was known of them', () => {
  const { w, me, other } = scene();
  const third = mkPerson(w).id;
  note(w, other, me, 'familyFriend');
  note(w, me, other, 'hired');
  note(w, me, third, 'hired');
  w.player!.knownTraits = { [other]: 1, [third]: 2 };
  w.persons[other]!.deathDay = w.day;
  buryDead(w, other);
  expect(w.bonds).toEqual({ [me]: [expect.objectContaining({ to: third })] });
  expect(w.player!.knownTraits).toEqual({ [third]: 2 });
  expect(checkInvariants(w)).toEqual(['the player has met ' + other + ': dead or missing']);
  closeBondsOf(w, third);
  expect(w.bonds).toEqual({});
});
