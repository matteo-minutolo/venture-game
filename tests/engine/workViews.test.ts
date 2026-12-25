/**
 * What the screens read of the working life of the player: offers, applications, pay, what leaving costs,
 * the posts to ask for; what they may do where they lead; setbacks and companies about to be overtaken.
 */
import { describe, expect, it } from 'vitest';
import { syncBoard } from '../../src/engine/board';
import { dayFromIso, isoFromDay } from '../../src/engine/calendar';
import { issueShares, transferShares } from '../../src/engine/captable';
import { seatBackFrom } from '../../src/engine/careers';
import { applyCommand } from '../../src/engine/commands';
import type { SetbackDef } from '../../src/engine/datapack';
import { fameOf } from '../../src/engine/fame';
import { openMotion } from '../../src/engine/governance';
import { incomeM, jobPreview } from '../../src/engine/jobs';
import { transfer } from '../../src/engine/ledger';
import { powerBlock, roundTerms } from '../../src/engine/mandate';
import { taxOn } from '../../src/engine/playerBooks';
import { shownOrder, subjectOf } from '../../src/engine/setbacks';
import { appointCeo, candidatesFor, hireExec, vacate } from '../../src/engine/team';
import { POWERS, WORLD } from '../../src/engine/types';
import type { Command, Company, ExecArea, Id, JobOffer, Power, PostRef, World } from '../../src/engine/types';
import { characterView, companyView, decisionsView, headerView, newsView, personView } from '../../src/engine/views';
import { candidatesView, careerView, jobPreviewView, openPostsView } from '../../src/engine/views/career';
import { newWorkId } from '../../src/engine/workIds';
import { FERMO, mkBoard, mkCompany, mkPerson, mkTeam, withPlayer } from './helpers';

const OK = { ok: true };

/** A company that does well, with a full team; the player has nothing to do with it. */
function company(w: World, change: Partial<Company> = {}): Company {
  const founder = mkPerson(w);
  const c = mkCompany(w, {
    stage: 'growth', ceoId: founder.id, ceoPayM: 10_000_00, revenueM: 100_000_00, costsM: 80_000_00, employees: 10, ...change,
  });
  mkTeam(w, c);
  issueShares(w, c.id, founder.id, 100_000);
  transfer(w, WORLD, c.id, 10_000_000_00, 'seed');
  for (let i = 0; i < 24; i++) {
    c.history.push({ day: w.day - 30 * (24 - i), revenue: c.revenueM, profit: 20_000_00, cash: 0, valuation: 3_000_000_00 });
  }
  return c;
}

function world(change: Partial<Company> = {}) {
  const w = withPlayer('large');
  w.day = dayFromIso('2027-02-10');
  w.pack.params.team.appeal.slack = 1;
  for (let i = 0; i < 20; i++) w.talent.push(mkPerson(w, { skill: 0.4 }).id);
  return { w, c: company(w, change), player: w.playerId! };
}

function empty(w: World, c: Company, area: ExecArea): void {
  const { personId } = c.execs[area]!;
  c.execs[area] = null;
  delete w.roles[personId];
}

function offer(w: World, c: Company, post: Partial<JobOffer> = {}): JobOffer {
  const id = newWorkId(w);
  const made: JobOffer = {
    id, companyId: c.id, kind: 'cLevel', area: 'finance', payM: 6_000_00, sharesPart: 0.005, openedDay: w.day,
    expiresDay: w.day + w.pack.params.jobs.offerDays, why: 'vacant', ...post,
  };
  w.player!.jobOffers[id] = made;
  return made;
}

/** A card of that kind for the player to answer. */
function deal(w: World, c: Company, def: SetbackDef = FERMO): Id {
  if (!w.pack.setbacks.some(({ id }) => id === def.id)) w.pack.setbacks.push(structuredClone(def));
  const id = newWorkId(w);
  w.setbacks[id] = { id, companyId: c.id, def: def.id, openedDay: w.day, deadlineDay: w.day + 14 };
  return id;
}

const post = (c: Company, kind: PostRef['kind'], area: ExecArea | null = null): PostRef => ({ companyId: c.id, kind, area });

