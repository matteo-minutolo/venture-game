/**
 * What the interface is shown of who governs a company, of persons and of boards: the
 * names, posts, seats, course and fame that everybody knows, skill only as a range of
 * stars, pay for shareholders, and of a board's room only what the observer sits in.
 */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { syncBoard } from '../../src/engine/board';
import { dayFromIso } from '../../src/engine/calendar';
import { issueShares, transferShares } from '../../src/engine/captable';
import { loadDataPack } from '../../src/engine/datapack';
import { fameOf, fameStars } from '../../src/engine/fame';
import { castVote, deferItem, isBoardVoting, openMotion } from '../../src/engine/governance';
import { abilityStars } from '../../src/engine/knowledge';
import { transfer } from '../../src/engine/ledger';
import { addNews } from '../../src/engine/news';
import { addPlayer, applyCommand } from '../../src/engine/player';
import { addRole, seatOf } from '../../src/engine/roles';
import { commit, openRound } from '../../src/engine/rounds';
import { deserialize } from '../../src/engine/save';
import { boardPreviewView, fameRankingView, governanceView } from '../../src/engine/teamViews';
import { advanceDays } from '../../src/engine/tick';
import { COURSES, PUBLIC, WORLD } from '../../src/engine/types';
import type { Cents, Company, Id, World } from '../../src/engine/types';
import {
  companyView, dealsView, decisionsView, headerView, newsView, overviewView, personView, rulesView,
} from '../../src/engine/views';
import { createWorld } from '../../src/engine/worldgen';
import { mkBoard, mkCompany, mkFund, mkPerson, mkTeam, payTeam, PLAYER, runDays, withPlayer, setSkill } from './helpers';

const TOTAL = 100_000;
const give = (w: World, id: Id, cash: Cents) => transfer(w, WORLD, id, cash, 'seed');
const fixture = (name: string) =>
  deserialize(gunzipSync(readFileSync(new URL(`../fixtures/${name}.vgsave`, import.meta.url))).toString('utf8'));
const FIXTURES = ['v1-eaf46b6', 'v2-7c29552', 'v4-5237c85', 'v5-f7bf1d2'];

/** A world with a rich player who spends nothing on living, in the middle of a quarter. */
function world(): { w: World; player: Id } {
  const w = withPlayer('large');
  w.pack.params.lifestyles = [0, 0, 0];
  w.day = dayFromIso('2027-02-10');
  give(w, w.playerId!, 100_000_000_00);
  return { w, player: w.playerId! };
}

/** A company whose founder leads it with `founderPart` of `TOTAL` shares; `holders` came the day after; the board follows. */
function company(w: World, founderPart: number, holders: [Id, number][] = [], over: Partial<Company> = {}) {
  const founder = mkPerson(w).id;
  const c = mkCompany(w, { ceoId: founder, ...over });
  issueShares(w, c.id, founder, Math.round(founderPart * TOTAL));
  w.day += 1;
  for (const [holderId, part] of holders) issueShares(w, c.id, holderId, Math.round(part * TOTAL));
  syncBoard(w, c);
  return { c, founder };
}

/** Everything a view may never carry: what is hidden of a person, of a company, of a board. */
const HIDDEN_KEYS = ['"flat":', '"raises":', '"inclination":', '"repIndustry":', '"repPublic":', '"quality":', '"marketView":', '"nameFactor":', '"maturity":', '"votes":', '"backers":'];
function expectNothingHidden(view: unknown, what: string): void {
  const text = JSON.stringify(view);
  for (const key of HIDDEN_KEYS) expect(text.includes(key), `${what} carries ${key}`).toBe(false);
}

