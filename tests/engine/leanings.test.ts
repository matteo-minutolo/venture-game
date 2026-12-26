/** What an opinion of the player moves, and awe of them; never against a clear interest, nor below or above what somebody thinks something is worth; and that it is told when it did. */
import { describe, expect, it } from 'vitest';
import { note } from '../../src/engine/bonds';
import { issueShares } from '../../src/engine/captable';
import { castVote, holderFavours, openMotion } from '../../src/engine/governance';
import { aiEstimateValue, chooseTicket } from '../../src/engine/investors';
import { stepJobsDay } from '../../src/engine/jobs';
import { balance, transfer } from '../../src/engine/ledger';
import { aiBoardVote } from '../../src/engine/meetings';
import { salaryFor } from '../../src/engine/pay';
import { applyCommand, stepPlayerDay } from '../../src/engine/player';
import { buyersPart } from '../../src/engine/playerBooks';
import { hash01 } from '../../src/engine/rng';
import { openRound } from '../../src/engine/rounds';
import { damageIn } from '../../src/engine/saveDamage';
import { deserialize, serialize } from '../../src/engine/save';
import { readMarks } from '../../src/engine/marks';
import { leanOf } from '../../src/engine/sways';
import { appeal, appointCeo, candidatesFor, hireExec, stepTeamMonth } from '../../src/engine/team';
import { advanceDays } from '../../src/engine/tick';
import { WORLD } from '../../src/engine/types';
import type { Id, World } from '../../src/engine/types';
import { newsView } from '../../src/engine/views';
import { motionView } from '../../src/engine/views/motions';
import { mkBoard, mkCompany, mkInvestor, mkPerson, mkTeam, smallWorld, withPlayer } from './helpers';

const scene = (world?: World) => {
  const w = withPlayer('large', world === undefined ? {} : { world });
  const me = w.playerId!;
  w.persons[me]!.traits = [];
  // As famous as the others, so that nobody is in awe of anybody.
  w.persons[me]!.repIndustry = 0.25;
  transfer(w, WORLD, me, 1_000_000_000_00, 'seed');
  return { w, me };
};
const thinks = (w: World, id: Id, opinion: number): Id => {
  if (opinion !== 0) note(w, id, w.playerId!, 'event', undefined, { weight: opinion, cardId: 'x' });
  return id;
};
const plain = (w: World, opinion = 0, skill = 0.5): Id => thinks(w, mkPerson(w, { traits: [], repIndustry: 0.25, skill }).id, opinion);
/** For, against and with no opinion. */
const three = <T>(of: (opinion: number) => T): [T, T, T] => [of(100), of(-100), of(0)];

