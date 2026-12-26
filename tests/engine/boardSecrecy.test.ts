/**
 * Acceptance of delivery 2A: a board is a room. Two worlds are made the same way; in the
 * second a board has an item on its table that the player, who does not sit there, may
 * not know of. Everything the game answers to the player — every query of the protocol,
 * the answer to every command, the notices that come with them — must then be the same
 * in both, before and after the player has tried all they can do there.
 */
import { describe, expect, it } from 'vitest';
import { resignSeat, seatsOf, setChair, syncBoard } from '../../src/engine/board';
import { dayFromIso, isoFromDay } from '../../src/engine/calendar';
import { issueShares } from '../../src/engine/captable';
import { setExtra } from '../../src/engine/columns';
import { deferItem, isBoardVoting, openMotion, pendingMotions } from '../../src/engine/governance';
import { checkInvariants } from '../../src/engine/invariants';
import { abilityView, accessOf, stars } from '../../src/engine/knowledge';
import { transfer } from '../../src/engine/ledger';
import { hash01 } from '../../src/engine/rng';
import { addRole } from '../../src/engine/roles';
import { riskWord } from '../../src/engine/setbacks';
import { appointCeo } from '../../src/engine/team';
import { discover } from '../../src/engine/traits';
import { ABILITIES, WORLD } from '../../src/engine/types';
import type { Command, Company, Id, MotionKind, World } from '../../src/engine/types';
import { companyView, decisionsView } from '../../src/engine/views';
import { newWorkId } from '../../src/engine/workIds';
import { createSimHandler } from '../../src/worker/handler';
import type { FromWorker } from '../../src/worker/protocol';
import { FERMO, mkCompany, mkFund, mkPerson, withPlayer } from './helpers';

const TOTAL = 100_000;
const KINDS = ['acquire', 'capitalIncrease', 'dividend', 'course', 'replaceCeo', 'ceoPay', 'electChair'] as const;
type Kind = (typeof KINDS)[number];
/** On the table and being voted; put down for the next meeting; put off once by the Chair. */
const STATES = ['voting', 'waiting', 'deferred'] as const;
type State = (typeof STATES)[number];
/** What a Chair may not put off: their own election, the removal of the CEO, the money the company asks for. */
const canBe = (kind: Kind, state: State) => state !== 'deferred' || !['replaceCeo', 'electChair', 'capitalIncrease'].includes(kind);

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

/**
 * A mature company with a profit, of which the player holds `part` and no seat, and a
 * smaller one its board may want to buy, of which the player holds a tenth. With
 * `hidden`, the board of the first has an item of that kind in that state; with `works`,
 * the player runs its finance; with `leads` they lead it;
 * with `listed` it is on the market; with `left` the player sat on
 * its board until two days ago, before the item; with `sentBefore` they left to somebody they trust, long
 * before it, the seat their shares give them.
 */
