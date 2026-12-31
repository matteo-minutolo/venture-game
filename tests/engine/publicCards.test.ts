/** The cards of public life that say nothing against anybody: interviews, invitations, a programme, a prize, a book. Nothing in them that is not true of who is played, no choice that is always right and none that pays; and whom one meets by them, of whom it is said only that the two have met. */
import { describe, expect, it } from 'vitest';
import { rawFittizioIt, rawFittizioItLifeEventTexts } from '../../src/datapacks/fittizio-it';
import rawCards from '../../src/datapacks/fittizio-it/publicEvents.json';
import rawTexts from '../../src/datapacks/fittizio-it/publicEventTexts.json';
import { addMonths } from '../../src/engine/calendar';
import { DataPackError, loadDataPack } from '../../src/engine/datapack';
import { opinionOf } from '../../src/engine/bonds';
import { meet } from '../../src/engine/careers';
import { problemsInSave } from '../../src/engine/save';
import { houseOf, membersOf } from '../../src/engine/houses';
import { checkInvariants } from '../../src/engine/invariants';
import { isMinor, relationOf } from '../../src/engine/kin';
import { INVITED_METS, hasCompany, lifeProblems, loadLifeCards, loadLifeCardTexts } from '../../src/engine/lifeCatalogue';
import type { InvitedMet, LifeCardDef, LifeCardTexts, LifeEffect } from '../../src/engine/lifeCatalogue';
import { answerLife, openLifeCards, stepLifeDay } from '../../src/engine/lifeEvents';
import { strangers, subjectsOf } from '../../src/engine/lifeFits';
import { popularityOf, popularityStars } from '../../src/engine/publicLife';
import { applyCommand } from '../../src/engine/player';
import { advanceDay } from '../../src/engine/tick';
import type { Id, Presence, World } from '../../src/engine/types';
import { annualRevenue } from '../../src/engine/valuation';
import { newsView } from '../../src/engine/views';
import { lifeCardViews, opinionView } from '../../src/engine/views/life';
import { newWorkId } from '../../src/engine/workIds';
import { withNames } from '../../src/i18n/lifeEvents';
import { addFamily, addHouses, mkEarning, mkPerson, smallWorld, withPlayer } from './helpers';
import { BADLY_WRITTEN, EVEN, bestForSomebody, effectsOf, fameIn, learntIn, mean, openIn, valueOf, worth } from './lifeChoices';

const M = 1_000_000_00;
const all = loadLifeCards(rawCards);
/** Those that come by themselves, and neither an offer nor what is said of the player. */
const cards = all.filter(({ needs }) => !needs.includes('offerWaits') && !needs.includes('talkedAbout'));
const texts = loadLifeCardTexts(rawTexts, all);
const { lifeEvents, traits, params } = loadDataPack(rawFittizioIt);
const each = cards.map((def) => [def.id, def] as const);
const linesOf = ({ title, situation, options }: LifeCardTexts[string]) => [title, situation, ...options.flatMap(({ label, good, bad }) => [label, good, ...(bad === undefined ? [] : [bad])])];
const metIn = (effects: readonly LifeEffect[]) => effects.flatMap((e) => (e.k === 'meets' ? [e.who] : []));
const invitations = cards.filter(({ options }) => options.some((option) => metIn(effectsOf(option)).length > 0));