describe('a vote', () => {
  /** How many of so many shareholders would send away who leads a company that does badly, or not so badly. */
  const against = (opinion: number, whom: 'player' | 'other', inTrouble = true) => {
    let yes = 0;
    for (let i = 0; i < 120; i++) {
      const { w, me } = scene();
      const c = mkCompany(w, { distressMonths: inTrouble ? 3 : 0 });
      w.seed = i;
      const boss = whom === 'player' ? me : plain(w, 0, 0.05 + 0.3 * hash01(i));
      if (whom === 'player') w.persons[me]!.abilities = Array(10).fill(0.05 + 0.3 * hash01(i));
      c.ceoId = boss;
      const holder = plain(w, opinion);
      issueShares(w, c.id, holder, 100);
      yes += holderFavours(w, c, { kind: 'replaceCeo', payload: { ceoId: boss }, proposerId: whom === 'player' ? null : me }, holder) ? 1 : 0;
    }
    return yes;
  };

  it('on who is to lead goes with what they think of the player, when it is a matter of opinion', { timeout: 30_000 }, () => {
    const [fond, hostile, none] = three((opinion) => against(opinion, 'player'));
    expect(fond).toBeLessThan(none - 10);
    expect(hostile).toBeGreaterThan(none + 10);
    // And on somebody else, with the player who asks for it.
    const [with_, without, plainly] = three((opinion) => against(opinion, 'other'));
    expect(with_).toBeGreaterThan(plainly + 10);
    expect(without).toBeLessThan(plainly - 10);
  });

  it('never goes against a clear interest: nobody is sent away from a company that is well', { timeout: 30_000 }, () => {
    expect(three((opinion) => against(opinion, 'player', false))).toEqual([0, 0, 0]);
    expect(three((opinion) => against(opinion, 'other', false))).toEqual([0, 0, 0]);
  });

  it('of a board never gives the player a company that is well out of friendship, nor for their fame (R183)', () => {
    const taken = (opinion: number, inTrouble: boolean, fame = 0.25) => {
      let n = 0;
      for (let i = 0; i < 30; i++) {
        const { w, me } = scene();
        w.seed = 1_000 + i;
        w.persons[me]!.repIndustry = fame;
        // Half a star better than who leads it.
        w.persons[me]!.abilities = Array(10).fill(0.625);
        const boss = plain(w);
        const c = mkCompany(w, { ceoId: boss, stage: 'mature', distressMonths: inTrouble ? 3 : 0 });
        const directors = Array.from({ length: 4 }, () => plain(w, opinion));
        mkBoard(w, c, [...directors, me]);
        const m = openMotion(w, c.id, 'replaceCeo', me, { ceoId: boss, successorId: me }, { atNextMeeting: true });
        if (directors.filter((id) => aiBoardVote(w, m, id) === 'yes').length >= 2) n += 1;
      }
      return n;
    };
    expect([taken(100, false), taken(100, false, 1), taken(0, false, 1)]).toEqual(Array(3).fill(taken(0, false)));
    // Where it goes badly a friend is given the benefit of the doubt.
    expect(taken(100, true)).toBeGreaterThan(taken(0, true) + 5);
    expect(taken(0, true, 1)).toBe(taken(0, true));
  });

  it('of who sells their company to the player: a little less will do, and never less than they think it is worth', () => {
    const least = (opinion: number, founder: boolean) => {
      const { w, me } = scene();
      const c = mkCompany(w, { stage: 'mature', employees: 10, foundedDay: founder ? w.day : w.day - 900 });
      transfer(w, WORLD, c.id, 5_000_000_00, 'seed');
      const holder = plain(w, opinion);
      issueShares(w, c.id, holder, 1_000);
      if (founder) c.ceoId = holder;
      const worth = aiEstimateValue(w, holder, c.id) / c.sharesOutstanding;
      const says = (part: number) => holderFavours(w, c, { kind: 'acquisition', payload: { pricePerShare: part * worth, acquirerId: me }, proposerId: me }, holder);
      let part = 0.9;
      while (!says(part)) part += 0.001;
      return part;
    };
    const [fond, hostile, none] = three((opinion) => least(opinion, true));
    expect(fond).toBeLessThan(none);
    expect(hostile).toBeGreaterThan(none);
    // Somebody with no reason to want more than it is worth takes that, and no less for a friend.
    expect(least(100, false)).toBeCloseTo(1, 2);
  });

  it('is noted if it would have gone otherwise, told with the outcome, and kept by a save', { timeout: 30_000 }, () => {
    let found = 0;
    for (let seed = 0; seed < 60 && found === 0; seed++) {
      const { w, me } = scene(smallWorld(760, 0.02));
      w.seed = seed;
      const c = mkCompany(w, { distressMonths: 3, stage: 'mature', name: 'Alfa', ceoId: plain(w, 0, 0.2) });
      const holder = plain(w, 100);
      issueShares(w, c.id, holder, 400);
      issueShares(w, c.id, me, 400);
      issueShares(w, c.id, plain(w), 100);
      const m = openMotion(w, c.id, 'replaceCeo', me, { ceoId: c.ceoId });
      // Said beforehand, as far as the player can tell.
      expect(motionView(w, me, m).leanings).toMatchObject([{ who: { id: holder, isPerson: true }, way: 'helped', why: 'opinion' }]);
      expect(motionView(w, WORLD, m)).not.toHaveProperty('leanings');
      castVote(w, m.id, me, 'yes');
      advanceDays(w, 2);
      if (!m.leans?.some(({ who }) => who === holder)) continue;
      found += 1;
      expect(m.votes[holder]).toBe('yes');
      const mark = { who: { id: holder }, way: 'helped', why: 'opinion' };
      expect(motionView(w, me, m).leans).toMatchObject([mark]);
      const [told] = newsView(w, me, 0, 10, true, ['motionResolved']).rows;
      expect(told!.marks).toMatchObject([{ what: 'vote', ...mark }]);
      expect(told!.data).not.toHaveProperty('marks');
      expect(newsView(w, WORLD, 0, 10, false, ['motionResolved']).rows.every((row) => row.marks === undefined)).toBe(true);
      expect(deserialize(serialize(w)).motions[m.id]).toEqual(m);
      m.leans![0]!.why = 'x' as never;
      expect(damageIn(w).join()).toContain('.leans');
    }
    expect(found).toBe(1);
  });

  it('of a director follows the same rules, and what is about nobody they know does not move', () => {
    const chosen = (opinion: number, fame: number) => {
      const { w, me } = scene();
      const c = mkCompany(w, { stage: 'mature' });
      const [chair, director] = [mkPerson(w, { repIndustry: 0.5, traits: [] }).id, plain(w, opinion)];
      mkBoard(w, c, [chair, director, me], chair);
      w.persons[me]!.repIndustry = fame;
      const m = openMotion(w, c.id, 'electChair', me, { personId: me }, { atNextMeeting: true });
      return aiBoardVote(w, m, director);
    };
    expect(three((opinion) => chosen(opinion, 0.4))).toEqual(['yes', 'no', 'no']);
    expect(three((opinion) => chosen(opinion, 0.6))).toEqual(['yes', 'no', 'yes']);
    // Much less famous, or much more: a friend, or an enemy, makes no difference.
    expect(three((opinion) => chosen(opinion, 0.1))).toEqual(['no', 'no', 'no']);
    expect(three((opinion) => chosen(opinion, 0.9))).toEqual(['yes', 'yes', 'yes']);
  });
});