function world(part: number, hidden: { kind: Kind; state: State } | null, { works = false, leads = false, listed = false, left = false, sentBefore = false } = {}) {
  const w = withPlayer('large');
  w.pack.params.lifestyles = [0, 0, 0];
  w.day = dayFromIso('2027-02-10');
  const player = w.playerId!;
  transfer(w, WORLD, player, 100_000_000_00, 'seed');
  const fund = mkFund(w).id;
  const holders: [Id, number][] = part > 0 ? [[player, part], [fund, 0.25]] : [[fund, 0.25]];
  const history = Array.from({ length: 12 }, (_, i) => ({
    day: w.day - (12 - i) * 30, revenue: 100_000_00, profit: 50_000_00, cash: 0, valuation: 0,
  }));
  const { c, founder } = company(w, 0.6, holders, {
    stage: 'mature', course: 'profit', costsM: 50_000_00, revenueM: 100_000_00, history,
    ...(listed && { listed: true, price: 40_00 }),
  });
  c.courseSinceDay = w.day - 400;
  transfer(w, WORLD, c.id, 10_000_000_00, 'seed');
  const target = company(w, 0.9, [[player, 0.1]]);
  // Somebody chairs that board, in both worlds.
  if (c.board!.chairId === null) {
    expect(c.board!.seats.some(({ personId }) => personId !== player && setChair(w, c, personId))).toBe(true);
  }
  if (works) {
    c.execs.finance = { personId: player, sinceDay: w.day, salaryM: 0 };
    addRole(w, { personId: player, companyId: c.id, kind: 'cLevel', area: 'finance', sinceDay: w.day });
    expect(accessOf(w, player, c)).toBe('insider');
  }
  if (leads) {
    appointCeo(w, c, player, 'founded');
    expect(accessOf(w, player, c)).toBe('insider');
  }
  if (left) {
    const post = { companyId: c.id, companyName: c.name, kind: 'director', area: null, from: w.day - 90, to: w.day - 2, major: true } as const;
    w.careers[player] = [post];
  }
  if (sentBefore) {
    expect(resignSeat(w, c, player)).toBe(true);
    w.careers[player] = w.careers[player]!.map((post) => ({ ...post, from: w.day - 900, to: w.day - 800 }));
    w.news = [];
    w.playerNewsCount = 0;
    expect(accessOf(w, player, c)).not.toBe('insider');
  }
  // A fifth of the company is a seat: below it the player is outside the room.
  expect(seatsOf(c, player)).toBe((c.shares[player] ?? 0) >= c.sharesOutstanding / 5 ? 1 : 0);
  expect(c.board!.seats.length).toBeGreaterThan(0);

  if (hidden === null) {
    // The number the hidden item takes in the other world: what the player makes afterwards is numbered alike in both.
    w.nextId += 1;
  } else {
    const payload: Partial<Record<MotionKind, Record<string, number>>> = {
      acquire: { targetId: target.c.id, premiumPermille: 300 }, capitalIncrease: { targetAmount: 1_000_000_00 },
      dividend: { total: 1_000_00 }, course: { course: 1 }, ceoPay: { payM: 1_000_00 }, electChair: { personId: founder },
    };
    const m = openMotion(w, c.id, hidden.kind, null, payload[hidden.kind] ?? {}, { atNextMeeting: hidden.state !== 'voting' });
    expect(m.body).toBe('board');
    if (hidden.state === 'deferred') expect(deferItem(w, m.id, c.board!.chairId!)).toBe('ok');
    expect(isBoardVoting(w, c)).toBe(hidden.state === 'voting');
  }
  expect(checkInvariants(w)).toEqual([]);
  return { w, player, c, founder, fund, target: target.c, firstNew: w.nextId };
}

/** Everything the player can ask about those companies and people, by the names the interface uses. */
function questions({ c, founder, fund, target, player }: ReturnType<typeof world>): [string, unknown[]][] {
  const held = c.shares[player] ?? 0;
  const deal = (sharesDelta: number, otherId: Id | null) =>
    ['boardPreview', [c.id, { sharesDelta, viaRoundId: null, amount: 0, wantsSeat: false, otherId }]] as [string, unknown[]];
  return [
    ['header', []],
    ['companies', [{}, { by: 'name', dir: 'asc' }, 0, 50]],
    ['company', [c.id]], ['company', [target.id]],
    ['profile', [c.id]], ['profile', [target.id]],
    ['news', [0, 200, false, undefined]], ['news', [0, 200, true, undefined]],
    ['sectors', []],
    ['rankings', ['persons', 50]], ['rankings', ['companies', 50]],
    ['portfolio', []], ['deals', []], ['decisions', []], ['character', []], ['overview', []], ['rules', []],
    ['person', [founder]], ['person', [player]], ['person', [c.board!.seats[0]!.personId]],
    ['faces', [[founder, player, ...c.board!.seats.map(({ personId }) => personId)]]],
    ['people', ['all', 'opinion', 0, 400]], ['people', ['colleagues', 'name', 0, 400]],
    ['marks', [0]], ['founding', []], ['leaders', [c.sectorId]], ['nameProblem', [c.name]], ['moneyMonths', [c.sectorId, 100_000_00, 0]],
    ['fameRanking', [50]], ['career', []], ['openPosts', []], ['openPosts', ['director']],
    ...([['ceo', null], ['director', null], ['chair', null], ['cLevel', 'finance'], ['cLevel', 'product']] as const)
      .map(([kind, area]) => ['jobPreview', [{ companyId: c.id, kind, area }]] as [string, unknown[]]),
    ...(['ceo', 'director', 'finance', 'operations', 'commercial', 'product'] as const).map((post) => ['candidates', [c.id, post]] as [string, unknown[]]),
    // Invented deals: a fifth more, all the founder has, most of the fund's, a sale of everything.
    deal(20_000, founder), deal(c.shares[founder]!, founder), deal(20_000, fund),
    ...(held > 0 ? [deal(-held, fund), deal(-held, null)] : []),
    ['boardPreview', [target.id, { sharesDelta: 50_000, viaRoundId: null, amount: 0, wantsSeat: false, otherId: target.ceoId }]],
  ];
}

