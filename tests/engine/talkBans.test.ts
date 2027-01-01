/** Who may trade the shares of a company that what is said of somebody tells on, once they are no longer there, and whoever comes after them; who counts as having lost what they had put in with the player; and that what has been said never fills a save (review of layer 5, second half). */
import { describe, expect, it } from 'vitest';
import { addMonths, isoFromDay, nextQuarterStart, ymd } from '../../src/engine/calendar';
import { syncBoard } from '../../src/engine/board';
import { issueShares } from '../../src/engine/captable';
import { openMotion } from '../../src/engine/governance';
import { setExtra } from '../../src/engine/columns';
import { signFace } from '../../src/engine/faces';
import { notePaid } from '../../src/engine/founded';
import { ifFaceLeft, ifSeatLeft, ifWorkLeft, mayTrade } from '../../src/engine/inside';
import { transfer } from '../../src/engine/ledger';
import { endCompany } from '../../src/engine/lifecycle';
import { applyCommand } from '../../src/engine/player';
import { deserialize, problemsInSave, serialize } from '../../src/engine/save';
import { leaveBehind } from '../../src/engine/setbacks';
import { openPassing, retirementTerms } from '../../src/engine/succession';
import { factsOf, stepTalkMonth, takeHarm } from '../../src/engine/talk';
import { buryDead } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Company, Id, PublicFactKind, World } from '../../src/engine/types';
import { companyView } from '../../src/engine/views';
import { careerView } from '../../src/engine/views/career';
import { companyFacesView, publicLifeView } from '../../src/engine/views/publicLife';
import { addFamily, mkBoard, mkEarning, mkHolding, mkPerson, smallWorld, withPlayer } from './helpers';

const M = 1_000_000_00;
/** Known by all, on the sixth day of a quarter: whoever has a post in a listed company may trade. */
function open(seed = 794): { w: World; me: Id } {
  const w = withPlayer('large', { world: smallWorld(seed, 0.05) }), me = w.playerId!, { publicLife } = w.pack.params;
  w.day = addMonths(w.day - ymd(w.day).d + 1, 12 - (ymd(w.day).m - 1)) + 5;
  publicLife.reach = 'world';
  for (const one of Object.values(w.companies)) delete one.effects;
  for (const kind in publicLife.talk.facts) publicLife.talk.facts[kind as PublicFactKind] = 1;
  Object.assign(w.player!.publicLife, { presence: 'bold', followers: 1_000_000 });
  w.persons[me]!.repPublic = 1;
  w.player!.lifeSince = w.day - 400;
  // As much is said of them as of anybody: of whatever there is, all of it.
  setExtra(w.persons[me]!, 'traits', []);
  transfer(w, WORLD, me, 50 * M, 'seed');
  return { w, me };
}
function led(w: World, ceoId: Id, change: Partial<Company> = {}): Company {
  const c = mkEarning(w, 5 * M, { sectorId: 'moda', ceoId, stage: 'mature', listed: true, ceoSinceDay: w.day - 3000, ...change });
  transfer(w, WORLD, c.id, 20 * M, 'seed');
  issueShares(w, c.id, mkPerson(w).id, 1_000);
  c.price = 100_00;
  return c;
}
/** What is said of them has gone badly today. */
const badly = (w: World) => takeHarm(w, { kind: 'bankruptcy', day: w.day, aboutId: 1, name: 'Alfa' }, 1);
const resign = (w: World, c: Company) => expect(applyCommand(w, { c: 'resign', post: { companyId: c.id, kind: 'ceo', area: null } })).toEqual({ ok: true });
const UNTIL = (w: World) => ({ why: 'talk', left: true, day: nextQuarterStart(w.day), dayIs: 'exact' });