describe('a price', () => {
  it('ten thousand deals: nobody sells for less than they think the shares are worth, nor pays more', () => {
    const { w, me } = scene();
    const c = mkCompany(w, { stage: 'mature', employees: 10, foundedDay: w.day - 900 });
    transfer(w, WORLD, c.id, 5_000_000_00, 'seed');
    w.persons[me]!.repIndustry = 1;
    const sellers = Array.from({ length: 50 }, (_, i) => {
      const id = plain(w, Math.round(200 * hash01(i, 1) - 100));
      issueShares(w, c.id, id, 1_000);
      return id;
    });
    for (let i = 0; i < 10_000; i++) {
      const seller = sellers[i % 50]!;
      const usual = hash01(i, 2);
      const part = buyersPart(w, me, seller, usual);
      expect(part).toBeLessThanOrEqual(1);
      expect(1 - part).toBeGreaterThanOrEqual((1 - usual) / 2 - 1e-9);
      expect(1 - part).toBeLessThanOrEqual(1.5 * (1 - usual) + 1e-9);
      const worth = aiEstimateValue(w, seller, c.id) / c.sharesOutstanding;
      const pricePerShare = Math.ceil(worth * (0.5 + 0.5 * hash01(i, 3))) - 1;
      expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: c.id, sellerId: seller, shares: 1, pricePerShare })).toEqual({ ok: true });
      Object.values(w.player!.offers)[0]!.decidesDay = w.day;
      stepPlayerDay(w);
      if (c.shares[me] !== undefined) throw new Error(`sold at ${pricePerShare}, worth ${worth}`);
      w.news = [];
    }
  }, 60_000);

  it('asked by a seller goes from half as much on top to half as much again, and the deal says so', () => {
    const { min, max } = { min: 0.1, max: 0.3 };
    const asked = (opinion: number) => {
      const { w, me } = scene();
      const c = mkCompany(w, { stage: 'mature', employees: 10, foundedDay: w.day - 900 });
      transfer(w, WORLD, c.id, 5_000_000_00, 'seed');
      const seller = plain(w, opinion);
      issueShares(w, c.id, seller, 1_000);
      const worth = aiEstimateValue(w, seller, c.id) / c.sharesOutstanding;
      for (let part = 1; ; part += 0.002) {
        applyCommand(w, { c: 'offerBuyPrivate', companyId: c.id, sellerId: seller, shares: 1, pricePerShare: Math.ceil(part * worth) });
        Object.values(w.player!.offers)[0]!.decidesDay = w.day;
        stepPlayerDay(w);
        const entry = w.news.at(-1)!;
        if (c.shares[me] !== undefined) return { part, marks: readMarks(entry) };
      }
    };
    const [fond, hostile, none] = three(asked);
    expect(none.part - 1).toBeGreaterThan(min);
    expect(none.part - 1).toBeLessThan(max);
    expect((fond.part - 1) / (none.part - 1)).toBeCloseTo(1 - 0.5 * 0.7, 1);
    expect((hostile.part - 1) / (none.part - 1)).toBeCloseTo(1 + 0.5 * 0.7, 1);
    expect(fond.marks).toMatchObject([{ what: 'price', way: 'helped', why: 'opinion' }]);
    expect(none.marks).toEqual([]);
    // That it cost more is told whatever the price was, so that it does not tell how near it came to what they wanted.
    expect(hostile.marks).toMatchObject([{ what: 'price', way: 'hurt', why: 'opinion' }]);
    const refused = (opinion: number, part: number) => {
      const { w } = scene();
      const c = mkCompany(w, { stage: 'mature', employees: 10, foundedDay: w.day - 900 });
      transfer(w, WORLD, c.id, 5_000_000_00, 'seed');
      const seller = plain(w, opinion);
      issueShares(w, c.id, seller, 1_000);
      const pricePerShare = Math.ceil(part * aiEstimateValue(w, seller, c.id) / c.sharesOutstanding);
      applyCommand(w, { c: 'offerBuyPrivate', companyId: c.id, sellerId: seller, shares: 1, pricePerShare });
      Object.values(w.player!.offers)[0]!.decidesDay = w.day;
      stepPlayerDay(w);
      const entry = w.news.at(-1)!;
      expect(entry.kind).toBe('pendingCancelled');
      return readMarks(entry).map(({ way }) => way);
    };
    expect([refused(-100, 0.4), refused(-100, 1.05), refused(100, 0.4), refused(0, 0.4)]).toEqual([['hurt'], ['hurt'], [], []]);
  });
});