/** Everything the interface lets the player try there, allowed or not: dealing, asking the board, proposing. */
function attempts({ c, founder, fund, target }: ReturnType<typeof world>): Command[] {
  return [
    { c: 'offerBuyPrivate', companyId: c.id, sellerId: fund, shares: 1_000, pricePerShare: 1_00 },
    { c: 'offerBuyPrivate', companyId: target.id, sellerId: target.ceoId, shares: 1_000, pricePerShare: 1_00 },
    { c: 'listForSale', companyId: c.id, shares: 100, pricePerShare: 1_000_00 },
    { c: 'listForSale', companyId: target.id, shares: 100, pricePerShare: 1_000_00 },
    { c: 'tradeListed', companyId: c.id, side: 'buy', shares: 10 },
    { c: 'tradeListed', companyId: c.id, side: 'sell', shares: 10 },
    { c: 'standForChair', companyId: c.id },
    { c: 'leaveSeat', companyId: c.id, what: 'seat' },
    { c: 'leaveSeat', companyId: c.id, what: 'chair' },
    { c: 'orderItems', companyId: c.id, motionIds: [] },
    { c: 'proposeCourse', companyId: c.id, course: 'growth' },
    { c: 'proposeCourse', companyId: c.id, course: 'balance' },
    { c: 'proposeCourse', companyId: c.id, course: 'profit' },
    { c: 'proposeMotion', companyId: c.id, kind: 'replaceCeo' },
    { c: 'proposeMotion', companyId: c.id, kind: 'dividend' },
    { c: 'proposeMotion', companyId: c.id, kind: 'appointIndependent' },
    { c: 'proposeMotion', companyId: c.id, kind: 'revokeIndependent', personId: founder },
    { c: 'proposeMotion', companyId: c.id, kind: 'replaceCeo' },
    { c: 'proposeCourse', companyId: c.id, course: 'growth' },
    { c: 'askOwnPay', companyId: c.id, payM: 9_000_00 },
    { c: 'askDividend', companyId: c.id, payout: 0.5 },
    { c: 'askPurchase', companyId: c.id, targetId: target.id, premiumPermille: 300 },
    { c: 'askRound', companyId: c.id, targetAmount: 1_000_000_00, pricePerShare: 40_00 },
    { c: 'closeCompany', companyId: c.id },
    { c: 'setLogo', companyId: c.id, logo: null },
    { c: 'addOwnMoney', companyId: c.id, amount: 10_000_00 },
    // Last, for they freeze dealings: the answers above must not depend on them.
    { c: 'proposeMotion', companyId: c.id, kind: 'seekSale' },
    { c: 'proposeMotion', companyId: c.id, kind: 'liquidation' },
    { c: 'proposeMotion', companyId: target.id, kind: 'seekSale' },
  ];
}

