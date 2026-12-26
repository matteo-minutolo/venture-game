/** Who has which traits, what they do to abilities, what others know of them, and what life adds. */
import { describe, expect, it } from 'vitest';
import { rawFittizioIt, rawFittizioItTraitTexts } from '../../src/datapacks/fittizio-it';
import { abilityOf, bornPotential, chosenAbilities, originOf, startCareer } from '../../src/engine/abilities';
import { LEVERS } from '../../src/engine/characterPack';
import type { Lever } from '../../src/engine/characterPack';
import { loadDataPack, loadTraitTexts } from '../../src/engine/datapack';
import { checkInvariants } from '../../src/engine/invariants';
import { deserialize, serialize } from '../../src/engine/save';
import { advanceDays } from '../../src/engine/tick';
import { discover, gainTrait, leverOf, pairsToChoose, traitsOf, traitsSeen } from '../../src/engine/traits';
import { ABILITIES, WORLD } from '../../src/engine/types';
import type { Id, Person, World } from '../../src/engine/types';
import { career } from '../../src/i18n/career';
import { traitText } from '../../src/i18n/traits';
import { asBeforeCharacters, mkCompany, mkFund, mkPerson, mkWorld, smallWorld, withPlayer } from './helpers';

const YEAR = 365.2425;
const pack = loadDataPack(rawFittizioIt);
const defOf = (id: string) => pack.traits.find((def) => def.id === id)!;
const chosen = pack.traits.filter(({ opposite }) => opposite !== null);
const mean = (xs: number[]) => xs.reduce((sum, x) => sum + x, 0) / xs.length;
const spread = (xs: number[]) => {
  const m = mean(xs);
  return Math.sqrt(mean(xs.map((x) => (x - m) ** 2)));
};
const five = (w: World, id: Id) => ABILITIES.map((ability) => abilityOf(w, id, ability));

/** Somebody of that age, put there without the engine. */
function somebody(w: World, years = 40, familyId?: Id): Person {
  const id = w.nextId++;
  return (w.persons[id] = {
    id, firstName: 'Name', lastName: 'Surname', sex: 'f', birthDay: w.day - Math.ceil(years * YEAR) - 2, deathDay: null,
    familyId: familyId ?? w.nextId++, country: 'IT', currency: 'EUR', repIndustry: 0.3, repPublic: 0, isPlayer: false,
  });
}

/** A game begun before characters, whose player has chosen none unless told. */
function oldGame(traits?: string[]): World {
  const w = asBeforeCharacters(withPlayer('medium'));
  if (traits !== undefined) w.persons[w.playerId!]!.traits = traits;
  return w;
}

