/** The cards of the great families: an alliance, a match between children, an insult, peace, the cousin of an ally. Nothing in them that is not true of whom they are about, no choice that is always right and none that pays; one a year at most, and none at all in a game begun before them. */
import { describe, expect, it } from 'vitest';
import { rawFittizioIt, rawFittizioItLifeEventTexts } from '../../src/datapacks/fittizio-it';
import rawCards from '../../src/datapacks/fittizio-it/houseEvents.json';
import rawTexts from '../../src/datapacks/fittizio-it/houseEventTexts.json';
import { addMonths } from '../../src/engine/calendar';
import { setExtra } from '../../src/engine/columns';
import { DataPackError, loadDataPack } from '../../src/engine/datapack';
import { houseOf } from '../../src/engine/houses';
import { makeTie, tieBetween, tieByCard, tieTerms } from '../../src/engine/houseTies';
import { kinOf, relationOf } from '../../src/engine/kin';
import { HOUSE_NEEDS, HOUSE_WHO, hasCompany, isOfHouses, lifeProblems, loadLifeCards, loadLifeCardTexts } from '../../src/engine/lifeCatalogue';
import type { LifeCardDef, LifeCardTexts } from '../../src/engine/lifeCatalogue';
import { answerLife } from '../../src/engine/lifeEvents';
import { subjectsOf } from '../../src/engine/lifeFits';
import { advanceDay } from '../../src/engine/tick';
import type { Id, World } from '../../src/engine/types';
import { newWorkId } from '../../src/engine/workIds';
import { lifeCardViews } from '../../src/engine/views/life';
import { withNames } from '../../src/i18n/lifeEvents';
import { addFamily, addHouses, smallWorld, withPlayer } from './helpers';
import { BADLY_WRITTEN, EVEN, bestForSomebody, effectsOf, fameIn, learntIn, mean, openIn, valueOf, worth } from './lifeChoices';

const cards = loadLifeCards(rawCards);
const texts = loadLifeCardTexts(rawTexts, cards);
const { lifeEvents, traits, params } = loadDataPack(rawFittizioIt);
const linesOf = ({ title, situation, options }: LifeCardTexts[string]) => [title, situation, ...options.flatMap(({ label, good, bad }) => [label, good, ...(bad === undefined ? [] : [bad])])];
const each = cards.map((def) => [def.id, def] as const);
const def = (id: string) => cards.find((one) => one.id === id)!;
const scene = () => {
  const w = withPlayer('large', { world: smallWorld(5, 0.05) }), family = addFamily(w), houses = addHouses(w);
  return { w, me: w.playerId!, ...family, ...houses, mine: w.dynasty!.familyId };
};