describe('who has left knows today what they knew yesterday', () => {
  it('whoever led the company: told before they leave, as it is once they have; and free with the next accounts, as if they had stayed', () => {
    const { w, me } = open(), c = led(w, me);
    expect(mayTrade(w, me, c)).toEqual({ ok: true });
    expect(ifWorkLeft(w, me, c)!.block).toBeNull();
    badly(w);
    expect(mayTrade(w, me, c)).toMatchObject({ ok: false, why: 'talk', left: false, dayIs: 'earliest' });
    const before = ifWorkLeft(w, me, c)!, post = careerView(w, me)!.posts.find(({ companyId }) => companyId === c.id)!;
    expect(before).toEqual({ block: UNTIL(w), open: null });
    expect(post.resign!.trades).toMatchObject({ block: { why: 'talk', left: true, dayIso: isoFromDay(nextQuarterStart(w.day)) }, open: null });
    resign(w, c);
    expect(mayTrade(w, me, c)).toEqual({ ok: false, ...before.block });
    expect(companyView(w, me, c.id).tradingBlock).toMatchObject({ why: 'talk', left: true });
    w.day = nextQuarterStart(w.day);
    expect(mayTrade(w, me, c)).toEqual({ ok: true });
  });

  it('whoever lent it their face: told before the contract is ended, and only where there is something to know', () => {
    const { w, me } = open(), pays = led(w, mkPerson(w).id), deal = () => publicLifeView(w, me)!.deals[0]!;
    signFace(w, pays.id, me, 1_000_00);
    expect([ifFaceLeft(w, me, pays), deal().trades]).toEqual([null, undefined]);
    badly(w);
    const before = ifFaceLeft(w, me, pays)!;
    expect(before).toEqual({ block: UNTIL(w), open: null });
    expect(deal().trades).toMatchObject({ block: { why: 'talk', left: true }, open: null });
    expect(applyCommand(w, { c: 'leaveFace', companyId: pays.id, personId: me })).toEqual({ ok: true });
    expect(mayTrade(w, me, pays)).toEqual({ ok: false, ...before.block });
    w.day = nextQuarterStart(w.day);
    expect(mayTrade(w, me, pays)).toEqual({ ok: true });
  });

  it('and nothing where nothing would change for it: they still have a post there, or the company would lose nothing once they had gone', () => {
    const { w, me } = open(), mine = led(w, me), pays = led(w, mkPerson(w).id, { sectorId: 'alimentare' }), gone = led(w, me, { sectorId: 'media' });
    for (const c of [mine, pays]) signFace(w, c.id, me, 1_000_00);
    issueShares(w, gone.id, me, 500);
    endCompany(w, gone.id, 'bankrupt');
    for (let i = 0; i < 14 && Object.keys(w.player!.lifeCards).length === 0; i++) { w.day = addMonths(w.day - ymd(w.day).d + 1, 1); stepTalkMonth(w); }
    while (ymd(w.day).m % 3 !== 1) w.day = addMonths(w.day, 1);
    expect(mayTrade(w, me, pays)).toMatchObject({ why: 'talk', said: 'waits' });
    expect(ifFaceLeft(w, me, pays)).toBeNull();
    w.player!.lifeCards = {};
    badly(w);
    expect(ifFaceLeft(w, me, pays)).not.toBeNull();
    expect(mayTrade(w, me, mine)).toMatchObject({ why: 'talk' });
    expect(ifFaceLeft(w, me, mine)).toBeNull();
  });

  it('whoever leaves the seat and still leads is where they were; who leaves the work and keeps the seat is still of the house', () => {
    const { w, me } = open(), c = led(w, me);
    mkBoard(w, c, [me, mkPerson(w).id, mkPerson(w).id]);
    badly(w);
    expect(ifSeatLeft(w, me, c)!.block).toMatchObject({ why: 'talk', left: false });
    expect(ifWorkLeft(w, me, c)!.block).toMatchObject({ why: 'talk', left: false });
  });

  it('of the day no more is asked than is so: what the board has open holds only who has a post in a listed company, and not who has left the seat to somebody they trust, nor who only lends their face', () => {
    const { w, me } = open(), day = (c: Company) => companyView(w, me, c.id).tradingBlock!;
    const c = led(w, mkPerson(w).id), pays = led(w, mkPerson(w).id, { sectorId: 'alimentare' }), works = led(w, me, { sectorId: 'media' }), mine = led(w, me, { sectorId: 'turismo', listed: false });
    issueShares(w, c.id, me, 9_000);
    mkBoard(w, c, [me, mkPerson(w).id, mkPerson(w).id]);
    syncBoard(w, c);
    for (const one of [c, pays]) signFace(w, one.id, me, 1_000_00);
    badly(w);
    const seat = companyView(w, me, c.id).ifSeatLeft!;
    expect(applyCommand(w, { c: 'leaveSeat', companyId: c.id, what: 'seat' })).toEqual({ ok: true });
    const iso = isoFromDay(nextQuarterStart(w.day));
    // Told before as after.
    expect(seat.block).toMatchObject({ why: 'talk', dayIso: iso, dayIs: 'exact' });
    for (const one of [c, pays, mine]) expect(day(one)).toMatchObject({ why: 'talk', dayIso: iso, dayIs: 'exact' });
    expect(day(works)).toMatchObject({ why: 'talk', dayIso: iso, dayIs: 'earliest' });
    w.day = nextQuarterStart(w.day);
    for (const one of [c, pays, mine, works]) openMotion(w, one.id, 'dividend', null);
    for (const one of [c, pays, works]) w.motions[one.pendingMotionIds.at(-1)!]!.body = 'board';
    expect([c, pays, mine].map((one) => mayTrade(w, me, one).ok)).toEqual([true, true, true]);
    expect(mayTrade(w, me, works)).toMatchObject({ ok: false, why: 'item' });
  });

  it('of who is in the advertising of a company that was theirs, too', () => {
    const { w, me } = open(), c = led(w, me), { id } = mkPerson(w);
    signFace(w, c.id, id, 1_000_00);
    leaveBehind(w, c, 12, { growthM: -0.005, saidOf: id });
    expect(mayTrade(w, me, c)).toMatchObject({ why: 'talk', said: 'face', left: false });
    expect(ifWorkLeft(w, me, c)!.block).toEqual({ ...UNTIL(w), said: 'face' });
    resign(w, c);
    expect(mayTrade(w, me, c)).toEqual({ ok: false, ...UNTIL(w), said: 'face' });
  });

  it('who leaves before they have answered knows nothing: of a company that is not theirs any more nothing will be lost', () => {
    const { w, me } = open(), c = led(w, me), gone = led(w, me, { sectorId: 'media' });
    issueShares(w, gone.id, me, 500);
    endCompany(w, gone.id, 'bankrupt');
    for (let i = 0; i < 14 && Object.keys(w.player!.lifeCards).length === 0; i++) { w.day = addMonths(w.day - ymd(w.day).d + 1, 1); stepTalkMonth(w); }
    while (ymd(w.day).m % 3 !== 1) w.day = addMonths(w.day, 1);
    expect(mayTrade(w, me, c)).toMatchObject({ why: 'talk', said: 'waits' });
    expect(ifWorkLeft(w, me, c)!.block).toBeNull();
    resign(w, c);
    expect(mayTrade(w, me, c)).toEqual({ ok: true });
    badly(w);
    expect(c.effects ?? []).toEqual([]);
  });

  it('nobody else is bound by it, nor in a game where nothing is said', () => {
    const { w, me } = open(), c = led(w, me), other = mkPerson(w).id;
    badly(w);
    resign(w, c);
    expect(mayTrade(w, other, c)).toEqual({ ok: true });
    const old = open();
    old.w.pack.params.publicLife.reach = 'none';
    const theirs = led(old.w, old.me);
    leaveBehind(old.w, theirs, 6, { growthM: -0.01 });
    resign(old.w, theirs);
    expect(mayTrade(old.w, old.me, theirs)).toEqual({ ok: true });
  });
});