describe('the cards', () => {
  it('are ten, after the two offers and the four of what is said; the last of all are other words for the offers', () => {
    expect([all.length, cards.length]).toEqual([20, 10]);
    expect(lifeEvents.slice(-14, -4)).toEqual(cards);
    // What comes is drawn by their place: where the words are not at the end, everything after them would be drawn anew.
    expect(lifeEvents.flatMap(({ sameAs }, i) => (sameAs === undefined ? [] : [lifeEvents.length - i]))).toEqual([4, 3, 2, 1]);
    expect(lifeProblems({ lifeEvents: all, traits, params })).toEqual([]);
    // Three evenings to which one is invited, each to meet others.
    expect(new Set(invitations.flatMap(({ options }) => options.flatMap((option) => metIn(effectsOf(option)))))).toEqual(new Set(INVITED_METS));
    expect(invitations).toHaveLength(3);
    // None again before the others have come: a year has two of them at most, and they are as many as rest for eight years.
    expect(cards.every(({ everyMonths, theme, needs }) => everyMonths === undefined && theme === 'public' && needs.includes('known'))).toBe(true);
  });

  it.each(each)('%s: no kind is always right, and each choice has a price', (_, one) => {
    for (const options of openIn(one)) expect(bestForSomebody(options)).toEqual(options.map(() => true));
    for (const option of one.options) {
      expect(effectsOf(option).some((e) => valueOf([e], EVEN) < 0)).toBe(true);
      expect(mean(option, fameIn)).toBeLessThanOrEqual(0.006);
      expect(mean(option, learntIn)).toBe(0);
      // Being known brings no money: that is for who sells their face.
      expect(effectsOf(option).some(({ k }) => ['face', 'back', 'loan', 'harm', 'tie', 'opinion'].includes(k))).toBe(false);
    }
    const silence = worth(one.options[one.prudent]!);
    expect(silence).toBeLessThanOrEqual(0);
    expect(silence).toBeGreaterThanOrEqual(-1.5);
  });

  it('make nobody popular who always takes the choice that gives most of it: two a year are less than a tenth of a star each', () => {
    const popular = (effects: LifeEffect[]) => effects.reduce((sum, e) => (e.k === 'popularity' ? sum + e.delta : sum), 0);
    const most = cards.map(({ options }) => Math.max(...options.map((option) => mean(option, popular))));
    expect(most.reduce((sum, x) => sum + x, 0) / most.length).toBeLessThan(0.02);
  });

  it('open to a trait an option of half of them, each to another', () => {
    const some = cards.flatMap(({ options }) => options.flatMap(({ trait }) => (trait === undefined ? [] : [trait])));
    expect(some.length).toBeGreaterThanOrEqual(5);
    expect(new Set(some).size).toBe(some.length);
  });

  it.each<[string, (raw: LifeCardDef[]) => void, string]>([
    ['that invites who may be known by nobody', (raw) => (raw.at(-1)!.needs = []), 'known by nobody'],
    ['of another theme that brings who is met by an invitation', (raw) => (raw.find(({ id }) => id === 'ilNomeSulPiatto')!.theme = 'leisure'), 'theme'],
    ['of another theme that asks for popularity', (raw) => Object.assign(raw.find(({ id }) => id === 'laPaginaIntera')!, { theme: 'leisure', needs: [], popular: 2, options: structuredClone(raw.find(({ id }) => id === 'unaTargaPerTe')!.options).map((option) => ({ ...option, good: [], bad: [] })) }), 'theme'],
    ['for a star and a third', (raw) => (raw.at(-1)!.popular = 1.3), 'popular'],
  ])('are refused %s', (_, damage, named) => {
    const raw = structuredClone(rawCards) as unknown as LifeCardDef[];
    damage(raw);
    expect(() => loadLifeCards(raw)).toThrow(DataPackError);
    expect(() => loadLifeCards(raw)).toThrow(named);
  });
});