describe('the catalogue', () => {
  /** Which way each lever is good for who has the trait, or for the company they work for; the others are good or bad as it happens. */
  const GOOD: Partial<Record<Lever, -1 | 1>> = {
    loyalty: 1, bargain: 1, learning: 1, fameUp: 1, fameDown: -1, youngGrowth: 1, costs: -1, product: 1, team: 1, attention: -1, warmth: 1,
  };
  const words = loadTraitTexts(rawFittizioItTraitTexts, pack);

  it('gives each an advantage and a price, in numbers', () => {
    for (const { id, ability, levers } of pack.traits) {
      const effects = [...Object.values(ability), ...LEVERS.map((lever) => (levers[lever] ?? 0) * (GOOD[lever] ?? 0))];
      expect(effects.some((x) => x > 0), `${id}: advantage`).toBe(true);
      expect(effects.some((x) => x < 0), `${id}: price`).toBe(true);
    }
  });

  it('and in words: one plain sentence each, which names every ability on its side and no other', () => {
    const plain = (id: string, line: string) => {
      expect(line, id).toMatch(/^[A-ZÈ][^.!?]*\.$/);
      expect(line.length, `${id}: ${line}`).toBeLessThanOrEqual(120);
      expect(line, id).not.toMatch(/\b(leva|round|equity|CEO|malus|bonus|\d+)\b/i);
    };
    for (const { id, ability } of pack.traits) {
      const { good, bad, old } = words[id]!;
      for (const line of [good, bad]) plain(id, line);
      for (const one of ABILITIES) {
        const by = ability[one] ?? 0;
        expect(good.includes(career.ability[one]), `${id}, ${one}: ${good}`).toBe(by > 0);
        expect(bad.includes(career.ability[one]), `${id}, ${one}: ${bad}`).toBe(by < 0);
      }
      // In a game begun before traits abilities do not move, and nothing may be said of them.
      expect(old !== undefined, `${id}: words for an old game`).toBe(Object.keys(ability).length > 0);
      for (const line of old === undefined ? [] : [old.good, old.bad]) {
        plain(id, line);
        for (const one of ABILITIES) expect(line.includes(career.ability[one]), `${id}, old: ${line}`).toBe(false);
      }
    }
  });

  it('says of an old game what is true there', () => {
    expect(traitText('prudente', 'f')).toMatchObject({ name: 'Prudente', good: words.prudente!.good });
    expect(traitText('prudente', 'f', 'player')).toEqual({ name: 'Prudente', ...words.prudente!.old });
    expect(traitText('avido', 'm', 'player')).toEqual(traitText('avido', 'm'));
  });

  it('opposites pull every lever and ability that both have the other way', () => {
    for (const { id, opposite, ability, levers } of chosen) {
      const other = defOf(opposite!);
      for (const one of ABILITIES) expect((ability[one] ?? 0) * (other.ability[one] ?? 0), `${id}, ${one}`).toBeLessThanOrEqual(0);
      for (const lever of LEVERS) expect((levers[lever] ?? 0) * (other.levers[lever] ?? 0), `${id}, ${lever}`).toBeLessThanOrEqual(0);
    }
  });

  it('gives no more than one star to an ability with the best four', () => {
    for (const one of ABILITIES) {
      const best = chosen.map(({ ability }) => ability[one] ?? 0).sort((a, b) => b - a).slice(0, 4);
      expect(best.reduce((sum, x) => sum + x, 0), one).toBeLessThanOrEqual(1);
    }
  });

  it('offers every pair in a new game, and in an old one only those that do something for the player', () => {
    const w = withPlayer('medium');
    expect(pairsToChoose(w)).toHaveLength(14);
    expect(pairsToChoose(w)[0]).toEqual(['visionario', 'metodico']);
    // Those left out only move what a player decides alone, or abilities. How long what they do is kept in mind is for the good and for the bad.
    expect(pairsToChoose(oldGame()).map(([one]) => one)).toEqual([
      'visionario', 'prudente', 'carismatico', 'studioso', 'leale', 'paziente', 'generoso', 'instancabile', 'perfezionista', 'negoziatore', 'accentratore',
    ]);
    // Where nobody ever learns anything, not even how fast somebody does.
    const older = oldGame();
    older.pack.params.abilities.grows = false;
    expect(pairsToChoose(older).flat()).not.toContain('studioso');
    expect(pairsToChoose(older)).toHaveLength(10);
  });
});

describe('who has which', () => {
  it('two to four, never opposites, none that only life gives, all as common, always the same', () => {
    const w = mkWorld(721);
    const rng = { ...w.rng };
    const n = 40_000;
    const count: Record<string, number> = {};
    const sizes = [0, 0, 0, 0, 0];
    for (let i = 0; i < n; i++) {
      const { id } = somebody(w);
      const all = traitsOf(w, id);
      sizes[all.length]! += 1;
      const isSound = new Set(all).size === all.length && !all.some((trait) => all.includes(defOf(trait).opposite!));
      if (!isSound) throw new Error(`person ${id}: ${all.join()}`);
      for (const trait of all) count[trait] = (count[trait] ?? 0) + 1;
      if (i < 100) expect(traitsOf(w, id)).toEqual(all);
      delete w.persons[id];
    }
    expect(w.rng).toEqual(rng);
    pack.params.traits.howMany.forEach((part, i) => expect(Math.abs(sizes[2 + i]! / n - part)).toBeLessThan(0.01));
    expect(Object.keys(count).sort()).toEqual(chosen.map(({ id }) => id).sort());
    const each = mean(Object.values(count));
    for (const [id, times] of Object.entries(count)) expect(Math.abs(times / each - 1), id).toBeLessThan(0.07);
  });

  it('relatives share more of them than strangers, and are not all alike', () => {
    const w = mkWorld(722);
    const shared = (a: Id, b: Id) => traitsOf(w, a).filter((id) => traitsOf(w, b).includes(id)).length;
    const families = Array.from({ length: 10_000 }, () => {
      const familyId = w.nextId++;
      return [somebody(w, 30, familyId).id, somebody(w, 60, familyId).id] as const;
    });
    const relatives = mean(families.map(([a, b]) => shared(a, b)));
    const strangers = mean(families.map(([a], i) => shared(a, families[(i + 1) % families.length]![1])));
    expect(relatives).toBeGreaterThan(strangers * 1.05);
    expect(relatives).toBeLessThan(1);
  });

  it('nobody dead, unknown or a fund has any; the player has those they chose, in their order, and else none', () => {
    const w = withPlayer('medium');
    const me = w.playerId!;
    expect(traitsOf(w, me)).toEqual(w.pack.params.creation.ready.medium.traits);
    delete w.persons[me]!.traits;
    expect(traitsOf(w, me)).toEqual([]);
    w.persons[me]!.traits = ['prudente', 'leale'];
    expect(traitsOf(w, me)).toEqual(['prudente', 'leale']);
    const { id } = mkPerson(w, { traits: undefined });
    expect(traitsOf(w, id).length).toBeGreaterThanOrEqual(2);
    w.persons[id]!.deathDay = w.day;
    for (const nobody of [id, 999_999, WORLD, mkFund(w).id]) expect(traitsOf(w, nobody)).toEqual([]);
  });

  it('in a game begun before traits nobody has one that would do nothing there', () => {
    const w = oldGame();
    const seen = new Set(Array.from({ length: 2000 }, () => traitsOf(w, somebody(w).id)).flat());
    expect(seen.size).toBe(26);
    for (const id of seen) expect(Object.keys(defOf(id).levers), id).not.toEqual([]);
  });

  it('what is written of somebody wins, and handing it out does not hand out the save', () => {
    const w = mkWorld(723);
    const { id } = mkPerson(w, { traits: ['avido', 'temerario'] });
    traitsOf(w, id).push('leale');
    expect(traitsOf(w, id)).toEqual(['avido', 'temerario']);
  });
});

