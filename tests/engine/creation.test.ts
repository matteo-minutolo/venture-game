/** The character the player chooses: what comes of it, why some choices do not go together, and that the card shown before is what there is after. */
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { setExtra } from '../../src/engine/columns';
import { applyCommand } from '../../src/engine/commands';
import { characterToChoose, checkCharacter, NAME_LENGTH, previewCharacter, readyCharacter } from '../../src/engine/creation';
import type { CreationProblem } from '../../src/engine/creation';
import { loadDataPack } from '../../src/engine/datapack';
import { fameOf, fameStars } from '../../src/engine/fame';
import { checkInvariants } from '../../src/engine/invariants';
import { abilityView } from '../../src/engine/knowledge';
import { balance } from '../../src/engine/ledger';
import { addPlayer } from '../../src/engine/player';
import { deserialize, serialize } from '../../src/engine/save';
import { advanceDay } from '../../src/engine/tick';
import { ABILITIES, FAMILY_KINDS, SCHOOL_LEVELS } from '../../src/engine/types';
import type { Ability, CharacterChoice, FamilyKind, PlayerSetup, SchoolLevel, StartId, TraitId, World } from '../../src/engine/types';
import { asBeforeCharacters, LOOK, mkWorld, PLAYER, smallWorld } from './helpers';

const { params, traits: catalogue } = loadDataPack(rawFittizioIt);
const STARTS: StartId[] = ['modest', 'medium', 'large'];

const CHOICE: CharacterChoice = {
  place: 2, look: LOOK, family: 'comfortable', trade: null, schooling: { level: 'degree', field: 'finance' }, traits: ['metodico', 'generoso'],
};
const setupOf = (over: Partial<CharacterChoice> = {}, who: Partial<PlayerSetup> = {}): PlayerSetup =>
  ({ ...PLAYER, ...who, character: { ...CHOICE, ...over } });
const preview = (setup: PlayerSetup) => previewCharacter(params, catalogue, setup);
const problems = (setup: PlayerSetup) => checkCharacter(params, catalogue, setup);
const whys = (setup: PlayerSetup) => problems(setup).map(({ why }) => why);
const born = (setup: PlayerSetup, w: World = mkWorld(1)) => {
  addPlayer(w, setup);
  return { w, me: w.persons[w.playerId!]! };
};
const starsOf = (setup: PlayerSetup, ability: Ability) => preview(setup).abilities[ABILITIES.indexOf(ability)]!;

/** Draws that repeat, for choices at random. */
function dice(seed: number): (n: number) => number {
  let state = seed;
  return (n) => {
    state = (Math.imul(state, 1_103_515_245) + 12_345) >>> 0;
    return Math.floor((state / 2 ** 32) * n);
  };
}

function anyCharacter(roll: (n: number) => number): PlayerSetup {
  const family = FAMILY_KINDS[roll(4)]!;
  const age = 18 + roll(53);
  const levels = SCHOOL_LEVELS.filter((level) => age >= params.creation.schools[level].minAge
    && params.creation.schools[level].cost <= params.creation.families[family].cash);
  const free = catalogue.filter(({ opposite }) => opposite !== null);
  const traits: TraitId[] = [];
  for (const howMany = 2 + roll(3); traits.length < howMany;) {
    const { id, opposite } = free[roll(free.length)]!;
    if (!traits.includes(id) && !traits.includes(opposite!)) traits.push(id);
  }
  return setupOf({
    family, traits, place: roll(params.creation.places.length), trade: family === 'business' ? ABILITIES[roll(5)]! : null,
    schooling: { level: levels[roll(levels.length)]!, field: ABILITIES[roll(5)]! },
  }, { age });
}

