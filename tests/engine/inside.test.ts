/** What a post in a company tells of it, and when it keeps whoever has it from trading its shares. */
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { leaveSeat, syncBoard } from '../../src/engine/board';
import { dayFromIso } from '../../src/engine/calendar';
import { MAX_POSTS } from '../../src/engine/careers';
import { issueShares, transferShares } from '../../src/engine/captable';
import { loadDataPack } from '../../src/engine/datapack';
import { castVote, deferItem, openMotion, voidMotion } from '../../src/engine/governance';
import { insidePicture, mayTrade } from '../../src/engine/inside';
import type { InsidePicture } from '../../src/engine/inside';
import { settleShortfall } from '../../src/engine/insolvency';
import { checkInvariants } from '../../src/engine/invariants';
import { abilityStars, stars } from '../../src/engine/knowledge';
import { transfer } from '../../src/engine/ledger';
import { applyCommand, stepPlayerDay } from '../../src/engine/player';
import { addRole, removeRole } from '../../src/engine/roles';
import { openRound } from '../../src/engine/rounds';
import { ABILITIES, PUBLIC, WORLD } from '../../src/engine/types';
import type { Challenge, Company, Id, World } from '../../src/engine/types';
import { personView } from '../../src/engine/teamViews';
import { advanceDays } from '../../src/engine/tick';
import { createWorld } from '../../src/engine/worldgen';
import { mkBoard, mkCompany, mkFund, mkPerson, mkTeam, runDays, setSkill, withPlayer } from './helpers';

const on = (iso: string) => dayFromIso(iso);
const REFUSED = { ok: false, error: 'insiderPeriod' };
const OK = { ok: true };

/** Everybody sees it coming; when it will fall and how it answers, nobody. */
const signs = (w: World, over: Partial<Challenge> = {}): Challenge =>
  ({ sinceDay: w.day, fallsOn: w.day + 500, endsOn: w.day + 1_500, keep: 0.5, fallen: false, answer: 0, ...over });

/** An established company held by its founder, the public, a fund and, for a fiftieth, the player, who sits on its board by nobody's right. */
function boardroom({ listed = true, seated = true, day = '2027-01-20' } = {}) {
  const w = withPlayer('large');
  const me = w.playerId!;
  transfer(w, WORLD, me, 100_000_000_00, 'seed');
  w.day = on('2026-06-10');
  const founder = mkPerson(w).id;
  const fund = mkFund(w).id;
  const c = mkCompany(w, {
    ceoId: founder, stage: 'mature', foundedDay: on('1990-01-01'), revenueM: 100_000_00, costsM: 80_000_00,
    ...(listed && { listed: true, price: 10_00 }),
  });
  for (const [holder, shares] of [[founder, 500_000], [fund, 180_000], [listed ? PUBLIC : mkFund(w).id, 300_000], [me, 20_000]] as const) {
    issueShares(w, c.id, holder, shares);
  }
  w.player!.everHeld[c.id] = w.day;
  const others = [founder, mkPerson(w).id, mkPerson(w).id];
  mkBoard(w, c, seated ? [...others, me] : others, others[1]);
  w.pack.params.listedDailyVolumeCap = 1;
  w.day = on(day);
  return { w, me, c, founder, fund };
}

const trade = (w: World, c: Company, side: 'buy' | 'sell' = 'sell', shares = 100) =>
  applyCommand(w, { c: 'tradeListed', companyId: c.id, side, shares });
const setCourse = (w: World, c: Company, atNextMeeting = false) => openMotion(w, c.id, 'course', null, { course: 0 }, { atNextMeeting });

