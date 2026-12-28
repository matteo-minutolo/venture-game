/** The cards of who has a group: they come to nobody else, say only what is true of the holding, and promise nothing that a choice does not do. */
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import familyTexts from '../../src/datapacks/fittizio-it/familyEventTexts.json';
import rawCards from '../../src/datapacks/fittizio-it/holdingEvents.json';
import rawTexts from '../../src/datapacks/fittizio-it/holdingEventTexts.json';
import mainTexts from '../../src/datapacks/fittizio-it/lifeEventTexts.json';
import { loadDataPack } from '../../src/engine/datapack';
import { voiceOf } from '../../src/engine/blocs';
import { transferShares } from '../../src/engine/captable';
import { setExtra } from '../../src/engine/columns';
import { beginWedding } from '../../src/engine/household';
import { kinOf } from '../../src/engine/kin';
import { appointCeo } from '../../src/engine/team';
import { workingOf } from '../../src/engine/holdings';
import { hasCompany, lifeProblems, loadLifeCards, loadLifeCardTexts } from '../../src/engine/lifeCatalogue';
import type { LifeCardTexts } from '../../src/engine/lifeCatalogue';
import { isStillTrue, subjectsOf } from '../../src/engine/lifeFits';
import type { Id, World } from '../../src/engine/types';
import { lifeCardText, withNames } from '../../src/i18n/lifeEvents';
import { addGroups, mkHolding, mkPerson, smallWorld, withPlayer } from './helpers';
import { BADLY_WRITTEN, EVEN, bestForSomebody, effectsOf, fameIn, learntIn, mean, openIn, valueOf, worth } from './lifeChoices';

const cards = loadLifeCards(rawCards), texts = loadLifeCardTexts(rawTexts, cards);
const linesOf = ({ title, situation, options }: LifeCardTexts[string]) => [title, situation, ...options.flatMap(({ label, now, good, bad }) => [label, good, ...(now === undefined ? [] : [now]), ...(bad === undefined ? [] : [bad])])];
const each = cards.map((def) => [def.id, def] as const);
const def = (id: string) => cards.find((one) => one.id === id)!;
const whom = (w: World, id: string): Id[] => subjectsOf(w, def(id)).map(({ personId }) => personId!);