describe('what may not be', () => {
  it('of a sound character says nothing', () => {
    expect(problems(setupOf())).toEqual([]);
    for (const start of STARTS) for (const age of [18, 22, 23, 70]) expect(problems({ ...PLAYER, start, age })).toEqual([]);
  });

  it.each<[string, PlayerSetup, CreationProblem[]]>([
    ['no name', setupOf({}, { firstName: '  ' }), [{ why: 'name' }]],
    ['a surname without end', setupOf({}, { lastName: 'W'.repeat(NAME_LENGTH + 1) }), [{ why: 'name' }]],
    ['no sex', setupOf({}, { sex: 'x' as never }), [{ why: 'sex' }]],
    ['a child', setupOf({ schooling: { level: 'basic', field: 'lead' } }, { age: 17 }), [{ why: 'age', least: 18, most: 70 }]],
    ['half a year', setupOf({}, { age: 30.5 }), [{ why: 'age', least: 18, most: 70 }]],
    ['no such place', setupOf({ place: 20 }), [{ why: 'place' }]],
    ['half a place', setupOf({ place: 1.5 }), [{ why: 'place' }]],
    ['no face', setupOf({ look: 'boh' }), [{ why: 'look' }]],
    ['a trade the family does not have', setupOf({ trade: 'finance' }), [{ why: 'trade' }]],
    ['a family trade not said', setupOf({ family: 'business' }), [{ why: 'trade' }]],
    ['a degree at 22', setupOf({}, { age: 22 }), [{ why: 'tooYoung', level: 'degree', minAge: 23 }]],
    ['the best school at 24', setupOf({ schooling: { level: 'top', field: 'lead' } }, { age: 24 }), [{ why: 'tooYoung', level: 'top', minAge: 25 }]],
    ['studies the family cannot pay', setupOf({ family: 'unknown', schooling: { level: 'top', field: 'lead' } }),
      [{ why: 'cannotPay', level: 'top', cost: 150_000_00, cash: 50_000_00 }]],
    ['one trait', setupOf({ traits: ['leale'] }), [{ why: 'howManyTraits', least: 2, most: 4 }]],
    ['five traits', setupOf({ traits: ['leale', 'prudente', 'paziente', 'generoso', 'creativo'] }), [{ why: 'howManyTraits', least: 2, most: 4 }]],
    ['opposites', setupOf({ traits: ['leale', 'spregiudicato', 'creativo'] }), [{ why: 'opposites', traits: ['leale', 'spregiudicato'] }]],
    ['a trait twice', setupOf({ traits: ['leale', 'leale'] }), [{ why: 'trait', id: 'leale' }]],
    ['a trait that only life gives', setupOf({ traits: ['leale', 'temprato'] }), [{ why: 'trait', id: 'temprato' }]],
    ['a trait there is not', setupOf({ traits: ['leale', 'magico'] }), [{ why: 'trait', id: 'magico' }]],
  ])('refuses %s, says why, and leaves the world alone', (_, setup, expected) => {
    expect(problems(setup)).toEqual(expected);
    const w = mkWorld(1);
    const before = JSON.stringify(w);
    expect(() => addPlayer(w, setup)).toThrow(RangeError);
    expect(JSON.stringify(w)).toBe(before);
  });

  it('says everything that is wrong at once, in the order of the steps', () => {
    expect(whys(setupOf({ place: -1, trade: 'lead', schooling: { level: 'top', field: 'lead' }, traits: ['leale'] }, { firstName: '', age: 18 })))
      .toEqual(['name', 'place', 'trade', 'tooYoung', 'howManyTraits']);
  });

  it.each<[string, PlayerSetup]>([
    ['family', setupOf({ family: 'constructor' as never })], ['level', setupOf({ schooling: { level: 'phd' as never, field: 'lead' } })],
    ['field', setupOf({ schooling: { level: 'degree', field: 'magic' as never } })], ['start', { ...PLAYER, start: 'toString' as never }],
  ])('does not take a %s the types do not allow', (_, setup) => {
    expect(() => problems(setup)).toThrow(RangeError);
    expect(() => addPlayer(mkWorld(1), setup)).toThrow(RangeError);
  });

  it('every combination at the edges is sound or refused with its reason, and the engine agrees with the page', () => {
    let [sound, refused] = [0, 0];
    for (const age of [17, 18, 22, 23, 24, 25, 70, 71]) for (const family of FAMILY_KINDS) for (const level of SCHOOL_LEVELS) for (const trade of [null, 'finance'] as const) {
      const setup = setupOf({ family, trade, schooling: { level, field: 'lead' } }, { age });
      const { minAge, cost } = params.creation.schools[level];
      const ofAge = age >= 18 && age <= 70;
      const expected = [
        ...(ofAge ? [] : ['age']), ...((family === 'business') === (trade !== null) ? [] : ['trade']),
        ...(ofAge && age < minAge ? ['tooYoung'] : []), ...(cost > params.creation.families[family].cash ? ['cannotPay'] : []),
      ];
      expect(whys(setup)).toEqual(expected);
      if (expected.length > 0) {
        expect(() => addPlayer(mkWorld(1), setup)).toThrow(RangeError);
        refused++;
      } else {
        expect(checkInvariants(born(setup).w)).toEqual([]);
        sound++;
      }
    }
    expect(sound).toBeGreaterThan(40);
    expect(refused).toBeGreaterThan(40);
  });
});