describe('who governs a company', () => {
  it('shows who governs', () => {
    const { w, player } = world();
    const ceo = mkPerson(w, { firstName: 'Ugo', lastName: 'Riva' });
    const c = mkCompany(w, { ceoId: ceo.id, course: 'growth' });
    const finance = mkPerson(w, { firstName: 'Lia', lastName: 'Sala' });
    const product = mkPerson(w);
    for (const [area, person] of [['finance', finance], ['product', product]] as const) {
      c.execs[area] = { personId: person.id, sinceDay: w.day, salaryM: 5_000_00 };
      addRole(w, { personId: person.id, companyId: c.id, kind: 'cLevel', area, sinceDay: w.day });
    }
    const directors = Array.from({ length: 5 }, () => mkPerson(w).id);
    mkBoard(w, c, directors, directors[2]);
    const view = companyView(w, player, c.id).governance!;
    expect(view.course).toBe('growth');
    expect(view.execs.finance!.person).toEqual({ id: finance.id, name: 'Lia Sala', fameStars: 3 });
    expect(view.execs.operations).toBeNull();
    expect(view.ceo).toMatchObject({ person: { name: 'Ugo Riva' }, emptyPosts: 2, age: 42 });
    expect(view.board!.seats).toHaveLength(5);
    expect(view.board!.seats.filter((seat) => seat.isChair).map((seat) => seat.person.id)).toEqual([directors[2]]);
    expect(view.board!.blocs).toMatchObject({ size: 5, independent: 5, majority: 'none' });
    expect(view).toEqual(governanceView(w, player, c));
    // An ended company is governed by nobody.
    w.tombstones[999] = { id: 999, name: 'Gone', sectorId: c.sectorId, foundedDay: 0, endedDay: 1, fate: 'bankrupt' };
    expect(companyView(w, player, 999).governance).toBeNull();
  });

  it('copes with a board that has no Chair, and with a company without a board', () => {
    const { w, player } = world();
    const { c } = company(w, 0.6, [[mkFund(w).id, 0.4]]);
    expect(c.board!.chairId).toBeNull();
    expect(governanceView(w, player, c).board!.seats.some((seat) => seat.isChair)).toBe(false);
    const alone = company(w, 1).c;
    expect(governanceView(w, player, alone).board).toBeNull();
  });

  it('says whose seats are whose: the player\'s own, and that of who sits for them', () => {
    const { w, player } = world();
    const fund = mkFund(w, { name: 'Fondo Uno' }).id;
    const { c, founder } = company(w, 0.35, [[player, 0.45], [fund, 0.2]]);
    const { seats, mine, blocs } = governanceView(w, player, c).board!;
    expect(mine).toBe(2);
    expect(blocs).toMatchObject({ founders: 1, investors: 3 });
    const own = seats.find((seat) => seat.isMe)!;
    expect(own).toMatchObject({ kind: 'stake', principal: null, mine: true, bloc: 'investors', person: { name: 'Anna Bruni' } });
    const delegate = seats.find((seat) => seat.mine && !seat.isMe)!;
    expect(delegate.principal).toEqual({ id: player, name: 'Anna Bruni' });
    expect(seats.find((seat) => seat.person.id === founder)).toMatchObject({ bloc: 'founders', mine: false, principal: null });
    expect(seats.find((seat) => seat.principal?.id === fund)!.principal!.name).toBe('Fondo Uno');
    // Seen by somebody else, none of them is theirs.
    expect(governanceView(w, WORLD, c).board!).toMatchObject({ mine: 0 });
    expect(governanceView(w, WORLD, c).board!.seats.some((seat) => seat.isMe || seat.mine)).toBe(false);
  });

  it('never shows a skill, only stars at least one wide', { timeout: 120_000 }, () => {
    const w = createWorld(loadDataPack(rawFittizioIt), { seed: 73, scale: 0.04 });
    const player = addPlayer(w, { ...PLAYER, start: 'large' });
    let seen = 0;
    for (const id of w.companyIds) {
      for (const obs of [player, WORLD]) {
        const view = companyView(w, obs, id);
        const { ceo, execs } = view.governance!;
        for (const exec of [ceo, ...Object.values(execs)]) {
          if (exec === null) continue;
          expect(exec.ability.range.high - exec.ability.range.low).toBeGreaterThanOrEqual(1);
          seen += 1;
        }
        expectNothingHidden(view, `company ${id} for ${obs}`);
      }
    }
    expect(seen).toBeGreaterThan(200);
    for (const obs of [player, WORLD]) {
      for (const id of Object.keys(w.persons).slice(0, 300).map(Number)) {
        const card = personView(w, obs, id)!;
        if (id !== obs) for (const { range } of card.abilities) expect(range.high - range.low).toBeGreaterThanOrEqual(1);
        expectNothingHidden(card, `person ${id} for ${obs}`);
      }
      expectNothingHidden(fameRankingView(w, obs, 100), 'the fame ranking');
      expectNothingHidden(decisionsView(w, obs), 'decisions');
    }
  });

  it('an outsider and a shareholder never get two opinions at the same level', () => {
    const { w, player } = world();
    const { c } = company(w, 0.5, [[mkFund(w).id, 0.5]]);
    const team = mkTeam(w, c, 0.8);
    const outside = governanceView(w, player, c);
    for (const [i, area] of (['finance', 'operations', 'commercial', 'product'] as const).entries()) {
      // From outside the player sees what everybody sees: one public opinion, not a second draw of their own.
      expect(outside.execs[area]!.ability.range).toEqual(abilityStars(w, WORLD, team[i]!.id, area));
    }
    expect(outside.ceo!.ability.range).toEqual(abilityStars(w, WORLD, c.ceoId, 'lead'));
    // With 2% they see through their own eyes, at a level of its own.
    issueShares(w, c.id, player, 2_041);
    const within = governanceView(w, player, c);
    const persons = [c.ceoId, ...team.map((p) => p.id)];
    const views = [within.ceo!, within.execs.finance!, within.execs.operations!, within.execs.commercial!, within.execs.product!];
    persons.forEach((id, i) => expect(views[i]!.ability.range).toEqual(abilityStars(w, player, id, views[i]!.ability.ability)));
    expect(persons.some((id) => JSON.stringify(abilityStars(w, player, id, 'lead')) !== JSON.stringify(abilityStars(w, WORLD, id, 'lead')))).toBe(true);
  });

  it('keeps pay for shareholders', () => {
    const { w, player } = world();
    const { c } = company(w, 0.5, [[mkFund(w).id, 0.5]], { stage: 'growth' });
    mkTeam(w, c);
    payTeam(w, c);
    const pays = (view: ReturnType<typeof governanceView>) =>
      [view.ceo!.salaryM, ...Object.values(view.execs).map((exec) => exec!.salaryM)];
    expect(pays(governanceView(w, player, c))).toEqual([null, null, null, null, null]);
    expect(pays(governanceView(w, WORLD, c))).toEqual([null, null, null, null, null]);
    issueShares(w, c.id, player, 100);
    const known = pays(governanceView(w, player, c));
    expect(known).toEqual([c.ceoPayM, ...Object.values(c.execs).map((exec) => exec!.salaryM)]);
    expect(known.every((pay) => pay !== null && pay > 0)).toBe(true);
    // A listed company tells everybody.
    const listed = company(w, 0.5, [[PUBLIC, 0.5]], { stage: 'mature', listed: true, price: 1_00 }).c;
    mkTeam(w, listed);
    payTeam(w, listed);
    expect(pays(governanceView(w, WORLD, listed)).every((pay) => pay !== null && pay > 0)).toBe(true);
  });

  it('says when the team does not move the accounts', () => {
    const fresh = createWorld(loadDataPack(rawFittizioIt), { seed: 74, scale: 0.02 });
    expect(rulesView(fresh)).toMatchObject({ teamCounts: true, stakePerSeat: 0.2, seatRoundMinPart: 0.25, attentionLimit: 100, agendaThreshold: 0.1 });
    for (const name of FIXTURES) {
      const w = fixture(name);
      expect(rulesView(w).teamCounts, name).toBe(false);
      const player = w.playerId!;
      // Even for the companies the player holds, and for the listed ones: nobody is paid there.
      for (const id of w.companyIds) {
        const { ceo, execs } = governanceView(w, player, w.companies[id]!);
        for (const exec of [ceo, ...Object.values(execs)]) if (exec !== null) expect(exec.salaryM, name).toBeNull();
      }
    }
  });

  it('says for each course whether the player may ask the board for it', () => {
    const { w, player } = world();
    const { c } = company(w, 0.6, [[player, 0.15], [mkFund(w).id, 0.25]], { stage: 'mature', course: 'profit' });
    c.courseSinceDay = w.day - 400;
    expect(governanceView(w, player, c).courseAsk).toEqual({
      growth: { available: true, reason: null },
      balance: { available: true, reason: null },
      profit: { available: false, reason: 'current' },
    });
    expect(governanceView(w, WORLD, c).courseAsk.growth).toEqual({ available: false, reason: 'belowThreshold' });
    expect(applyCommand(w, { c: 'proposeCourse', companyId: c.id, course: 'growth' })).toEqual({ ok: true });
    expect(governanceView(w, player, c).courseAsk.balance).toEqual({ available: false, reason: 'alreadyAsked' });
    const alone = company(w, 0.8, [[player, 0.2]]).c;
    alone.board!.seats = [];
    expect(governanceView(w, player, alone).courseAsk.growth.reason).toBe('noBoard');
  });
});

