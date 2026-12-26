/** The setbacks of the pack: enough of them for everybody, with words for each, and no choice that is always right. */
import { describe, expect, it } from 'vitest';
import { rawFittizioIt, rawFittizioItSetbackTexts } from '../../src/datapacks/fittizio-it';
import { DataPackError, loadDataPack, loadSetbackTexts } from '../../src/engine/datapack';
import type { SetbackDef, SetbackEffect, SetbackOption, SetbackTexts } from '../../src/engine/datapack';
import { ABILITIES } from '../../src/engine/types';
import type { Stage } from '../../src/engine/types';
import { setbackText } from '../../src/i18n/setbacks';

const pack = loadDataPack(rawFittizioIt);
const { setbacks } = pack;
const { byAbility, byArea, range: [least, most] } = pack.params.setbacks;

/** What counts for whoever decides: each figure of an effect weighs so many times as much. */
interface Taste { money: number; sales: number; quality: number; fame: number }
const EVEN: Taste = { money: 1, sales: 1, quality: 1, fame: 1 };
/** Who is short of cash, wants to grow, cares for the product, or for their own name. */
const TASTES: Taste[] = [EVEN, { ...EVEN, money: 3 }, { ...EVEN, sales: 1.5 }, { ...EVEN, quality: 2 }, { ...EVEN, fame: 5 }];

/** What effects are worth, in months of costs: a year of the sales they bring, and about as much for the rest. */
function valueOf(effects: SetbackEffect[], taste = EVEN): number {
  return effects.reduce((sum, e) => {
    switch (e.k) {
      case 'growth': return sum + 12 * e.monthly * e.months * taste.sales;
      case 'costs': return sum + (1 - e.factor) * e.months * taste.money;
      case 'cash': return sum + e.monthsOfCosts * taste.money;
      case 'quality': return sum + 20 * e.delta * taste.quality;
      case 'fame': return sum + 10 * e.delta * taste.fame;
      case 'execLeaves': return sum - 1;
      case 'execPay': return sum - ((e.factor - 1) / 2) * taste.money;
      case 'seekSale': return sum;
    }
  }, 0);
}

/** What the option is worth to somebody of that ability, with an area led that well. */
function expected({ base, always, good, bad }: SetbackOption, ability: number, area: number, taste = EVEN): number {
  const p = Math.min(most, Math.max(least, base + byAbility * (ability - 0.5) + byArea * (area - 0.5)));
  return valueOf(always, taste) + p * valueOf(good, taste) + (1 - p) * valueOf(bad, taste);
}
const spread = ({ good, bad }: SetbackOption) => valueOf(good) - valueOf(bad);
const worthOf = (options: SetbackOption[], ability: number, area: number, taste = EVEN) => options.map((option) => expected(option, ability, area, taste));
/** Those for everybody, and those only for who has a certain trait. */
const forAll = ({ options }: SetbackDef) => options.filter(({ trait }) => trait === undefined);
const forFew = ({ options }: SetbackDef) => options.filter(({ trait }) => trait !== undefined);
const ABLE = [0.2, 0.5, 0.7, 0.9], LED = [0.3, 0.5, 0.8];
/** Which of them are the best for somebody. */
function bestFor(options: SetbackOption[]): number[] {
  const best = new Set<number>();
  for (const taste of TASTES) for (const ability of ABLE) for (const area of LED) {
    const worth = worthOf(options, ability, area, taste);
    best.add(worth.indexOf(Math.max(...worth)));
  }
  return [...best].sort();
}

const STAGES: Stage[] = ['idea', 'seed', 'early', 'growth', 'mature', 'decline'];
/** Those that fit any company of that stage, whatever it has. */
const fitting = (stage: Stage) => setbacks.filter((def) => def.stages.includes(stage) && def.needs.length === 0);