describe('what traits do to abilities, in place of a gift nobody could see', () => {
  /** That many people today, and the same ones by the rules of before, on which everything was calibrated. */
  const both = (seed: number, n: number, years: (i: number) => number) => (['world', 'player'] as const).map((reach) => {
    const w = mkWorld(seed);
    w.pack.params.traits.reach = reach;
    return Array.from({ length: n }, (_, i) => {
      const { id } = somebody(w, years(i));
      const one = { all: five(w, id), born: bornPotential(w, id), field: ABILITIES.indexOf(originOf(w, id)!.field) };
      delete w.persons[id];
      return one;
    });
  });

  it('the average and the spread of each ability are what they were, at every age', () => {
    const ages = [18, 20, 25, 30, 35, 40, 50, 60, 70, 80];
    const [now, before] = both(724, 100_000, (i) => ages[i % ages.length]!);
    ages.forEach((age, a) => {
      const [here, there] = [now!, before!].map((list) => list.filter((_, i) => i % ages.length === a));
      ABILITIES.forEach((ability, k) => {
        for (const what of ['now', 'max'] as const) {
          const [xs, ys] = [here!, there!].map((list) => list.map(({ all }) => all[k]![what]));
          expect(Math.abs(mean(xs!) - mean(ys!)), `${ability}, ${what}, at ${age}: average`).toBeLessThan(0.01);
          expect(Math.abs(spread(xs!) - spread(ys!)), `${ability}, ${what}, at ${age}: spread`).toBeLessThan(0.01);
        }
      });
    });
    // And of what they studied, against the rest: who studies finance is as good at it as before.
    const inField = (list: typeof now, own: boolean) => mean(list!.flatMap(({ born, field }) => born.filter((_, k) => (k === field) === own)));
    for (const own of [true, false]) expect(Math.abs(inField(now, own) - inField(before, own))).toBeLessThan(0.003);
  }, 120_000);

  it('five stars of potential are as rare as they should be, in each ability', () => {
    const n = 200_000;
    const w = mkWorld(725);
    const top = ABILITIES.map(() => 0);
    for (let i = 0; i < n; i++) {
      const { id } = somebody(w, 20);
      bornPotential(w, id).forEach((x, k) => (top[k]! += x >= 0.9375 ? 1 : 0));
      delete w.persons[id];
    }
    ABILITIES.forEach((ability, k) => {
      expect(n / top[k]!, `${ability}: one in`).toBeGreaterThan(70);
      expect(n / top[k]!, `${ability}: one in`).toBeLessThan(150);
    });
  }, 120_000);

  it('a trait is worth its stars, in full in how far they may go and in part today', () => {
    const w = mkWorld(726);
    w.pack.params.abilities.birth.sdFamily = 0;
    const p = somebody(w, 40);
    const withTraits = (traits: string[]) => {
      p.traits = traits;
      return { born: bornPotential(w, p.id), now: five(w, p.id).map(({ now }) => now) };
    };
    const [none, analyst] = [withTraits(['schivo', 'avido']), withTraits(['schivo', 'avido', 'analitico'])];
    ABILITIES.forEach((ability, k) => {
      const stars = defOf('analitico').ability[ability] ?? 0;
      expect(4 * (analyst.born[k]! - none.born[k]!), ability).toBeCloseTo(stars, 9);
      const more = analyst.now[k]! - none.now[k]!;
      expect(Math.abs(more) > 1e-9 ? Math.sign(more) : 0, ability).toBe(Math.sign(stars));
      expect(Math.abs(more), ability).toBeLessThanOrEqual(Math.abs(stars) / 4 + 1e-9);
    });
  });

  it('in a game begun before traits everybody keeps the abilities they had, whatever their traits', () => {
    const w = oldGame();
    const { id } = somebody(w);
    const before = [five(w, id), five(w, w.playerId!)];
    w.persons[id]!.traits = ['analitico', 'schietto'];
    w.persons[w.playerId!]!.traits = ['carismatico', 'ambizioso'];
    expect([five(w, id), five(w, w.playerId!)]).toEqual(before);
    expect(originOf(w, id)!.inclination).not.toBeNull();
    w.pack.params.traits.reach = 'world';
    expect(originOf(w, id)!.inclination).toBeNull();
  });

  it('those of a character of the player come from their choices alone, and are the same in every world', () => {
    const { params, traits: catalogue } = pack;
    // At 35 a character begins as everybody else of that age; younger or older the way ahead of them is another (creation.test.ts).
    const choice = { age: 35, schooling: { level: 'degree', field: 'finance' }, traits: ['analitico', 'schietto'], trade: null, tradeStars: 0 } as const;
    const all = chosenAbilities(params, catalogue, choice);
    for (const seed of [1, 2]) {
      const w = mkWorld(seed);
      const p = somebody(w, 35);
      Object.assign(p, { isPlayer: true, schooling: choice.schooling, traits: [...choice.traits] });
      startCareer(w, p.id);
      expect(p.abilities).toEqual([...all.map(({ now }) => now), ...all.map(({ max }) => max)]);
    }
    const trade = chosenAbilities(params, catalogue, { ...choice, trade: 'product', tradeStars: 0.25 });
    ABILITIES.forEach((ability, k) => {
      expect(4 * (trade[k]!.max - all[k]!.max), ability).toBeCloseTo(ability === 'product' ? 0.25 : 0, 3);
      expect(all[k]!.now).toBeLessThanOrEqual(all[k]!.max);
    });
    const { birth, player } = params.abilities;
    // Raw: what the sentence beside the trait promises, and no average taken off.
    expect(all[ABILITIES.indexOf('finance')]!.max).toBeCloseTo(birth.mean + player.talent + birth.general.degree + birth.field.degree + 0.5 / 4, 4);
  });

  it('a world of three centuries does not drift', () => {
    const average = (reach: 'world' | 'player') => {
      const w = smallWorld(728, 0.05);
      w.pack.params.traits.reach = reach;
      const seen: number[] = [];
      for (let i = 0; i < 12; i++) {
        advanceDays(w, Math.floor(25 * YEAR));
        for (const p of Object.values(w.persons)) if (p.deathDay === null) for (const { now } of five(w, p.id)) seen.push(now);
      }
      return mean(seen);
    };
    expect(Math.abs(average('world') - average('player'))).toBeLessThan(0.01);
  }, 300_000);
});