describe('the window in which who has a post may trade', () => {
  it('a director of a listed company trades in January, not in March, and not during a vote', () => {
    const { w, me, c } = boardroom();
    expect(trade(w, c)).toEqual(OK);
    expect(trade(w, c, 'buy')).toEqual(OK);

    const item = setCourse(w, c);
    expect(mayTrade(w, me, c)).toEqual({ ok: false, why: 'item', until: on('2027-04-01') });
    expect(trade(w, c)).toEqual(REFUSED);
    expect(trade(w, c, 'buy')).toEqual(REFUSED);

    // Decided: from the day it is carried out, the last days of the window are open again.
    w.day = on('2027-01-21');
    const seats = c.board!.seats.map(({ personId }) => personId);
    for (const id of seats) if (item.status === 'open') castVote(w, item.id, id, 'yes');
    expect(item.status).toBe('passed');
    expect(mayTrade(w, me, c)).toEqual({ ok: false, why: 'item', until: on('2027-01-22') });
    runDays(w, 1);
    expect(trade(w, c)).toEqual(OK);

    w.day = on('2027-03-10');
    expect(mayTrade(w, me, c)).toEqual({ ok: false, why: 'quarter', until: on('2027-04-01') });
    expect(trade(w, c)).toEqual(REFUSED);
  });

  it('is of thirty days', () => {
    const { w, me, c } = boardroom();
    for (const [iso, ok] of [['2027-01-01', true], ['2027-01-30', true], ['2027-01-31', false], ['2027-03-31', false], ['2027-04-01', true]] as const) {
      w.day = on(iso);
      expect(mayTrade(w, me, c).ok, iso).toBe(ok);
    }
  });

  it('counts what waits for the next meeting, and says from when at the earliest', () => {
    const { w, me, c } = boardroom({ day: '2027-03-10' });
    setCourse(w, c, true);
    // The vote ends within the window that follows it.
    expect(mayTrade(w, me, c)).toEqual({ ok: false, why: 'quarter', until: on('2027-04-01') + w.pack.params.motionDays });
  });

  it('is for who has a post: a shareholder trades whenever they like', () => {
    const { w, me, c } = boardroom({ seated: false, day: '2027-03-10' });
    setCourse(w, c);
    expect(mayTrade(w, me, c)).toEqual(OK);
    expect(trade(w, c)).toEqual(OK);
  });

  it('says nothing of the board to an executive who does not sit there', () => {
    const { w, me, c } = boardroom({ seated: false });
    c.execs.finance = { personId: me, sinceDay: w.day, salaryM: 0 };
    addRole(w, { personId: me, companyId: c.id, kind: 'cLevel', area: 'finance', sinceDay: w.day });
    setCourse(w, c);
    expect(mayTrade(w, me, c)).toEqual(OK);
    w.day = on('2027-03-10');
    expect(mayTrade(w, me, c)).toEqual({ ok: false, why: 'quarter', until: on('2027-04-01') });
  });

  it('does not hold in a private company', () => {
    const { w, me, c, fund } = boardroom({ listed: false, day: '2027-03-10' });
    setCourse(w, c);
    expect(mayTrade(w, me, c)).toEqual(OK);
    expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: c.id, sellerId: fund, shares: 10, pricePerShare: 1_00 })).toEqual(OK);
    expect(applyCommand(w, { c: 'listForSale', companyId: c.id, shares: 10, pricePerShare: 1_00 })).toEqual(OK);
  });

  it('a forced sale goes through', () => {
    const { w, me, c } = boardroom({ day: '2027-03-10' });
    setCourse(w, c);
    transfer(w, me, WORLD, w.cash[me]! + 1_000_00, 'living');
    expect(trade(w, c)).toEqual(REFUSED);
    settleShortfall(w);
    expect(c.shares[me]!).toBeLessThan(20_000);
    expect(w.cash[me]!).toBeGreaterThanOrEqual(0);
  });
});