describe('whoever comes after them knows it too', () => {
  const passed = (how: 'retires' | 'dies') => {
    const { w, me } = open(), { daughter } = addFamily(w);
    w.persons[daughter]!.birthDay = w.day - 30 * 366;
    const c = led(w, me, { listed: false });
    issueShares(w, c.id, me, 5_000);
    badly(w);
    if (how === 'retires') {
      w.persons[me]!.birthDay = w.day - 71 * 366;
      const terms = retirementTerms(w)!;
      expect(applyCommand(w, { c: 'retire', heirId: daughter, tax: terms.tax })).toEqual({ ok: true });
    } else {
      w.persons[me]!.deathDay = w.day;
      openPassing(w, me, buryDead(w, me));
      expect(applyCommand(w, { c: 'chooseHeir', personId: daughter })).toEqual({ ok: true });
    }
    expect(w.playerId).toBe(daughter);
    return { w, heir: daughter, c: w.companies[c.id]! };
  };
  it.each(['retires', 'dies'] as const)('who was played %s: the heir may not trade until the next accounts, and reads of whom it was said', (how) => {
    const { w, heir, c } = passed(how);
    expect(mayTrade(w, heir, c)).toMatchObject({ ok: false, why: 'talk', said: 'before', day: nextQuarterStart(w.day) });
    expect(companyView(w, heir, c.id).tradingBlock).toMatchObject({ why: 'talk', said: 'before' });
    // Where they lead it, the page of the company says what it loses as well.
    c.ceoId = heir;
    expect(companyFacesView(w, heir, c.id)!.said).toMatchObject([{ who: null, isBefore: true, loss: { lostM: expect.any(Number) }, tradesIso: isoFromDay(nextQuarterStart(w.day)) }]);
    w.day = nextQuarterStart(w.day);
    expect(mayTrade(w, heir, c)).not.toMatchObject({ why: 'talk' });
    expect(companyFacesView(w, heir, c.id)!.said[0]!.tradesIso).toBeNull();
  });
});

