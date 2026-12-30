/** What the pages read of what is said (views/talk.ts): of who is played, while it waits and once it is answered, and of what weighs on their companies (plan of layer 5, Task 11). */
import { describe, expect, it } from 'vitest';
import { addMonths, isoFromDay, nextQuarterStart, ymd } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { signFace } from '../../src/engine/faces';
import { transfer } from '../../src/engine/ledger';
import { applyCommand } from '../../src/engine/player';
import { stepTalkMonth } from '../../src/engine/talk';
import { hireExec, vacate } from '../../src/engine/team';
import { OTHER_FACTS, WORLD } from '../../src/engine/types';
import type { Company, Id, LifeCard, PublicFactKind, World } from '../../src/engine/types';
import { addNews } from '../../src/engine/news';
import { companyView, newsView } from '../../src/engine/views';
import { lifeCardViews } from '../../src/engine/views/life';
import { companyFacesView, publicLifeView } from '../../src/engine/views/publicLife';
import { stepWorldPublicMonth } from '../../src/engine/worldPublic';
import { mkEarning, mkPerson, smallWorld, withPlayer } from './helpers';

const M = 1_000_000_00;
/** Known by nearly everybody, on the first of a December: whatever happens is talked about. */
function open(seed = 799): { w: World; me: Id } {
  const w = withPlayer('large', { world: smallWorld(seed, 0.05) }), me = w.playerId!, { publicLife } = w.pack.params;
  w.day = addMonths(w.day - ymd(w.day).d + 1, 12 - (ymd(w.day).m - 1));
  publicLife.reach = 'world';
  for (const one of Object.values(w.persons)) one.repPublic = 0;
  for (const kind in publicLife.talk.facts) publicLife.talk.facts[kind as PublicFactKind] = 1;
  for (const kind of OTHER_FACTS) publicLife.others.facts[kind] = 1;
  publicLife.others.every = { said: 1, prize: 1 };
  publicLife.talk.beyond = 0;
  Object.assign(w.player!.publicLife, { presence: 'bold', followers: 1_000_000 });
  w.persons[me]!.repPublic = 1;
  w.player!.lifeSince = w.day - 400;
  return { w, me };
}
function led(w: World, ceoId: Id, sectorId = 'moda', listed = false): Company {
  const c = mkEarning(w, 5 * M, { sectorId, ceoId, stage: 'mature', listed, ceoSinceDay: w.day - 3000 });
  transfer(w, WORLD, c.id, 20 * M, 'seed');
  issueShares(w, c.id, ceoId, 1_000);
  for (const role of w.roles?.[ceoId] ?? []) if (role.companyId === c.id) role.sinceDay = w.day - 3000;
  return c;
}
/** Somebody is sent away, and it comes to be talked about. */
function talked(w: World, c: Company): { id: Id; card: LifeCard } {
  const { id } = mkPerson(w);
  hireExec(w, c, 'finance', id, false);
  vacate(w, c, 'finance', 'dismissed');
  for (let i = 0; i < 14 && Object.keys(w.player!.lifeCards).length === 0; i++) { w.day = addMonths(w.day, 1); stepTalkMonth(w); }
  return { id, card: Object.values(w.player!.lifeCards)[0]! };
}
const answer = (w: World, card: LifeCard, how: string, base?: number) => {
  const option = w.pack.lifeEvents.find(({ id }) => id === card.defId)!.options.findIndex((one) => one.answer === how);
  if (base !== undefined) for (const both of Object.values(w.pack.params.publicLife.talk.answers)) both.fill(base);
  expect(applyCommand(w, { c: 'answerLife', cardId: card.id, option })).toEqual({ ok: true });
};
const talk = (w: World, me: Id) => publicLifeView(w, me)!.talk;
const said = (w: World, me: Id, c: Company) => companyFacesView(w, me, c.id)!.said;