describe('the catalogue', () => {
  it('has something for every area and every stage', () => {
    expect(setbacks.length).toBeGreaterThanOrEqual(20);
    for (const area of ABILITIES) expect(setbacks.filter((def) => def.area === area).length, area).toBeGreaterThanOrEqual(3);
    for (const stage of ['seed', 'early', 'growth', 'mature', 'decline'] as const) {
      expect(fitting(stage).length, stage).toBeGreaterThanOrEqual(8);
    }
  });

  it('is wide enough that a career in one company seldom sees the same thing twice, with some for the giants alone and some for the tiny alone', () => {
    expect(setbacks.length).toBeGreaterThanOrEqual(36);
    const onlyFor = (stages: Stage[]) => setbacks.filter((def) => def.stages.every((stage) => stages.includes(stage))).length;
    expect(onlyFor(['mature', 'decline'])).toBeGreaterThanOrEqual(3);
    expect(onlyFor(['idea', 'seed', 'early'])).toBeGreaterThanOrEqual(3);
  });

  it('has at least four kinds for any company a player may lead, in whatever sector and however young', () => {
    // No setback asks for a sector, so that what fits a stage fits it in all of them.
    for (const stage of STAGES) expect(fitting(stage).length, stage).toBeGreaterThanOrEqual(4);
  });

  it('takes nothing from the world for who does not answer: nobody goes, and no buyer is looked for', () => {
    for (const { id, options, prudent } of setbacks) {
      const { always, good, bad } = options[prudent]!;
      for (const { k } of [...always, ...good, ...bad]) expect(['execLeaves', 'seekSale'], id).not.toContain(k);
    }
  });

  it('speaks of an executive, or of their pay, only where there is one', () => {
    const texts = loadSetbackTexts(rawFittizioItSetbackTexts, pack);
    for (const { id, area, needs, options } of setbacks) {
      const touches = options.flatMap(({ always, good, bad }) => [...always, ...good, ...bad]).some(({ k }) => k === 'execLeaves' || k === 'execPay');
      const names = JSON.stringify(texts[id]).includes('{dirigente}');
      if (touches || names) expect(needs.includes('exec') || needs.includes('exec2'), id).toBe(true);
      // The executive of any other area may be who decides, and would read of themself as of somebody else.
      if (names) expect(area, id).toBe('lead');
    }
  });

  it.each(setbacks.map((def) => [def.id, def] as const))('%s: no gift, no lottery, and no choice that is always right', (_, def) => {
    const options = forAll(def);
    const average = worthOf(options, 0.5, 0.5);
    expect(Math.max(...average)).toBeLessThanOrEqual(0);
    expect(Math.max(...worthOf(options, 0.9, 0.8))).toBeGreaterThan(0);
    // Whoever is no better than others does well to be prudent, and loses little by it.
    expect(average.indexOf(Math.max(...average))).toBe(def.prudent);
    const spreads = options.map(spread);
    expect(Math.min(...spreads)).toBe(spreads[def.prudent]);
    expect(spreads.filter((s) => s === spreads[def.prudent])).toHaveLength(1);
    // Each option is the best for somebody.
    expect(bestFor(options)).toEqual(options.map((_option, i) => i));
  });
});