describe('who works for the player', () => {
  const led = (opinion: number, skill: number, traits: string[] = [], reach = 0.5) => {
    const { w, me } = scene();
    const c = mkCompany(w, { stage: 'early' });
    issueShares(w, c.id, me, 1_000);
    appointCeo(w, c, me, 'retired');
    // It draws those worth no more than that, from 0 to 1.
    w.pack.params.team.appeal.slack = reach - appeal(w, c);
    const id = thinks(w, mkPerson(w, { traits, repIndustry: 0.25, skill }).id, opinion);
    w.talent = [id];
    return { w, me, c, id };
  };

  it('comes from a little further if they think well of them, from less far if not, and asks for a little less or more', () => {
    /** How little a company may draw for somebody of that worth to come, in hundredths. */
    const least = (opinion: number) => {
      for (let reach = 0; ; reach += 1) { const { w, me, c, id } = led(opinion, 0.5, [], reach / 100); if (candidatesFor(w, c, 'finance', me).includes(id)) return reach; }
    };
    const [fond, hostile, none] = three(least);
    expect(none - fond).toBeCloseTo(8 * 0.7, -0.5);
    expect(hostile - none).toBeCloseTo(8 * 0.7, -0.5);
    const pay = (opinion: number) => { const { w, c, id } = led(opinion, 0.4); return salaryFor(w, c, id, 'finance'); };
    const [less, more, usual] = three(pay);
    expect(less / usual).toBeCloseTo(1 - 0.08 * 0.7, 3);
    expect(more / usual).toBeCloseTo(1 + 0.08 * 0.7, 3);
  });

  it('is told when somebody comes who would not have, and it is noted when somebody goes who would have stayed', () => {
    let came = 0;
    for (let reach = 0; reach < 1; reach += 0.01) {
      const { w, me, c, id } = led(100, 0.5, [], reach);
      if (!candidatesFor(w, c, 'finance', me).includes(id)) continue;
      hireExec(w, c, 'finance', id, false);
      came += readMarks([...w.news].reverse().find(({ kind }) => kind === 'execHired')!).length;
    }
    expect(came).toBeGreaterThan(3);
    expect(came).toBeLessThan(8);
    const { w, c } = led(0, 0.5);
    transfer(w, WORLD, c.id, 100_000_000_00, 'seed');
    w.player!.delegated[c.id] = { hiring: false } as never;
    let [went, noted] = [0, 0];
    for (let i = 0; i < 4_000; i++) {
      c.execs = { product: null, commercial: null, operations: null, finance: null };
      // Nobody keeps in mind more than so many enemies.
      w.bonds = {};
      const who = plain(w, -100);
      hireExec(w, c, 'finance', who, false);
      w.news = [];
      stepTeamMonth(w, c);
      const left = w.news.find(({ kind, personId }) => kind === 'execLeft' && personId === who);
      if (left === undefined) continue;
      went += 1;
      const [sway] = readMarks(left);
      if (sway !== undefined) {
        noted += 1;
        expect(sway).toEqual({ what: 'team', who, way: 'hurt', why: 'opinion' });
      }
    }
    // About one in seven of those who go: a quarter more by the most that anybody can be against the player.
    expect(noted / went).toBeGreaterThan(0.05);
    expect(noted / went).toBeLessThan(0.3);
  }, 60_000);

  it('who would come and for how much never tells of a trait that is not known', () => {
    const told = (traits: string[], reach: number) => {
      const { w, me, c, id } = led(20, 0.5, traits, reach);
      return [candidatesFor(w, c, 'finance', me).includes(id), salaryFor(w, c, id, 'finance')];
    };
    for (let reach = 0.3; reach < 0.7; reach += 0.01) expect(told(['generoso', 'conviviale'], reach)).toEqual(told(['schietto', 'instancabile'], reach));
  });
});