describe('who had put money in with the player', () => {
  const holding = (w: World, ...holderIds: Id[]): Id => mkHolding(w, { ceoId: w.playerId!, holders: holderIds.map((id): [Id, number] => [id, 1_000]), cash: 5 * M }).id;
  /** A company the player has founded and leads goes broke, where these had paid for shares. */
  const broke = (payers: (w: World, me: Id) => Id[]) => {
    const { w, me } = open();
    expect(applyCommand(w, { c: 'foundCompany', sectorId: 'moda', name: 'Verde Oro', capital: 100_000_00, lead: null, poolPermille: 0, logo: null }).ok).toBe(true);
    const mine = Object.values(w.companies).find(({ name }) => name === 'Verde Oro')!;
    mine.stage = 'growth';
    for (const id of payers(w, me)) { issueShares(w, mine.id, id, 100); notePaid(w, mine.id, id, 100, 50_000_00); }
    endCompany(w, mine.id, 'bankrupt');
    return { kinds: factsOf(w).map(({ kind }) => kind), others: w.news.filter(({ kind }) => kind === 'bankrupt').at(-1)!.data.others };
  };
  it('are not the player, nor a holding that is all theirs, by however many levels: it is only a company they led', () => {
    expect(broke((w, me) => [holding(w, me)])).toEqual({ kinds: ['bankruptcy'], others: undefined });
    expect(broke((w, me) => [holding(w, holding(w, me))])).toEqual({ kinds: ['bankruptcy'], others: undefined });
    expect(broke(() => [])).toEqual({ kinds: ['bankruptcy'], others: undefined });
  });
  it('are anybody else: whoever has paid, or has a part of the holding that has', () => {
    expect(broke((w) => [mkPerson(w).id])).toEqual({ kinds: ['ruinedPartners'], others: 1 });
    expect(broke((w, me) => [holding(w, me), mkPerson(w).id])).toEqual({ kinds: ['ruinedPartners'], others: 1 });
    expect(broke((w, me) => [holding(w, me, mkPerson(w).id)])).toEqual({ kinds: ['ruinedPartners'], others: 1 });
  });
});

it('what has been said never keeps a game from being saved: the oldest goes, and what is still going on stays', () => {
  const { w, me } = open(), { publicLife } = w.player!;
  // Said long ago, sixty times; and the last, which is not the last to have been written, this very year.
  for (let i = 0; i < 60; i++) publicLife.told[`dismissal:${1_000 + i}`] = w.day - 365 * (70 - i);
  publicLife.told['dismissal:1000'] = addMonths(w.day, -14);
  const gone = led(w, me);
  issueShares(w, gone.id, me, 500);
  endCompany(w, gone.id, 'bankrupt');
  for (let i = 0; i < 14 && Object.keys(w.player!.lifeCards).length === 0; i++) { w.day = addMonths(w.day - ymd(w.day).d + 1, 1); stepTalkMonth(w); }
  expect(Object.keys(publicLife.told)).toHaveLength(60);
  expect(publicLife.told['dismissal:1001']).toBeUndefined();
  expect(Object.keys(publicLife.told)).toEqual(expect.arrayContaining(['dismissal:1000', 'dismissal:1002', `bankruptcy:${gone.id}`]));
  expect(problemsInSave(w)).toEqual([]);
  expect(serialize(deserialize(serialize(w)))).toBe(serialize(w));
  // However many there were, as in a game in which nobody had counted them.
  const full = Object.fromEntries(Array.from({ length: 90 }, (_, i) => [`dismissal:${2_000 + i}`, w.day - 400 - i]));
  Object.assign(publicLife, { told: { ...full, [`bankruptcy:${gone.id}`]: w.day } });
  w.player!.lifeCards = {};
  w.day = addMonths(w.day - ymd(w.day).d + 1, 13);
  const other = led(w, me);
  issueShares(w, other.id, me, 500);
  endCompany(w, other.id, 'bankrupt');
  for (let i = 0; i < 14 && Object.keys(w.player!.lifeCards).length === 0; i++) { w.day = addMonths(w.day, 1); stepTalkMonth(w); }
  expect(Object.keys(publicLife.told)).toHaveLength(60);
  expect(publicLife.told[`bankruptcy:${other.id}`]).toBe(w.day);
});