/** What the game says to the player from the first question to the last, as the interface receives it. */
function heard(setup: ReturnType<typeof world>): string[] {
  const sent: FromWorker[] = [];
  const handler = createSimHandler((m) => sent.push(m));
  handler.handle({ t: 'load', world: setup.w });
  expect(sent.find((m) => m.t === 'loadError')).toBeUndefined();
  let rid = 0;
  const ask = () => questions(setup).forEach(([q, args]) => handler.handle({ t: 'query', rid: ++rid, q, args }));
  ask();
  for (const cmd of attempts(setup)) {
    handler.handle({ t: 'command', rid: ++rid, cmd });
    // After each, what the player would look at next.
    for (const q of ['decisions', 'deals', 'header']) handler.handle({ t: 'query', rid: ++rid, q, args: [] });
    handler.handle({ t: 'query', rid: ++rid, q: 'company', args: [setup.c.id] });
  }
  ask();
  expect(checkInvariants(handler.world!)).toEqual([]);
  return inOrder(sent.map((m) => JSON.stringify(m)), setup.firstNew);
}

/**
 * The numbers the game gives to what is made after the set-up (offers, lots, items) are
 * compared by the order in which they are first heard of, not by their value: a request
 * that joins an item the board already had makes no new item, and every number after it
 * is one lower. The interface shows none of them.
 */
function inOrder(messages: string[], firstNew: Id): string[] {
  const order = new Map<string, number>();
  return messages.map((m) => m.replace(/"(id|motionId|offerId|listingId)":(\d+)/g, (whole, key: string, n: string) => {
    if (Number(n) < firstNew) return whole;
    if (!order.has(n)) order.set(n, order.size);
    return `"${key}":"new ${order.get(n)}"`;
  }));
}

