/**
 * The cards of the family: nothing in them that is not true of whom they are about, no choice that is always right and none that pays; and of
 * who is not of age nothing but home and school.
 */
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import rawCards from '../../src/datapacks/fittizio-it/familyEvents.json';
import rawTexts from '../../src/datapacks/fittizio-it/familyEventTexts.json';
import mainTexts from '../../src/datapacks/fittizio-it/lifeEventTexts.json';
import { DataPackError, loadDataPack } from '../../src/engine/datapack';
import { FAMILY_WHO, hasCompany, isOfFamily, lifeProblems, loadLifeCards, loadLifeCardTexts } from '../../src/engine/lifeCatalogue';
import type { LifeCardDef, LifeCardTexts, LifeEffect } from '../../src/engine/lifeCatalogue';
import { subjectsOf } from '../../src/engine/lifeFits';
import { withNames } from '../../src/i18n/lifeEvents';
import { smallWorld, withPlayer } from './helpers';
import { BADLY_WRITTEN, EVEN, bestForSomebody, effectsOf, fameIn, learntIn, mean, openIn, valueOf, worth } from './lifeChoices';

const cards = loadLifeCards(rawCards);
const texts = loadLifeCardTexts(rawTexts, cards);
const linesOf = ({ title, situation, options }: LifeCardTexts[string]) =>
  [title, situation, ...options.flatMap(({ label, now, good, bad }) => [label, good, ...(now === undefined ? [] : [now]), ...(bad === undefined ? [] : [bad])])];
const wordsOf = ({ id }: LifeCardDef) => linesOf(texts[id]!).join(' ');
const about = (...kinds: string[]) => cards.filter(({ who }) => who.some((one) => kinds.includes(one)));
const isOfIllness = ({ myCondition, theirCondition }: LifeCardDef) => myCondition !== undefined || theirCondition !== undefined;
const each = cards.map((def) => [def.id, def] as const);