describe('what the player is offered', () => {
  it('is told whole, soonest to expire first, with what it would change', () => {
    const { w, c, player } = world({ listed: true, price: 40_00 });
    empty(w, c, 'finance');
    const other = company(w);
    const [late, soon] = [offer(w, c), offer(w, other, { kind: 'ceo', area: null, why: 'retired', expiresDay: w.day + 3, sharesPart: 0 })];
    const career = careerView(w, player)!;
    expect(career.offers.map(({ id }) => id)).toEqual([soon.id, late.id]);
    expect(career.offers[1]).toEqual({
      id: late.id, companyId: c.id, companyName: c.name, kind: 'cLevel', area: 'finance', payM: 6_000_00, netM: 6_000_00 - taxOn(w, 6_000_00),
      sharesPart: 0.005, sharesLockedUntilIso: isoFromDay(w.day + 365), why: 'vacant', expiresIso: isoFromDay(late.expiresDay), daysLeft: 14,
      preview: { ...jobPreview(w, player, late), limit: w.pack.params.team.attentionLimit },
      sectorId: c.sectorId, stage: 'growth', listed: true, limits: 'window', rivals: null, money: null,
    });
    expect(career.offers[0]).toMatchObject({ why: 'retired', listed: false, limits: null, daysLeft: 3 });
    expect(career.warnings).toEqual(['offerExpiring']);
  });

  it('counts the others only for who sits on that board, and names nobody', () => {
    const { w, c, player } = world();
    empty(w, c, 'finance');
    offer(w, c);
    expect(careerView(w, player)!.offers[0]!.rivals).toBeNull();
    mkBoard(w, c, [c.ceoId, player]);
    const others = candidatesFor(w, c, 'finance', player);
    expect(others.length).toBeGreaterThan(0);
    expect(careerView(w, player)!.offers[0]!.rivals).toBe(others.length);
    const told = JSON.stringify([careerView(w, player), openPostsView(w, player, null)]);
    for (const id of others) expect(told).not.toContain(w.persons[id]!.lastName);
  });

  it('is in the count of what waits, with the setbacks', () => {
    const { w, c, player } = world();
    empty(w, c, 'finance');
    const { id } = offer(w, c);
    const mine = company(w);
    appointCeo(w, mine, player, 'founded');
    const card = deal(w, mine);
    expect(headerView(w, player)).toMatchObject({ pendingDecisions: 2, pendingOfferIds: [id], pendingSetbackIds: [card] });
    expect(headerView(w, c.ceoId)).toMatchObject({ pendingDecisions: 0, pendingOfferIds: [], pendingSetbackIds: [] });
    expect(careerView(w, c.ceoId)).toBeNull();
  });
});

describe('what the player has asked for', () => {
  it('says when the answer comes, that who waits to lead has no day, and after a no from when they may ask again', () => {
    const { w, c, player } = world();
    empty(w, c, 'finance');
    const [other, third] = [company(w), company(w)];
    mkBoard(w, third, [third.ceoId]);
    for (const p of [post(c, 'cLevel', 'finance'), post(other, 'ceo'), post(third, 'director')]) {
      expect(applyCommand(w, { c: 'applyFor', post: p })).toEqual(OK);
    }
    const [asked, , seat] = Object.values(w.player!.applications);
    seat!.refused = { day: w.day, why: 'betterCandidate' };
    const views = careerView(w, player)!.applications;
    // The latest first.
    expect(views.map(({ companyId }) => companyId)).toEqual([third.id, other.id, c.id]);
    expect(views[2]).toEqual({
      id: asked!.id, companyId: c.id, companyName: c.name, kind: 'cLevel', area: 'finance', sinceIso: isoFromDay(w.day),
      answersIso: isoFromDay(asked!.answersDay), refused: null, rivals: null, money: null,
    });
    expect(views[1]).toMatchObject({ answersIso: null, refused: null });
    expect(views[0]).toMatchObject({ refused: { why: 'betterCandidate', againIso: isoFromDay(w.day + 365) }, rivals: null });
  });

  it('counts who else is in the running for who sits there; for a head who has not gone there is no race to speak of', () => {
    const { w, c, player } = world();
    empty(w, c, 'finance');
    mkBoard(w, c, [c.ceoId, player]);
    expect(applyCommand(w, { c: 'applyFor', post: post(c, 'cLevel', 'finance') })).toEqual(OK);
    expect(careerView(w, player)!.applications[0]!.rivals).toBe(candidatesFor(w, c, 'finance', player).length);
    w.player!.applications = {};
    expect(applyCommand(w, { c: 'applyFor', post: post(c, 'ceo') })).toEqual(OK);
    expect(careerView(w, player)!.applications[0]!.rivals).toBeNull();
  });
});