describe('a company that everybody sees may be overtaken', () => {
  for (const listed of [true, false]) {
    it(`is not traded by who is inside, ${listed ? 'listed' : 'private'}, until it falls or holds off`, () => {
      const { w, me, c, fund } = boardroom({ listed });
      const deal = () => (listed
        ? trade(w, c)
        : applyCommand(w, { c: 'offerBuyPrivate', companyId: c.id, sellerId: fund, shares: 10, pricePerShare: 1_00 }));
      c.challenge = signs(w);
      expect(mayTrade(w, me, c)).toEqual({ ok: false, why: 'atRisk', until: null });
      expect(deal()).toEqual(REFUSED);
      if (!listed) expect(applyCommand(w, { c: 'listForSale', companyId: c.id, shares: 10, pricePerShare: 1_00 })).toEqual(REFUSED);
      // The fall is public, though its end is not.
      c.challenge.fallen = true;
      expect(deal()).toEqual(OK);
      delete c.challenge;
      expect(mayTrade(w, me, c)).toEqual(OK);
    });
  }

  it('is traded by who has no post there', () => {
    const { w, me, c } = boardroom({ seated: false });
    c.challenge = signs(w);
    expect(mayTrade(w, me, c)).toEqual(OK);
  });
});

describe('the block cannot be dodged', () => {
  it('by leaving with something on the table and trading the same day', () => {
    const { w, me, c } = boardroom();
    const item = setCourse(w, c);
    leaveSeat(w, c, me);
    const free = on('2027-04-01') + w.pack.params.motionDays;
    const block = { ok: false, why: 'item', until: free };
    expect(mayTrade(w, me, c)).toEqual(block);
    expect(trade(w, c)).toEqual(REFUSED);
    // What becomes of the item afterwards is not theirs to know: the answer does not change.
    w.day += 1;
    expect(deferItem(w, item.id, c.board!.chairId!)).toBe('tooLate');
    for (const { personId } of c.board!.seats) if (item.status === 'open') castVote(w, item.id, personId, 'yes');
    runDays(w, 1);
    expect(item.reported).toBe(true);
    expect(mayTrade(w, me, c)).toEqual(block);
    w.day = free;
    expect(trade(w, c)).toEqual(OK);
  });

  it('by the command that leaves the seat, which ends the reserved picture and not the block', () => {
    const { w, me, c } = boardroom({ day: '2027-02-10' });
    expect(insidePicture(w, me, c)).not.toBeNull();
    expect(applyCommand(w, { c: 'leaveSeat', companyId: c.id, what: 'seat' })).toEqual(OK);
    expect(insidePicture(w, me, c)).toBeNull();
    expect(trade(w, c)).toEqual(REFUSED);
    expect(trade(w, c, 'buy')).toEqual(REFUSED);
    w.day = on('2027-04-14');
    expect(trade(w, c)).toEqual(OK);
  });

  it('by weightier posts of long ago, nor by leaving many at once: all that ended lately are remembered', () => {
    const { w, me, c } = boardroom({ day: '2027-02-10' });
    w.careers[me] = Array.from({ length: MAX_POSTS }, (_, i) => (
      { companyId: 90_000 + i, companyName: `Vecchia ${i}`, kind: 'ceo', area: null, from: 0, to: 1_000 + i, major: true }));
    const small = Array.from({ length: 12 }, () => {
      const other = mkCompany(w, { ceoId: mkPerson(w).id, stage: 'mature', listed: true, price: 1_00 });
      issueShares(w, other.id, me, 100);
      mkBoard(w, other, [me]);
      return other;
    });
    for (const x of [c, ...small]) expect(applyCommand(w, { c: 'leaveSeat', companyId: x.id, what: 'seat' })).toEqual(OK);
    expect(w.careers[me]).toHaveLength(MAX_POSTS + 13);
    for (const x of [c, ...small]) expect(mayTrade(w, me, x).ok).toBe(false);
    expect(checkInvariants(w)).toEqual([]);
    // Told as before, the weightiest; and those of the others are never more than that.
    expect(personView(w, me, me)!.pastRoles).toHaveLength(MAX_POSTS);
    // Once they bind no more, the next that ends takes them away.
    w.day += 200;
    const last = small[0]!;
    mkBoard(w, last, [me]);
    expect(applyCommand(w, { c: 'leaveSeat', companyId: last.id, what: 'seat' })).toEqual(OK);
    expect(w.careers[me]).toHaveLength(MAX_POSTS + 1);
    expect(mayTrade(w, me, last).ok).toBe(false);
  });

  it('by an item that is called off once they have left, nor closed by one decided long before', () => {
    const { w, me, c } = boardroom();
    // Closed before anybody played: such votes keep no day of their end.
    const old = setCourse(w, c);
    Object.assign(old, { status: 'passed', reported: true, openedDay: w.day - 60, votingFromDay: w.day - 60, deadlineDay: w.day - 46 });
    c.pendingMotionIds = [];
    const free = mayTrade(w, me, c);
    expect(free).toEqual(OK);
    const other = boardroom();
    const item = setCourse(other.w, other.c);
    leaveSeat(w, c, me);
    expect(mayTrade(w, me, c)).toEqual(OK);
    leaveSeat(other.w, other.c, other.me);
    const before = mayTrade(other.w, other.me, other.c);
    voidMotion(other.w, item, 'ceoChanged');
    expect(mayTrade(other.w, other.me, other.c)).toEqual(before);
    expect(before.ok).toBe(false);
  });

  it('by leaving in the days in which nobody inside trades', () => {
    const { w, me, c } = boardroom({ day: '2027-03-10' });
    leaveSeat(w, c, me);
    expect(mayTrade(w, me, c)).toEqual({ ok: false, why: 'quarter', until: on('2027-04-01') });
    w.day = on('2027-04-01');
    // What the board opens now they know nothing of.
    setCourse(w, c);
    expect(trade(w, c)).toEqual(OK);
  });

  it('by leaving the board and staying as an executive', () => {
    const { w, me, c } = boardroom();
    c.execs.finance = { personId: me, sinceDay: w.day, salaryM: 0 };
    addRole(w, { personId: me, companyId: c.id, kind: 'cLevel', area: 'finance', sinceDay: w.day });
    setCourse(w, c);
    leaveSeat(w, c, me);
    expect(mayTrade(w, me, c)).toMatchObject({ ok: false, why: 'item' });
  });

  it('by leaving a company that may be overtaken', () => {
    const { w, me, c, fund } = boardroom({ listed: false });
    c.challenge = signs(w);
    leaveSeat(w, c, me);
    const until = on('2027-04-01') + w.pack.params.motionDays;
    expect(mayTrade(w, me, c)).toEqual({ ok: false, why: 'atRisk', until });
    expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: c.id, sellerId: fund, shares: 10, pricePerShare: 1_00 })).toEqual(REFUSED);
    w.day = until;
    expect(mayTrade(w, me, c)).toEqual(OK);
  });

  it('but who sells their seat away within a window goes on selling in it', () => {
    const { w, me, c, fund } = boardroom({ seated: false });
    transferShares(w, c.id, fund, me, 180_000);
    syncBoard(w, c);
    expect(c.board!.seats.some(({ personId }) => personId === me)).toBe(true);
    expect(trade(w, c, 'sell', 50_000)).toEqual(OK);
    expect(c.board!.seats.some(({ personId }) => personId === me)).toBe(false);
    expect(trade(w, c, 'sell', 50_000)).toEqual(OK);
    w.day = on('2027-02-01');
    expect(trade(w, c, 'sell', 50_000)).toEqual(REFUSED);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('on the first of a month, tells what was on the table before they left from what came after', () => {
    // Boards open their items that very day: some lose their seat just before, others leave because of what they read.
    const answer = (what: 'nothing' | 'before' | 'after') => {
      const { w, me, c } = boardroom({ day: '2027-01-01' });
      if (what === 'before') setCourse(w, c);
      leaveSeat(w, c, me);
      if (what === 'after') setCourse(w, c);
      return mayTrade(w, me, c);
    };
    expect(answer('nothing')).toEqual(OK);
    expect(answer('after')).toEqual(answer('nothing'));
    expect(answer('before')).toMatchObject({ ok: false, why: 'item' });
  });

  it('and where nobody can tell which came first, the answer is the same with and without an item', () => {
    const answers = [true, false].map((opens) => {
      const { w, me, c } = boardroom({ day: '2027-04-01' });
      leaveSeat(w, c, me);
      if (opens) setCourse(w, c);
      w.news = w.news.filter(({ kind }) => kind !== 'seatChanged');
      return mayTrade(w, me, c);
    });
    expect(answers[0]).toEqual(answers[1]);
    expect(answers[0]!.ok).toBe(false);
  });

  it('nor does a seat sold and bought back on the first of the year close the window', () => {
    const { w, me, c, fund } = boardroom({ seated: false, day: '2027-01-01' });
    transferShares(w, c.id, fund, me, 180_000);
    syncBoard(w, c);
    const seated = () => c.board!.seats.some(({ personId }) => personId === me);
    w.news = [];
    w.playerNewsCount = 0;
    expect(trade(w, c, 'sell', 10_000)).toEqual(OK);
    expect(seated()).toBe(false);
    expect(trade(w, c, 'buy', 10_000)).toEqual(OK);
    expect(seated()).toBe(true);
  });

  it('by an offer or a sale notice made before coming to a post there: both are called off', () => {
    const { w, me, c, fund } = boardroom({ listed: false, seated: false });
    const cash = w.cash[me]!;
    c.challenge = signs(w);
    expect(applyCommand(w, { c: 'offerBuyPrivate', companyId: c.id, sellerId: fund, shares: 100, pricePerShare: 1_000_00 })).toEqual(OK);
    expect(applyCommand(w, { c: 'listForSale', companyId: c.id, shares: 100, pricePerShare: 1 })).toEqual(OK);
    c.board!.size = 4;
    c.board!.seats.push({ personId: me, kind: 'independent', holderId: null, sinceDay: w.day });
    addRole(w, { personId: me, companyId: c.id, kind: 'director', area: null, sinceDay: w.day });
    for (let i = 0; i < 20; i++) {
      w.day += 1;
      stepPlayerDay(w);
    }
    expect(w.player!.offers).toEqual({});
    expect(w.player!.listings).toEqual({});
    expect(c.shares[me]).toBe(20_000);
    expect(w.cash[me]).toBe(cash);
  });

  it('by new shares: what was put in a round within the window stands, and can be neither changed nor taken back outside it', () => {
    const { w, me, c } = boardroom();
    const round = openRound(w, c.id, 1_000_000_00);
    const put = (amount: number) => applyCommand(w, { c: 'subscribeRound', roundId: round.id, amount });
    expect(put(200_000_00)).toEqual(OK);
    expect(applyCommand(w, { c: 'cancelSubscription', roundId: round.id })).toEqual(OK);
    expect(put(200_000_00)).toEqual(OK);
    w.day = on('2027-02-10');
    expect(put(400_000_00)).toEqual(REFUSED);
    expect(applyCommand(w, { c: 'cancelSubscription', roundId: round.id })).toEqual(REFUSED);
    expect(round.commitments[me]).toBe(200_000_00);
  });
});