describe('the cards of the family', () => {
  it('are the thirty-six of the plan: ten of the couple, seven of the small, eight of who grows up, six of relatives and money, five of illness', () => {
    const ill = cards.filter(isOfIllness).length;
    const upTo = (age: number) => about('child').filter(({ childAge }) => childAge![1] <= age).length;
    expect({ all: cards.length, ill, couple: about('courted', 'spouse').length - ill, small: upTo(10), underAge: upTo(17) }).toEqual({ all: 36, ill: 5, couple: 10, small: 7, underAge: 12 });
    expect(cards.every(({ theme }) => theme === 'family')).toBe(true);
    for (const kind of FAMILY_WHO) expect(about(kind).length, kind).toBeGreaterThanOrEqual(1);
  });

  it('come after those of the game, each once, and to nobody who has no family', () => {
    const { lifeEvents } = loadDataPack(rawFittizioIt);
    // Those of a group, after them, have a test of their own.
    const from = lifeEvents.findIndex(({ id }) => id === cards[0]!.id);
    expect(lifeEvents.slice(from, from + cards.length)).toEqual(cards);
    expect(lifeEvents.slice(0, from).filter((def) => isOfFamily(def) || def.theme === 'family')).toEqual([]);
    const w = withPlayer('medium', { world: smallWorld(774, 0.03) });
    // The roof of a parent is of anybody who has one.
    expect(cards.filter((def) => subjectsOf(w, def).length > 0).map(({ id }) => id)).toEqual(['tettoCheGocciola']);
  });

  it('ask for nothing that the pack does not have', () => {
    const { traits, params } = loadDataPack(rawFittizioIt);
    expect(lifeProblems({ lifeEvents: cards, traits, params })).toEqual([]);
    const wrong = structuredClone(cards);
    wrong.find(({ who }) => who.includes('child'))!.options[1]!.good.push({ k: 'childTrait', trait: 'ispirato' });
    expect(lifeProblems({ lifeEvents: wrong, traits, params })).toEqual([expect.stringContaining('forms a trait nobody has')]);
  });

  it.each(each)('%s: each choice has a price, and is the best for somebody', (_, def) => {
    for (const options of openIn(def)) expect(bestForSomebody(options)).toEqual(options.map(() => true));
    for (const option of def.options) {
      expect(effectsOf(option).some((e) => valueOf([e], EVEN) < 0)).toBe(true);
      const money = (effects: LifeEffect[]) => valueOf(effects.filter(({ k }) => k === 'money' || k === 'loan' || k === 'back'), EVEN);
      expect(money([...option.always, ...option.good])).toBeLessThanOrEqual(0);
      expect(money([...option.always, ...option.bad])).toBeLessThanOrEqual(0);
      expect(mean(option, fameIn)).toBeLessThanOrEqual(0.006);
      expect(mean(option, learntIn)).toBeLessThanOrEqual(0.01);
    }
    // To say nothing is never the best for who weighs all things alike, nor a disaster.
    const silence = worth(def.options[def.prudent]!);
    expect(silence).toBeLessThanOrEqual(0);
    expect(silence).toBeGreaterThanOrEqual(-1.5);
  });

  it('open to a trait an option of a third of them, each to another', () => {
    const traits = cards.flatMap(({ options }) => options.flatMap(({ trait }) => (trait === undefined ? [] : [trait])));
    expect(traits.length).toBeGreaterThanOrEqual(12);
    expect(new Set(traits).size).toBe(traits.length);
  });

  it('bring two people closer, or wear them out, by how they are answered', () => {
    const warmth = (effects: LifeEffect[]) => effects.reduce((sum, e) => (e.k === 'warmth' ? sum + e.delta : sum), 0);
    for (const { id, options, theirCondition } of about('courted', 'spouse')) {
      const all = options.map((option) => mean(option, warmth));
      expect(Math.max(...all), id).toBeGreaterThan(5);
      // Silence takes them apart; but nobody who is there to the end is blamed for it.
      if (theirCondition?.includes('lastStretch') !== true) expect(all[0]!, id).toBeLessThan(0);
      // Never as much as half of what there is between two strangers and a wedding.
      for (const { always, good, bad } of options) for (const end of [good, bad]) expect(Math.abs(warmth([...always, ...end])), id).toBeLessThanOrEqual(25);
    }
  });

  it('do of a child nothing but what they think of the player, and how they grow', () => {
    for (const { id, options } of about('child')) {
      const kinds = new Set(options.flatMap(effectsOf).map(({ k }) => k));
      for (const kind of kinds) expect(['opinion', 'childTrait', 'money', 'attention', 'fame', 'learn'], id).toContain(kind);
      expect(kinds.has('opinion'), id).toBe(true);
    }
  });

  const of = (raw: LifeCardDef[], kind: string) => raw.find(({ who }) => who.includes(kind as LifeCardDef['who'][number]))!;
  it.each<[string, (raw: LifeCardDef[]) => void, string]>([
    ['about a child of any age', (raw) => delete of(raw, 'child').childAge, 'childAge'],
    ['about a child or somebody of age', (raw) => of(raw, 'child').who.push('grownChild'), 'childAge'],
    ['about the fame of a child', (raw) => (of(raw, 'child').theirFame = [2, 5]), 'of the grown'],
    ['about a child who is of age', (raw) => (of(raw, 'child').childAge = [6, 18]), 'childAge'],
    ['that warms a parent', (raw) => of(raw, 'parent').options[1]!.always.push({ k: 'warmth', delta: 5 }), 'neither court nor are married'],
    ['with an opinion of who one is married to', (raw) => of(raw, 'spouse').options[1]!.always.push({ k: 'opinion', delta: 5 }), 'where there is a warmth'],
    ['that is too much for one evening', (raw) => of(raw, 'spouse').options[1]!.always.push({ k: 'warmth', delta: 21 }), 'options.1.always'],
    ['that forms the character of a grown child', (raw) => of(raw, 'grownChild').options[1]!.always.push({ k: 'childTrait', trait: 'leale' }), 'no child of the player'],
    ['about the health of a relative who lives elsewhere', (raw) => (of(raw, 'grandchild').theirCondition = ['mild']), 'who lives with the player'],
    ['about somebody at work where the player leads nothing', (raw) => (raw.find(({ needs }) => needs.includes('theyWorkForMe'))!.needs = ['theyWorkForMe']), 'leads nothing'],
  ])('refuses a card %s', (_, damage, named) => {
    const raw = structuredClone(rawCards) as LifeCardDef[];
    damage(raw);
    expect(() => loadLifeCards(raw)).toThrow(DataPackError);
    expect(() => loadLifeCards(raw)).toThrow(named);
  });
});