describe('the posts to ask for', () => {
  it('are the empty ones a company of that size has, and the free seats, with what they pay before and after tax', () => {
    const { w, c, player } = world();
    empty(w, c, 'product');
    const board = company(w, { stage: 'mature' });
    mkBoard(w, board, [board.ceoId]);
    const rows = openPostsView(w, player, null);
    expect(rows).toHaveLength(2);
    const exec = rows.find(({ kind }) => kind === 'cLevel')!;
    expect(exec).toMatchObject({ companyId: c.id, area: 'product', sectorId: c.sectorId, stage: 'growth', listed: false, block: null, rivals: null });
    expect(exec.payM).toBeGreaterThan(0);
    expect(exec.netM).toBe(exec.payM - taxOn(w, exec.payM));
    expect(rows.find(({ kind }) => kind === 'director')).toMatchObject({ companyId: board.id, area: null });
    expect(openPostsView(w, player, 'director').map(({ companyId }) => companyId)).toEqual([board.id]);
    // Nobody is known to look for a head while there is one.
    expect(openPostsView(w, player, 'ceo')).toEqual([]);
    expect(openPostsView(w, c.ceoId, null)).toEqual([]);
    applyCommand(w, { c: 'applyFor', post: post(c, 'cLevel', 'product') });
    expect(openPostsView(w, player, 'cLevel')).toMatchObject([{ block: 'pending' }]);
  });

  it('are only of companies that hire: one without the money to puts up no advert', () => {
    const { w, c, player } = world();
    empty(w, c, 'product');
    const before = openPostsView(w, player, null);
    transfer(w, c.id, WORLD, 10_000_000_00, 'costs');
    for (const month of c.history) month.profit = -50_000_00;
    expect(before).toHaveLength(1);
    expect(openPostsView(w, player, null)).toEqual([]);
  });

  it('leave out those where the player works already, and are none once the game is over', () => {
    const { w, c, player } = world();
    empty(w, c, 'product');
    empty(w, c, 'finance');
    hireExec(w, c, 'finance', player);
    expect(openPostsView(w, player, null)).toEqual([]);
    empty(w, company(w), 'finance');
    expect(openPostsView(w, player, null)).toHaveLength(1);
    w.player!.gameOver = true;
    expect(openPostsView(w, player, null)).toEqual([]);
  });

  it('one can be looked at alone, the head of a company too: what it pays, and why it cannot be asked for', () => {
    const { w, c, player } = world();
    const head = jobPreviewView(w, player, post(c, 'ceo'))!;
    expect(head).toMatchObject({ block: null, limits: null, rivals: null, limit: w.pack.params.team.attentionLimit });
    expect(head.payM).toBeGreaterThan(0);
    expect(head.netM).toBe(head.payM - taxOn(w, head.payM));
    expect(jobPreviewView(w, player, post(c, 'cLevel', 'finance'))).toMatchObject({ block: 'postTaken' });
    expect(jobPreviewView(w, player, { companyId: 999_999, kind: 'ceo', area: null })).toBeNull();
    // Something the types do not allow.
    expect(jobPreviewView(w, player, { companyId: c.id, kind: 'cLevel', area: null })).toBeNull();
    expect(jobPreviewView(w, player, null as never)).toBeNull();
  });
});