describe('how much a lever moves', () => {
  const { levers } = pack.params.traits;

  it('as the pack says, one way or the other, once for each trait that does', () => {
    const w = mkWorld(730);
    const of = (traits: string[], lever: Lever) => leverOf(w, mkPerson(w, { traits }).id, lever, null);
    expect(of(['temerario'], 'risk')).toBe(levers.risk);
    expect(of(['prudente'], 'risk')).toBe(-levers.risk);
    expect(of(['prudente'], 'greed')).toBe(0);
    expect(of(['visionario', 'generoso'], 'costs')).toBe(2 * levers.costs);
    expect(of(['visionario', 'avido'], 'costs')).toBe(0);
  });

  it('nothing for the dead, for nobody and for a fund', () => {
    const w = mkWorld(731);
    const { id } = mkPerson(w, { traits: ['temerario'], deathDay: w.day });
    for (const nobody of [id, 999_999, WORLD, mkFund(w).id]) expect(leverOf(w, nobody, 'risk', null)).toBe(0);
  });

  it('in a game begun before traits: nothing until the player has chosen theirs, then only in what regards the player', () => {
    const w = oldGame();
    const me = w.playerId!;
    const { id } = mkPerson(w, { traits: ['temerario'] });
    const [mine, theirs] = [mkCompany(w, { ceoId: me }), mkCompany(w, { ceoId: id })];
    const all = () => [
      leverOf(w, id, 'risk', theirs.id), leverOf(w, id, 'risk', null), leverOf(w, id, 'risk', mine.id), leverOf(w, id, 'risk', theirs.id, true), leverOf(w, me, 'attention', null),
    ];
    expect(all()).toEqual([0, 0, 0, 0, 0]);
    w.persons[me]!.traits = ['instancabile', 'avido'];
    expect(all()).toEqual([0, 0, levers.risk, levers.risk, -levers.attention]);
    w.pack.params.traits.reach = 'world';
    expect(all()).toEqual([levers.risk, levers.risk, levers.risk, levers.risk, -levers.attention]);
  });
});

