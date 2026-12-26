/** That the game says when a trait of the player has counted: only when it has, which one, which way, and about how much. */
import { describe, expect, it } from 'vitest';
import { abilityOf } from '../../src/engine/abilities';
import { dayFromIso, ymd } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { monthlyCosts, stepCompanyMonth } from '../../src/engine/financials';
import { fameOf, onCompanyEvent, bumpFame } from '../../src/engine/fame';
import { minCapital } from '../../src/engine/founding';
import { openMotion } from '../../src/engine/governance';
import { aiEstimateValue } from '../../src/engine/investors';
import { balance, transfer } from '../../src/engine/ledger';
import { traitYearOf } from '../../src/engine/marks';
import { EXEC_AREAS } from '../../src/engine/pay';
import { applyCommand, stepPlayerDay } from '../../src/engine/player';
import { deserialize, serialize } from '../../src/engine/save';
import { courseOffers, stepStudyDay } from '../../src/engine/study';
import { appointCeo, hireExec, stepTeamMonth } from '../../src/engine/team';
import { advanceDay } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Company, World } from '../../src/engine/types';
import type { TraitMark } from '../../src/engine/viewTypes';
import { candidatesView, careerView } from '../../src/engine/views/career';
import { dealsView, newsView } from '../../src/engine/views';
import { stepBidsMonth } from '../../src/engine/bids';
import { asBeforeCharacters, mkBoard, mkCompany, mkFund, mkInvestor, mkPerson, mkWorld, smallWorld, withPlayer } from './helpers';

/** The player, with those traits, leads a company that has money and holds part of it. */
function leading(traits: string[], over: Partial<Company> = {}, w = withPlayer('large')): { w: World; c: Company; me: number } {
  const me = w.playerId!;
  w.persons[me]!.traits = traits;
  const c = mkCompany(w, { ceoId: mkPerson(w, { traits: [] }).id, stage: 'growth', revenueM: 500_000_00, costsM: 400_000_00, employees: 30, foundedDay: w.day - 1000, ...over });
  issueShares(w, c.id, me, 1_000);
  transfer(w, WORLD, c.id, 50_000_000_00, 'seed');
  appointCeo(w, c, me, 'retired');
  return { w, c, me };
}
/** Two years of accounts, without which nobody would say what the company is worth. */
function withAccounts(w: World, c: Company): Company {
  for (let i = 24; i > 0; i--) c.history.push({ day: w.day - i * 30, revenue: c.revenueM, profit: c.revenueM - c.costsM, cash: 1_000_000_00, valuation: 0 });
  transfer(w, WORLD, c.id, 5_000_000_00, 'seed');
  return c;
}
const marksIn = (w: World, kind: string): TraitMark[] | undefined => newsView(w, w.playerId!, 0, 500, false).rows.find((row) => row.kind === kind)?.marks?.filter((mark): mark is TraitMark => 'trait' in mark);

const settledIn = (w: World) => w.news.filter(({ kind }) => kind === 'setbackSettled').at(-1)!;