describe('the card of a person', () => {
  it('fame is the same for everybody', () => {
    const { w, player } = world();
    const famous = mkPerson(w, { repIndustry: 0.83, skill: 0.2 });
    expect(personView(w, player, famous.id)!.fameStars).toBe(fameStars(fameOf(w, famous.id)));
    expect(personView(w, WORLD, famous.id)!.fameStars).toBe(personView(w, player, famous.id)!.fameStars);
    expect(personView(w, player, famous.id)!.fameStars).toBe(4.5);
  });

  it('a person card lists posts and attention', () => {
    const { w, player } = world();
    const ceo = mkPerson(w, { firstName: 'Ugo', lastName: 'Riva' });
    const led = mkCompany(w, { ceoId: ceo.id, name: 'Alfa' });
    const other = mkCompany(w, { ceoId: mkPerson(w).id, name: 'Beta' });
    mkBoard(w, other, [ceo.id, mkPerson(w).id, mkPerson(w).id]);
    const card = personView(w, player, ceo.id)!;
    // Sixty for leading, ten for each of the four empty posts, five for the seat elsewhere.
    expect(card).toMatchObject({ name: 'Ugo Riva', age: 42, alive: true, isPlayer: false, attention: 105, attentionLimit: 100 });
    expect(card.roles).toEqual([
      { companyId: led.id, companyName: 'Alfa', kind: 'ceo', area: null, sinceIso: '2027-02-10' },
      { companyId: other.id, companyName: 'Beta', kind: 'director', area: null, sinceIso: '2027-02-10' },
    ]);
    expect(personView(w, player, 123_456)).toBeNull();
    expect(personView(w, player, player)).toMatchObject({ isPlayer: true, roles: [], attention: 0 });
  });

  it('tells only the player their own skill exactly', () => {
    const { w, player } = world();
    setSkill(w.persons[player]!, 0.6);
    expect(personView(w, player, player)!.abilities[0]!.range).toEqual({ low: 3.5, high: 3.5 });
    const seen = personView(w, WORLD, player)!.abilities[0]!.range;
    expect(seen.high - seen.low).toBeGreaterThanOrEqual(1);
    const dead = mkPerson(w, { deathDay: w.day - 10 });
    expect(personView(w, player, dead.id)).toMatchObject({ alive: false, roles: [] });
  });
});

describe('the league table of fame', () => {
  it('ranks by fame and says where the player stands', () => {
    const w = createWorld(loadDataPack(rawFittizioIt), { seed: 75, scale: 0.02 });
    const player = addPlayer(w, { ...PLAYER, start: 'medium' });
    const view = fameRankingView(w, player, 20);
    expect(view.rows).toHaveLength(20);
    view.rows.forEach((row, i) => {
      expect(row.rank).toBe(i + 1);
      if (i > 0) expect(view.rows[i - 1]!.fameStars).toBeGreaterThanOrEqual(row.fameStars);
    });
    expect(view.me).toMatchObject({ id: player, isPlayer: true, name: 'Anna Bruni' });
    expect(view.total).toBe(Object.values(w.persons).filter((p) => p.deathDay === null).length);
    const led = view.rows.find((row) => row.post?.kind === 'ceo')!;
    expect(w.companies[led.post!.companyId]!.ceoId).toBe(led.id);
    // The same for whoever looks, but for the player's own row.
    expect(fameRankingView(w, WORLD, 20)).toEqual({ ...view, me: null });
    expect(fameRankingView(w, player, -3).rows).toEqual([]);
  });

  it('orders by the stars everybody sees, never by the figure behind them', () => {
    const { w, player } = world();
    // Three and a half stars both; the second is a little more famous, which nobody can tell.
    const first = mkPerson(w, { repIndustry: 0.60 });
    const second = mkPerson(w, { repIndustry: 0.68 });
    const top = mkPerson(w, { repIndustry: 0.9 });
    expect(fameRankingView(w, player, 3).rows.map((row) => [row.id, row.fameStars])).toEqual([
      [top.id, 4.5], [first.id, 3.5], [second.id, 3.5],
    ]);
    const dead = mkPerson(w, { repIndustry: 1, deathDay: w.day });
    expect(fameRankingView(w, player, 10).rows.some((row) => row.id === dead.id)).toBe(false);
    // An executive before a director; a director rather than nothing.
    const c = mkCompany(w, { ceoId: mkPerson(w).id, name: 'Alfa' });
    mkBoard(w, c, [top.id, first.id, second.id]);
    c.execs.finance = { personId: top.id, sinceDay: w.day, salaryM: 0 };
    addRole(w, { personId: top.id, companyId: c.id, kind: 'cLevel', area: 'finance', sinceDay: w.day });
    const rows = fameRankingView(w, player, 2).rows;
    expect(rows[0]!.post).toEqual({ kind: 'cLevel', companyId: c.id, companyName: 'Alfa' });
    expect(rows[1]!.post).toEqual({ kind: 'director', companyId: c.id, companyName: 'Alfa' });
  });
});