describe('the choices of a character', () => {
  const withOne = setbacks.filter((def) => forFew(def).length > 0);

  it('are in all the setbacks where a character would act differently, and there are some for every trait', () => {
    expect(withOne.length).toBeGreaterThanOrEqual(32);
    const times = (trait: string) => withOne.filter((def) => forFew(def).some((option) => option.trait === trait)).length;
    // Those that only life gives are had by few, and late.
    for (const { id, opposite: other } of pack.traits) expect(times(id), id).toBeGreaterThanOrEqual(other === null ? 1 : 3);
  });

  it('are two or three in a setback, each for another trait', () => {
    for (const def of withOne) {
      const some = forFew(def).map(({ trait }) => trait);
      expect(some.length, def.id).toBeGreaterThanOrEqual(2);
      expect(some.length, def.id).toBeLessThanOrEqual(3);
    }
  });

  /** How likely somebody with so many traits, all as likely, is to have one of those: from the pairs of opposites, of which nobody has both. */
  function oneOf(traits: readonly string[], howMany: number): number {
    const pairs = pack.traits.filter(({ id, opposite: other }) => other !== null && id < other).map(({ id, opposite: other }) => [id, other!]);
    // ways[n]: of taking n pairs with none of those traits, each side of a pair being half of the times.
    const count = (part: (pair: string[]) => number) => pairs.reduce((ways, pair) => ways.map((x, n) => x + (n > 0 ? ways[n - 1]! * part(pair) : 0)), [1, 0, 0, 0, 0]);
    return 1 - count((pair) => pair.filter((id) => !traits.includes(id)).length / 2)[howMany]! / count(() => 1)[howMany]!;
  }

  it('are met about once a year by who leads a company, whatever its stage', () => {
    for (const stage of STAGES) {
      const defs = fitting(stage);
      const weights = defs.reduce((sum, { weight }) => sum + weight, 0);
      const aYear = (howMany: number) => pack.params.setbacks.perYear
        * defs.reduce((sum, def) => sum + def.weight * oneOf(forFew(def).map(({ trait }) => trait!), howMany), 0) / weights;
      expect((aYear(3) + aYear(4)) / 2, stage).toBeGreaterThan(0.8);
      expect((aYear(3) + aYear(4)) / 2, stage).toBeLessThan(1.2);
    }
  });

  /** How far from what the others are worth it may be, in months of costs: hardly anything. */
  const NEAR = 0.05;
  const mean = (option: SetbackOption) =>
    ABLE.flatMap((ability) => LED.map((area) => expected(option, ability, area))).reduce((sum, x) => sum + x, 0) / (ABLE.length * LED.length);

  it.each(withOne.flatMap((def) => forFew(def).map((option) => [def.id, option.trait!, def, option] as const)))(
    '%s, %s: another way, with its own price and risk, and no better than the others', (_id, _trait, def, option) => {
      const others = forAll(def);
      const within = (value: number, values: number[]) => {
        expect(value).toBeGreaterThanOrEqual(Math.min(...values) - NEAR);
        expect(value).toBeLessThanOrEqual(Math.max(...values) + NEAR);
      };
      // For somebody average, for all sorts of people together, and never beyond the best for who is very good.
      within(expected(option, 0.5, 0.5), worthOf(others, 0.5, 0.5));
      expect(expected(option, 0.5, 0.5)).toBeLessThanOrEqual(0);
      within(mean(option), others.map(mean));
      expect(expected(option, 0.9, 0.8)).toBeLessThanOrEqual(Math.max(...worthOf(others, 0.9, 0.8)) + NEAR);
      // When it ends badly one is worse off than before, and it dares more than the prudent one.
      expect(valueOf(option.always) + valueOf(option.bad)).toBeLessThan(0);
      expect(spread(option)).toBeGreaterThan(spread(def.options[def.prudent]!));
      // The best for somebody, and it leaves each of the others the best for somebody else.
      expect(bestFor([...others, option])).toEqual([...others, option].map((_option, i) => i));
    });

  it('never look for a buyer: that is for the shareholders to say', () => {
    for (const { always, good, bad } of withOne.flatMap(forFew)) for (const { k } of [...always, ...good, ...bad]) expect(k).not.toBe('seekSale');
  });
});

describe('a pack', () => {
  it.each<[string, (def: SetbackDef) => void]>([
    ['with a choice for a trait there is not', (def) => (def.options.at(-1)!.trait = 'pigro')],
    ['whose prudent choice is only for some', (def) => (def.prudent = def.options.length - 1)],
    ['with a choice for everybody after one for some', (def) => def.options.push(structuredClone(def.options[0]!))],
    ['with fewer than two for everybody', (def) => def.options.splice(1, 2)],
    ['with two choices for the same trait', (def) => def.options.push(structuredClone(def.options.at(-1)!))],
  ])('is refused %s', (_, damage) => {
    const raw = structuredClone(rawFittizioIt) as unknown as { setbacks: SetbackDef[] };
    const def = raw.setbacks.find(({ id }) => id === 'clienteInFuga')!;
    damage(def);
    expect(() => loadDataPack(raw)).toThrow(DataPackError);
    expect(() => loadDataPack(raw)).toThrow('setbacks.0');
  });
});