describe('a setback', () => {
  const settled = (traits: string[], bad: boolean, effects: object[], option: object = {}) => {
    const { w, c } = leading(traits);
    Object.assign(w.pack.params.setbacks, { byAbility: 0, byArea: 0, range: [0, 1] });
    w.pack.setbacks = [{ id: 'prova', area: 'lead', stages: ['growth'], needs: [], weight: 1, prudent: 0, options: [{ base: 0.5, always: [], good: effects, bad: effects, ...option }] }] as never;
    for (let day = 0; day < 90; day++) {
      const copy = structuredClone(w);
      copy.day += day;
      copy.setbacks[1] = { id: 1, companyId: c.id, def: 'prova', openedDay: copy.day, deadlineDay: copy.day + 14 };
      const before = balance(copy, c.id);
      expect(applyCommand(copy, { c: 'answerSetback', setbackId: 1, option: 0 })).toEqual({ ok: true });
      const entry = settledIn(copy);
      if ((entry.data.result === 'bad') === bad) return { w: copy, marks: marksIn(copy, 'setbackSettled'), change: balance(copy, c.id) - before };
    }
    throw new Error('it never ends like that');
  };
  const cost = [{ k: 'cash', monthsOfCosts: -1 }];

  it('says which trait has moved how it ended, which way and about how much money', () => {
    // The same effect either way: the spread comes to nothing, and nothing is said.
    expect(settled(['temerario'], true, cost).marks).toBeUndefined();
    const only = (traits: string[], bad: boolean) => {
      const { w, c } = leading(traits);
      Object.assign(w.pack.params.setbacks, { byAbility: 0, byArea: 0, range: [0, 1] });
      w.pack.setbacks = [{ id: 'prova', area: 'lead', stages: ['growth'], needs: [], weight: 1, prudent: 0, options: [{ base: 0.5, always: [], good: [{ k: 'cash', monthsOfCosts: 1 }], bad: cost }] }] as never;
      for (let day = 0; day < 90; day++) {
        const copy = structuredClone(w);
        copy.day += day;
        copy.setbacks[1] = { id: 1, companyId: c.id, def: 'prova', openedDay: copy.day, deadlineDay: copy.day + 14 };
        const before = balance(copy, c.id);
        applyCommand(copy, { c: 'answerSetback', setbackId: 1, option: 0 });
        if ((settledIn(copy).data.result === 'bad') === bad) return { copy, change: balance(copy, c.id) - before, marks: marksIn(copy, 'setbackSettled') };
      }
      throw new Error('it never ends like that');
    };
    for (const bad of [true, false]) {
      const plain = only([], bad);
      expect(plain.marks).toBeUndefined();
      for (const trait of ['temerario', 'prudente']) {
        const { change, marks, copy } = only([trait], bad);
        const by = change - plain.change;
        expect(Math.abs(by)).toBeGreaterThan(1_000_00);
        expect(marks).toEqual([{ trait, what: 'setback', way: by > 0 ? 'helped' : 'hurt', size: expect.any(String), cents: Math.abs(by) }]);
        expect(traitYearOf(copy, copy.playerId!)?.lines[0]).toMatchObject({ trait, what: 'setback', amount: 1, cents: Math.abs(by) });
      }
    }
  });

  it('names the trait that has opened the choice they took, once, by how it ended', () => {
    const own = (traits: string[], bad: boolean, option: object) => settled(traits, bad, cost, option).marks;
    for (const bad of [true, false]) {
      const way = bad ? 'hurt' : 'helped';
      expect(own(['metodico'], bad, { trait: 'metodico' })).toEqual([{ trait: 'metodico', what: 'setback', way, size: 'some' }]);
      // What it also does to the outcome is not told a second time, nor the other way round.
      const marks = own(['prudente', 'metodico'], bad, { trait: 'prudente', good: [], bad: cost });
      expect(marks).toMatchObject([{ trait: 'prudente', what: 'setback', way }]);
      if (bad) expect(marks![0]).not.toHaveProperty('cents');
    }
  });

  it('names a trait that has made its fame count more, too', () => {
    expect(settled(['carismatico'], true, [{ k: 'fame', delta: -0.05 }]).marks).toMatchObject([{ trait: 'carismatico', what: 'fame', way: 'hurt' }]);
    expect(settled(['schivo'], true, [{ k: 'fame', delta: -0.05 }]).marks).toMatchObject([{ trait: 'schivo', what: 'fame', way: 'helped' }]);
    expect(settled(['carismatico'], true, [{ k: 'fame', delta: -0.001 }]).marks).toBeUndefined();
  });
});

