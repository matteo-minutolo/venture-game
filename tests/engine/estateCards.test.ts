/**
 * The cards of what one leaves and of who comes after: nothing in them that is not true of whom they are about, no choice that is always right and none that pays.
 * Of illness and death few and sober lines, and nobody is told how to grieve.
 */
import { describe, expect, it } from 'vitest';
import { rawFittizioIt, rawFittizioItLifeEventTexts } from '../../src/datapacks/fittizio-it';
import rawCards from '../../src/datapacks/fittizio-it/estateEvents.json';
import rawTexts from '../../src/datapacks/fittizio-it/estateEventTexts.json';
import { note } from '../../src/engine/bonds';
import { setExtra } from '../../src/engine/columns';
import { applyCommand } from '../../src/engine/commands';
import { DataPackError, loadDataPack } from '../../src/engine/datapack';
import { ESTATE_NEEDS, ESTATE_WHO, hasCompany, isOfEstate, isOfHouses, lifeProblems, loadLifeCards, loadLifeCardTexts } from '../../src/engine/lifeCatalogue';
import type { LifeCardDef, LifeCardTexts, LifeEffect } from '../../src/engine/lifeCatalogue';
import { deserialize, serialize } from '../../src/engine/save';
import { subjectsOf } from '../../src/engine/lifeFits';
import { passOn } from '../../src/engine/succession';
import { appointCeo } from '../../src/engine/team';
import { advanceDay } from '../../src/engine/tick';
import type { Id, World } from '../../src/engine/types';
import { withNames } from '../../src/i18n/lifeEvents';
import { addLegacy, smallWorld, withPlayer } from './helpers';
import { BADLY_WRITTEN, EVEN, bestForSomebody, effectsOf, fameIn, learntIn, mean, openIn, valueOf, worth } from './lifeChoices';

const cards = loadLifeCards(rawCards);
const texts = loadLifeCardTexts(rawTexts, cards);
const { lifeEvents, traits, params } = loadDataPack(rawFittizioIt);
const linesOf = ({ title, situation, options }: LifeCardTexts[string]) =>
  [title, situation, ...options.flatMap(({ label, now, good, bad }) => [label, good, ...(now === undefined ? [] : [now]), ...(bad === undefined ? [] : [bad])])];
const wordsOf = ({ id }: LifeCardDef) => linesOf(texts[id]!).join(' ');
const each = cards.map((def) => [def.id, def] as const);
const def = (id: string) => cards.find((one) => one.id === id)!;
const people = (effects: LifeEffect[]) => effects.reduce((sum, e) => (e.k === 'opinion' || e.k === 'warmth' ? sum + e.delta : sum), 0);

describe('the cards of what one leaves', () => {
  it('are twelve, of the family, for who is about to leave and for who has just inherited', () => {
    expect(cards).toHaveLength(12);
    expect(cards.every(({ theme }) => theme === 'family')).toBe(true);
    for (const who of ESTATE_WHO) expect(cards.some((one) => one.who.includes(who)), who).toBe(true);
    for (const need of ESTATE_NEEDS) expect(cards.some((one) => one.needs.includes(need)), need).toBe(true);
  });

  it('come after all the others, and most of them to nobody who has nothing of the sort', () => {
    // But for those of the great families, and of public life, which came later.
    const all = lifeEvents.filter((one) => !isOfHouses(one) && one.theme !== 'public');
    expect(all.slice(-12)).toEqual(cards);
    expect(all.slice(0, -12).filter(isOfEstate)).toEqual([]);
    // These ask for nothing that was not there already; and who is married, and grown, may well have written no will.
    expect(cards.filter((one) => !isOfEstate(one)).map(({ id }) => id)).toEqual(['orologioDaRegalare', 'riunioneSenzaDiTe', 'fuoriDalloStudio']);
    const w = withPlayer('medium');
    expect(cards.filter((one) => isOfEstate(one) && subjectsOf(w, one).length > 0)).toEqual([]);
  });

  it('ask for nothing that the pack does not have', () => {
    expect(lifeProblems({ lifeEvents: cards, traits, params })).toEqual([]);
  });

  it.each(each)('%s: each choice has a price, and is the best for somebody', (_, one) => {
    for (const options of openIn(one)) expect(bestForSomebody(options)).toEqual(options.map(() => true));
    for (const option of one.options) {
      expect(effectsOf(option).some((e) => valueOf([e], EVEN) < 0)).toBe(true);
      expect(effectsOf(option).some(({ k }) => k === 'loan' || k === 'back')).toBe(false);
      expect(mean(option, fameIn)).toBeLessThanOrEqual(0.006);
      expect(mean(option, learntIn)).toBeLessThanOrEqual(0.01);
      // Not even at best does one evening make up for a life.
      expect(people([...option.always, ...option.good])).toBeLessThanOrEqual(25);
    }
    const silence = worth(one.options[one.prudent]!);
    expect(silence).toBeLessThanOrEqual(0);
    expect(silence).toBeGreaterThanOrEqual(-1.5);
  });

  it('hold a silence against nobody who has just lost somebody, or is very ill', () => {
    const sober = cards.filter(({ who, myCondition }) => who.includes('coHeir') || myCondition !== undefined);
    expect(sober.map(({ id }) => id)).toEqual(['fuoriDalloStudio', 'cassettiDaVuotare', 'postoVuotoATavola']);
    for (const { id, options, prudent } of sober) {
      expect(people(options[prudent]!.bad), id).toBeGreaterThanOrEqual(-5);
      // And what is tried and does not come well is welcome all the same.
      for (const { trait, always, bad } of options.slice(1)) if (trait === undefined && id !== 'cassettiDaVuotare') expect(people([...always, ...bad]), id).toBeGreaterThan(0);
    }
  });

  it('open to a trait an option of a third of them, each to another', () => {
    const some = cards.flatMap(({ options }) => options.flatMap(({ trait }) => (trait === undefined ? [] : [trait])));
    expect(some.length).toBeGreaterThanOrEqual(4);
    expect(new Set(some).size).toBe(some.length);
  });

  it.each<[string, (raw: LifeCardDef[]) => void, string]>([
    ['about another heir, where nobody has died', (raw) => (raw.find(({ who }) => who.includes('coHeir'))!.needs = []), 'nobody has died'],
    ['about what was given to others, of who is no child', (raw) => (raw.find(({ needs }) => needs.includes('gaveToAnother'))!.who = ['grandchild']), 'no child of the player'],
    ['about who led before, of who leads nothing', (raw) => (raw.find(({ needs }) => needs.includes('ledByTheLast'))!.needs = ['ledByTheLast']), 'leads nothing'],
    ['of who has a will, and none', (raw) => raw.find(({ needs }) => needs.includes('noWill'))!.needs.push('hasWill'), 'a will, and none'],
  ])('refuses a card %s', (_, damage, named) => {
    const raw = structuredClone(rawCards) as LifeCardDef[];
    damage(raw);
    expect(() => loadLifeCards(raw)).toThrow(DataPackError);
    expect(() => loadLifeCards(raw)).toThrow(named);
  });
});