describe('what the posts of the player pay, and what leaving them costs', () => {
  it('adds up what every post pays, seats too, and names the salary they do without', () => {
    const { w, c, player } = world({ stage: 'mature' });
    mkBoard(w, c, [c.ceoId, player], player);
    expect(careerView(w, player)!.posts[0]!.payM).toBe(Math.round(0.1 * c.ceoPayM));
    expect(careerView(w, player)!.salaryM).toEqual({ ...incomeM(w, player), generic: w.player!.salaryM });
    expect(characterView(w, player)!.salaryM).toBe(incomeM(w, player).net + w.player!.salaryM);
    const first = company(w);
    appointCeo(w, first, player, 'founded');
    first.ceoPayM = 5_000_00;
    // What the first page says of a month is what a month brings.
    expect(characterView(w, player)!.salaryM).toBe(incomeM(w, player).net);
    const { posts, salaryM, warnings } = careerView(w, player)!;
    expect(salaryM.generic).toBeNull();
    expect(salaryM.gross).toBe(posts.reduce((sum, { payM }) => sum + payM, 0));
    expect(warnings).toEqual([]);
    appointCeo(w, company(w), player, 'founded');
    expect(careerView(w, player)!.warnings).toEqual(['overloaded']);
  });

  it('says how much fame goes by resigning today, and that is what goes', () => {
    for (const { days, isPoor, reasons } of [
      { days: 10, isPoor: false, reasons: { leftEarly: true, inCrisis: false } },
      { days: 500, isPoor: true, reasons: { leftEarly: false, inCrisis: true } },
      { days: 10, isPoor: true, reasons: { leftEarly: true, inCrisis: true } },
      { days: 500, isPoor: false, reasons: { leftEarly: false, inCrisis: false } },
    ]) {
      const { w, c, player } = world();
      w.persons[player]!.repIndustry = 0.5;
      empty(w, c, 'finance');
      hireExec(w, c, 'finance', player);
      w.day += days;
      if (isPoor) c.distressMonths = 2;
      const { resign } = careerView(w, player)!.posts[0]!;
      expect(resign).toMatchObject({ ...reasons, sharesBack: 0 });
      const before = fameOf(w, player);
      expect(applyCommand(w, { c: 'resign', post: post(c, 'cLevel', 'finance') })).toEqual(OK);
      expect(resign!.fameLost).toBeCloseTo(4 * (before - fameOf(w, player)), 6);
    }
  });

  it('says what becomes of their trades by resigning today, and that is what does', () => {
    let blocked = 0;
    for (const iso of ['2027-02-10', '2027-04-10']) for (const listed of [true, false]) for (const leads of [true, false]) {
      for (const sits of [true, false]) for (const [card, risk, item] of [
        [false, false, false], [true, false, false], [false, true, false], [false, false, true], [true, false, true],
      ] as const) {
        const { w, c, player } = world({ listed });
        w.day = dayFromIso(iso);
        if (sits) {
          transferShares(w, c.id, c.ceoId, player, 30_000);
          syncBoard(w, c);
          if (c.board === null) mkBoard(w, c, [c.ceoId, player]);
        }
        if (leads) appointCeo(w, c, player, 'founded');
        else {
          empty(w, c, 'finance');
          hireExec(w, c, 'finance', player);
        }
        w.day += 100;
        w.day = dayFromIso(iso);
        if (card) deal(w, c, { ...FERMO, area: 'finance' });
        if (risk) c.challenge = { sinceDay: w.day - 30, fallsOn: w.day + 300, keep: 0.5 } as never;
        if (item && c.board !== null) openMotion(w, c.id, 'course', null, { course: 1 }, { atNextMeeting: true });
        const { trades } = careerView(w, player)!.posts.find((one) => one.kind === 'ceo' || one.kind === 'cLevel')!.resign!;
        expect(applyCommand(w, { c: 'resign', post: leads ? post(c, 'ceo') : post(c, 'cLevel', 'finance') })).toEqual(OK);
        const what = JSON.stringify({ iso, listed, leads, sits, card, risk, item });
        expect(trades!.block, what).toEqual(companyView(w, player, c.id).tradingBlock);
        if (trades!.block !== null) blocked++;
      }
    }
    expect(blocked).toBeGreaterThan(20);
  });
});