describe('a deal', () => {
  /** An offer for shares of a private company, at so many times what the seller thinks they are worth. */
  const offered = (traits: string[], times: number) => {
    const w = withPlayer('large');
    const me = w.playerId!;
    w.persons[me]!.traits = traits;
    const seller = mkPerson(w, { traits: [] });
    const c = withAccounts(w, mkCompany(w, { ceoId: mkPerson(w, { traits: [] }).id, stage: 'mature', revenueM: 500_000_00, costsM: 400_000_00, employees: 30, foundedDay: w.day - 3000 }));
    issueShares(w, c.id, seller.id, 900_000);
    issueShares(w, c.id, mkPerson(w).id, 100_000);
    transfer(w, WORLD, me, 1_000_000_000_00, 'seed');
    const pricePerShare = Math.round((aiEstimateValue(w, seller.id, c.id) / c.sharesOutstanding) * times);
    expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: c.id, sellerId: seller.id, shares: 1_000, pricePerShare })).toEqual({ ok: true });
    const waiting = dealsView(w, me).myOffers[0]!;
    while (Object.keys(w.player!.offers).length > 0) { w.day++; stepPlayerDay(w); }
    const bought = (c.shares[me] ?? 0) > 0;
    return { w, bought, waiting, marks: marksIn(w, bought ? 'playerTrade' : 'pendingCancelled') };
  };

  it('says so when a trait has made or lost it, and only then', () => {
    let made = 0, lost = 0;
    for (let times = 1.05; times <= 1.4; times += 0.01) {
      const plain = offered([], times);
      expect(plain.marks).toBeUndefined();
      for (const [trait, way] of [['negoziatore', 'helped'], ['accomodante', 'hurt']] as const) {
        const { bought, marks } = offered([trait], times);
        if (bought === plain.bought) expect(marks).toBeUndefined();
        else {
          expect(marks).toMatchObject([{ trait, way, what: 'price' }]);
          if (bought) { made++; expect(marks![0]!.cents).toBeGreaterThan(0); } else lost++;
        }
      }
    }
    expect(made).toBeGreaterThan(0);
    expect(lost).toBeGreaterThan(0);
  });

  it('says of an offer that waits that the seller takes longer, or less, for how the player is', () => {
    const [slow, fast, plain] = [['paziente'], ['impaziente'], []].map((traits) => offered(traits, 1).waiting);
    expect(plain!.marks).toBeUndefined();
    const days = (one: typeof plain) => dayFromIso(one!.decidesIso);
    for (const [one, trait, way] of [[slow, 'paziente', 'hurt'], [fast, 'impaziente', 'helped']] as const) {
      if (Math.abs(days(one) - days(plain)) >= 2) expect(one!.marks).toMatchObject([{ trait, way, what: 'wait' }]);
      else expect(one!.marks).toBeUndefined();
    }
    expect([slow, fast].some((one) => one!.marks !== undefined)).toBe(true);
  });

  /** A month in which a fund may bid for the player's fifth of a company; with the same luck for every `seed`. */
  const bidFor = (traits: string[], seed: number, perYear: number) => {
    const w = withPlayer('large');
    const me = w.playerId!;
    w.persons[me]!.traits = traits;
    w.pack.params.model.bids = { perYear, perStar: 0, price: [0.6, 0.95], days: 14 };
    const boss = mkPerson(w, { traits: [] }).id;
    const c = mkCompany(w, { ceoId: boss, foundedDay: w.day - 3000 });
    issueShares(w, c.id, boss, 800_000);
    issueShares(w, c.id, me, 200_000);
    transfer(w, WORLD, c.id, 100_000_000_00, 'seed');
    const fund = mkFund(w).id;
    mkInvestor(w, fund, { ticketMin: 100_000_00, ticketMax: 2_000_000_00 });
    transfer(w, WORLD, fund, 50_000_000_00, 'seed');
    w.rng = { a: Math.imul(seed, 2_654_435_761) >>> 0, b: 2, c: 3, d: 4 };
    stepBidsMonth(w);
    return { w, me, bid: dealsView(w, me).bids[0] };
  };

  it('says of a bid that its price is better or worse, and about how much money that makes', () => {
    let [told, near] = [0, 0];
    for (let seed = 1; seed <= 30; seed++) {
      const plain = bidFor([], seed, 12).bid!;
      expect(plain.marks).toBeUndefined();
      expect(bidFor(['metodico'], seed, 12).bid!.marks).toBeUndefined();
      for (const [trait, way] of [['negoziatore', 'helped'], ['accomodante', 'hurt']] as const) {
        const { w, me, bid } = bidFor([trait], seed, 12);
        const [mark, ...more] = (bid!.marks ?? []).filter((one): one is TraitMark => 'trait' in one);
        expect(more).toEqual([]);
        if (bid!.pricePerShare === plain.pricePerShare) { expect(mark).toBeUndefined(); continue; }
        expect(mark).toMatchObject({ trait, way, what: 'price' });
        const by = Math.abs(bid!.pricePerShare - plain.pricePerShare) * bid!.shares;
        // By what the player can tell: about as much, unless the buyer would go no higher.
        expect(mark!.cents! / by).toBeGreaterThan(0.6);
        if (mark!.cents! / by < 1.4) near++;
        expect(marksIn(w, 'bidReceived')).toEqual([mark]);
        // Half of it sold, half of that; and only what is sold counts in the year.
        expect(traitYearOf(w, me)).toBeNull();
        const shares = Math.floor(bid!.shares / 2);
        expect(applyCommand(w, { c: 'acceptBid', bidId: bid!.id, shares })).toEqual({ ok: true });
        expect(marksIn(w, 'playerTrade')).toMatchObject([{ trait, way, what: 'price', cents: Math.round((mark!.cents! * shares) / bid!.shares) }]);
        expect(traitYearOf(w, me)!.lines).toMatchObject([{ trait, way, what: 'price' }]);
        told++;
      }
    }
    expect(told).toBeGreaterThan(20);
    expect(near / told).toBeGreaterThan(0.75);
  });

  it('says that a bid would not have come, and counts those that have not', { timeout: 60_000 }, () => {
    let [more, fewer] = [0, 0];
    for (let seed = 1; seed <= 150; seed++) {
      const [plain, quick, slow] = [[], ['impaziente'], ['paziente']].map((traits) => bidFor(traits, seed, 6));
      const offers = quick!.bid?.marks?.filter(({ what }) => what === 'offers') ?? [];
      expect(offers.length > 0).toBe(quick!.bid !== undefined && plain!.bid === undefined);
      if (offers.length > 0) { more++; expect(offers).toMatchObject([{ trait: 'impaziente', way: 'helped' }]); }
      const missed = slow!.bid === undefined && plain!.bid !== undefined;
      expect(traitYearOf(slow!.w, slow!.me)?.lines ?? []).toEqual(missed ? [{ trait: 'paziente', what: 'offers', way: 'hurt', amount: 1 }] : []);
      if (missed) fewer++;
    }
    expect(more).toBeGreaterThan(0);
    expect(fewer).toBeGreaterThan(0);
  });
});