describe('the cards of the great families', () => {
  it('are twelve, after all the others, and there is one of each kind', () => {
    expect(cards).toHaveLength(12);
    // But for those of public life, which came later.
    const all = lifeEvents.filter(({ theme }) => theme !== 'public');
    expect(all.slice(-12)).toEqual(cards);
    expect(all.slice(0, -12).filter(isOfHouses)).toEqual([]);
    expect(cards.every(isOfHouses)).toBe(true);
    for (const who of HOUSE_WHO) expect(cards.some((one) => one.who.includes(who)), who).toBe(true);
    for (const need of HOUSE_NEEDS) expect(cards.some((one) => one.needs.includes(need)), need).toBe(true);
    expect(lifeProblems({ lifeEvents: cards, traits, params })).toEqual([]);
  });

  it.each(each)('%s: each choice has a price, and is the best for somebody', (_, one) => {
    for (const options of openIn(one)) expect(bestForSomebody(options)).toEqual(options.map(() => true));
    for (const option of one.options) {
      expect(effectsOf(option).some((e) => valueOf([e], EVEN) < 0)).toBe(true);
      expect(effectsOf(option).some(({ k }) => k === 'loan' || k === 'back' || k === 'tie')).toBe(false);
      expect(mean(option, fameIn)).toBeLessThanOrEqual(0.006);
      expect(mean(option, learntIn)).toBeLessThanOrEqual(0.01);
    }
    const silence = worth(one.options[one.prudent]!);
    expect(silence).toBeLessThanOrEqual(0);
    expect(silence).toBeGreaterThanOrEqual(-1.5);
  });

  it('open to a trait an option of a third of them at least, each to another', () => {
    const some = cards.flatMap(({ options }) => options.flatMap(({ trait }) => (trait === undefined ? [] : [trait])));
    expect(some.length).toBeGreaterThanOrEqual(4);
    expect(new Set(some).size).toBe(some.length);
  });

  it.each<[string, (raw: LifeCardDef[]) => void, string]>([
    ['that makes an alliance with no reason for one', (raw) => (raw.find(({ needs }) => needs.includes('mayAlly'))!.needs = []), 'without a reason'],
    ['that ends a feud with an ally', (raw) => (raw.find(({ needs }) => needs.includes('oldFeud'))!.who = ['allyKin']), 'at none'],
    ['that makes a feud for who does not answer', (raw) => raw.find(({ id }) => id === 'battutaDiTroppo')!.options[0]!.bad.push({ k: 'house', tie: 'feud' }), 'does not answer'],
    ['that makes a feud whichever way it ends', (raw) => raw.find(({ id }) => id === 'battutaDiTroppo')!.options[3]!.always.push({ k: 'house', tie: 'feud' }), 'whichever way'],
  ])('refuses a card %s', (_, damage, named) => {
    const raw = structuredClone(rawCards) as LifeCardDef[];
    damage(raw);
    expect(() => loadLifeCards(raw)).toThrow(DataPackError);
    expect(() => loadLifeCards(raw)).toThrow(named);
  });
});

describe('whom they are about', () => {
  const whom = (w: World, id: string): Id[] => subjectsOf(w, def(id)).map(({ personId }) => personId!);

  it('of allies, of who is at feud, of all the others: of age, and never a relative', () => {
    const { w, me, mine, ally, foe, children: [[grown, small]] } = scene();
    const allies = whom(w, 'postoInPiuATavola');
    expect(allies).toContain(grown);
    expect(allies).not.toContain(small);
    expect(new Set(allies.map((id) => houseOf(w, id)))).toEqual(new Set([ally]));
    expect(new Set(whom(w, 'segnapostoSbagliato').map((id) => houseOf(w, id)))).toEqual(new Set([foe]));
    for (const id of whom(w, 'battutaDiTroppo')) expect([ally, foe, mine, null]).not.toContain(houseOf(w, id));
    // One who has come into the family is no more somebody to be spoken of so.
    setExtra(w.persons[grown]!, 'kin', { ...kinOf(w, grown), parents: [me] });
    setExtra(w.persons[me]!, 'kin', { ...kinOf(w, me), children: [...kinOf(w, me).children, grown] });
    expect(relationOf(w, me, grown)).toBe('child');
    expect(whom(w, 'postoInPiuATavola')).not.toContain(grown);
  }, 60_000);

  it('a match only for who has a child of age who is not married; peace only after some years; an alliance only where there is a reason', () => {
    const { w, mine, foe, son } = scene();
    w.persons[w.playerId!]!.birthDay = w.day - 50 * 366;
    w.persons[son]!.birthDay = w.day - 24 * 366;
    expect(whom(w, 'pranzoPerDueRagazzi').length).toBeGreaterThan(0);
    w.persons[son]!.birthDay = w.day - 12 * 366;
    expect(whom(w, 'pranzoPerDueRagazzi')).toEqual([]);
    expect(whom(w, 'letteraDopoTantoTempo')).toEqual([]);
    tieBetween(w, mine, foe)!.since = addMonths(w.day, -40);
    expect(whom(w, 'letteraDopoTantoTempo').length).toBeGreaterThan(0);
    expect(whom(w, 'brindisiFraSoci')).toEqual([]);
  }, 60_000);

  it('one that may bring a feud also to a family that has as many as there may be, which keeps the one it has: what they have with who is played is not counted with the others', () => {
    const { w, mine } = scene();
    expect(whom(w, 'battutaDiTroppo').length).toBeGreaterThan(0);
    w.pack.params.houses.ties.most = 1;
    w.houseTies = [];
    const others = Object.keys(w.houses).map(Number).filter((id) => id !== mine);
    for (let i = 0; i + 1 < others.length; i += 2) makeTie(w, others[i]!, others[i + 1]!, 'feud', 'slight');
    const busy = whom(w, 'battutaDiTroppo').filter((id) => w.houseTies.some(({ a, b }) => [a, b].includes(houseOf(w, id)!)));
    expect(busy.length).toBeGreaterThan(0);
    tieByCard(w, busy[0]!, 'feud');
    expect(w.houseTies.filter(({ a, b }) => [a, b].includes(houseOf(w, busy[0]!)!))).toMatchObject([{ kind: 'feud', why: 'slight' }, { kind: 'feud', why: 'card' }]);
  }, 60_000);

  it('nobody, in a game with no other great family', () => {
    const { w, mine } = scene();
    w.houses = { [mine]: w.houses[mine]! };
    w.houseTies = [];
    for (const one of cards) expect(subjectsOf(w, one), one.id).toEqual([]);
  }, 60_000);

  it('come once a year at most', () => {
    const { w } = scene();
    w.settings.pauseOnLife = false;
    // Nothing else fits, and life brings as much as it can.
    w.pack.lifeEvents = w.pack.lifeEvents.filter(isOfHouses);
    w.pack.params.lifeEvents.perYear = 10;
    w.player!.lifeSince = w.day - 400;
    const days: number[] = [];
    for (let i = 0; i < 3 * 366; i++) {
      const before = new Set(Object.keys(w.player!.lifeCards));
      advanceDay(w);
      if (Object.keys(w.player!.lifeCards).some((id) => !before.has(id))) days.push(w.day);
    }
    expect(days.length).toBeGreaterThan(1);
    for (const [i, day] of days.slice(1).entries()) expect(day).toBeGreaterThanOrEqual(addMonths(days[i]!, 12));
  }, 120_000);
});