describe('a company the player leads', () => {
  const led = (change: Partial<Company> = {}) => {
    const s = world(change);
    appointCeo(s.w, s.c, s.player, 'founded');
    return s;
  };

  it('says of each power whether they may use it today, what it does alone, and within which figures', () => {
    const { w, c, player } = led();
    const view = companyView(w, player, c.id);
    for (const power of POWERS) expect(view.mandate![power], power).toBe(powerBlock(w, player, c.id, power));
    expect(view.delegation).toEqual({ hiring: true, funding: true });
    applyCommand(w, { c: 'setDelegation', companyId: c.id, what: 'funding', on: false });
    expect(companyView(w, player, c.id).delegation).toEqual({ hiring: true, funding: false });
    const terms = view.roundTerms!;
    expect(terms.estimate).toBe(Math.floor(roundTerms(w, player, c).estimate));
    const targetAmount = Math.max(terms.minTarget, terms.maxPrice + 1);
    const ask = (pricePerShare: number): Command => ({ c: 'askRound', companyId: c.id, targetAmount, pricePerShare });
    for (const price of [terms.minPrice - 1, terms.maxPrice + 1]) expect(applyCommand(w, ask(price))).toEqual({ ok: false, error: 'outOfRange' });
    // From this price on they are bound to their part no more.
    const copy = structuredClone(w);
    expect(applyCommand(w, ask(terms.estimate))).toEqual(OK);
    expect(applyCommand(copy, ask(terms.estimate - 1))).toEqual(OK);
    const [free, cheap] = [w, copy].map((one) => one.rounds[one.companies[c.id]!.lastRoundId!]!.askedBelow);
    expect([free, cheap]).toEqual([undefined, player]);
  });

  it('says the most they may be paid, and a cent more is refused', () => {
    const { w, c, player } = led();
    const { max, min, usual } = companyView(w, player, c.id).payTerms!;
    expect(min).toBeLessThan(usual);
    expect(applyCommand(w, { c: 'askOwnPay', companyId: c.id, payM: max + 1 })).toEqual({ ok: false, error: 'outOfRange' });
    expect(applyCommand(w, { c: 'askOwnPay', companyId: c.id, payM: max })).toEqual(OK);
    expect(c.ceoPayM).toBe(max);
  });

  it('shows who would come to its posts', () => {
    const { w, c, player } = led();
    empty(w, c, 'product');
    const come = candidatesView(w, player, c.id, 'product');
    expect(come.length).toBeGreaterThan(0);
    expect(come.map(({ person }) => person.id)).toEqual(candidatesFor(w, c, 'product', player));
    expect(applyCommand(w, { c: 'hireExec', companyId: c.id, area: 'product', personId: come[0]!.person.id })).toEqual(OK);
    // To name who should lead it takes a seat.
    expect(candidatesView(w, player, c.id, 'ceo')).toEqual([]);
  });

  it('is nothing of the kind to who has no post there, and a head of finance has their own two powers', () => {
    const { w, c, player } = world();
    const nothing = { mandate: null, deciders: null, delegation: null, roundTerms: null, payTerms: null, challengeAnswer: null, seatBack: null };
    expect(companyView(w, player, c.id)).toMatchObject(nothing);
    empty(w, c, 'finance');
    hireExec(w, c, 'finance', player);
    const view = companyView(w, player, c.id);
    expect(view.mandate).toMatchObject({ round: null, course: 'otherArea', hire: 'otherArea' });
    expect(view.roundTerms).not.toBeNull();
    expect(view).toMatchObject({ payTerms: null, delegation: null });
    // These are the commands of the player: nobody else has any.
    expect(companyView(w, c.ceoId, c.id)).toMatchObject(nothing);
    w.player!.gameOver = true;
    expect(companyView(w, player, c.id)).toMatchObject(nothing);
  });

  /** The command of each of those powers. */
  const ASKED: Partial<Record<Power, (w: World, c: Company, player: Id) => Command>> = {
    course: (_w, c) => ({ c: 'setCourse', companyId: c.id, course: 'growth' }),
    round: (w, c, player) => {
      const { minTarget, estimate } = companyView(w, player, c.id).roundTerms!;
      return { c: 'askRound', companyId: c.id, targetAmount: Math.max(minTarget, estimate), pricePerShare: estimate };
    },
    dividend: (_w, c) => ({ c: 'askDividend', companyId: c.id, payout: 0.5 }),
    ownPay: (w, c, player) => ({ c: 'askOwnPay', companyId: c.id, payM: companyView(w, player, c.id).payTerms!.max }),
    seekSale: (_w, c) => ({ c: 'askShareholders', companyId: c.id, kind: 'seekSale' }),
  };

  it.each(['no board', 'a board', 'an empty board'] as const)('says who decides, as the commands then have it: %s', (what) => {
    const tried: string[] = [];
    for (const isHead of [true, false]) {
      for (const [power, command] of Object.entries(ASKED) as [Power, NonNullable<(typeof ASKED)[Power]>][]) {
        const { w, c, player } = isHead ? led() : world();
        if (!isHead) {
          empty(w, c, 'finance');
          hireExec(w, c, 'finance', player);
        }
        c.courseSinceDay = w.day - 1_000;
        if (what === 'a board') mkBoard(w, c, [mkPerson(w).id, mkPerson(w).id, mkPerson(w).id]);
        if (what === 'an empty board') mkBoard(w, c, []);
        const { mandate, deciders } = companyView(w, player, c.id);
        if (mandate![power] !== null) continue;
        tried.push(power);
        const known = new Set(w.motionIds);
        expect(applyCommand(w, command(w, c, player)), power).toEqual(OK);
        const motion = w.motions[w.motionIds.find((id) => !known.has(id)) ?? -1];
        const asked = motion === undefined || motion.reported ? 'leader' : motion.body === 'board' ? 'board' : 'shareholders';
        expect(deciders![power], `${power}, ${isHead ? 'head' : 'finance'}`).toBe(asked);
      }
    }
    expect(tried).toEqual(what === 'an empty board'
      ? ['course', 'round', 'dividend', 'seekSale', 'round', 'dividend'] : ['course', 'round', 'dividend', 'ownPay', 'seekSale', 'round', 'dividend']);
  });

  it('about to be overtaken asks how much to spend against it, on its page and among the decisions', () => {
    const { w, c, player } = led();
    expect(companyView(w, player, c.id).challengeAnswer).toBeNull();
    expect(decisionsView(w, player).challenges).toEqual([]);
    c.challenge = { sinceDay: w.day - 30, fallsOn: w.day + 400, endsOn: w.day + 900, keep: 0.5, fallen: false, answer: 0 };
    expect(companyView(w, player, c.id).challengeAnswer).toEqual({ effort: 0, outlook: 'poor' });
    applyCommand(w, { c: 'answerChallenge', companyId: c.id, effort: 2 });
    const now = companyView(w, player, c.id).challengeAnswer!;
    expect(now.effort).toBe(2);
    expect(decisionsView(w, player).challenges).toEqual([{ companyId: c.id, companyName: c.name, ...now }]);
    // It can be left as it is: it does not count among what waits.
    expect(headerView(w, player).pendingDecisions).toBe(0);
    c.challenge.fallen = true;
    delete c.challenge.effort;
    expect(companyView(w, player, c.id).challengeAnswer).toBeNull();
    expect(decisionsView(w, player).challenges).toEqual([]);
  });
});