describe('what is said of who is played', () => {
  it('nothing, while nothing is said', () => {
    const { w, me } = open(), c = led(w, me);
    expect(talk(w, me)).toBeNull();
    expect(said(w, me, c)).toEqual([]);
  });

  it('while it waits: what it is and where to see it, what silence takes, and each answer against that', () => {
    const { w, me } = open(), c = led(w, me), pays = led(w, mkPerson(w).id, 'alimentare');
    signFace(w, pays.id, me, 100_00);
    const { id, card } = talked(w, c), now = talk(w, me)!, [one] = lifeCardViews(w, me);
    expect(now).toMatchObject({ what: { kind: 'dismissal', companyName: c.name, about: { kind: 'person', id } }, cardId: card.id, answered: null, companies: [], sinceIso: isoFromDay(card.openedDay) });
    expect(now.what.isBeyond).toBeUndefined();
    expect(one!.fact!.cost).toMatchObject({ months: 6, mayLeave: 1 });
    expect(one!.fact!.cost.companies.map((of) => of.id).sort()).toEqual([c.id, pays.id].sort());
    expect(Object.fromEntries(one!.options.map((o) => [o.answer!.how, [o.answer!.good, o.answer!.bad]]))).toEqual({ silent: [1, null], sorry: [0.5, 1], explains: [0.3, 1.2], denies: [0, 2] });
    // What it says of silence is what silence takes.
    const { followers } = w.player!.publicLife, { cost } = one!.fact!;
    expect(cost.followers).toBeGreaterThan(0);
    answer(w, card, 'silent');
    expect(followers - w.player!.publicLife.followers).toBe(cost.followers);
    expect(talk(w, me)!.answered).toMatchObject({ how: 'silent', went: 'good', lost: cost.followers });
  });

  it('once answered: what each company loses, by what is left behind in it, and until when; then nothing more', () => {
    const { w, me } = open(), c = led(w, me), { card } = talked(w, c);
    // Something else that weighs on the company, longer: it is not of this.
    c.effects = [{ from: w.day, until: addMonths(w.day, 9), growthM: -0.02 }];
    answer(w, card, 'sorry', 0);
    const now = talk(w, me)!, left = c.effects!.at(-1)!;
    expect(now).toMatchObject({ cardId: null, answered: { how: 'sorry', went: 'bad', dateIso: isoFromDay(w.day) } });
    expect(now.companies).toEqual([{ id: c.id, name: c.name, lostM: -left.growthM!, untilIso: isoFromDay(left.until) }]);
    expect(now.what.about).toEqual({ kind: 'person', id: card.fact!.aboutId });
    w.day = left.until - 1;
    expect(talk(w, me)?.companies).toHaveLength(1);
    w.day = left.until;
    expect(talk(w, me)).toBeNull();
  });

  it('denied, and believed: it is told for some weeks, and costs nothing', () => {
    const { w, me } = open(), c = led(w, me), { card } = talked(w, c);
    answer(w, card, 'denies', 1);
    expect(talk(w, me)).toMatchObject({ companies: [], answered: { how: 'denies', went: 'good', lost: 0 } });
    w.day += 61;
    expect(talk(w, me)).toBeNull();
  });

  it('on the page of the company: that it waits, then what it loses, and until when its shares may not be traded', () => {
    const { w, me } = open(), c = led(w, me), { card } = talked(w, c), from = isoFromDay(nextQuarterStart(w.day));
    expect(said(w, me, c)).toEqual([{ who: null, sinceIso: isoFromDay(card.openedDay), loss: null, isThere: true, tradesIso: from, waits: true }]);
    answer(w, card, 'silent');
    expect(said(w, me, c)[0]).toMatchObject({ who: null, loss: { untilIso: talk(w, me)!.companies[0]!.untilIso }, tradesIso: from });
    expect(said(w, me, c)[0]!.waits).toBeUndefined();
    expect(companyView(w, me, c.id).tradingBlock).toMatchObject({ why: 'talk' });
    expect(companyView(w, me, c.id).tradingBlock!.isOfFace).toBeUndefined();
    w.day = nextQuarterStart(w.day);
    expect(said(w, me, c)[0]!.tradesIso).toBeNull();
  });

  it('what a choice has done to who follows them, and how much they are believed, is told with what came of it', () => {
    const { w, me } = open(), c = led(w, me), { card } = talked(w, c);
    answer(w, card, 'silent');
    const changed = newsView(w, me, 0, 20, true).rows.find(({ kind }) => kind === 'lifeSettled')!.changed!;
    expect(changed.map(({ what }) => what)).toEqual(expect.arrayContaining(['followers', 'belief']));
    expect(changed.find(({ what }) => what === 'followers')).toMatchObject({ by: -talk(w, me)!.answered!.lost });
  });
});

describe('what is said of who is in the advertising of a company of the player’s', () => {
  it('who, why, what it takes, and that the contract is there or not; the block on its shares is not of the player', () => {
    const { w, me } = open(), { id: who } = mkPerson(w), theirs = led(w, who, 'moda', true), mine = led(w, me, 'alimentare');
    w.persons[who]!.repPublic = 1;
    signFace(w, mine.id, who, 100_00);
    addNews(w, { kind: 'setbackSettled', companyId: theirs.id, personId: null, data: { def: 'scioperoInVista', option: 0, result: 'bad', by: 'ceo' } }, false);
    stepWorldPublicMonth(w);
    const [of] = said(w, me, mine), effect = mine.effects![0]!;
    expect(of).toMatchObject({ who: { id: who }, isThere: true, loss: { lostM: -effect.growthM!, untilIso: isoFromDay(effect.until) }, tradesIso: isoFromDay(nextQuarterStart(w.day)), told: { fact: 'badChoice', company: theirs.name } });
    // It is of somebody else: nothing is said of the player.
    expect(talk(w, me)).toBeNull();
    expect(companyView(w, me, mine.id).tradingBlock).toMatchObject({ why: 'talk', isOfFace: true });
    expect(applyCommand(w, { c: 'leaveFace', companyId: mine.id, personId: who })).toEqual({ ok: true });
    // Customers are lost all the same.
    expect(said(w, me, mine)).toMatchObject([{ isThere: false, loss: { lostM: -effect.growthM! } }]);
    w.day = effect.until;
    expect(said(w, me, mine)).toEqual([]);
  });
});