describe('what they do', () => {
  const open = (w: World, defId: string, personId: Id) => {
    const id = newWorkId(w);
    w.player!.lifeCards[id] = { id, defId, personId, companyId: null, openedDay: w.day, deadlineDay: w.day + 14, cash: 90_000_000_00 };
    return id;
  };
  /** Answers it on the day on which it ends that way. */
  function answer(w: World, defId: string, personId: Id, option: number, isGood: boolean) {
    for (let i = 0; i < 200; i++) {
      const tried = structuredClone(w), id = open(tried, defId, personId);
      tried.player!.lifeCards[id]!.openedDay = tried.day - i;
      expect(answerLife(tried, tried.playerId!, { c: 'answerLife', cardId: id, option })).toEqual({ ok: true });
      if ((tried.news.find(({ kind }) => kind === 'lifeSettled')?.data.result === 'good') === isGood) return tried;
    }
    throw new Error('it never ends so');
  }

  it('a letter takes away half of what is left of the feud, and so of what peace costs, and is no peace; and an insult that goes badly begins one, with its reason; and before it is chosen it is said that it may', () => {
    const { w, me, mine, foe, heads: [, enemy] } = scene();
    const stakes = (defId: string, personId: Id) => { const tried = structuredClone(w), id = open(tried, defId, personId); return lifeCardViews(tried, me).find((view) => view.id === id)!.options.reduce<string[][]>((all, one) => { all[one.option] = one.stakes; return all; }, []); };
    expect(stakes('letteraDopoTantoTempo', enemy)[1]).toContain('mayPeace');
    const before = tieBetween(w, mine, foe)!, melted = answer(w, 'letteraDopoTantoTempo', enemy, 1, true), left = tieBetween(melted, mine, foe)!;
    expect(left).toMatchObject({ kind: 'feud', why: 'takeover', since: before.since });
    expect(left.until - melted.day).toBeCloseTo((before.until - w.day) / 2, -1);
    expect(tieTerms(melted, me, foe).peace!.cost / tieTerms(w, me, foe).peace!.cost).toBeLessThan(0.62);
    // As many letters as there may be do not come to less than the least, nor to peace.
    let last = melted;
    for (let i = 0; i < 12; i++) last = answer(last, 'letteraDopoTantoTempo', enemy, 1, true);
    expect(tieBetween(last, mine, foe)!.until).toBeGreaterThan(last.day);
    expect(tieTerms(last, me, foe).peace!.cost).toBeGreaterThanOrEqual(w.pack.params.houses.ties.peaceLeast);
    expect(tieBetween(answer(w, 'letteraDopoTantoTempo', enemy, 1, false), mine, foe)).toMatchObject({ kind: 'feud', why: 'takeover' });
    w.houseTies = [];
    setExtra(w.persons[me]!, 'traits', ['spregiudicato']);
    expect(stakes('battutaDiTroppo', enemy)[3]).toContain('mayFeud');
    expect(stakes('battutaDiTroppo', enemy).flat().filter((one) => one === 'mayFeud')).toHaveLength(1);
    expect(tieBetween(answer(w, 'battutaDiTroppo', enemy, 3, false), mine, foe)).toMatchObject({ kind: 'feud', why: 'card', personIds: [me, enemy] });
    expect(stakes('brindisiFraSoci', enemy)[1]).toContain('mayAlly');
    expect(tieBetween(answer(w, 'brindisiFraSoci', enemy, 1, true), mine, foe)).toMatchObject({ kind: 'alliance', why: 'card' });
  }, 120_000);
});