it('an answer to who asks for a post leans on what who leads the company thinks of them', () => {
  const answers = (opinion: number) => {
    let [yes, told] = [0, 0];
    for (let i = 0; i < 80; i++) {
      const { w, me } = scene();
      const boss = plain(w, opinion);
      const c = mkCompany(w, { stage: 'growth', ceoId: boss });
      mkTeam(w, c);
      c.execs.finance = null;
      transfer(w, WORLD, c.id, 100_000_000_00, 'seed');
      w.persons[me]!.abilities = Array(10).fill(0.4 + 0.6 * hash01(i));
      w.seed = i;
      w.talent = [plain(w), plain(w)];
      expect(applyCommand(w, { c: 'applyFor', post: { companyId: c.id, kind: 'cLevel', area: 'finance' } })).toEqual({ ok: true });
      w.day = Object.values(w.player!.applications)[0]!.answersDay;
      stepJobsDay(w);
      const entry = [...w.news].reverse().find(({ kind }) => kind === 'applicationAnswered')!;
      yes += entry.data.outcome === 'accepted' ? 1 : 0;
      const [sway] = readMarks(entry);
      if (sway === undefined) continue;
      told += 1;
      expect(sway).toEqual({ what: 'post', who: boss, way: entry.data.outcome === 'accepted' ? 'helped' : 'hurt', why: 'opinion' });
    }
    return { yes, told };
  };
  const [fond, hostile, none] = three(answers);
  expect(fond.yes).toBeGreaterThan(none.yes);
  expect(hostile.yes).toBeLessThan(none.yes);
  expect(fond.told).toBe(fond.yes - none.yes);
  expect(hostile.told).toBe(none.yes - hostile.yes);
  expect(none.told).toBe(0);
}, 30_000);