describe('the card shown before', () => {
  it('is what there is on the first day, for 500 characters at random', () => {
    const roll = dice(7);
    for (let i = 0; i < 500; i++) {
      const setup = anyCharacter(roll);
      expect(problems(setup)).toEqual([]);
      const card = preview(setup);
      const { w, me } = born(setup, mkWorld(i));
      expect(ABILITIES.map((ability) => abilityView(w, me.id, me.id, ability)).map(({ ability, at, upTo }) => ({ ability, at, upTo }))).toEqual(card.abilities);
      expect(card).toMatchObject({
        cash: balance(w, me.id), salaryM: w.player!.salaryM, livingM: params.lifestyles[w.player!.lifestyle], fameStars: fameStars(fameOf(w, me.id)), points: me.origin!.points,
      });
    }
  });

  it('is the same whatever the order in which traits were chosen, and so is who comes of it', () => {
    const traits = ['creativo', 'leale', 'ambizioso', 'metodico'];
    const other = [...traits].reverse();
    expect(preview(setupOf({ traits }))).toEqual(preview(setupOf({ traits: other })));
    expect(JSON.stringify(born(setupOf({ traits })).w)).toBe(JSON.stringify(born(setupOf({ traits: other })).w));
  });

  it('does not depend on the world: the same choices give the same abilities under any seed', () => {
    const all = [1, 2, 3, 99].map((seed) => born(setupOf(), mkWorld(seed)).me.abilities);
    for (const abilities of all) expect(abilities).toEqual(all[0]);
  });

  it('remembers nothing of choices taken back', () => {
    const first = preview(setupOf());
    for (const family of FAMILY_KINDS) for (const level of SCHOOL_LEVELS) preview(setupOf({ family, schooling: { level, field: 'lead' } }));
    expect(preview(setupOf())).toEqual(first);
  });

  it('can be made of a character that is not finished', () => {
    for (const setup of [
      setupOf({ traits: [] }), setupOf({}, { age: NaN }), setupOf({}, { age: 3 }), setupOf({}, { firstName: '' }), setupOf({ traits: ['magico', 'leale', 'leale'] }),
      setupOf({ family: 'unknown', schooling: { level: 'top', field: 'lead' } }),
    ]) {
      const { abilities, cash, points } = preview(setup);
      for (const { at, upTo } of abilities) expect(at >= 1 && upTo <= 5 && at <= upTo).toBe(true);
      expect(cash).toBeGreaterThanOrEqual(0);
      expect(points).not.toBeNaN();
    }
  });
});