describe('a board that has something on its table, seen by a shareholder who does not sit there', () => {
  for (const part of [0, 0.02, 0.15]) {
    it(`answers every question and every command as if it had nothing, to who holds ${part * 100}%`, { timeout: 120_000 }, () => {
      const plain = heard(world(part, null));
      // The questions are answered, and some of the commands are accepted: the comparison is not of two refusals.
      const answers = plain.map((m) => JSON.parse(m) as FromWorker);
      expect(answers.filter((m) => m.t === 'reply' && !m.ok)).toEqual([]);
      const accepted = answers.filter((m) => m.t === 'reply' && m.ok && (m.value as { ok?: boolean } | null)?.ok === true).length;
      expect(accepted).toBeGreaterThanOrEqual(part >= 0.1 ? 6 : 2);
      for (const kind of KINDS) {
        for (const state of STATES.filter((x) => canBe(kind, x))) {
          const other = heard(world(part, { kind, state }));
          expect(other.length, `${kind}, ${state}`).toBe(plain.length);
          // One by one, to name the first answer that gives the room away.
          other.forEach((m, i) => expect(m, `${kind}, ${state}: message ${i}`).toBe(plain[i]));
        }
      }
    });
  }

  /** In every state an item of those kinds can be in, whoever asks as those options say hears what they would without it. */
  function hearsNothing(part: number, options: Parameters<typeof world>[2], kinds: readonly Kind[] = KINDS): FromWorker[] {
    const plain = heard(world(part, null, options));
    for (const kind of kinds) {
      for (const state of STATES.filter((x) => canBe(kind, x))) {
        const other = heard(world(part, { kind, state }, options));
        expect(other.length, `${kind}, ${state}`).toBe(plain.length);
        other.forEach((m, i) => expect(m, `${kind}, ${state}: message ${i}`).toBe(plain[i]));
      }
    }
    return plain.map((m) => JSON.parse(m) as FromWorker);
  }

  /** What each post is told of without a seat (ruling R122): spelled out here, not asked of the engine. */
  const TOLD = { works: ['capitalIncrease', 'dividend'], leads: ['acquire', 'capitalIncrease', 'dividend', 'course', 'ceoPay'] } as const;
  const notTold = (post: keyof typeof TOLD) => KINDS.filter((kind) => !(TOLD[post] as readonly Kind[]).includes(kind));

  it('stays in the room for who runs its finance without a seat, but for rounds and dividends', { timeout: 120_000 }, () => {
    for (const part of [0, 0.02]) hearsNothing(part, { works: true }, notTold('works'));
  });

  it('tells who works there without a seat of what is in the matters of their post: what and when, nothing of the room', { timeout: 120_000 }, () => {
    for (const post of ['works', 'leads'] as const) {
      for (const kind of TOLD[post]) {
        for (const state of STATES.filter((x) => canBe(kind, x))) {
          for (const part of [0, 0.02]) {
            const { w, c, player, target } = world(part, { kind, state }, { [post]: true });
            const [item] = pendingMotions(w, c.id);
            const terms: Record<(typeof TOLD)['leads'][number], object> = {
              acquire: { targetId: target.id, targetName: target.name, premium: 0.3 }, capitalIncrease: { targetAmount: 1_000_000_00 },
              dividend: { total: 1_000_00 }, course: { course: 'balance' }, ceoPay: { payM: 1_000_00 },
            };
            const told = {
              motionId: item!.id, companyId: c.id, companyName: c.name, kind, summary: terms[kind],
              meetingIso: state === 'voting' ? null : isoFromDay(item!.votingFromDay),
            };
            expect(companyView(w, player, c.id), `${post}, ${kind}, ${state}`).toMatchObject({ agenda: [told], openMotions: [] });
            expect(decisionsView(w, player)).toMatchObject({ agenda: [told], board: [], asked: [] });
          }
        }
      }
    }
  });

  it('says about people nothing to who leads the company without a seat, though what they may ask of the board is told', { timeout: 120_000 }, () => {
    for (const part of [0, 0.02]) {
      const answers = JSON.stringify(hearsNothing(part, { leads: true }, notTold('leads')));
      expect(answers).toMatch(/"mandate":\{"hire":"?[a-zA-Z]+"?,"dismiss":"notReady","course":null,"round":null,"dividend":null/);
    }
  });

  it('is not told by why shares of a listed company may not be traded, to who works there or has just left the board', { timeout: 120_000 }, () => {
    for (const options of [{ works: true }, { left: true }]) {
      const answers = hearsNothing(0.02, { ...options, listed: true }, 'works' in options ? notTold('works') : KINDS);
      // In February the block is there, and is told: always for the same reason.
      const [left, dayIs] = 'left' in options ? [true, 'exact'] : [false, 'earliest'];
      const block = { why: 'quarter', left, dayIso: '2027-04-01', dayIs };
      expect(JSON.stringify(answers)).toContain(`"tradingBlock":${JSON.stringify(block)}`);
      expect(JSON.stringify(answers)).toContain('"insiderPeriod"');
    }
  });

  it('stays in the room for who has sent somebody else to their seat: they trade freely, and nothing tells them why they should not', { timeout: 120_000 }, () => {
    for (const listed of [false, true]) {
      const answers = JSON.stringify(hearsNothing(0.4, { listed, sentBefore: true }));
      expect(answers).not.toContain('insiderPeriod');
      expect(answers).not.toMatch(/"tradingBlock":\{/);
    }
  });

  it('is no reason for a shareholder to be told of a block: they have none', { timeout: 120_000 }, () => {
    const answers = JSON.stringify(hearsNothing(0.02, { listed: true }));
    expect(answers).not.toContain('insiderPeriod');
    expect(answers).not.toMatch(/"tradingBlock":\{/);
    expect(answers).not.toMatch(/"inside":\{/);
  });

  it('is seen by who sits there: the same comparison tells the two worlds apart', () => {
    // 0.4 of the shares issued after the founder's are a third of the company, and a seat.
    const [plain, seen] = [null, { kind: 'dividend', state: 'voting' } as const].map((hidden) => heard(world(0.4, hidden)));
    // Before any command: among the answers to the first questions.
    const first = plain!.findIndex((m, i) => m !== seen![i]);
    expect(first).toBeGreaterThanOrEqual(0);
    expect(first).toBeLessThan(30);
    expect(seen![first]).toContain('"pendingDecisions":1');
    expect(plain![first]).toContain('"pendingDecisions":0');
  });
});

describe('the traits of others', () => {
  /** What they have after the first, which may be known; in the second world the opposite of each, and in the third fewer. */
  const HIDDEN = [['temerario', 'avido', 'istintivo'], ['prudente', 'generoso', 'studioso'], ['temerario']];
  /** Everybody but the player has those traits, of which the player knows so many. */
  const withTraits = (hidden: string[], known: 0 | 1, part: number, options: Parameters<typeof world>[2]) => {
    const setup = world(part, null, options);
    // Who has come to lead a company today looks for people at once, and discovers a trait of theirs: here they came some days ago.
    for (const role of setup.w.roles[setup.player] ?? []) if (role.kind === 'ceo') setup.w.companies[role.companyId]!.ceoSinceDay = role.sinceDay -= 5;
    for (const person of Object.values(setup.w.persons)) {
      // The player has none of those: their own are in the answers.
      setExtra(person, 'traits', person.id === setup.player ? ['schietto', 'pragmatico'] : ['leale', ...hidden]);
      discover(setup.w, person.id, known);
      // Of their parents they know everything from the first day: there is nothing hidden to compare.
      if (setup.w.persons[setup.player]!.kin!.parents.includes(person.id)) { setExtra(person, 'traits', []); delete setup.w.player!.knownTraits[person.id]; }
    }
    return setup;
  };

  for (const [who, part, options] of [
    ['holds shares', 0.02, {}], ['sits on the board', 0.4, {}], ['sits on the board of a listed company', 0.4, { listed: true }],
    ['leads it', 0.02, { leads: true }], ['leads it and sits there', 0.4, { leads: true }],
  ] as const) {
    it(`are in no answer to a player who ${who}, to any question or command, until they are discovered`, { timeout: 120_000 }, () => {
      for (const known of [0, 1] as const) {
        const [plain, ...others] = HIDDEN.map((hidden) => heard(withTraits(hidden, known, part, options)));
        for (const other of others) {
          expect(other.length).toBe(plain!.length);
          other.forEach((m, i) => expect(m, `${known} known: message ${i}`).toBe(plain![i]));
        }
        expect(plain!.join().includes('"leale"')).toBe(known === 1);
        for (const id of HIDDEN.flat()) expect(plain!.join()).not.toContain(`"${id}"`);
      }
    });
  }
});

describe('what is hidden of people and of a company', () => {
  /** Everything the player can ask of a world where they sit on the board, chair it or only hold shares. */
  const asked = (setup: ReturnType<typeof world>): string[] => {
    const sent: FromWorker[] = [];
    const handler = createSimHandler((m) => sent.push(m));
    handler.handle({ t: 'load', world: setup.w });
    expect(sent.find((m) => m.t === 'loadError')).toBeUndefined();
    const everybody = Object.keys(setup.w.persons).map((id) => ['person', [Number(id)]] as [string, unknown[]]);
    everybody.push(['faces', [Object.keys(setup.w.persons).map(Number)]]);
    [...questions(setup), ...everybody].forEach(([q, args], rid) => handler.handle({ t: 'query', rid, q, args }));
    expect(sent.filter((m) => m.t === 'reply' && !m.ok)).toEqual([]);
    return sent.map((m) => JSON.stringify(m));
  };

  /** Moves each of those truths as far as it goes, up to a tenth, without changing what the player or the public makes of it. */
  function moveTruths({ w, c, target, player }: ReturnType<typeof world>): number {
    let moved = 0;
    const shift = (set: (by: number) => void, estimates: () => unknown) => {
      const before = JSON.stringify(estimates());
      for (const by of [0.1, -0.1, 0.05, -0.05, 0.02, -0.02, 0]) {
        set(by);
        if (JSON.stringify(estimates()) !== before) continue;
        moved += Math.abs(by);
        return;
      }
    };
    const eyes = [player, WORLD];
    for (const person of Object.values(w.persons)) {
      // The player knows their own.
      if (person.id === player || person.abilities === undefined) continue;
      const { abilities } = person;
      ABILITIES.forEach((ability, i) => {
        const [now, max] = [abilities[i]!, abilities[ABILITIES.length + i]!];
        const seen = () => eyes.map((id) => abilityView(w, id, person.id, ability));
        const ten = (x: number) => Math.round(x * 10_000) / 10_000;
        shift((by) => (abilities[ABILITIES.length + i] = ten(Math.min(1, Math.max(now, max + by)))), seen);
        const top = abilities[ABILITIES.length + i]!;
        shift((by) => (abilities[i] = ten(Math.min(top, Math.max(0, now + by)))), seen);
      });
    }
    for (const one of [c, target]) {
      const { quality } = one;
      shift((by) => (one.quality = quality + by), () => eyes.map((id) => stars(w, id, one, 'quality')));
      one.polish += 0.01;
    }
    Object.assign(c.challenge ?? {}, { fallsOn: w.day + 700, endsOn: w.day + 1_900, keep: 0.75, answer: 0.6 });
    return moved;
  }

  /** Moves the chance of every choice as far as the word for it stays, and what may come of it altogether; and the day the head of the other company goes. */
  function moveSetback({ w, c, player }: ReturnType<typeof world>): void {
    const [def] = w.pack.setbacks;
    def!.options.forEach((option, i) => {
      const [base, word] = [option.base, riskWord(w, player, c, def!, i)];
      const moved = [0.2, -0.2, 0.1, -0.1, 0.05, -0.05].map((by) => base + by).find((next) => {
        option.base = next;
        return next > 0 && next < 1 && riskWord(w, player, c, def!, i) === word;
      });
      expect(moved, `option ${i}`).toBeDefined();
      option.good = [{ k: 'growth', monthly: 0.03, months: 12 }];
      option.bad = [{ k: 'cash', monthsOfCosts: -3 }, { k: 'fame', delta: -0.03 }];
    });
    for (const application of Object.values(w.player!.applications)) application.answersDay = w.day + 40;
  }

  // 0.4 of the shares issued after the founder's are a third of the company, and a seat.
  for (const [who, part, options] of [
    ['holds shares', 0.02, {}], ['sits on the board', 0.4, {}], ['sits on the board of a listed company', 0.4, { listed: true }],
    ['works there', 0.02, { works: true }], ['leads it', 0.02, { leads: true }], ['leads it and sits there', 0.4, { leads: true }],
  ] as const) {
    it(`is in no answer to who ${who}: the same estimates, the same answers`, { timeout: 120_000 }, () => {
      const [before, after] = [world(part, null, options), world(part, null, options)];
      for (const { w, c, target } of [before, after]) {
        // People differ, and one of the companies may be overtaken.
        for (const person of Object.values(w.persons)) {
          if (person.id === w.playerId) continue;
          const at = (k: number) => Math.round(10_000 * (0.1 + 0.6 * hash01(77, person.id, k))) / 10_000;
          person.abilities = [...ABILITIES.map((_, i) => at(i)), ...ABILITIES.map((_, i) => at(i) + 0.2)];
          person.abilities = person.abilities.map((x) => Math.round(10_000 * x) / 10_000);
        }
        // Something to choose about, and somebody who waits for the head of the other company to go.
        w.pack.setbacks = [{ ...structuredClone(FERMO), area: 'finance' }];
        const [cardId, id] = [newWorkId(w), newWorkId(w)];
        if ('works' in options || 'leads' in options) {
          w.setbacks[cardId] = { id: cardId, companyId: c.id, def: FERMO.id, openedDay: w.day, deadlineDay: w.day + 14 };
        }
        w.player!.applications[id] = { id, companyId: target.id, kind: 'ceo', area: null, sinceDay: w.day, answersDay: w.day + 365 };
        c.challenge = { sinceDay: w.day - 100, fallsOn: w.day + 400, endsOn: w.day + 1_300, keep: 0.5, fallen: false, answer: 0 };
      }
      const moved = moveTruths(after);
      expect(moved).toBeGreaterThan(1);
      moveSetback(after);
      const [plain, other] = [asked(before), asked(after)];
      expect(plain.join().includes('"def":"fermo"')).toBe('leads' in options || 'works' in options);
      expect(plain.join()).toContain(part === 0.02 && !('works' in options) ? '"inside":null' : '"inside":{"quality"');
      other.forEach((m, i) => expect(m, `message ${i}`).toBe(plain[i]));
    });
  }
});