describe('the words', () => {
  const COMPANY = 'Officine Meridionali Unite';
  it('are short, whole, and nobody else’s', () => {
    for (const def of cards) {
      const { title, situation, options } = withNames(texts[def.id]!, { person: null, company: hasCompany(def) ? COMPANY : null });
      expect(title.length, title).toBeLessThanOrEqual(45);
      expect(title).not.toMatch(/[.{]/);
      expect(situation.length, title).toBeLessThanOrEqual(260);
      const sentences = situation.match(/[.?!]»?(\s|$)/g)!.length;
      expect(sentences, title).toBeGreaterThanOrEqual(2);
      expect(sentences, title).toBeLessThanOrEqual(4);
      for (const { label, good, bad = 'x.' } of options) {
        expect(label.length, label).toBeLessThanOrEqual(60);
        expect(label).not.toMatch(/[.!]$/);
        for (const line of [situation, good, bad]) { expect(line).toMatch(/[.?!]$/); expect(line.length, line).toBeLessThanOrEqual(230); }
        for (const line of [good, bad]) expect(line.length, line).toBeLessThanOrEqual(130);
      }
      expect(JSON.stringify([title, situation, options])).not.toMatch(/[{}|](?!")[a-zà-ù]/i);
    }
    const lines = Object.values(rawFittizioItLifeEventTexts as LifeCardTexts).flatMap(linesOf);
    for (const line of cards.flatMap(({ id }) => linesOf(texts[id]!))) {
      expect(line).not.toMatch(BADLY_WRITTEN);
      expect(lines.filter((other) => other === line), line).toHaveLength(1);
    }
  });

  it('put nothing in anybody’s mouth, and speak to who is played so that it is the same for both', () => {
    for (const { id } of cards) for (const line of linesOf(texts[id]!)) {
      expect(line).not.toMatch(/[«»“”]/);
      // `Sei andato`, `ti sei alzata`: said of the player, it would be of one of the two.
      expect(line).not.toMatch(/\b(sei|eri|sarai|resti|stai) \p{L}+[oa]\b/iu);
    }
  });

  it('say that the two have met wherever there is somebody met, and nowhere else; and of who it is, no more than what they are', () => {
    const SAYS: Record<InvitedMet, string> = { greatLeader: 'hai conosciuto una persona che guida una grande azienda.', greatHouse: 'hai conosciuto una persona di una grande famiglia.', known: 'hai conosciuto una persona molto nota.' };
    for (const { id, options } of cards) options.forEach((option, i) => {
      const { good, bad = '' } = texts[id]!.options[i]!;
      expect(metIn([...option.always, ...option.bad]), id).toEqual([]);
      const [who] = metIn(option.good);
      expect(bad).not.toMatch(/conosci|conoscere/);
      if (who === undefined) expect(good).not.toMatch(/conosci|conoscere/);
      else expect(good.toLowerCase(), id).toContain(SAYS[who as InvitedMet]);
    });
  });
});

/** Known by all, and never out of sight. */
function open(seed = 797): { w: World; me: Id } {
  const w = withPlayer('large', { world: smallWorld(seed, 0.05) }), me = w.playerId!;
  w.day += 1;
  w.pack.params.publicLife.reach = 'world';
  show(w, 'bold', 1);
  w.player!.publicLife.followers = 1_000_000;
  w.player!.lifeSince = w.day - 400;
  return { w, me };
}
const show = (w: World, presence: Presence, popularity: number) => { w.player!.publicLife.presence = presence; w.persons[w.playerId!]!.repPublic = popularity; };
const def = (id: string) => cards.find((one) => one.id === id)!;
/** That card has come today; how it ends whichever way it is answered. */
function answer(w: World, defId: string, option: number, ending: 'good' | 'bad'): void {
  const id = newWorkId(w);
  w.pack.lifeEvents.find((one) => one.id === defId)!.options[option]!.base = ending === 'good' ? 1 : Number.MIN_VALUE;
  w.player!.lifeCards[id] = { id, defId, personId: null, companyId: null, openedDay: w.day, deadlineDay: w.day + 14, cash: 100_000 * M };
  w.player!.lifeLast[defId] = w.day;
  expect(answerLife(w, w.playerId!, { c: 'answerLife', cardId: id, option })).toEqual({ ok: true });
}
/** Somebody who leads a company that sells so much a year. */
const leader = (w: World, yearly: number, ceoId = mkPerson(w).id): Id => mkEarning(w, Math.round(yearly / 12), { sectorId: 'moda', ceoId, stage: 'mature' }).ceoId;
const reals = (w: World, ids: Id[]) => {
  w.identities = { packId: 'x', title: 'x', companies: {}, personIds: ids, familyIds: ids.map((id) => w.persons[id]!.familyId), drawnNames: {}, taken: { companies: [], people: [] } };
};

describe('when they come', () => {
  it('only to who is known, and by so many stars: nothing of a grown company to who leads none', () => {
    const { w, me } = open(), fits = () => cards.filter((one) => subjectsOf(w, one).length > 0).map(({ id }) => id);
    expect(fits()).toHaveLength(8);
    const c = mkEarning(w, M, { sectorId: 'moda', ceoId: me, stage: 'mature' });
    expect(fits()).toHaveLength(10);
    expect(subjectsOf(w, def('ilLibroDelMestiere'))).toContainEqual({ personId: null, companyId: c.id });
    show(w, 'bold', 0.2);
    expect(popularityStars(popularityOf(w, me))).toBe(1);
    expect(fits().every((id) => def(id).popular === undefined)).toBe(true);
    show(w, 'bold', 0.05);
    expect(fits()).toEqual([]);
  });

  it('two a year at most, whatever else there is of public life; and none to who stays private', () => {
    const { w } = open();
    w.settings.pauseOnLife = false;
    w.pack.lifeEvents = w.pack.lifeEvents.filter(({ theme }) => theme === 'public');
    Object.assign(w.pack.params.lifeEvents, { perYear: 12, restDays: 5 });
    const play = (days: number): number[] => {
      const came: number[] = [];
      for (let i = 0; i < days; i++) {
        const before = new Set(Object.keys(w.player!.lifeCards));
        advanceDay(w);
        came.push(...openLifeCards(w).filter(({ id }) => !before.has(String(id))).map(({ openedDay }) => openedDay));
      }
      return came;
    };
    const came = play(4 * 365);
    expect(came.length).toBeGreaterThanOrEqual(6);
    came.forEach((day) => expect(came.filter((other) => other >= day && other < addMonths(day, 12)).length).toBeLessThanOrEqual(2));
    show(w, 'reserved', 1);
    w.player!.lifeCards = {};
    expect(play(2 * 365)).toEqual([]);
  }, 120_000);
});

it('in thirty years of who is known by nearly everybody each comes, and leaves room for the offers: about one a year of all of them', () => {
  const { w, me } = open(799), came: Record<string, number> = {}, many = cards.filter(({ options }) => !options.some((option) => metIn(effectsOf(option)).length > 0));
  for (let i = 0; i < 6; i++) leader(w, 100 * M);
  leader(w, 12 * M, me);
  for (let day = 0; day < 30 * 365; day++) {
    // The world stands still.
    w.day += 1;
    w.persons[me]!.repPublic = 0.9;
    stepLifeDay(w);
    for (const { id, defId } of openLifeCards(w)) { came[defId] = (came[defId] ?? 0) + 1; answerLife(w, me, { c: 'answerLife', cardId: id, option: 0 }); }
  }
  const sum = (some: readonly LifeCardDef[]) => some.reduce((n, { id }) => n + (came[id] ?? 0), 0), offers = sum(all) - sum(cards);
  expect(many.filter(({ id }) => came[id] === undefined)).toEqual([]);
  expect(Math.max(...many.map(({ id }) => came[id]!))).toBeLessThanOrEqual(3);
  expect(offers).toBeGreaterThanOrEqual(12);
  expect(sum(cards)).toBeGreaterThanOrEqual(12);
  expect(offers + sum(cards)).toBeLessThanOrEqual(45);
}, 120_000);

describe('whom one meets', () => {
  it('who leads a large company, by what it sells; who is known by everybody; of another great family, but of one at feud with theirs: of age, alive, never met, and no relative', () => {
    const { w, me } = open(), { ally, foe, heads: [head], children: [[, small]] } = addHouses(w), mine = w.dynasty!.familyId;
    const big = leader(w, 300 * M), less = leader(w, 200 * M), star = mkPerson(w).id, known = mkPerson(w).id;
    w.persons[star]!.repPublic = 0.5;
    w.persons[known]!.repPublic = 0.2;
    expect(strangers(w, 'greatLeader')).toContain(big);
    expect(strangers(w, 'greatLeader')).not.toContain(less);
    for (const id of strangers(w, 'greatLeader')) expect(w.companyIds.some((c) => w.companies[c]!.ceoId === id && annualRevenue(w.companies[c]!) >= 250 * M)).toBe(true);
    expect([star, known].map((id) => strangers(w, 'known').includes(id))).toEqual([true, false]);
    const families = new Set(strangers(w, 'greatHouse').map((id) => houseOf(w, id)));
    expect(families.has(ally)).toBe(true);
    expect([families.has(foe), families.has(mine)]).toEqual([false, false]);
    expect(isMinor(w, small)).toBe(true);
    for (const who of INVITED_METS) for (const id of strangers(w, who)) expect([isMinor(w, id), w.persons[id]!.deathDay, relationOf(w, me, id)]).toEqual([false, null, null]);
    w.player!.met[big] = w.day;
    w.persons[star]!.deathDay = w.day;
    expect([strangers(w, 'greatLeader').includes(big), strangers(w, 'known').includes(star)]).toEqual([false, false]);
    expect(membersOf(w, ally)).toContain(head);
    // A child of theirs is no stranger, however known, and whatever they lead.
    const { daughter } = addFamily(w);
    Object.assign(w.persons[daughter]!, { birthDay: w.day - 30 * 366, repPublic: 0.9 });
    leader(w, 300 * M, daughter);
    expect(w.player!.met[daughter]).toBeUndefined();
    expect(INVITED_METS.flatMap((who) => strangers(w, who))).not.toContain(daughter);
  }, 60_000);

  it('somebody with a real name too, but not who has only the surname of one; and by no other card of a life', () => {
    const { w } = open(), real = leader(w, 300 * M), cousin = leader(w, 300 * M);
    w.persons[cousin]!.familyId = w.persons[real]!.familyId;
    reals(w, [real]);
    expect([real, cousin].map((id) => strangers(w, 'greatLeader').includes(id))).toEqual([true, false]);
    expect([real, cousin].map((id) => strangers(w, 'leader').includes(id))).toEqual([false, false]);
  });

  it('is all that is said of them: they have met. Nothing of what they think, or are like, and no tie', () => {
    const { w, me } = open();
    // Nobody else to meet there.
    for (const id of w.companyIds) if (annualRevenue(w.companies[id]!) >= 250 * M) w.player!.met[w.companies[id]!.ceoId] = w.day;
    const real = leader(w, 300 * M), before = JSON.stringify(w.persons[real]);
    reals(w, [real]);
    answer(w, 'ilNomeSulPiatto', 1, 'good');
    expect(w.player!.met[real]).toBe(w.day);
    expect(JSON.stringify(w.persons[real])).toBe(before);
    expect([opinionView(w, me, real)!.reasons, opinionView(w, me, real)!.tie]).toEqual([[], null]);
    const { lastName, firstName } = w.persons[real]!, told = w.news.filter(({ kind }) => kind === 'lifeSettled');
    expect(told).toHaveLength(1);
    expect(told[0]!.data).toMatchObject({ metId: real, met: `${firstName} ${lastName}`, result: 'good' });
    expect(Object.keys(told[0]!.data).sort()).toEqual(['by', 'def', 'met', 'metId', 'option', 'result']);
    expect(told[0]!.personId).toBeNull();
    expect(newsView(w, me, 0, 5, true, ['lifeSettled']).rows[0]!.met).toMatchObject({ name: `${firstName} ${lastName}` });
    expect(checkInvariants(w)).toEqual([]);
  });

  it('who is met there begins by thinking well of them, at least a little, whatever the two are like, and it is that evening they have in mind; who is met elsewhere begins as they would', () => {
    for (const traits of [['avido', 'carismatico'], ['schietto', 'prudente'], ['leale', 'diplomatico'], []]) for (const isReal of [false, true]) {
      const { w, me } = open();
      for (const id of w.companyIds) if (annualRevenue(w.companies[id]!) >= 250 * M) w.player!.met[w.companies[id]!.ceoId] = w.day;
      const theirs = leader(w, 300 * M), elsewhere = mkPerson(w).id;
      w.persons[me]!.traits = [...traits];
      // The coldest there may be between two.
      for (const id of [theirs, elsewhere]) w.persons[id]!.traits = traits.includes('avido') ? ['leale'] : traits.length === 0 ? [] : ['avido'];
      if (isReal) reals(w, [theirs]);
      meet(w, elsewhere);
      const before = opinionView(w, me, elsewhere)!;
      answer(w, 'ilNomeSulPiatto', 1, 'good');
      const { value, reasons } = opinionView(w, me, theirs)!;
      expect(value).toBeGreaterThanOrEqual(5);
      expect(opinionOf(w, theirs, me)).toBeGreaterThanOrEqual(5);
      expect(opinionView(w, me, elsewhere)).toEqual(before);
      if (isReal) expect(reasons).toEqual([]);
      else if (before.value < 5) expect(reasons[0]).toMatchObject({ kind: 'event', cardId: 'ilNomeSulPiatto' });
      if (!isReal && traits[0] === 'avido') expect(before.value).toBeLessThan(0);
      expect(checkInvariants(w)).toEqual([]);
      expect(problemsInSave(w)).toEqual([]);
    }
  });

  it('nobody where there is nobody left to meet: the card does not come, and one that waits ends as if they had not been there', () => {
    const { w } = open();
    for (const id of strangers(w, 'greatLeader')) w.player!.met[id] = w.day;
    answer(w, 'ilNomeSulPiatto', 1, 'good');
    expect(w.news.at(-1)!.data).toMatchObject({ result: 'bad' });
    expect(w.news.at(-1)!.data.metId).toBeUndefined();
  });
});

describe('what they do', () => {
  it('to the profile, and to nothing else but the money that is said', () => {
    const { w, me } = open(), { publicLife } = w.player!;
    show(w, 'bold', 0.5);
    answer(w, 'laPaginaIntera', 1, 'good');
    expect(publicLife.followers).toBe(1_090_000);
    expect(publicLife.credit).toBeCloseTo(0.72);
    answer(w, 'laSediaRossa', 2, 'bad');
    expect(publicLife.credit).toBeCloseTo(0.66);
    answer(w, 'unaTargaPerTe', 2, 'good');
    expect(popularityOf(w, me)).toBeCloseTo(0.528);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('is shown as any other card: a word for the risk, and the price', () => {
    const { w } = open(), id = newWorkId(w);
    w.player!.lifeCards[id] = { id, defId: 'laSeraDelQuadro', personId: null, companyId: null, openedDay: w.day, deadlineDay: w.day + 14, cash: 100 * M };
    const [view] = lifeCardViews(w, w.playerId!);
    expect(view).toMatchObject({ defId: 'laSeraDelQuadro', person: null });
    expect(view!.options.map(({ option }) => option).sort()).toEqual([0, 1, 2]);
  });
});

it('a setback that everybody hears of makes who has made a name by it a little more known; not who ended badly, or chose to keep out of sight, nor who is private', () => {
  const { w, me } = open(), c = mkEarning(w, M, { sectorId: 'moda', ceoId: me, stage: 'mature' });
  /** What of those who did not know them now does, after that choice ended so. */
  const gained = (defId: string, option: number, ending: 0 | 1, presence: Presence = 'normal'): number => {
    const copy = structuredClone(w), id = newWorkId(copy), one = copy.pack.setbacks.find((def) => def.id === defId)!;
    show(copy, presence, 0.5);
    // As sure as it may be, one way or the other: the day is looked for on which it ends so.
    copy.setbacks[id] = { id, companyId: c.id, def: defId, openedDay: copy.day, deadlineDay: copy.day + 14 };
    for (let day = copy.day; day > copy.day - 400; day--) {
      const tried = structuredClone(copy);
      tried.setbacks[id]!.openedDay = day;
      expect(applyCommand(tried, { c: 'answerSetback', setbackId: id, option })).toEqual({ ok: true });
      if ((tried.news.filter(({ kind }) => kind === 'setbackSettled').at(-1)!.data.result === 'good') === (ending === 1)) return (popularityOf(tried, me) - 0.5) / 0.5;
    }
    throw new Error(`${one.id} never ends so`);
  };
  expect(gained('premioInatteso', 1, 1)).toBeCloseTo(0.02);
  expect(gained('intervistaScomoda', 1, 1)).toBeCloseTo(0.01);
  expect([gained('premioInatteso', 1, 0), gained('intervistaScomoda', 0, 1), gained('premioInatteso', 1, 1, 'reserved'), gained('scioperoInVista', 1, 1)]).toEqual([0, 0, 0, 0]);
  // All of those that the pack names are there.
  expect(Object.keys(params.publicLife.known.setbacks).filter((id) => !w.pack.setbacks.some((one) => one.id === id))).toEqual([]);
}, 60_000);