describe('what each choice is worth', () => {
  const young = (age: number, level: SchoolLevel, over: Partial<CharacterChoice> = {}) => starsOf(setupOf({ schooling: { level, field: 'finance' }, traits: [], ...over }, { age }), 'finance');

  it('follows the table of the design for somebody of 20 to 25', () => {
    // Little schooling, plain traits.
    for (const age of [20, 25]) expect(young(age, 'basic').at).toBeLessThanOrEqual(2);
    expect(young(20, 'basic').upTo).toBeLessThanOrEqual(3.5);
    // A good one.
    expect(young(25, 'degree').at).toBeGreaterThanOrEqual(2);
    expect(young(25, 'degree').at).toBeLessThanOrEqual(3);
    // The best, with traits that fit and a family of the trade.
    const best = young(25, 'top', { family: 'business', trade: 'finance', traits: ['analitico', 'metodico'] });
    expect(best.at).toBeGreaterThanOrEqual(2.5);
    expect(best.at).toBeLessThanOrEqual(4);
    expect(best.upTo).toBeGreaterThanOrEqual(4);
  });

  it('nobody has to start at one star: at 18 already it depends on who they are', () => {
    const plain = young(18, 'basic');
    const better = young(18, 'diploma', { family: 'business', trade: 'finance', traits: ['analitico', 'metodico'] });
    expect(better.at).toBeGreaterThan(plain.at);
    expect(better.at).toBeGreaterThanOrEqual(2);
    expect(better.upTo - plain.upTo).toBeGreaterThanOrEqual(1);
  });

  it('who begins later can do more today, and has less way ahead: nobody gets the years for nothing', () => {
    const at = (age: number) => {
      const all = born(setupOf({ traits: ['carismatico', 'studioso'] }, { age })).me.abilities!;
      return ABILITIES.map((_, i) => ({ now: all[i]!, max: all[ABILITIES.length + i]! }));
    };
    const ages = [30, 40, 50, 60].map(at);
    for (const i of ABILITIES.keys()) {
      // Until then, all that they were born with is still ahead.
      expect(ages[0]![i]!.max).toBeCloseTo(at(23)[i]!.max, 3);
      for (const [k, older] of ages.slice(1).entries()) {
        const younger = ages[k]!;
        expect(older[i]!.now).toBeGreaterThanOrEqual(younger[i]!.now);
        expect(older[i]!.max - older[i]!.now).toBeLessThan(0.75 * (younger[i]!.max - younger[i]!.now));
        expect(older[i]!.max).toBeLessThan(ages[0]![i]!.max);
      }
    }
  });

  it('a family is a small advantage in what one can do: half a star at most, today and as far as they may go', () => {
    const exact = (family: FamilyKind, trade: Ability | null, age: number) => born(setupOf({ family, trade }, { age })).me.abilities!.map((x) => 4 * x);
    for (const age of [23, 35, 60]) {
      const plain = exact('unknown', null, age);
      for (const family of ['comfortable', 'famous'] as const) expect(exact(family, null, age)).toEqual(plain);
      for (const trade of ABILITIES) {
        const gains = exact('business', trade, age).map((x, i) => x - plain[i]!);
        const mine = ABILITIES.indexOf(trade);
        gains.forEach((gain, i) => {
          if (i % ABILITIES.length === mine) expect(gain).toBeGreaterThan(0);
          else expect(gain).toBeCloseTo(0, 9);
        });
        expect(Math.max(...gains)).toBeLessThanOrEqual(0.5);
      }
    }
  });

  it('fame goes from one star to three, by the family alone', () => {
    expect(FAMILY_KINDS.map((family) => preview(setupOf({ family, traits: ['carismatico', 'ambizioso'] })).fameStars)).toEqual([1, 1.5, 2, 3]);
  });

  it('studies are paid with the money of the family', () => {
    const { w, me } = born(setupOf({ schooling: { level: 'top', field: 'lead' } }));
    expect(balance(w, me.id)).toBe(350_000_00);
  });
});

describe('how easy it is', () => {
  const points = (over: Partial<CharacterChoice> = {}, age = 30) => preview(setupOf(over, { age })).points;

  it('more of a family, of studies or of years is never said to be harder', () => {
    const rising = (all: number[]) => all.forEach((x, i) => expect(x).toBeGreaterThanOrEqual(all[i - 1] ?? -Infinity));
    // A trade in the family is worth less than money put aside.
    rising((['unknown', 'business', 'comfortable', 'famous'] as const).map((family) => points({ family, trade: family === 'business' ? 'lead' : null })));
    rising(SCHOOL_LEVELS.map((level) => points({ schooling: { level, field: 'lead' } })));
    rising([18, 25, 35, 45, 60, 70].map((age) => points({}, age)));
    expect(points({}, 45)).toBeGreaterThan(points({}, 23));
    // From then on the years give hardly anything more, and take away room to grow.
    expect(points({}, 70)).toBe(points({}, 45));
  });

  it('no field is a bargain: at the same points each gives as much, where it was chosen', () => {
    const sum = (setup: PlayerSetup) => born(setup).me.abilities!.reduce((total, x) => total + x, 0);
    for (const field of ABILITIES) {
      const setup = setupOf({ schooling: { level: 'degree', field } });
      expect(preview(setup).points).toBe(preview(setupOf()).points);
      expect(sum(setup)).toBeCloseTo(sum(setupOf()), 3);
    }
  });

  it('says so in a word, for the ready starts too', () => {
    for (const age of [18, 25, PLAYER.age]) expect(STARTS.map((start) => preview({ ...PLAYER, start, age }).difficulty)).toEqual(['hard', 'normal', 'easy']);
    // Years alone do not make it easy: they are paid for with the way ahead.
    expect(preview({ ...PLAYER, start: 'modest', age: 60 }).difficulty).toBe('hard');
  });
});