it('an evening with a friend costs no post: who chooses does not count what life takes of their time for a month', () => {
  const answers = (busy: number) => Array.from({ length: 60 }, (_, i) => {
    const { w, me } = scene();
    // One post that takes half of what anybody can do, and another like it asked for.
    hireExec(w, mkCompany(w, { stage: 'growth', ceoId: plain(w) }), 'finance', me, false);
    const c = mkCompany(w, { stage: 'growth', ceoId: plain(w) });
    mkTeam(w, c);
    c.execs.finance = null;
    transfer(w, WORLD, c.id, 100_000_000_00, 'seed');
    w.persons[me]!.abilities = Array(10).fill(0.3 + 0.6 * hash01(i));
    w.seed = i;
    w.talent = [plain(w), plain(w)];
    if (busy > 0) w.player!.lifeBusy = [{ points: busy, until: w.day + 400, defId: null, personId: null }];
    expect(applyCommand(w, { c: 'applyFor', post: { companyId: c.id, kind: 'cLevel', area: 'finance' } })).toEqual({ ok: true });
    w.day = Object.values(w.player!.applications)[0]!.answersDay;
    stepJobsDay(w);
    return [...w.news].reverse().find(({ kind }) => kind === 'applicationAnswered')!.data.outcome;
  });
  const free = answers(0);
  expect(new Set(free)).toEqual(new Set(['accepted', 'refused']));
  expect(answers(20)).toEqual(free);
});

it('who puts money in a company of the player wants a little less on top, or a little more, and never less than nothing', () => {
  const most = (opinion: number, choosiness: number) => {
    const { w, me } = scene();
    const c = mkCompany(w, { stage: 'early', employees: 10, revenueM: 100_000_00 });
    transfer(w, WORLD, c.id, 5_000_000_00, 'seed');
    issueShares(w, c.id, me, 1_000);
    c.ceoId = me;
    const angel = plain(w, opinion);
    transfer(w, WORLD, angel, 1_000_000_00, 'seed');
    const profile = mkInvestor(w, angel);
    const round = openRound(w, c.id, 1_000_000_00);
    round.pricePerShare = 1;
    while (chooseTicket(w, profile, round, choosiness) !== null) round.pricePerShare += Math.ceil(round.pricePerShare / 500);
    return round.pricePerShare;
  };
  const [fond, hostile, none] = three((opinion) => most(opinion, 1));
  expect(none / fond).toBeCloseTo((1.25 - 0.15 * 0.7) / 1.25, 1);
  expect(none / hostile).toBeCloseTo((1.25 + 0.15 * 0.7) / 1.25, 1);
  // With nothing on top to give up, a friend pays no more than anybody.
  expect(most(100, 0)).toBe(most(0, 0));
});

it('nothing is told that goes against what the player can see', () => {
  const { w, me } = scene();
  const { id } = mkPerson(w, { traits: ['conviviale', 'generoso'], repIndustry: 0.25 });
  note(w, id, me, 'votedAgainst');
  // They like the player a little, for how they are, which the player does not know: they see only that they voted against them.
  const measure = (by: number) => () => by * Math.sign(balance(w, me));
  expect(leanOf(w, id, measure(1))).toBeNull();
  expect(leanOf(w, me, measure(1))).toBeNull();
});