describe('what others know', () => {
  const scene = () => {
    const w = withPlayer('medium');
    const { id } = mkPerson(w, { traits: ['prudente', 'leale', 'avido'], repIndustry: 0.3 });
    // Those of their parents they know from the first day.
    w.player!.knownTraits = {};
    return { w, me: w.playerId!, id };
  };

  it('of themself everything, and there is nothing more', () => {
    const { w, id } = scene();
    expect(traitsSeen(w, id, id)).toEqual({ known: ['prudente', 'leale', 'avido'], more: false });
  });

  it('of the others what they have discovered, in the order it comes, and only that there is more', () => {
    const { w, me, id } = scene();
    expect(traitsSeen(w, me, id)).toEqual({ known: [], more: true });
    discover(w, id, 2);
    expect(traitsSeen(w, me, id)).toEqual({ known: ['prudente', 'leale'], more: true });
    // Never less than before, nor more than there is.
    discover(w, id, 1);
    expect(w.player!.knownTraits).toEqual({ [id]: 2 });
    discover(w, id, 9);
    expect(w.player!.knownTraits).toEqual({ [id]: 3 });
    expect(traitsSeen(w, me, id)).toEqual({ known: ['prudente', 'leale', 'avido'], more: false });
    // What the player has discovered is not for everybody.
    for (const who of [WORLD, mkPerson(w).id]) expect(traitsSeen(w, who, id)).toEqual({ known: [], more: true });
    expect(checkInvariants(w)).toEqual([]);
  });

  it('there is nothing to discover of the player, of the dead or of nobody', () => {
    const { w, me } = scene();
    const dead = mkPerson(w, { deathDay: w.day }).id;
    for (const id of [me, dead, 999_999]) discover(w, id, 1);
    expect(w.player!.knownTraits).toEqual({});
  });

  it('one trait of the famous, whoever looks, beside no more than what was known already', () => {
    const { w, me, id } = scene();
    w.persons[id]!.repIndustry = 0.9;
    for (const who of [me, WORLD]) expect(traitsSeen(w, who, id)).toEqual({ known: ['prudente'], more: true });
    discover(w, id, 1);
    expect(traitsSeen(w, me, id).known).toEqual(['prudente']);
    discover(w, id, 2);
    expect(traitsSeen(w, me, id).known).toEqual(['prudente', 'leale']);
  });

  it('nothing of the dead or of nobody; and asking changes nothing', () => {
    const { w, me, id } = scene();
    const before = JSON.stringify(w);
    traitsSeen(w, me, id);
    expect(JSON.stringify(w)).toBe(before);
    w.persons[id]!.deathDay = w.day;
    for (const nobody of [id, 999_999]) expect(traitsSeen(w, me, nobody)).toEqual({ known: [], more: false });
  });
});