describe('the cards of a group', () => {
  it('are sixteen, together, and ask for nothing that the pack does not have', () => {
    const { lifeEvents, traits, params } = loadDataPack(rawFittizioIt);
    expect(cards).toHaveLength(16);
    const first = lifeEvents.findIndex(({ id }) => id === cards[0]!.id);
    expect(lifeEvents.slice(first, first + 16)).toEqual(cards);
    expect(lifeProblems({ lifeEvents: cards, traits, params })).toEqual([]);
  });

  it('come to nobody who has no holding', () => {
    const w = withPlayer('medium', { world: smallWorld(774, 0.05) });
    expect(cards.filter((one) => subjectsOf(w, one).length > 0)).toEqual([]);
  }, 60_000);

  it('are about who has a part of the holding, or leads a company of the group, and about that very one', () => {
    const w = withPlayer('medium', { world: smallWorld(5, 0.1) }), me = w.playerId!;
    addGroups(w);
    for (const { personId, companyId } of subjectsOf(w, def('socioVuoleUscire'))) {
      expect(voiceOf(w, companyId!)).toBe(me);
      expect(w.companies[companyId!]!.shares[personId!]).toBeGreaterThan(0);
    }
    const leaders = subjectsOf(w, def('capiCheLitigano'));
    expect(leaders.length).toBeGreaterThan(1);
    for (const { personId, companyId } of leaders) {
      expect(w.companies[companyId!]!.ceoId).toBe(personId);
      expect(w.holdingIds.some((id) => voiceOf(w, id) === me && workingOf(w, id).includes(companyId!))).toBe(true);
    }
    // Whoever has founded it lately has nobody who has waited for years; and only one leader is no quarrel.
    expect(whom(w, 'socioVuoleIlDividendo')).toEqual([]);
    w.day += 4 * 366;
    expect(whom(w, 'socioVuoleIlDividendo').length).toBeGreaterThan(0);
  }, 60_000);

  /** The player with a holding over another, and a company under each; what each of them is, for the test to change. */
  function family() {
    const w = withPlayer('medium', { world: smallWorld(5, 0.05) }), me = w.playerId!;
    const kin = (relation: 'child' | 'sibling'): Id => {
      const id = mkPerson(w, { familyId: w.persons[me]!.familyId, birthDay: w.day - 30 * 366 }).id;
      const { parents, partners, children } = kinOf(w, me);
      if (relation === 'child') {
        setExtra(w.persons[me]!, 'kin', { parents, partners, children: [...children, id] });
        setExtra(w.persons[id]!, 'kin', { parents: [me], partners: [], children: [] });
      } else setExtra(w.persons[id]!, 'kin', { parents, partners: [], children: [] });
      return id;
    };
    const free = w.companyIds.filter((id) => w.companies[id]!.stage !== 'idea' && w.companies[id]!.ceoId !== me);
    const [low, high] = [free[0]!, free[1]!];
    const sub = mkHolding(w, { ceoId: me, holders: [[me, 1_000]], owns: [[low, 0.6]], cash: 100_000_00 });
    const top = mkHolding(w, { ceoId: me, holders: [[me, 1_000]], owns: [[sub.id, 1], [high, 0.6]], cash: 100_000_00 });
    return { w, me, kin, low, high, sub, top };
  }

  it('about a relative, only of one who has a part of the holding: not of a stranger, nor of who the player is married to', () => {
    const { w, me, kin, top } = family();
    const [brother, sister, stranger] = [kin('sibling'), kin('sibling'), mkPerson(w).id];
    top.foundedDay = w.day - 4 * 366;
    expect([whom(w, 'dividendoATavola'), whom(w, 'pranzoInSeduta')]).toEqual([[], []]);
    transferShares(w, top.id, me, stranger, 100);
    transferShares(w, top.id, me, brother, 100);
    expect(whom(w, 'dividendoATavola')).toEqual([brother]);
    // With one alone there is no meeting.
    expect(whom(w, 'pranzoInSeduta')).toEqual([]);
    transferShares(w, top.id, me, sister, 100);
    expect(whom(w, 'pranzoInSeduta').sort()).toEqual([brother, sister].sort());
    beginWedding(w, me, stranger);
    expect(whom(w, 'dividendoATavola')).not.toContain(stranger);
    // What there is between them is no opinion: no card of a partner is about who they are married to.
    for (const id of ['socioVuoleUscire', 'manoAlzata']) expect(whom(w, id)).not.toContain(stranger);
    top.holding.lastPaidOut = w.day - 30;
    expect(whom(w, 'dividendoATavola')).toEqual([]);
  }, 60_000);

  it('about two children, only if each leads a company of the group', () => {
    const { w, kin, low, high } = family();
    const [one, other] = [kin('child'), kin('child')];
    appointCeo(w, w.companies[low]!, one, 'dismissed');
    expect(whom(w, 'dueFigliDueUffici')).toEqual([]);
    appointCeo(w, w.companies[high]!, other, 'dismissed');
    expect(whom(w, 'dueFigliDueUffici').sort()).toEqual([one, other].sort());
  }, 60_000);

  it('about three meetings, only of who leads a company under two holdings; and about a holding under another, only if there has long been one', () => {
    const { w, me, low, sub, top } = family();
    expect(whom(w, 'treRiunioniUguali')).toEqual([w.companies[low]!.ceoId]);
    const line = () => subjectsOf(w, def('holdingDimenticata')).length;
    expect(line()).toBe(0);
    sub.foundedDay = w.day - 6 * 366;
    expect(line()).toBe(1);
    transferShares(w, sub.id, top.id, me, 1_000);
    expect([line(), whom(w, 'treRiunioniUguali')]).toEqual([0, []]);
  }, 60_000);

  it('have their words in the game', () => {
    const person = { firstName: 'Ada', lastName: 'Neri', sex: 'f' as const };
    for (const one of cards) expect(lifeCardText(one.id, { person, company: 'Alba' }), one.id).toEqual(withNames(texts[one.id]!, { person, company: 'Alba' }));
    // Of a woman what is said of a woman.
    expect(lifeCardText('socioVuoleIlDividendo', { person, company: 'Alba' })!.options.map(({ label }) => label)).toEqual([
      'Dille che ci penserai', 'Mostrale dove vanno i soldi', 'Portala a vedere le aziende, una per una', 'Raccontale come sarà fra dieci anni',
    ]);
  });

  it('weigh by far the most about a price that waits for an answer, which is there for a month alone', () => {
    expect(def('prezzoDellAltraMeta').weight).toBeGreaterThan(20);
  });

  it('tell of the price of the other half only while it waits for an answer', () => {
    const w = withPlayer('medium', { world: smallWorld(5, 0.05) }), me = w.playerId!, other = mkPerson(w).id;
    const h = mkHolding(w, { ceoId: other, holders: [[me, 500], [other, 500]], cash: 100_000_00 });
    expect(whom(w, 'prezzoDellAltraMeta')).toEqual([]);
    Object.assign(h.holding, { blockedSince: w.day, buyout: { byId: other, toId: me, pricePerShare: 100, openedDay: w.day, until: w.day + 30 } });
    const [subject] = subjectsOf(w, def('prezzoDellAltraMeta'));
    expect(subject).toMatchObject({ personId: other, companyId: h.id });
    h.holding.buyout = null;
    expect(isStillTrue(w, def('prezzoDellAltraMeta'), subject!)).toBe(false);
    transferShares(w, h.id, other, me, 500);
    expect(isStillTrue(w, def('socioVuoleUscire'), subject!)).toBe(false);
  }, 60_000);

  it.each(each)('%s: each choice has a price, and is the best for somebody', (_, one) => {
    for (const options of openIn(one)) expect(bestForSomebody(options)).toEqual(options.map(() => true));
    for (const option of one.options) {
      expect(effectsOf(option).some((e) => valueOf([e], EVEN) < 0)).toBe(true);
      expect(mean(option, fameIn)).toBeLessThanOrEqual(0.006);
      expect(mean(option, learntIn)).toBeLessThanOrEqual(0.01);
    }
    const silence = worth(one.options[one.prudent]!);
    expect(silence).toBeLessThanOrEqual(0);
    expect(silence).toBeGreaterThanOrEqual(-1.5);
  });

  it.each(each)('%s: is short, and written as the rest of the game', (_, one) => {
    for (const person of [{ firstName: 'Massimiliano', lastName: 'Quattropani Bellini', sex: 'm' as const }, { firstName: 'Alessandra', lastName: 'Quattropani Bellini', sex: 'f' as const }]) {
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
    expect(title).not.toMatch(/\.$|\{/);
    expect(situation).not.toMatch(/\b(ieri|oggi|domani|stasera|stamattina|stanotte|questa settimana|la settimana scorsa)\b/i);
    for (const line of linesOf(texts[one.id]!)) expect(line).not.toMatch(BADLY_WRITTEN);
    for (const { label, good, bad = 'x.' } of options) {
      expect(label).not.toMatch(/[.!]$/);
      for (const line of [situation, good, bad]) expect(line).toMatch(/[.?!]»?$/);
    }
  });

  it('promise no dividend, no sale and no post: a choice here does nothing of the kind', () => {
    for (const { options } of Object.values(texts)) for (const { label } of options) expect(label).not.toMatch(/\b(paga|vendi|dagli|assumi|compra)\b/i);
    const every = [texts, mainTexts as LifeCardTexts, familyTexts as LifeCardTexts].flatMap((all) => Object.values(all)).flatMap(linesOf);
    expect(new Set(every).size).toBe(every.length);
  });
});