describe('whom they are about', () => {
  const whom = (w: World, id: string): Id[] => subjectsOf(w, def(id)).map(({ personId }) => personId!);

  it('who is about to leave: whether there is a will, what was given to whom, who votes with the player', () => {
    const w = withPlayer('medium', { world: smallWorld(5, 0.05) }), { son, daughter, companyId, spouse } = addLegacy(w);
    w.persons[w.playerId!]!.birthDay = w.day - 62 * 366;
    for (const id of [son, daughter]) w.persons[id]!.birthDay = w.day - 30 * 366;
    expect(whom(w, 'rigaSulFoglio')).toEqual([]);
    expect(whom(w, 'domandaSulTestamento')).toEqual(expect.arrayContaining([son, daughter]));
    // He has had two gifts, and she none.
    expect(whom(w, 'cappottoSullaPorta')).toEqual([daughter]);
    expect(subjectsOf(w, def('pattoEParereDiverso'))).toMatchObject([{ personId: son, companyId }]);
    w.wills = {};
    // Nothing of the sort is asked while one of the two is seriously ill.
    for (const id of [spouse, w.playerId!]) setExtra(w.persons[id]!, 'ills', undefined);
    expect(whom(w, 'domandaSulTestamento')).toEqual([]);
    expect(whom(w, 'rigaSulFoglio')).toEqual([spouse]);
  }, 60_000);

  it('who has just inherited: the other heirs, who holds it against them, and who worked for the one before; for a year', () => {
    const w = withPlayer('medium', { world: smallWorld(5, 0.05) }), { son, daughter, spouse } = addLegacy(w), dead = w.playerId!;
    for (const id of [son, daughter]) w.persons[id]!.birthDay = w.day - 30 * 366;
    const c = Object.values(w.companies).find(({ execs, ceoId, stage }) => stage !== 'idea' && ceoId !== dead && Object.values(execs).some((exec) => exec !== null))!;
    appointCeo(w, c, dead, 'resigned');
    w.persons[dead]!.deathDay = w.day + 1;
    advanceDay(w);
    expect(w.passing?.playable).toContain(son);
    expect(applyCommand(w, { c: 'chooseHeir', personId: son })).toEqual({ ok: true });
    // Who the dead was married to has had only money: they are an heir as much as she is.
    expect(whom(w, 'cassettiDaVuotare').sort()).toEqual([spouse, daughter].sort());
    expect(whom(w, 'partePiuPiccola')).toEqual([]);
    note(w, daughter, son, 'slighted');
    expect(whom(w, 'partePiuPiccola')).toEqual([daughter]);
    // Nobody works for them where the other did until they lead it themselves.
    expect(whom(w, 'tazzaConLeMatite')).toEqual([]);
    appointCeo(w, c, son, 'resigned');
    const team = Object.values(c.execs).flatMap((exec) => exec?.personId ?? []);
    expect(team).toEqual(expect.arrayContaining(whom(w, 'tazzaConLeMatite')));
    w.day += 366;
    expect(cards.filter(({ needs }) => needs.includes('afterADeath')).flatMap(({ id }) => whom(w, id))).toEqual([]);
  }, 60_000);

  it('another heir is one who has had only money too', () => {
    const w = withPlayer('medium', { world: smallWorld(5, 0.05) }), { son, daughter } = addLegacy(w), me = w.playerId!;
    for (const id of [son, daughter]) w.persons[id]!.birthDay = w.day - 30 * 366;
    w.wills[me] = { day: w.day, heirId: son, shares: {}, cash: [[daughter, 1000]], rest: [[son, 1000]] };
    w.persons[me]!.deathDay = w.day + 1;
    advanceDay(w);
    expect(applyCommand(w, { c: 'chooseHeir', personId: son })).toEqual({ ok: true });
    expect(w.dynasty!.heads.at(-1)!.heirs).toEqual([daughter]);
    expect(whom(w, 'cassettiDaVuotare')).toEqual([daughter]);
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
  }, 60_000);

  it('who has retired is somebody who calls, and nobody has died', () => {
    const w = withPlayer('medium', { world: smallWorld(5, 0.05) }), { son } = addLegacy(w), me = w.playerId!;
    w.persons[son]!.birthDay = w.day - 30 * 366;
    passOn(w, son, 'retired');
    expect(whom(w, 'telefonataDelleSette')).toEqual([me]);
    expect(whom(w, 'postoVuotoATavola')).toEqual([]);
  }, 60_000);
});