describe('votes of the two bodies', () => {
  /** The player has 45% of a mature company (two seats); a fund has 25%, the founder 30%. */
  function seated() {
    const { w, player } = world();
    const fund = mkFund(w).id;
    const { c, founder } = company(w, 0.3, [[player, 0.45], [fund, 0.25]], { stage: 'mature' });
    return { w, player, c, founder, fund };
  }
  /** The player has 15% of the same kind of company and no seat. */
  function outside() {
    const { w, player } = world();
    const fund = mkFund(w).id;
    const { c, founder } = company(w, 0.6, [[player, 0.15], [fund, 0.25]], { stage: 'mature', course: 'profit' });
    c.courseSinceDay = w.day - 400;
    return { w, player, c, founder, fund };
  }

  it('board items appear apart from shareholders\' votes', () => {
    const { w, player, c, founder } = seated();
    const sale = openMotion(w, c.id, 'seekSale', null);
    const course = openMotion(w, c.id, 'course', null, { course: COURSES.indexOf('growth') });
    castVote(w, course.id, founder, 'no');
    const view = decisionsView(w, player);
    expect(view.open.map((m) => m.id)).toEqual([sale.id]);
    expect(view.board.map((m) => m.id)).toEqual([course.id]);
    expect(view.open[0]).toMatchObject({ body: 'assembly', seats: null, heads: null, myVotes: 0, boardVotes: null, myStake: 0.45 });
    const item = view.board[0]!;
    expect(item).toMatchObject({
      body: 'board', seats: 4, heads: { yes: 0, no: 1 }, myVotes: 2, yesShare: 0, noShare: 0.25, myStake: 0.45,
      waitsForMe: true, waitsForMeeting: false, deferred: false, summary: { course: 'growth', currentCourse: 'balance' },
    });
    expect(item.boardVotes!.map((v) => [v.person.id, v.vote, v.mine])).toEqual(
      c.board!.seats.map((seat) => [seat.personId, seat.personId === founder ? 'no' : null, seat.holderId === player]),
    );
    expect(headerView(w, player).pendingDecisions).toBe(2);
    expect(overviewView(w, player).pending).toHaveLength(2);
    expect(companyView(w, player, c.id).openMotions.map((m) => m.body).sort()).toEqual(['assembly', 'board']);
    // Voting with two heads settles it; closed, it keeps the count and no longer who voted how.
    expect(applyCommand(w, { c: 'castVote', motionId: course.id, vote: 'no' })).toEqual({ ok: true });
    const closed = decisionsView(w, player).recent.find((m) => m.id === course.id)!;
    expect(closed).toMatchObject({ status: 'rejected', seats: 4, heads: { yes: 0, no: 3 }, noShare: 0.75, myVotes: 2, boardVotes: null });
  });

  it('says when an item waits for its meeting, and when the Chair has put it off', () => {
    const { w, player, c } = seated();
    const chair = c.board!.seats.find((seat) => seat.personId !== player && seat.holderId !== player)!.personId;
    c.board!.chairId = chair;
    const pay = openMotion(w, c.id, 'ceoPay', null, { payM: 9_000_00 }, { atNextMeeting: true });
    const [item] = decisionsView(w, player).board;
    expect(item).toMatchObject({
      id: pay.id, waitsForMeeting: true, votingFromIso: '2027-04-01', deadlineIso: '2027-04-15', deferred: false,
      waitsForMe: false, summary: { payM: 9_000_00, currentPayM: 0 },
    });
    expect(headerView(w, player).pendingDecisions).toBe(0);
    expect(deferItem(w, pay.id, chair)).toBe('ok');
    expect(decisionsView(w, player).board[0]).toMatchObject({ waitsForMeeting: true, votingFromIso: '2027-07-01', deferred: true });
  });

  it('a shareholder who does not sit does not see the open board item', () => {
    const { w, player, c, founder } = outside();
    const m = openMotion(w, c.id, 'acquire', null, { targetId: company(w, 1).c.id, premiumPermille: 300 });
    expect(companyView(w, player, c.id).openMotions).toEqual([]);
    const before = decisionsView(w, player);
    expect([before.open, before.board, before.asked, before.recent]).toEqual([[], [], [], []]);
    expect(headerView(w, player).pendingDecisions).toBe(0);
    // Once it is closed they are told how it ended, and nothing of the room.
    for (const seat of c.board!.seats) if (m.status === 'open') castVote(w, m.id, seat.personId, seat.holderId === founder ? 'yes' : 'no');
    expect(m.status).toBe('passed');
    const [closed] = decisionsView(w, player).recent;
    expect(closed).toMatchObject({
      id: m.id, kind: 'acquire', body: 'board', status: 'passed', seats: null, heads: null, boardVotes: null,
      yesShare: 0, noShare: 0, myVotes: 0, summary: {}, proposer: null, myStake: 0.15, deferred: false,
    });
    // Not even when the room began to vote, or until when: only the day it ended.
    expect([closed!.votingFromIso, closed!.deadlineIso]).toEqual([closed!.resolvedIso, closed!.resolvedIso]);
    // Somebody who holds nothing is not told at all.
    expect(decisionsView(w, WORLD).recent).toEqual([]);
  });

  it('tells a shareholder what a board decided only from the day they became one', () => {
    const { w, player } = world();
    const fund = mkFund(w).id;
    const { c, founder } = company(w, 0.6, [[fund, 0.4]], { stage: 'mature' });
    const m = openMotion(w, c.id, 'dividend', null, { total: 1 });
    for (const seat of c.board!.seats) if (m.status === 'open') castVote(w, m.id, seat.personId, 'no');
    expect(m.status).toBe('rejected');
    runDays(w, 30);
    // One share bought a month later does not open the past of that board.
    transferShares(w, c.id, founder, player, 1);
    expect(decisionsView(w, player).recent).toEqual([]);
    // What it decides from now on they are told.
    const next = openMotion(w, c.id, 'ceoPay', null, { payM: 1_000_00 });
    for (const seat of c.board!.seats) if (next.status === 'open') castVote(w, next.id, seat.personId, 'no');
    expect(decisionsView(w, player).recent.map((v) => v.id)).toEqual([next.id]);
    // Sold and bought again: only what came after the last purchase.
    transferShares(w, c.id, player, founder, 1);
    runDays(w, 1);
    transferShares(w, c.id, founder, player, 1);
    expect(decisionsView(w, player).recent).toEqual([]);
  });

  it('the player sees their own request to a board as waiting, and nothing else of it', () => {
    const own = outside();
    expect(applyCommand(own.w, { c: 'proposeMotion', companyId: own.c.id, kind: 'replaceCeo' })).toEqual({ ok: true });
    expect(applyCommand(own.w, { c: 'proposeCourse', companyId: own.c.id, course: 'growth' })).toEqual({ ok: true });
    // In an order that does not follow the numbers of the items: which is the older one is not theirs to know
    // (see boardSecrecy.test.ts, where the board had one of the two already).
    const asked = [
      { companyId: own.c.id, companyName: own.c.name, kind: 'course', course: 'growth', askedIso: '2027-02-11', meetingIso: '2027-04-01' },
      { companyId: own.c.id, companyName: own.c.name, kind: 'replaceCeo', course: null, askedIso: '2027-02-11', meetingIso: '2027-04-01' },
    ];
    expect(companyView(own.w, own.player, own.c.id).asked).toEqual(asked);
    expect(decisionsView(own.w, own.player).asked).toEqual(asked);
    expect(companyView(own.w, own.player, own.c.id).proposals.replaceCeo).toMatchObject({ available: false, reason: 'alreadyAsked' });
    expect(companyView(own.w, own.player, own.c.id).openMotions).toEqual([]);
    expect(decisionsView(own.w, own.player).board).toEqual([]);
    expect(companyView(own.w, WORLD, own.c.id).asked).toEqual([]);

    // Where the board already had both matters on its table, and is voting on them, they are shown the very same.
    const joined = outside();
    const ceo = openMotion(joined.w, joined.c.id, 'replaceCeo', null);
    const course = openMotion(joined.w, joined.c.id, 'course', null, { course: COURSES.indexOf('balance') });
    castVote(joined.w, ceo.id, joined.c.board!.seats[1]!.personId, 'yes');
    expect(applyCommand(joined.w, { c: 'proposeMotion', companyId: joined.c.id, kind: 'replaceCeo' })).toEqual({ ok: true });
    expect(applyCommand(joined.w, { c: 'proposeCourse', companyId: joined.c.id, course: 'growth' })).toEqual({ ok: true });
    const same = (view: unknown) => JSON.stringify(view).replaceAll(String(joined.c.id), 'C').replaceAll(String(own.c.id), 'C');
    expect(same(companyView(joined.w, joined.player, joined.c.id).asked)).toBe(same(asked));
    expect(same(decisionsView(joined.w, joined.player))).toBe(same(decisionsView(own.w, own.player)));
    expect(same(companyView(joined.w, joined.player, joined.c.id).proposals)).toBe(same(companyView(own.w, own.player, own.c.id).proposals));
    expect(course.payload.course).toBe(COURSES.indexOf('balance'));

    // Put off by the Chair, their own item keeps the date they were told: a date that moved would say that the
    // item was theirs, and one that did not that the board already had the matter.
    const put = outside();
    expect(applyCommand(put.w, { c: 'proposeCourse', companyId: put.c.id, course: 'growth' })).toEqual({ ok: true });
    const item = put.w.motions[put.c.pendingMotionIds[0]!]!;
    put.c.board!.chairId = put.c.board!.seats[0]!.personId;
    expect(deferItem(put.w, item.id, put.c.board!.chairId)).toBe('ok');
    expect(item.votingFromDay).toBe(dayFromIso('2027-07-01'));
    expect(decisionsView(put.w, put.player).asked).toMatchObject([{ kind: 'course', askedIso: '2027-02-11', meetingIso: '2027-04-01' }]);
    runDays(put.w, dayFromIso('2027-04-01') - put.w.day);
    expect(decisionsView(put.w, put.player).asked).toMatchObject([{ kind: 'course', meetingIso: null }]);

    // With a seat they see the item itself, not a request.
    transferShares(own.w, own.c.id, own.founder, own.player, 10_000);
    syncBoard(own.w, own.c);
    expect(companyView(own.w, own.player, own.c.id).asked).toEqual([]);
    expect(decisionsView(own.w, own.player).board.map((m) => m.kind).sort()).toEqual(['course', 'replaceCeo']);
    // On the day of the meeting a request is with the board: no date any more.
    const waiting = outside();
    applyCommand(waiting.w, { c: 'proposeMotion', companyId: waiting.c.id, kind: 'replaceCeo' });
    runDays(waiting.w, dayFromIso('2027-04-01') - waiting.w.day);
    expect(decisionsView(waiting.w, waiting.player).asked).toMatchObject([{ kind: 'replaceCeo', meetingIso: null }]);
  });

  it('says that a decision on an independent waits for the board to finish voting', () => {
    const { w, player, c } = seated();
    c.board!.size = 7;
    const candidate = mkPerson(w, { firstName: 'Ada', lastName: 'Neri', repIndustry: 0.9 });
    const item = openMotion(w, c.id, 'dividend', null, { total: 1 });
    const seat = openMotion(w, c.id, 'appointIndependent', null, { personId: candidate.id });
    for (const holder of Object.keys(c.shares).map(Number)) if (seat.status === 'open') castVote(w, seat.id, holder, 'yes');
    expect(seat.status).toBe('passed');
    advanceDays(w, 1);
    // The board still waits for the player's vote: the new director is not seated yet.
    expect(item.status).toBe('open');
    expect(c.board!.seats.some((s) => s.personId === candidate.id)).toBe(false);
    const held = decisionsView(w, player).recent.find((m) => m.id === seat.id)!;
    expect(held).toMatchObject({ status: 'passed', heldForBoardVote: true, summary: { personId: candidate.id, personName: 'Ada Neri' } });
    expect(applyCommand(w, { c: 'castVote', motionId: item.id, vote: 'no' })).toEqual({ ok: true });
    for (const s of c.board!.seats) if (item.status === 'open') castVote(w, item.id, s.personId, 'no');
    advanceDays(w, 1);
    expect(c.board!.seats.some((s) => s.personId === candidate.id)).toBe(true);
    expect(decisionsView(w, player).recent.find((m) => m.id === seat.id)!.heldForBoardVote).toBe(false);
  });

  it('does not tell a shareholder without a seat that such a decision is held: it would say that the board is voting', () => {
    const { w, player, c } = outside();
    c.board!.size = 7;
    const candidate = mkPerson(w);
    openMotion(w, c.id, 'dividend', null, { total: 1 });
    const seat = openMotion(w, c.id, 'appointIndependent', null, { personId: candidate.id });
    for (const holder of Object.keys(c.shares).map(Number)) if (seat.status === 'open') castVote(w, seat.id, holder, 'yes');
    expect(seat.status).toBe('passed');
    expect(isBoardVoting(w, c)).toBe(true);
    expect(c.board!.seats.some((s) => s.personId === candidate.id)).toBe(false);
    const seen = decisionsView(w, player).recent.find((m) => m.id === seat.id)!;
    expect(seen).toMatchObject({ status: 'passed', heldForBoardVote: false });
  });

  it('shows a director what the board is about to buy, and nobody else', () => {
    const { w, player, c } = seated();
    const target = company(w, 1, [], { name: 'Preda' }).c;
    const m = openMotion(w, c.id, 'acquire', null, { targetId: target.id, premiumPermille: 300 });
    expect(decisionsView(w, player).board[0]!.summary).toEqual({ targetId: target.id, targetName: 'Preda', premium: 0.3 });
    expect(JSON.stringify(companyView(w, WORLD, c.id))).not.toContain('Preda');
    expect(JSON.stringify(companyView(w, WORLD, target.id))).not.toContain(String(m.id));
  });
});