describe('their words', () => {
  const HIM = { firstName: 'Massimiliano', lastName: 'Quattropani Bellini', sex: 'm' as const };
  const HER = { firstName: 'Alessandra', lastName: 'Quattropani Bellini', sex: 'f' as const };

  it.each(each)('%s: is short, and written as the rest of the game', (_, def) => {
    for (const person of [HIM, HER]) {
      const words = withNames(texts[def.id]!, { person, company: hasCompany(def) ? 'Officine Meridionali Unite' : null });
      expect(words.title.length).toBeLessThanOrEqual(45);
      expect(words.situation.length).toBeLessThanOrEqual(260);
      for (const { label, now = '', good, bad = '' } of words.options) {
        expect(label.length, label).toBeLessThanOrEqual(60);
        for (const line of [now, good, bad]) expect(line.length, line).toBeLessThanOrEqual(150);
      }
      expect(linesOf(words).join(' ')).not.toMatch(/[{}|]/);
    }
    const { title, situation, options } = texts[def.id]!;
    const sentences = situation.match(/[.?!]»?(\s|$)/g)!.length;
    expect(sentences).toBeGreaterThanOrEqual(2);
    expect(sentences).toBeLessThanOrEqual(4);
    expect(title).not.toMatch(/\.$|\{/);
    for (const line of linesOf(texts[def.id]!)) {
      expect(line).not.toMatch(BADLY_WRITTEN);
      expect(line).not.toMatch(/(^|[^\p{L}])(o|od|ed|ad|A|O) \{(nome|battesimo)\}|’\{(nome|battesimo)\}/u);
    }
    for (const { label, now = 'x.', good, bad = 'x.' } of options) {
      expect(label).not.toMatch(/[.!]$/);
      for (const line of [situation, now, good, bad]) expect(line).toMatch(/[.?!]»?$/);
    }
  });

  it('are never the same line twice, nor one of the cards of the game', () => {
    const every = [...Object.values(texts), ...Object.values(mainTexts as LifeCardTexts)].flatMap(linesOf);
    expect(new Set(every).size).toBe(every.length);
  });

  it('are true for as long as the card waits', () => {
    for (const def of cards) expect(texts[def.id]!.situation, def.id).not.toMatch(/\b(ieri|oggi|domani|stasera|stamattina|stanotte|questa settimana|la settimana scorsa)\b/i);
  });

  it('do not say whether the player is a man or a woman, nor whether they are married to one or the other', () => {
    // What changes with who the card is about is in braces.
    for (const def of cards) {
      expect(wordsOf(def).replace(/\{[^{}]*\}/g, ''), def.id).not.toMatch(/\b(tutti e due|siete (stat|andat|rimast)[ie]|sei (stat|andat|rimast)[oa]|marito|moglie|papà|mamma|(?:suo|tuo) padre|(?:sua|tua) madre)\b/i);
    }
  });

  it('ask of whom they are about what they take for granted', () => {
    const at = (word: RegExp, ...needs: string[]) => {
      const found = cards.filter((def) => word.test(texts[def.id]!.situation));
      expect(found.length, String(word)).toBeGreaterThan(0);
      for (const def of found) expect(def.needs, def.id).toEqual(expect.arrayContaining(needs));
    };
    at(/(impegno di|per|che) lavoro (fai)?|\bper lavoro\b/, 'works');
    at(/un altro parente/i, 'otherKin');
    at(/\{azienda\}/, 'leads', 'theyWorkForMe');
    // At home there is only who is at no school abroad; what may be told on the telephone too is of anybody.
    expect(about('child').filter(({ needs }) => !needs.includes('theyLiveHere')).map(({ id }) => id)).toEqual(['campoDelleStelle']);
    for (const def of about('spouse')) expect(def.needs.includes('wed') || def.who.includes('courted'), def.id).toBe(true);
  });

  it('tell of who is not of age only what is of home and of school', () => {
    for (const def of about('child')) expect(wordsOf(def), def.id).not.toMatch(/fidanzat|innamorat|\bbaci|\bcorpo\b|\bdieta\b|\bvino\b|\bbirra\b|\bfum|sigarett|malatt|ospedale|medic|poliz|denunc|schiaff|punizion|picchi/i);
  });

  it('tell of an illness in few and sober lines, and never how long somebody has', () => {
    for (const def of cards.filter(isOfIllness)) {
      expect(texts[def.id]!.situation.length, def.id).toBeLessThanOrEqual(160);
      expect(wordsOf(def), def.id).not.toMatch(/(giorn|settiman|mes)[ie] di vita|probabil|tumore|cancro|infarto|dolor/i);
    }
  });
});