describe('the words', () => {
  const texts = loadSetbackTexts(rawFittizioItSetbackTexts, pack);
  const everyLine = Object.values(texts).flatMap(({ title, situation, options }) => [title, situation, ...options.flatMap(({ label, good, bad }) => [label, good, bad])]);

  it('are there for each setback, and for nothing else', () => {
    expect(Object.keys(texts).sort()).toEqual(setbacks.map(({ id }) => id).sort());
    for (const { id, options } of setbacks) expect(texts[id]!.options, id).toHaveLength(options.length);
  });

  it('are short, say no figure, and never the same thing twice', () => {
    for (const { title, situation, options } of Object.values(texts)) {
      expect(title.length, title).toBeLessThanOrEqual(45);
      expect(situation.length, title).toBeLessThanOrEqual(240);
      const sentences = situation.match(/[.?!](\s|$)/g)!.length;
      expect(sentences, title).toBeGreaterThanOrEqual(2);
      expect(sentences, title).toBeLessThanOrEqual(3);
      for (const { label, good, bad } of options) {
        expect(label.length, label).toBeLessThanOrEqual(60);
        for (const result of [good, bad]) expect(result.length, result).toBeLessThanOrEqual(120);
      }
    }
    for (const line of everyLine) expect(line).not.toMatch(/[\d%€]|'|\s\s/);
    expect(new Set(everyLine).size).toBe(everyLine.length);
  });

  it('say of a sale only what is sure: that it is for the shareholders to say', () => {
    const asks = setbacks.flatMap(({ id, options }) => options.flatMap((option, i) =>
      ([...option.always, ...option.good, ...option.bad].some(({ k }) => k === 'seekSale') ? [texts[id]!.options[i]!] : [])));
    expect(asks.length).toBeGreaterThan(0);
    for (const { label, good, bad } of asks) {
      expect(label).toMatch(/^Chiedi ai soci se/);
      for (const line of [good, bad]) {
        expect(line).toMatch(/spetta ai soci/);
        expect(line).not.toMatch(/cerca/);
      }
    }
  });

  it('name the company and the executive where asked, and leave nothing in braces', () => {
    for (const { id } of setbacks) {
      const text = JSON.stringify(setbackText(id, { company: 'Fonderie Alba', executive: 'Rosa Neri' }));
      expect(text, id).not.toMatch(/[{]\w+[}]/);
    }
    expect(setbackText('offertaInattesa', { company: 'Fonderie Alba' })!.situation).toContain('se Fonderie Alba è in vendita');
    expect(setbackText('concorrenteOffre', { company: 'Fonderie Alba', executive: 'Rosa Neri' })!.situation).toContain('vuole Rosa Neri');
    expect(setbackText('concorrenteOffre', { company: 'Fonderie Alba' })!.situation).toContain('vuole un dirigente');
    expect(setbackText('mai scritto', { company: 'x' })).toBeNull();
  });

  it.each<[string, (raw: SetbackTexts) => void, string]>([
    ['without words for a setback', (raw) => delete raw.lite, 'nothing for setback "lite"'],
    ['for a setback there is not', (raw) => (raw.altro = raw.lite!), 'no such setback'],
    ['with an option less', (raw) => raw.lite!.options.pop(), 'options'],
    ['with a word to fill in that nobody knows', (raw) => (raw.lite!.title = '{socio} se ne va'), 'socio'],
    ['with an empty line', (raw) => (raw.lite!.situation = ''), 'situation'],
  ])('are refused %s', (_, damage, named) => {
    const raw = structuredClone(rawFittizioItSetbackTexts) as SetbackTexts;
    damage(raw);
    expect(() => loadSetbackTexts(raw, pack)).toThrow(DataPackError);
    expect(() => loadSetbackTexts(raw, pack)).toThrow(named);
  });
});