describe('funding rounds and seats', () => {
  /** A young company: its founder has 45%, a fund 15% and the rest is spread; it seeks a third more. */
  function raising() {
    const { w, player } = world();
    const fund = mkFund(w).id;
    const small = Array.from({ length: 4 }, () => mkPerson(w).id);
    const { c, founder } = company(w, 0.45, [[fund, 0.15], ...small.map((id): [Id, number] => [id, 0.1])], { stage: 'seed' });
    const round = openRound(w, c.id, 1_000_000_00);
    return { w, player, c, founder, fund, round };
  }

  it('says whether a round offers a seat, and whether the player has asked for it', () => {
    const { w, player, c, round } = raising();
    expect(companyView(w, player, c.id).openRound!.seat).toEqual({ offered: true, asked: false, minPart: 0.25 });
    expect(applyCommand(w, { c: 'subscribeRound', roundId: round.id, amount: 500_000_00, wantsSeat: true })).toEqual({ ok: true });
    expect(companyView(w, player, c.id).openRound!.seat.asked).toBe(true);
    expect(dealsView(w, player).mySubscriptions[0]!.seat.asked).toBe(true);
    // Nobody else is told that they asked.
    expect(companyView(w, WORLD, c.id).openRound!.seat.asked).toBe(false);
    expect(applyCommand(w, { c: 'cancelSubscription', roundId: round.id })).toEqual({ ok: true });
    expect(companyView(w, player, c.id).openRound!.seat.asked).toBe(false);
    const listed = company(w, 0.5, [[PUBLIC, 0.5]], { stage: 'mature', listed: true, price: 1_00 }).c;
    openRound(w, listed.id, 1_000_00);
    expect(companyView(w, player, listed.id).openRound!.seat.offered).toBe(false);
  });

  it('shows the board before and after a subscription, with the seat only if asked for and large enough', () => {
    const { w, player, c, round } = raising();
    const change = { sharesDelta: 0, viaRoundId: round.id, amount: round.targetAmount, wantsSeat: true, otherId: null };
    const all = boardPreviewView(w, player, c.id, change)!;
    expect(all.before!.blocs).toMatchObject({ founders: 2, investors: 0, majority: 'founders' });
    // The whole round is more than half of the company afterwards: two seats.
    expect(all.after!.mine).toBe(2);
    // No seat there yet: whether that board is voting is not theirs to know.
    expect(all).toMatchObject({ changed: true, afterVote: null, atOnce: null });
    // A tenth of the round: not enough of it for the seat, asked for or not.
    const little = boardPreviewView(w, player, c.id, { ...change, amount: Math.round(round.targetAmount / 10) })!;
    expect(little.after!.mine).toBe(0);
    // The round itself, taken by others, thins the founder out: two seats become one.
    expect(little.after!.blocs.founders).toBe(1);
    // A quarter of it, which is less than a fifth of the company: the seat is the round's.
    const quarter = { ...change, amount: Math.ceil(round.targetAmount / 4) + round.pricePerShare };
    expect(boardPreviewView(w, player, c.id, quarter)!.after!.seats.filter((seat) => seat.mine)).toMatchObject([{ kind: 'investor' }]);
    expect(boardPreviewView(w, player, c.id, { ...quarter, wantsSeat: false })!.after!.mine).toBe(0);
  });

  it('the preview for a round ignores what others committed', () => {
    const { w, player, c, fund, round } = raising();
    const change = { sharesDelta: 0, viaRoundId: round.id, amount: Math.round(round.targetAmount / 2), wantsSeat: true, otherId: null };
    const before = JSON.stringify(boardPreviewView(w, player, c.id, change));
    give(w, fund, 10_000_000_00);
    expect(commit(w, round.id, fund, round.targetAmount)).toBe('ok');
    expect(JSON.stringify(boardPreviewView(w, player, c.id, change))).toBe(before);
  });

  it('counts who sells in a private purchase, and says what waits for a vote of the board', () => {
    const { w, player, c, founder } = raising();
    const bought = { sharesDelta: 25_000, viaRoundId: null, amount: 0, wantsSeat: false, otherId: founder };
    const seen = boardPreviewView(w, player, c.id, bought)!;
    expect(seen.before!.blocs.majority).toBe('founders');
    expect(seen.after!.blocs).toMatchObject({ founders: 1, investors: 1, majority: 'none' });
    expect(seen.after!.mine).toBe(1);
    // Whoever has no seat there is not told whether the board is voting: the answer is the same either way.
    const quiet = JSON.stringify(seen);
    expect(seen).toMatchObject({ afterVote: null, atOnce: null });
    openMotion(w, c.id, 'dividend', null, { total: 1 });
    expect(JSON.stringify(boardPreviewView(w, player, c.id, bought))).toBe(quiet);
  });

  it('tells a director, and only a director, that a new seat waits for the vote the board is holding', () => {
    const { w, player } = world();
    const fund = mkFund(w).id;
    const { c, founder } = company(w, 0.5, [[player, 0.25], [fund, 0.25]], { stage: 'mature' });
    const more = { sharesDelta: 20_000, viaRoundId: null, amount: 0, wantsSeat: false, otherId: founder };
    expect(boardPreviewView(w, player, c.id, more)).toMatchObject({ changed: true, afterVote: false, atOnce: null });
    openMotion(w, c.id, 'dividend', null, { total: 1 });
    expect(boardPreviewView(w, player, c.id, more)).toMatchObject({ changed: true, afterVote: true, atOnce: null });
    // Selling below the fifth: the seat goes at once, even while the board votes.
    const less = { sharesDelta: -10_000, viaRoundId: null, amount: 0, wantsSeat: false, otherId: fund };
    const sold = boardPreviewView(w, player, c.id, less)!;
    expect(sold.before!.mine).toBe(1);
    expect(sold.atOnce!.mine).toBe(0);
    // Neither a fund, which has somebody sit there for it, nor a stranger is told.
    expect(boardPreviewView(w, fund, c.id, { ...more, otherId: founder })!.afterVote).toBeNull();
    expect(boardPreviewView(w, WORLD, c.id, { ...more, otherId: founder })).toMatchObject({ afterVote: null, atOnce: null });
  });

  it('says what a seat would keep them from, before they buy up to it', () => {
    const { w, player } = world();
    w.day = dayFromIso('2027-02-05');
    const fund = mkFund(w).id;
    const { c } = company(w, 0.5, [[player, 0.19], [fund, 0.31]], { stage: 'mature', listed: true, price: 1_00 });
    const deal = (sharesDelta: number) => ({ sharesDelta, viaRoundId: null, amount: 0, wantsSeat: false, otherId: fund });
    const limits = (n: number) => boardPreviewView(w, player, c.id, deal(n))!.limits;
    expect(limits(500)).toBeNull();
    expect(limits(5_000)).toBe('window');
    // In a private company only if it may be overtaken; and then in a listed one too.
    c.challenge = { sinceDay: w.day, fallsOn: w.day + 500, endsOn: w.day + 900, keep: 0.5, fallen: false, answer: 0 };
    expect(limits(5_000)).toBe('atRisk');
    Object.assign(c, { listed: false, price: 0 });
    expect(limits(5_000)).toBe('atRisk');
    delete c.challenge;
    expect(limits(5_000)).toBeNull();
    // Who sits there already lives by those rules.
    Object.assign(c, { listed: true, price: 1_00 });
    transferShares(w, c.id, fund, player, 5_000);
    syncBoard(w, c);
    expect(seatOf(c, player)).not.toBeNull();
    expect(limits(20_000)).toBeNull();
  });

  it('gives away nothing of a board that votes in secret to who has no seat on it', () => {
    /** Two worlds made the same way; in the second the board is voting on `kind`. The player holds `part` and no seat. */
    const pair = (part: number, kind: 'acquire' | 'capitalIncrease' | 'dividend' | 'course' | 'replaceCeo' | 'ceoPay' | 'electChair') =>
      [false, true].map((voting) => {
        const { w, player } = world();
        const fund = mkFund(w).id;
        const holders: [Id, number][] = part > 0 ? [[player, part], [fund, 0.25]] : [[fund, 0.25]];
        const { c, founder } = company(w, 0.6, holders, { stage: 'mature' });
        const target = company(w, 1).c;
        const payload: Record<string, Record<string, number>> = {
          acquire: { targetId: target.id, premiumPermille: 300 }, capitalIncrease: { targetAmount: 1_000_000_00 },
          dividend: { total: 1 }, course: { course: 0 }, ceoPay: { payM: 1_000_00 }, electChair: { personId: founder },
        };
        if (voting) {
          const m = openMotion(w, c.id, kind, null, payload[kind] ?? {});
          expect(m.body).toBe('board');
          expect(isBoardVoting(w, c)).toBe(true);
        }
        return { w, player, c, founder, fund };
      });
    for (const part of [0, 0.02, 0.15]) {
      for (const kind of ['acquire', 'capitalIncrease', 'dividend', 'course', 'replaceCeo', 'ceoPay', 'electChair'] as const) {
        const seen = pair(part, kind).map(({ w, player, c, founder, fund }) => {
          const deal = (sharesDelta: number, otherId: Id | null) =>
            boardPreviewView(w, player, c.id, { sharesDelta, viaRoundId: null, amount: 0, wantsSeat: false, otherId });
          const held = c.shares[player] ?? 0;
          return JSON.stringify([
            // Invented deals: a fifth more, everything the founder has (a founder no longer), most of the fund's, a sale of all.
            deal(20_000, founder), deal(c.shares[founder]!, founder), deal(20_000, fund), held > 0 ? deal(-held, fund) : null,
            companyView(w, player, c.id), decisionsView(w, player), headerView(w, player), overviewView(w, player),
          ]);
        });
        expect(seen[1], `${kind} with ${part}`).toBe(seen[0]);
      }
    }
  });

  it('shows through the view what a real round then does, and where the fifth of a company begins', () => {
    const { w, player, c, round } = raising();
    const amount = Math.ceil(round.targetAmount / 4) + round.pricePerShare;
    const seen = boardPreviewView(w, player, c.id, { sharesDelta: 0, viaRoundId: round.id, amount, wantsSeat: true, otherId: null })!;
    expect(applyCommand(w, { c: 'subscribeRound', roundId: round.id, amount, wantsSeat: true })).toEqual({ ok: true });
    // The rest goes to newcomers, each with too little for a seat.
    let left = round.targetAmount - amount;
    while (left > 0) {
      const small = mkPerson(w).id;
      const part = Math.min(left, Math.max(round.minTicket, Math.floor(round.targetAmount / 20)));
      give(w, small, part);
      expect(commit(w, round.id, small, part)).toBe('ok');
      left -= part;
    }
    advanceDays(w, round.closesDay - w.day + 1);
    expect(round.status).toBe('closed');
    const now = governanceView(w, player, c).board!;
    expect(now.blocs).toEqual(seen.after!.blocs);
    expect(now.mine).toBe(seen.after!.mine);
    expect(now.seats.filter((seat) => seat.mine).map((seat) => seat.kind)).toEqual(seen.after!.seats.filter((seat) => seat.mine).map((seat) => seat.kind));

    // A share below the fifth gives no seat by stake, the fifth does: said before, true after.
    const other = raising();
    const fifth = Math.ceil(other.c.sharesOutstanding / 5);
    const deal = (sharesDelta: number) =>
      boardPreviewView(other.w, other.player, other.c.id, { sharesDelta, viaRoundId: null, amount: 0, wantsSeat: false, otherId: other.founder })!;
    expect(deal(fifth - 1).after!.mine).toBe(0);
    const whole = deal(fifth);
    expect(whole.after!.mine).toBe(1);
    transferShares(other.w, other.c.id, other.founder, other.player, fifth - 1);
    syncBoard(other.w, other.c);
    expect(governanceView(other.w, other.player, other.c).board!.mine).toBe(0);
    transferShares(other.w, other.c.id, other.founder, other.player, 1);
    syncBoard(other.w, other.c);
    const after = governanceView(other.w, other.player, other.c).board!;
    expect(after.mine).toBe(1);
    expect(after.blocs).toEqual(whole.after!.blocs);
  });

  it('answers nothing for a deal that makes no sense', () => {
    const { w, player, c, round } = raising();
    const change = { sharesDelta: 0, viaRoundId: round.id, amount: 1_000_00, wantsSeat: true, otherId: null };
    expect(boardPreviewView(w, player, 999, change)).toBeNull();
    expect(boardPreviewView(w, player, c.id, { ...change, viaRoundId: 12_345 })).toBeNull();
    expect(boardPreviewView(w, player, c.id, { ...change, amount: Number.NaN })).toBeNull();
    expect(boardPreviewView(w, player, c.id, { ...change, viaRoundId: null, sharesDelta: 1.5 })).toBeNull();
    expect(boardPreviewView(w, player, c.id, null as never)).toBeNull();
    // Shares that nobody has to sell: more than the seller holds, more than the player holds, or from nobody at all.
    const { founder } = { founder: c.ceoId };
    const buy = { sharesDelta: c.shares[founder]! + 1, viaRoundId: null, amount: 0, wantsSeat: false, otherId: founder };
    expect(boardPreviewView(w, player, c.id, buy)).toBeNull();
    expect(boardPreviewView(w, player, c.id, { ...buy, sharesDelta: c.shares[founder]! })).not.toBeNull();
    expect(boardPreviewView(w, player, c.id, { ...buy, sharesDelta: 10, otherId: null })).toBeNull();
    expect(boardPreviewView(w, player, c.id, { ...buy, sharesDelta: 10, otherId: player })).toBeNull();
    expect(boardPreviewView(w, player, c.id, { ...buy, sharesDelta: -1, otherId: founder })).toBeNull();
    // A sale to a buyer not known yet, a lot put up for sale, is shown.
    const fund = Object.keys(c.shares).map(Number).find((id) => w.funds[id] !== undefined)!;
    expect(boardPreviewView(w, fund, c.id, { ...buy, sharesDelta: -10, otherId: null })).not.toBeNull();
    const other = company(w, 1).c;
    expect(boardPreviewView(w, player, other.id, change)).toBeNull();
  });
});