describe('their words', () => {
  const HIM = { firstName: 'Massimiliano', lastName: 'Quattropani Bellini', sex: 'm' as const }, HER = { firstName: 'Alessandra', lastName: 'Quattropani Bellini', sex: 'f' as const };

  it.each(each)('%s: is short, and written as the rest of the game', (_, one) => {
    for (const person of [HIM, HER]) {
      const words = withNames(texts[one.id]!, { person, company: null });
      expect(hasCompany(one)).toBe(false);
      expect(words.title.length).toBeLessThanOrEqual(45);
      expect(words.situation.length).toBeLessThanOrEqual(260);
      for (const { label, good, bad = '' } of words.options) {
        expect(label.length, label).toBeLessThanOrEqual(60);
        for (const line of [good, bad]) expect(line.length, line).toBeLessThanOrEqual(150);
      }
      expect(linesOf(words).join(' ')).not.toMatch(/[{}|]/);
    }
    const { title, situation, options } = texts[one.id]!, sentences = situation.match(/[.?!]»?(\s|$)/g)!.length;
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

  it('are never the same line twice, nor one of the cards of the game; true for as long as the card waits, whoever the player is; and say in words where a feud begins or ends', () => {
    const every = Object.values(rawFittizioItLifeEventTexts as LifeCardTexts).flatMap(linesOf);
    expect(rawFittizioItLifeEventTexts).toMatchObject(texts);
    expect(new Set(every).size).toBe(every.length);
    for (const one of cards) {
      const words = linesOf(texts[one.id]!).join(' ');
      expect(words, one.id).not.toMatch(/\b(ieri|oggi|stasera|stamattina|stanotte|questa settimana|la settimana scorsa)\b/i);
      expect(words.replace(/\{[^{}]*\}/g, ''), one.id).not.toMatch(/\b(siete (stat|andat|rimast)[ie]|sei (stat|andat|rimast)[oa]|marito|moglie|papà|mamma|padre|madre|nonn[oa]|figli[oa]|fratello|sorella)\b/i);
      one.options.forEach(({ good, bad }, i) => {
        for (const [effects, line] of [[good, texts[one.id]!.options[i]!.good], [bad, texts[one.id]!.options[i]!.bad ?? '']] as const) {
          for (const e of effects) if (e.k === 'house') expect(line, one.id).toMatch(e.tie === 'alliance' ? /alleat/ : e.tie === 'feud' ? /lite|conto aperto/ : /non è (ancora )?(la pace|finita)/i);
        }
      });
    }
  });
});