describe('the team, votes, fame and courses', () => {
  it('says that somebody has gone who would have stayed, and counts who has stayed for how the player leads', { timeout: 60_000 }, () => {
    let gone = 0, stayed = 0;
    for (let i = 0; i < 150; i++) {
      for (const trait of ['schietto', 'diplomatico', 'metodico']) {
        const { w, c } = leading([trait], {}, withPlayer('large', { world: mkWorld(i + 1) }));
        w.pack.params.team.quitYearly = 6;
        w.player!.delegated[c.id] = {} as never;
        const { id } = mkPerson(w, { traits: [] });
        hireExec(w, c, 'finance', id, false);
        stepTeamMonth(w, c);
        const marks = marksIn(w, 'execLeft');
        const lines = traitYearOf(w, w.playerId!)?.lines.filter(({ what }) => what === 'team') ?? [];
        if (marks !== undefined) { gone++; expect(marks).toMatchObject([{ trait: 'schietto', what: 'team', way: 'hurt' }]); expect(lines).toMatchObject([{ way: 'hurt', amount: 1 }]); }
        else if (lines.length > 0) { stayed++; expect(c.execs.finance?.personId).toBe(id); expect(lines).toMatchObject([{ trait: 'diplomatico', way: 'helped' }]); }
      }
    }
    expect(gone).toBeGreaterThan(0);
    expect(stayed).toBeGreaterThan(0);
  });

  it('says of a vote on what the player asked for that they were followed for how they are', () => {
    const voted = (traits: string[], months: number) => {
      const { w, c, me } = leading(traits, { stage: 'growth', costsM: 200_000_00 });
      for (let i = 0; i < 6; i++) c.history.push({ day: w.day, revenue: 100_000_00, profit: -100_000_00, cash: 0, valuation: 0 });
      transfer(w, c.id, WORLD, balance(w, c.id) - Math.round(months * 100_000_00), 'costs');
      mkBoard(w, c, [me, mkPerson(w, { traits: [] }).id, mkPerson(w, { traits: [] }).id]);
      // How they are counts by what is thought of them, by who knows them.
      for (const { personId } of c.board!.seats) if (personId !== me) w.player!.met[personId] = w.day;
      const m = openMotion(w, c.id, 'capitalIncrease', me, { targetAmount: 1_000_000_00 }, {});
      m.votes[me] = 'yes';
      for (let i = 0; i < 40 && !m.reported; i++) advanceDay(w);
      return marksIn(w, 'motionResolved');
    };
    expect(voted(['accomodante'], 6.1)).toMatchObject([{ trait: 'accomodante', what: 'vote', way: 'helped' }]);
    expect(voted(['accomodante'], 3)).toBeUndefined();
    expect(voted([], 6.1)).toBeUndefined();
  });

  it('says beside a failure that it has cost more fame, or less', () => {
    const failed = (traits: string[]) => {
      const { w, c, me } = leading(traits);
      const before = fameOf(w, me);
      const marks = onCompanyEvent(w, c, 'bankrupt');
      return { marks, lost: before - fameOf(w, me) };
    };
    expect(failed(['carismatico']).marks).toMatchObject([{ trait: 'carismatico', what: 'fame', way: 'hurt' }]);
    expect(failed(['schivo']).marks).toMatchObject([{ trait: 'schivo', what: 'fame', way: 'helped' }]);
    expect(failed(['carismatico']).lost).toBeGreaterThan(failed(['schivo']).lost);
    expect(failed(['metodico']).marks).toEqual([]);
  });

  it('says at the end of a course that they learned more of it, or less; and says beforehand about how much it would leave them', () => {
    const finished = (traits: string[]) => {
      const { w, me } = leading(traits);
      w.persons[me]!.abilities = [0.1, 0.1, 0.1, 0.1, 0.1, 0.9, 0.9, 0.9, 0.9, 0.9];
      transfer(w, WORLD, me, 1_000_000_00, 'seed');
      const offer = courseOffers(w, me).find(({ courseId, ability }) => courseId === 'master' && ability === 'finance')!;
      const { cost, part, raises } = offer;
      expect(applyCommand(w, { c: 'startCourse', courseId: 'master', ability: 'finance', sectorId: null, cost, part, raises })).toEqual({ ok: true });
      const before = abilityOf(w, me, 'finance').now;
      w.day = w.persons[me]!.study!.until;
      stepStudyDay(w);
      return { offer, marks: marksIn(w, 'courseEnded'), stars: (abilityOf(w, me, 'finance').now - before) * 4 };
    };
    const [more, less, plain] = [finished(['studioso']), finished(['istintivo']), finished([])];
    expect(more.marks).toMatchObject([{ trait: 'studioso', what: 'course', way: 'helped' }]);
    expect(less.marks).toMatchObject([{ trait: 'istintivo', what: 'course', way: 'hurt' }]);
    expect(plain.marks).toBeUndefined();
    for (const { offer, stars } of [more, less, plain]) expect(offer.gives).toBe(stars >= 0.35 ? 'half' : stars < 0.1 ? 'little' : 'less');
    expect(plain.offer).toMatchObject({ gives: 'half', nearLimit: false });
  });

  it('says of a course near the limit that it would leave hardly anything', () => {
    const { w, me } = leading([]);
    w.persons[me]!.abilities = [0.5, 0.5, 0.5, 0.5, 0.5, 0.55, 0.55, 0.55, 0.55, 0.55];
    w.persons[me]!.birthDay = w.day - Math.round(50 * 365.2425);
    for (const offer of courseOffers(w, me)) {
      if (offer.ability === null) expect(offer).toMatchObject({ gives: null, nearLimit: false });
      else expect(offer, offer.courseId).toMatchObject({ gives: 'little', nearLimit: true });
    }
  });
});