describe('the ready starts', () => {
  it('have a diploma below 23, and a degree from then on: in the card and in the game', () => {
    for (const start of STARTS) for (const [age, level] of [[18, 'diploma'], [22, 'diploma'], [23, 'degree'], [70, 'degree']] as const) {
      expect(readyCharacter(params, start, age).schooling).toEqual({ level, field: 'lead' });
      expect(born({ ...PLAYER, start, age }).me.schooling).toEqual({ level, field: 'lead' });
      expect(preview({ ...PLAYER, start, age })).toEqual(preview(setupOf(readyCharacter(params, start, age), { age })));
    }
  });

  it('have the money of before, and abilities within a tenth of a star of those of before', () => {
    // At 30, the age of the scripted players, by the engine of 84da688: lead, and the others with the gift that one of them drew, taken evenly.
    const BEFORE = { now: [0.403, 0.322, 0.322, 0.322, 0.322], max: [0.735, 0.642, 0.642, 0.642, 0.642] };
    for (const start of STARTS) {
      const { w, me } = born({ ...PLAYER, start, age: 30 });
      expect(balance(w, me.id)).toBe(params.starts[start].cash);
      expect(w.player).toMatchObject({ salaryM: params.starts[start].salary, lifestyle: params.starts[start].lifestyle });
      me.abilities!.forEach((x, i) => expect(Math.abs(4 * (x - [...BEFORE.now, ...BEFORE.max][i]!))).toBeLessThanOrEqual(0.1));
    }
  });
});

it('who is written in the world has all that was chosen, and is saved as they are', () => {
  const over = { family: 'business', trade: 'product', traits: ['leale', 'creativo'] } as const;
  const { w, me } = born(setupOf({ ...over, traits: [...over.traits] }), smallWorld(3, 0.05));
  expect(me).toMatchObject({
    look: LOOK, traits: ['leale', 'creativo'], schooling: { level: 'degree', field: 'finance' },
    origin: { family: 'business', trade: 'product', place: 2, points: preview(setupOf({ ...over, traits: [...over.traits] })).points },
  });
  advanceDay(w);
  expect(checkInvariants(w)).toEqual([]);
  expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
});

describe('in a game begun before characters', () => {
  const old = () => asBeforeCharacters(born(PLAYER).w);
  const choose = (w: World, over: { look?: string; traits?: TraitId[] } = {}) => applyCommand(w, { c: 'chooseCharacter', look: LOOK, traits: ['metodico', 'generoso'], ...over });

  it('a face and traits are chosen once, and change nothing of what they can do', () => {
    const w = old();
    const me = w.persons[w.playerId!]!;
    const abilities = [...me.abilities!];
    expect(choose(w, { traits: ['generoso', 'metodico'] })).toEqual({ ok: true });
    expect(me).toMatchObject({ look: LOOK, traits: ['metodico', 'generoso'], abilities });
    expect(me).not.toHaveProperty('origin');
    expect(characterToChoose(w)).toBeNull();
    expect(choose(w, { traits: ['visionario', 'generoso'] })).toEqual({ ok: false, error: 'notAllowed' });
    expect(me.traits).toEqual(['metodico', 'generoso']);
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
  });

  it('a trait that life has given meanwhile stays, and does not close the choice', () => {
    const w = old();
    const me = w.persons[w.playerId!]!;
    setExtra(me, 'traits', ['temprato']);
    expect(characterToChoose(w)!.howMany).toEqual([2, 4]);
    expect(choose(w)).toEqual({ ok: true });
    expect(me.traits).toEqual(['metodico', 'generoso', 'temprato']);
    expect(characterToChoose(w)).toBeNull();
  });

  it.each([
    [{ look: 'boh' }], [{ traits: ['generoso'] }], [{ traits: ['generoso', 'avido'] }], [{ traits: ['generoso', 'temprato'] }],
    [{ traits: ['generoso', 'generoso'] }], [{ traits: null as never }],
    // It would do nothing here: abilities do not move.
    [{ traits: ['generoso', 'creativo'] }],
  ])('refuses %o', (wrong) => {
    const w = old();
    const before = JSON.stringify(w);
    expect(choose(w, wrong)).toEqual({ ok: false, error: 'invalidCharacter' });
    expect(JSON.stringify(w)).toBe(before);
  });

  it('is not asked of who has made a character', () => {
    const { w } = born(setupOf());
    expect(characterToChoose(w)).toBeNull();
    expect(choose(w)).toEqual({ ok: false, error: 'notAllowed' });
  });
});