describe('what a board has on its agenda', () => {
  it('is told once: what they have asked for as a shareholder stays with what they asked', () => {
    const { w, c, player } = world();
    const others = mkPerson(w).id;
    appointCeo(w, c, player, 'founded');
    mkBoard(w, c, [others], others);
    c.courseSinceDay = w.day - 400;
    expect(applyCommand(w, { c: 'setCourse', companyId: c.id, course: 'growth' }).ok).toBe(true);
    const { agenda, asked } = decisionsView(w, player);
    // Without shares there is nowhere else to read of it.
    expect([agenda.map(({ kind, summary }) => [kind, summary]), asked]).toEqual([[['course', { course: 'growth' }]], []]);

    issueShares(w, c.id, player, 1_000);
    expect(decisionsView(w, player)).toMatchObject({ agenda: [], asked: [{ kind: 'course' }] });
    expect(companyView(w, player, c.id)).toMatchObject({ agenda: [], asked: [{ kind: 'course' }] });
  });

  it('is told to a director who may not vote on it, as a deal of theirs', () => {
    const { w, c, player } = world();
    const other = mkPerson(w).id;
    appointCeo(w, c, player, 'founded');
    mkBoard(w, c, [player, other], other);
    expect(applyCommand(w, { c: 'askOwnPay', companyId: c.id, payM: 11_000_00 })).toEqual(OK);
    expect(decisionsView(w, player)).toMatchObject({ board: [], agenda: [{ companyId: c.id, kind: 'ceoPay', summary: { payM: 11_000_00 } }] });
  });

  it('is nothing to who has no post there', () => {
    const { w, c, player } = world();
    const other = mkPerson(w).id;
    mkBoard(w, c, [other], other);
    issueShares(w, c.id, player, 1_000);
    openMotion(w, c.id, 'dividend', null, { total: 1_000_00 }, { atNextMeeting: true });
    expect(decisionsView(w, player).agenda).toEqual([]);
    expect(companyView(w, player, c.id).agenda).toEqual([]);
  });
});