describe('the year', () => {
  it('adds up what the company spends for how they are, exactly as it does spend it', () => {
    const { w, c, me } = leading(['metodico'], { stage: 'mature' });
    let saved = 0;
    for (let m = 1; m <= 6; m++) {
      w.day = dayFromIso(`2031-0${m + 1}-01`);
      stepCompanyMonth(w, c);
      const sector = w.pack.sectors.find(({ id }) => id === c.sectorId)!;
      const spent = monthlyCosts(w, c, sector);
      w.persons[me]!.traits = [];
      saved += monthlyCosts(w, c, sector) - spent;
      w.persons[me]!.traits = ['metodico'];
    }
    const line = careerView(w, me)!.traitYear!;
    expect(line).toMatchObject({ year: 2031, isOver: false, lines: [{ trait: 'metodico', what: 'costs', way: 'helped' }] });
    expect(Math.abs(line.lines[0]!.amount - saved)).toBeLessThan(saved * 0.02);
    // In the next year it is told whole.
    w.day = dayFromIso('2032-03-10');
    expect(careerView(w, me)!.traitYear).toMatchObject({ year: 2031, isOver: true });
    w.day = dayFromIso('2033-03-10');
    expect(careerView(w, me)!.traitYear).toBeNull();
  });

  it('what 1 January brings belongs to the year that has ended; three things at most, the strongest first; and it is kept in the save', () => {
    const w = withPlayer('large');
    const me = w.playerId!;
    w.persons[me]!.traits = ['carismatico'];
    w.day = dayFromIso('2032-01-01');
    bumpFame(w, me, 0.1);
    expect(traitYearOf(w, me)).toMatchObject({ year: 2031, isOver: true, lines: [{ trait: 'carismatico', what: 'fame', way: 'helped' }] });
    Object.assign(w.player!.traitYears![0]!.sums, { 'avido.costs.helped': 90_000_00, 'avido.vote.hurt': 1, 'metodico.costs.helped': 5_000_000_00, 'metodico.sales.hurt': 1 });
    const { lines } = traitYearOf(w, me)!;
    expect(lines).toHaveLength(3);
    expect(lines[0]).toMatchObject({ trait: 'metodico', what: 'costs' });
    expect(traitYearOf(deserialize(serialize(w)), me)).toEqual(traitYearOf(w, me));
  });

  it('a save with a year that makes no sense is refused', () => {
    for (const wrong of [[{ year: 'x', personId: 1, sums: {} }], [{ year: 2000, personId: 1, sums: { 'a.b.c': -1 } }], {}, [{ year: 2000, personId: 1, sums: { 'metodico.costs': 3 } }]]) {
      const w = withPlayer('large');
      w.player!.traitYears = wrong as never;
      expect(() => deserialize(serialize(w)), JSON.stringify(wrong)).toThrow();
    }
  });

  it('nothing is said, and nothing kept, of who has no such traits, in an old game, or when nobody plays', () => {
    const { w, c } = leading([], { stage: 'early' });
    for (let i = 0; i < 3; i++) stepCompanyMonth(w, c);
    expect(w.player!.traitYears).toBeUndefined();
    const old = leading([], { stage: 'early' }, asBeforeCharacters(withPlayer('large')));
    delete old.w.persons[old.me]!.traits;
    stepCompanyMonth(old.w, old.c);
    expect(old.w.player!.traitYears).toBeUndefined();
  });
});

it('whoever founds a company sees at once a trait of those who would come to its posts, and what they do later shows nobody else', () => {
  const w = withPlayer('large', { world: smallWorld(5, 0.05) });
  const me = w.playerId!;
  while (ymd(w.day).d !== 4) advanceDay(w);
  w.player!.knownTraits = {};
  const { id: sectorId } = w.pack.sectors[0]!;
  expect(applyCommand(w, { c: 'foundCompany', sectorId, name: 'Prova', capital: 2 * minCapital(w, sectorId), lead: null, poolPermille: 0, logo: null })).toMatchObject({ ok: true });
  const c = Object.values(w.companies).find(({ ceoId }) => ceoId === me)!;
  const candidates = EXEC_AREAS.flatMap((area) => candidatesView(w, me, c.id, area));
  expect(candidates.length).toBeGreaterThan(0);
  for (const { traits } of candidates) expect(traits).toHaveLength(1);
  w.player!.knownTraits = {};
  w.day += 5;
  expect(applyCommand(w, { c: 'setLifestyle', level: 1 })).toEqual({ ok: true });
  expect(w.player!.knownTraits).toEqual({});
}, 30_000);