describe('their words', () => {
  const HIM = { firstName: 'Massimiliano', lastName: 'Quattropani Bellini', sex: 'm' as const };
  const HER = { firstName: 'Alessandra', lastName: 'Quattropani Bellini', sex: 'f' as const };

  it.each(each)('%s: is short, and written as the rest of the game', (_, one) => {
    for (const person of [HIM, HER]) {
      const words = withNames(texts[one.id]!, { person, company: hasCompany(one) ? 'Officine Meridionali Unite' : null });
      expect(words.title.length).toBeLessThanOrEqual(45);
      expect(words.situation.length).toBeLessThanOrEqual(260);
      for (const { label, good, bad = '' } of words.options) {
        expect(label.length, label).toBeLessThanOrEqual(60);
        for (const line of [good, bad]) expect(line.length, line).toBeLessThanOrEqual(150);
      }
      expect(linesOf(words).join(' ')).not.toMatch(/[{}|]/);
    }
    const { title, situation, options } = texts[one.id]!;
    const sentences = situation.match(/[.?!]»?(\s|$)/g)!.length;
    expect(sentences).toBeGreaterThanOrEqual(2);
    expect(sentences).toBeLessThanOrEqual(4);
    expect(title).not.toMatch(/\.$|\{/);
    for (const line of linesOf(texts[one.id]!)) {
      expect(line).not.toMatch(BADLY_WRITTEN);
      expect(line).not.toMatch(/(^|[^\p{L}])(o|od|ed|ad|A|O) \{(nome|battesimo)\}|’\{(nome|battesimo)\}/u);
    }
    for (const { label, good, bad = 'x.' } of options) {
      expect(label).not.toMatch(/[.!]$/);
      for (const line of [situation, good, bad]) expect(line).toMatch(/[.?!]»?$/);
    }
  });

  it('are never the same line twice, nor one of the cards of the game', () => {
    const every = Object.values(rawFittizioItLifeEventTexts as LifeCardTexts).flatMap(linesOf);
    expect(rawFittizioItLifeEventTexts).toMatchObject(texts);
    expect(new Set(every).size).toBe(every.length);
  });

  it('are true for as long as the card waits, and whoever the player and who was before them are', () => {
    for (const one of cards) {
      expect(wordsOf(one), one.id).not.toMatch(/\b(ieri|oggi|domani|stasera|stamattina|stanotte|questa settimana|la settimana scorsa)\b/i);
      expect(wordsOf(one).replace(/\{[^{}]*\}/g, ''), one.id)
        .not.toMatch(/\b(tutti e due|entrambi|siete (stat|andat|rimast)[ie]|sei (stat|andat|rimast)[oa]|marito|moglie|papà|mamma|padre|madre|nonn[oa]|figli[oa]|fratello|sorella|mort[oa])\b/i);
    }
  });

  it('say of an illness little, and never how long somebody has or how it ends', () => {
    expect(texts.fuoriDalloStudio!.situation.length).toBeLessThanOrEqual(160);
    for (const one of cards) expect(wordsOf(one), one.id).not.toMatch(/(giorn|settiman|mes|ann)[ioe] di vita|resta(no)? poc|probabil|tumore|cancro|infarto|dolor|agonia|cadaver|funeral|bara\b/i);
  });

  it('promise nothing that only a command of the game does: neither a will, nor shares, nor a vote', () => {
    for (const one of cards) for (const { label } of texts[one.id]!.options) expect(label, one.id).not.toMatch(/\b(quot[ae]|vota|firma|nomina|dona)\b/i);
    // Who writes a will does it on its page.
    expect(texts.rigaSulFoglio!.options[1]!.good).toContain('A firmarlo penserai tu');
    expect(def('pattoEParereDiverso').options.flatMap(effectsOf).map(({ k }) => k)).not.toContain('money');
  });
});