describe('news of who comes and goes', () => {
  it('tells why somebody left to who may know it', () => {
    const { w, player } = world();
    const { c } = company(w, 0.5, [[player, 0.1], [mkFund(w).id, 0.4]]);
    const exec = mkPerson(w, { firstName: 'Lia', lastName: 'Sala' });
    const left = (how: string) => addNews(w, { kind: 'execLeft', companyId: c.id, personId: exec.id, data: { name: 'Lia Sala', area: 'finance', how } });
    left('dismissed');
    left('retired');
    addNews(w, { kind: 'ceoChanged', companyId: c.id, personId: exec.id, data: { name: 'Lia Sala', how: 'dismissed' } });
    addNews(w, { kind: 'ceoChanged', companyId: c.id, personId: exec.id, data: { name: 'Lia Sala', how: 'died' } });
    const told = (obs: Id) => newsView(w, obs, 0, 10, false).rows.reverse().map((n) => n.data.how);
    // A shareholder is told; somebody outside a private company only what everybody comes to know.
    expect(told(player)).toEqual(['dismissed', 'retired', 'dismissed', 'died']);
    expect(told(WORLD)).toEqual([undefined, 'retired', undefined, 'died']);
    const [first] = newsView(w, WORLD, 0, 10, false).rows.reverse();
    expect(first).toMatchObject({ kind: 'execLeft', personId: exec.id, personName: 'Lia Sala', data: { name: 'Lia Sala', area: 'finance' } });
    // A listed company says it to everybody.
    c.listed = true;
    expect(told(WORLD)).toEqual(['dismissed', 'retired', 'dismissed', 'died']);
  });

  it('tells of a new course where the course counts, and not in a game begun before courses', () => {
    const { w, player } = world();
    const { c } = company(w, 0.5, [[player, 0.5]]);
    addNews(w, { kind: 'courseChanged', companyId: c.id, personId: null, data: { name: c.name, course: 'profit' } });
    expect(newsView(w, player, 0, 10, false).rows[0]).toMatchObject({ kind: 'courseChanged', data: { course: 'profit' } });
    expect(companyView(w, player, c.id).news.map((n) => n.kind)).toContain('courseChanged');

    const old = fixture('v5-f7bf1d2');
    const held = Object.keys(old.companies).map(Number).find((id) => (old.companies[id]!.shares[old.playerId!] ?? 0) > 0)!;
    const total = newsView(old, old.playerId!, 0, 5, false).total;
    addNews(old, { kind: 'courseChanged', companyId: held, personId: null, data: { name: 'x', course: 'profit' } }, true);
    expect(newsView(old, old.playerId!, 0, 5, false).total).toBe(total);
    expect(newsView(old, old.playerId!, 0, 500, true).rows.some((n) => n.kind === 'courseChanged')).toBe(false);
    expect(overviewView(old, old.playerId!).news.some((n) => n.kind === 'courseChanged')).toBe(false);
    expect(companyView(old, old.playerId!, held).news.some((n) => n.kind === 'courseChanged')).toBe(false);
  });
});

describe('looking', () => {
  it('changes nothing', () => {
    const w = createWorld(loadDataPack(rawFittizioIt), { seed: 76, scale: 0.02 });
    const player = addPlayer(w, { ...PLAYER, start: 'large' });
    advanceDays(w, 40);
    const before = JSON.stringify(w);
    for (const obs of [player, WORLD]) {
      for (const id of w.companyIds.slice(0, 40)) {
        const c = w.companies[id]!;
        governanceView(w, obs, c);
        companyView(w, obs, id);
        boardPreviewView(w, obs, id, { sharesDelta: Math.ceil(c.sharesOutstanding / 4), viaRoundId: null, amount: 0, wantsSeat: false, otherId: c.ceoId });
        if (c.lastRoundId !== null) boardPreviewView(w, obs, id, { sharesDelta: 0, viaRoundId: c.lastRoundId, amount: 1_000_000_00, wantsSeat: true, otherId: null });
        personView(w, obs, c.ceoId);
      }
      fameRankingView(w, obs, 50);
      decisionsView(w, obs);
      rulesView(w);
    }
    expect(JSON.stringify(w)).toBe(before);
  });
});