/** A young company the player sees from inside, with a full team, as good as those figures say, and money for years. */
function seenFromInside({ quality = 0.5, ceo = 0.44, team = 0.44, fame = 0.3, over = {} as Partial<Company> } = {}) {
  const w = withPlayer('large');
  const me = w.playerId!;
  const lead = mkPerson(w, { skill: ceo, repIndustry: fame });
  const c = mkCompany(w, { ceoId: lead.id, stage: 'early', quality, revenueM: 50_000_00, costsM: 45_000_00, marketShare: 0, ...over });
  issueShares(w, c.id, lead.id, 900_000);
  const people = mkTeam(w, c, team);
  mkBoard(w, c, [lead.id, me]);
  transfer(w, WORLD, c.id, 5_000_000_00, 'seed');
  return { w, me, c, lead, people };
}

describe('the reserved picture', () => {
  it('who has no post gets no picture, whatever they hold', () => {
    const { w, me, c, fund } = boardroom({ seated: false });
    transferShares(w, c.id, fund, me, 180_000);
    expect(insidePicture(w, me, c)).toBeNull();
    expect(insidePicture(w, WORLD, c)).toBeNull();
    expect(insidePicture(w, c.ceoId, c)).not.toBeNull();
    leaveSeat(w, c, c.board!.seats[1]!.personId);
    const { w: other, me: seated, c: there } = boardroom();
    expect(insidePicture(other, seated, there)!.quality).toEqual(stars(other, seated, there, 'quality'));
    removeRole(other, seated, there.id, 'director');
    expect(insidePicture(other, seated, there)).toBeNull();
  });

  it('changes with nothing hidden: the same estimates give the same picture, whatever lies behind them', () => {
    let moved = 0;
    const seen = new Set<string>();
    for (let i = 0; i < 100; i++) {
      const at = (k: number) => 0.05 + (0.9 * ((i * 37 + k * 61) % 100)) / 100;
      const { w, me, c, lead, people } = seenFromInside({ quality: at(1), ceo: at(2), team: at(3), fame: at(4) });
      const picture = insidePicture(w, me, c)!;
      seen.add(JSON.stringify([picture.outlook, picture.brake, picture.opinion]));
      // Each truth goes as far as it can without moving what anybody makes of it.
      const shift = (set: (by: number) => void, estimates: () => unknown) => {
        const before = JSON.stringify(estimates());
        for (const by of [0.1, -0.1, 0.06, -0.06, 0.03, -0.03, 0]) {
          set(by);
          if (JSON.stringify(estimates()) !== before) continue;
          moved += Math.abs(by);
          return;
        }
      };
      const { quality } = c;
      shift((by) => { c.quality = quality + by; }, () => [stars(w, me, c, 'quality'), stars(w, WORLD, c, 'quality')]);
      for (const person of [lead, ...people]) {
        const skill = person.abilities![0]!;
        shift((by) => setSkill(person, skill + by), () =>
          ABILITIES.map((ability) => [abilityStars(w, me, person.id, ability), abilityStars(w, WORLD, person.id, ability)]));
      }
      Object.assign(c, { polish: 0.1, nameFactor: 1.7, marketView: 0.6 });
      w.macro.growth = 0.01;
      Object.assign(w.markets[c.sectorId]!, { heat: 0.8, mood: -0.8 });
      expect(insidePicture(w, me, c)).toEqual(picture);
    }
    // They moved, and the pictures are not all alike.
    expect(moved).toBeGreaterThan(5);
    expect(seen.size).toBeGreaterThan(8);
  });

  it('says nothing of how a company is answering, nor of when it will all be over', () => {
    const pictures = [{}, { answer: 0.9 }, { fallsOn: 99_999, endsOn: 199_999 }, { keep: 0.9 }].map((over) => {
      const { w, me, c } = seenFromInside({ over: { stage: 'mature' } });
      c.challenge = signs(w, over);
      return insidePicture(w, me, c);
    });
    for (const picture of pictures) expect(picture).toEqual(pictures[0]);
    // Once fallen customers leave, for as long as everybody knows they do: the picture does not tell the day they stop.
    const { w, me, c } = seenFromInside({ quality: 0.9, ceo: 0.9, team: 0.9 });
    expect(insidePicture(w, me, c)!.outlook).not.toBe('down');
    const least = w.pack.params.model.long.overtaken.months[0];
    c.challenge = signs(w, { fallen: true, fallsOn: w.day, endsOn: w.day + 30 * least });
    expect(insidePicture(w, me, c)!.outlook).toBe('down');
    w.day += 31 * least;
    const after = insidePicture(w, me, c);
    delete c.challenge;
    expect(insidePicture(w, me, c)).toEqual(after);
  });

  it('expects more of a good company than of a poor one, and less in a crisis', () => {
    const outlook = (o: Parameters<typeof seenFromInside>[0], phase?: 'crisis') => {
      const { w, me, c } = seenFromInside(o);
      if (phase !== undefined) w.markets[c.sectorId]!.phase = phase;
      return insidePicture(w, me, c)!.outlook;
    };
    const order: InsidePicture['outlook'][] = ['down', 'flat', 'up', 'strong'];
    const [good, poor] = [{ quality: 0.95, ceo: 0.9, team: 0.9, fame: 0.8 }, { quality: 0.1, ceo: 0.1, team: 0.1, fame: 0 }];
    expect(outlook(good)).toBe('strong');
    expect(outlook(poor)).toBe('down');
    expect(order.indexOf(outlook({}, 'crisis'))).toBeLessThan(order.indexOf(outlook(good)));
  });

  it('names what holds the company back most', () => {
    const brake = (o: Parameters<typeof seenFromInside>[0], change?: (w: World, c: Company, people: Id[]) => void) => {
      const { w, me, c, people } = seenFromInside({ quality: 0.8, ceo: 0.8, team: 0.8, fame: 0.5, ...o });
      change?.(w, c, people.map(({ id }) => id));
      return insidePicture(w, me, c)!.brake;
    };
    expect(brake({})).toBeNull();
    expect(brake({ quality: 0.05 })).toBe('idea');
    expect(brake({ ceo: 0.05 })).toBe('lead');
    expect(brake({ fame: 0 })).toBe('fame');
    const areas = ['finance', 'operations', 'commercial', 'product'] as const;
    areas.forEach((area, i) => {
      expect(brake({}, (w, _, people) => setSkill(w.persons[people[i]!]!, 0.02)), area).toBe(area);
    });
    expect(brake({ quality: 0.05 }, (w, c) => {
      transfer(w, c.id, WORLD, w.cash[c.id]! - 1_000_00, 'costs');
      c.history = [1, 2, 3].map((n) => ({ day: w.day - 30 * n, revenue: 0, profit: -1_000_00, cash: 0, valuation: 0 }));
    })).toBe('cash');
  });

  it('sets what the public thinks beside what is seen from inside, as long as a name counts', () => {
    const found = new Set<string | null>();
    for (let seed = 1; seed <= 30; seed++) {
      const { w, me, c } = seenFromInside();
      w.seed = seed;
      const above = (eyes: Id, what: 'quality' | 'ceo') => {
        const { low, high } = stars(w, eyes, c, what);
        return (low + high) / 2;
      };
      const { perQualityStar: q, perCeoStar: p } = w.pack.params.model.reputation;
      const gap = q * (above(WORLD, 'quality') - above(me, 'quality')) + p * (above(WORLD, 'ceo') - above(me, 'ceo'));
      const { opinion } = insidePicture(w, me, c)!;
      found.add(opinion);
      if (opinion === 'below') expect(gap).toBeLessThan(0);
      if (opinion === 'above') expect(gap).toBeGreaterThan(0);
      Object.assign(c, { listed: true, price: 1_00 });
      expect(insidePicture(w, me, c)!.opinion).toBeNull();
    }
    expect(found).toEqual(new Set(['below', 'fair', 'above']));
  });

  it('foresees, on average, how sales go in the year that follows', () => {
    const w = createWorld(loadDataPack(rawFittizioIt), { seed: 3, scale: 0.2 });
    const before = new Map(w.companyIds.flatMap((id) => {
      const c = w.companies[id]!;
      const picture = c.revenueM > 0 ? insidePicture(w, c.ceoId, c) : null;
      return picture === null ? [] : [[id, { outlook: picture.outlook, revenueM: c.revenueM }] as const];
    }));
    advanceDays(w, 365);
    const growth: Record<InsidePicture['outlook'], number[]> = { strong: [], up: [], flat: [], down: [] };
    for (const [id, { outlook, revenueM }] of before) {
      const c = w.companies[id];
      if (c !== undefined) growth[outlook].push(c.revenueM / revenueM);
    }
    const median = (all: number[]) => all.sort((a, b) => a - b)[Math.floor(all.length / 2)]!;
    for (const all of Object.values(growth)) expect(all.length).toBeGreaterThan(5);
    expect(median(growth.strong)).toBeGreaterThan(median(growth.up));
    expect(median(growth.up)).toBeGreaterThan(median(growth.down));
  });
});