describe('a seat left to somebody else', () => {
  it('says from which day it can be taken back, and that day it can', () => {
    const { w, c, player } = world();
    w.player!.everHeld[c.id] = w.day;
    w.day += 1;
    issueShares(w, c.id, player, 60_000);
    syncBoard(w, c);
    expect(companyView(w, player, c.id).seatBack).toBeNull();
    expect(applyCommand(w, { c: 'leaveSeat', companyId: c.id, what: 'seat' })).toEqual(OK);
    const from = seatBackFrom(w, player, c.id)!;
    expect(companyView(w, player, c.id).seatBack).toEqual({ fromIso: isoFromDay(from) });
    w.day = from - 1;
    expect(applyCommand(w, { c: 'retakeSeat', companyId: c.id })).toEqual({ ok: false, error: 'cooldown' });
    w.day = from;
    expect(companyView(w, player, c.id).seatBack).toEqual({ fromIso: null });
    expect(applyCommand(w, { c: 'retakeSeat', companyId: c.id })).toEqual(OK);
    expect(companyView(w, player, c.id).seatBack).toBeNull();
  });
});

describe('a setback', () => {
  const RAISE: SetbackDef = {
    ...FERMO, id: 'paga', area: 'lead', needs: ['exec'],
    options: [
      { base: 0.8, always: [{ k: 'execPay', factor: 1.4 }], good: [], bad: [] },
      { base: 0.5, always: [{ k: 'costs', factor: 1.06, months: 4 }, { k: 'cash', monthsOfCosts: -0.2 }], good: [], bad: [{ k: 'cash', monthsOfCosts: -1.5 }] },
      { base: 0.4, always: [{ k: 'costs', factor: 0.97, months: 6 }, { k: 'cash', monthsOfCosts: 0.3 }], good: [{ k: 'fame', delta: 0.01 }], bad: [] },
    ],
  };
  const dealt = () => {
    const { w, c, player } = world();
    appointCeo(w, c, player, 'founded');
    c.execs.finance!.salaryM = 1_000_00;
    for (const area of ['operations', 'commercial', 'product'] as const) empty(w, c, area);
    return { w, c, player, id: deal(w, c, RAISE) };
  };

  it('is told in ids and words, in the order that says nothing, with who it is about', () => {
    const { w, c, player, id } = dealt();
    const [card] = decisionsView(w, player).setbacks;
    expect(card).toMatchObject({
      id, companyId: c.id, companyName: c.name, def: 'paga', area: 'lead', openedIso: isoFromDay(w.day), deadlineIso: isoFromDay(w.day + 14),
      daysLeft: 14, prudent: 0,
    });
    expect(card!.options.map(({ option }) => option)).toEqual(shownOrder(w, w.setbacks[id]!));
    expect(card!.executive!.id).toBe(subjectOf(w, c, RAISE, w.day)!.personId);
    expect(card!.executive!.name).toBe(personView(w, player, card!.executive!.id)!.name);
    // By their number, wherever they stand.
    expect(applyCommand(w, { c: 'answerSetback', setbackId: id, option: card!.options[0]!.option })).toEqual(OK);
    expect(decisionsView(w, player).setbacks).toEqual([]);
    expect(w.news.find(({ kind }) => kind === 'setbackSettled')!.data.option).toBe(card!.options[0]!.option);
  });

  it('says what each choice costs for sure, and nothing of what may come', () => {
    const { w, c, player, id } = dealt();
    const costs = () => Object.fromEntries(decisionsView(w, player).setbacks[0]!.options.map(({ option, cost }) => [option, cost]));
    expect(costs()).toEqual({
      0: { once: 0, monthly: [{ amount: 400_00, months: null }] },
      1: { once: 16_000_00, monthly: [{ amount: 4_800_00, months: 4 }] },
      2: { once: 0, monthly: [] },
    });
    // What may happen is another: nothing on the card changes.
    const before = JSON.stringify(decisionsView(w, player));
    const def = w.pack.setbacks.find((one) => one.id === 'paga')!;
    for (const option of def.options) [option.good, option.bad] = [[{ k: 'cash', monthsOfCosts: -3 }], [{ k: 'fame', delta: -0.03 }]];
    expect(JSON.stringify(decisionsView(w, player))).toBe(before);
    const cash = 5_000_00;
    transfer(w, c.id, WORLD, 10_000_000_00 - cash, 'costs');
    expect(costs()[1]!.once).toBe(cash);
    // And it is what goes.
    const pay = c.execs.finance!.salaryM;
    applyCommand(w, { c: 'answerSetback', setbackId: id, option: 0 });
    expect(c.execs.finance!.salaryM - pay).toBe(400_00);
  });

  it('is news for who has shares or a post there; the others hear how it ended, if the company is listed', () => {
    const { w, c, player } = world();
    const stranger = mkPerson(w).id;
    w.news = [];
    const log = (kind: 'setbackOpened' | 'setbackSettled', concernsPlayer: boolean) =>
      w.news.push({
        id: -1 - w.news.length, day: w.day, kind, companyId: c.id, personId: null, concernsPlayer,
        data: { def: 'paga', option: 1, result: 'good', by: 'player', decider: player },
      });
    log('setbackOpened', true);
    log('setbackSettled', true);
    const heard = (obs: Id) => [newsView(w, obs, 0, 9, false).rows, companyView(w, obs, c.id).news]
      .map((rows) => rows.map(({ kind }) => kind));
    const both = ['setbackSettled', 'setbackOpened'];
    expect(heard(player)).toEqual([both, both]);
    expect(heard(c.ceoId)).toEqual([both, both]);
    expect(heard(stranger)).toEqual([[], []]);
    expect(newsView(w, stranger, 0, 9, false).total).toBe(0);
    c.listed = true;
    c.price = 40_00;
    expect(heard(stranger)).toEqual([['setbackSettled'], ['setbackSettled']]);
    // Everybody heard of it when it was on the market, wherever the company is today.
    w.news = [];
    log('setbackSettled', false);
    c.listed = false;
    expect(heard(player)).toEqual([['setbackSettled'], ['setbackSettled']]);
    expect(JSON.stringify(newsView(w, player, 0, 9, false))).not.toContain('decider');
  });
});

describe('looking', () => {
  it('changes nothing', () => {
    const { w, c, player } = world({ listed: true, price: 40_00 });
    empty(w, c, 'finance');
    offer(w, c);
    const mine = company(w);
    appointCeo(w, mine, player, 'founded');
    deal(w, mine);
    vacate(w, mine, 'product', 'resigned');
    const before = JSON.stringify(w);
    careerView(w, player);
    openPostsView(w, player, null);
    jobPreviewView(w, player, post(c, 'ceo'));
    companyView(w, player, mine.id);
    decisionsView(w, player);
    headerView(w, player);
    expect(JSON.stringify(w)).toBe(before);
  });
});