describe('what life adds', () => {
  const ten = (w: World, id: Id) => [...w.persons[id]!.abilities!];

  it('at most two in a life, after what they had, each changing what they can do once', () => {
    const w = withPlayer('medium', { world: smallWorld(740, 0.02) });
    const me = w.playerId!;
    w.persons[me]!.traits = ['prudente', 'leale'];
    const before = ten(w, me);
    expect(gainTrait(w, me, 'temprato', 'failure')).toBe(true);
    expect(traitsOf(w, me)).toEqual(['prudente', 'leale', 'temprato']);
    ABILITIES.forEach((ability, k) => {
      const by = (defOf('temprato').ability[ability] ?? 0) / 4;
      for (const i of [k, k + ABILITIES.length]) expect(Math.abs(ten(w, me)[i]! - before[i]! - by), ability).toBeLessThan(0.0002);
    });
    const once = ten(w, me);
    expect(gainTrait(w, me, 'temprato', 'failure')).toBe(false);
    expect(ten(w, me)).toEqual(once);
    expect(gainTrait(w, me, 'disilluso', 'betrayal')).toBe(true);
    expect(gainTrait(w, me, 'ispirato', 'teacher')).toBe(false);
    expect(traitsOf(w, me)).toHaveLength(4);
    expect(checkInvariants(w)).toEqual([]);
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
  });

  it('is told to the player of their own; of the others nothing is', () => {
    const w = withPlayer('medium');
    const me = w.playerId!;
    const { id } = mkPerson(w);
    const { nextId, news: { length } } = w;
    expect(gainTrait(w, id, 'ispirato', 'teacher')).toBe(true);
    expect(w.news).toHaveLength(length);
    expect(gainTrait(w, me, 'temprato', 'failure')).toBe(true);
    expect(w.news.at(-1)).toMatchObject({ kind: 'traitGained', companyId: null, personId: me, concernsPlayer: true, data: { trait: 'temprato', why: 'failure' } });
    // No id of the world: the rest of it goes on as it would have.
    expect(w.nextId).toBe(nextId);
  });

  it('to somebody without a career too, who keeps the traits they were born with', () => {
    const w = mkWorld(741);
    const { id } = somebody(w, 30);
    const [born, was] = [traitsOf(w, id), five(w, id)];
    expect(gainTrait(w, id, 'ispirato', 'teacher')).toBe(true);
    expect(traitsOf(w, id)).toEqual([...born, 'ispirato']);
    five(w, id).forEach(({ now, max }, k) => {
      expect(max - was[k]!.max, ABILITIES[k]).toBeCloseTo((defOf('ispirato').ability[ABILITIES[k]!] ?? 0) / 4, 3);
      expect(now).toBeLessThanOrEqual(max);
    });
  });

  it('never beyond the ends of what anybody can do', () => {
    const w = mkWorld(742);
    const [low, high] = [0.06, 0.97];
    const { id } = mkPerson(w, { abilities: [high, low, low, low, high, 0.98, low, low, low, 0.98] });
    for (const { id: trait } of pack.traits.filter(({ opposite }) => opposite === null)) gainTrait(w, id, trait, 'failure');
    const [least, most] = w.pack.params.abilities.birth.range;
    ABILITIES.forEach((_, k) => {
      const [now, max] = [ten(w, id)[k]!, ten(w, id)[k + ABILITIES.length]!];
      expect(now).toBeLessThanOrEqual(max);
      expect(now).toBeGreaterThanOrEqual(least);
      expect(max).toBeLessThanOrEqual(most);
    });
  });

  it('only what life gives: not what is chosen, not to the dead, not what is not there', () => {
    const w = mkWorld(743);
    const { id } = mkPerson(w);
    const dead = mkPerson(w, { deathDay: w.day }).id;
    const before = JSON.stringify(w);
    expect([
      gainTrait(w, id, 'prudente', 'failure'), gainTrait(w, id, 'mai sentito', 'failure'), gainTrait(w, dead, 'temprato', 'failure'), gainTrait(w, 999_999, 'temprato', 'failure'),
    ]).toEqual([false, false, false, false]);
    expect(JSON.stringify(w)).toBe(before);
  });

  it('in a game begun before traits, to nobody until the player has chosen; then abilities stay as they are', () => {
    const w = oldGame();
    const me = w.playerId!;
    const other = mkPerson(w).id;
    const before = JSON.stringify(w);
    // To write a trait here would take the choice away from them.
    expect([gainTrait(w, me, 'temprato', 'failure'), gainTrait(w, other, 'temprato', 'failure')]).toEqual([false, false]);
    expect(JSON.stringify(w)).toBe(before);
    w.persons[me]!.traits = ['schivo', 'avido'];
    const could = ten(w, me);
    expect(gainTrait(w, me, 'temprato', 'failure')).toBe(true);
    expect(ten(w, me)).toEqual(could);
  });
});
