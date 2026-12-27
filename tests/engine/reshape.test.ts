/** Founding a holding and changing a group: what is moved is worth the same, cost goes along, and nothing is done by half. */
import { describe, expect, it } from 'vitest';
import { syncBoards } from '../../src/engine/board';
import { voiceOf } from '../../src/engine/blocs';
import { booksOf } from '../../src/engine/books';
import { companiesOf, holdersOf, issueShares, transferShares } from '../../src/engine/captable';
import { openMotion, pendingMotions } from '../../src/engine/governance';
import { levelsUnder, moneyPart, throughValue } from '../../src/engine/holdings';
import { checkInvariants } from '../../src/engine/invariants';
import { balance, totalCash, transfer } from '../../src/engine/ledger';
import { endCompany } from '../../src/engine/lifecycle';
import { applyCommand } from '../../src/engine/player';
import { publicWorth } from '../../src/engine/fairPrice';
import { isAllTheirs, leastCapital, settleReshape, termsOf } from '../../src/engine/reshape';
import { hash01 } from '../../src/engine/rng';
import { openRound } from '../../src/engine/rounds';
import { advanceDay } from '../../src/engine/tick';
import { PUBLIC, WORLD } from '../../src/engine/types';
import type { Cents, Command, CommandResult, Id, Motion, ReshapeCommand, World } from '../../src/engine/types';
import { mkEarning, mkFund, mkHolding, mkInvestor, mkPerson, passed, withPlayer } from './helpers';

const OK: CommandResult = { ok: true };
const refused = (error: string) => ({ ok: false, error });
const sound = (w: World) => {
  expect(checkInvariants(w)).toEqual([]);
  expect(totalCash(w)).toBe(0);
};

/** The player with companies that are all theirs, each paid something, and a lot of cash. */
function owner(companies = 4) {
  const w = withPlayer('large');
  const me = w.playerId!;
  transfer(w, WORLD, me, 50_000_000_00, 'seed');
  const works = Array.from({ length: companies }, (_, i) => {
    const c = mkEarning(w, (i + 1) * 100_000_00);
    issueShares(w, c.id, me, 10_000 + 7 * i);
    w.player!.costBasis[c.id] = 1_000_000_01 * (i + 1);
    w.player!.costDay[c.id] = w.day - 1_000 - i;
    return c.id;
  });
  return { w, me, works };
}
const found = (w: World, shares: [Id, number][], capital = 1_000_000_00, name = `Gruppo ${w.nextHoldingId}`): Id => {
  const result = applyCommand(w, { c: 'foundHolding', name, capital, shares, logo: null }) as { ok: true; companyId: Id };
  expect(result.ok, JSON.stringify(result)).toBe(true);
  return result.companyId;
};
/** Does it on the terms of the day, as the screens do. */
const contribute = (w: World, holdingId: Id, companyId: Id, shares: number, via?: Id): Command =>
  ({ c: 'contribute', holdingId, companyId, shares, newShares: termsOf(w, holdingId, companyId, shares, via ?? w.playerId!), ...(via !== undefined && { via }) });
const costs = (w: World): Cents => Object.values(w.player!.costBasis).reduce((sum, cost) => sum + cost, 0);
const all = (w: World, holderId: Id, companyId: Id) => w.companies[companyId]!.shares[holderId] ?? 0;
/** The votes are of blocs.ts and governance.ts: here it is what is done with a yes. */
const agree = (w: World, companyId: Id): Motion => {
  const m = pendingMotions(w, companyId).find(({ kind, status }) => (kind === 'reshape' || kind === 'related') && status === 'open')!;
  settleReshape(w, passed(w, m));
  return m;
};

describe('founding one', () => {
  it('takes the shares and the money, and what they had cost goes along', () => {
    const { w, me, works } = owner();
    const [cash, cost] = [balance(w, me), costs(w)];
    const h = found(w, [[works[0]!, 10_000], [works[1]!, 5_000]]);
    const { foundingCost } = w.pack.params.holding;
    expect(balance(w, me)).toBe(cash - 1_000_000_00 - foundingCost);
    expect(balance(w, h)).toBe(1_000_000_00);
    // The shares count there for what they had cost, or are worth if it is less: a loss is not there twice.
    expect(w.companies[h]!.holding!.paidIn).toBe(1_000_000_00 + Object.values(w.companies[h]!.holding!.books.costBasis).reduce((sum, one) => sum + one, 0));
    expect(holdersOf(w, h)).toHaveLength(1);
    expect([all(w, h, works[0]!), all(w, h, works[1]!), all(w, me, works[1]!)]).toEqual([10_000, 5_000, 5_007]);
    // What founding costs is lost, and no part of what the shares were paid.
    expect(costs(w)).toBe(cost + 1_000_000_00);
    expect([w.companies[h]!.ceoId, voiceOf(w, h)]).toEqual([me, me]);
    expect(w.news.at(-1)).toMatchObject({ kind: 'holdingFounded', companyId: h });
    sound(w);
  });

  it.each<[string, (s: ReturnType<typeof owner>) => Partial<Extract<ReshapeCommand, { c: 'foundHolding' }>>, string]>([
    ['a name that is none', () => ({ name: '!' }), 'invalidName'],
    ['the name of another', ({ w, works }) => ({ name: w.companies[works[0]!]!.name }), 'nameTaken'],
    ['too little money for its first year', ({ w }) => ({ capital: leastCapital(w, 1) - 1 }), 'belowMinCapital'],
    ['no whole number', () => ({ capital: 1.5 }), 'invalidAmount'],
    ['more money than they have', ({ w, me }) => ({ capital: balance(w, me) }), 'insufficientCash'],
    ['a logo that cannot be', () => ({ logo: { shape: 'x' } as never }), 'invalidLogo'],
    ['shares they have not', ({ works }) => ({ shares: [[works[0]!, 10_001]] }), 'insufficientShares'],
    ['shares of nothing', () => ({ shares: [[999, 1]] }), 'notFound'],
    ['the same twice', ({ works }) => ({ shares: [[works[0]!, 1], [works[0]!, 1]] }), 'notAllowed'],
    ['no shares of one', ({ works }) => ({ shares: [[works[0]!, 0]] }), 'invalidAmount'],
    ['one that is raising capital', ({ w, works }) => (openRound(w, works[0]!, 1_000_000_00), {}), 'raising'],
  ])('is refused, and nothing is done, with %s', (_, change, error) => {
    const s = owner();
    const cmd = { c: 'foundHolding' as const, name: 'Gruppo Alfa', capital: 1_000_000_00, shares: [[s.works[0]!, 100]] as [Id, number][], logo: null, ...change(s) };
    const before = JSON.stringify(s.w);
    expect(applyCommand(s.w, cmd)).toEqual(refused(error));
    expect(JSON.stringify(s.w)).toBe(before);
  });

  it('no idea goes in, nor shares that are locked, nor a sixth level', () => {
    const { w, me } = owner(1);
    transfer(w, WORLD, me, 10_000_000_00, 'seed');
    const idea = applyCommand(w, { c: 'foundCompany', sectorId: w.pack.sectors[0]!.id, name: 'Idea Mia', capital: 2_000_000_00, lead: null, poolPermille: 0, logo: null }) as { ok: true; companyId: Id };
    expect(idea.ok).toBe(true);
    const make = (id: Id): Command => ({ c: 'foundHolding', name: `Sopra ${id}`, capital: 1_000_000_00, shares: [[id, 1]], logo: null });
    expect(['stillAnIdea', 'sharesLocked']).toContain((applyCommand(w, make(idea.companyId)) as { error: string }).error);
    let top = found(w, []);
    for (let level = 1; level < 5; level++) top = found(w, [[top, all(w, me, top)]]);
    expect(levelsUnder(w, top)).toBe(5);
    expect(applyCommand(w, make(top))).toEqual(refused('tooManyLevels'));
    sound(w);
  });
});

describe('moving a company', () => {
  it('into a holding with others in it gives the giver what they bring and takes nothing from the others, once these have agreed', () => {
    const { w, me, works } = owner();
    const other = mkPerson(w).id;
    const h = found(w, [[works[0]!, 10_000]]);
    transferShares(w, h, me, other, Math.floor(all(w, me, h) * 0.3));
    const worthOf = (holderId: Id) => moneyPart(w, holderId, h) * publicWorth(w, w.companies[h]!);
    const before = worthOf(other);
    const brought = publicWorth(w, w.companies[works[1]!]!);
    const mine = worthOf(me);
    expect(applyCommand(w, contribute(w, h, works[1]!, 10_007))).toEqual(OK);
    expect(all(w, h, works[1]!)).toBe(0);
    agree(w, h);
    expect(all(w, h, works[1]!)).toBe(10_007);
    const share = publicWorth(w, w.companies[h]!) / w.companies[h]!.sharesOutstanding;
    expect(Math.abs(worthOf(other) - before)).toBeLessThan(2 * share);
    expect(Math.abs(worthOf(me) - mine - brought)).toBeLessThan(2 * share);
    sound(w);
  });

  it('the terms shown go along with the command: others by now, and nothing is done', () => {
    const { w, works } = owner();
    const h = found(w, []);
    const cmd = contribute(w, h, works[0]!, 100) as Extract<Command, { c: 'contribute' }>;
    expect(applyCommand(w, { ...cmd, newShares: cmd.newShares + 1 })).toEqual(refused('termsChanged'));
    expect(applyCommand(w, cmd)).toEqual(OK);
  });

  it('up, gives each holder their part of it, and what it had cost', () => {
    const { w, me, works } = owner();
    const h = found(w, [[works[0]!, 10_000], [works[1]!, 10_007]]);
    const other = mkPerson(w).id;
    transferShares(w, h, me, other, all(w, me, h) / 4);
    expect(applyCommand(w, { c: 'handUp', holdingId: h, companyId: works[0]!, shares: 1_001 })).toEqual(OK);
    expect(all(w, me, works[0]!)).toBe(0);
    agree(w, h);
    expect([all(w, me, works[0]!), all(w, other, works[0]!), all(w, h, works[0]!)]).toEqual([751, 250, 8_999]);
    sound(w);
  });

  it('a holding below zero hands nothing up', () => {
    const { w, works } = owner();
    const h = found(w, [[works[0]!, 10_000]]);
    transfer(w, h, WORLD, 1_000_001_00, 'costs');
    expect(applyCommand(w, { c: 'handUp', holdingId: h, companyId: works[0]!, shares: 1 })).toEqual(refused('insufficientCash'));
  });

  it('a holding never comes to own itself, by any of the ways', () => {
    const { w, me, works } = owner();
    const bottom = found(w, [[works[0]!, 10_000]]);
    const top = found(w, [[bottom, Math.floor(all(w, me, bottom) / 2)]]);
    expect(applyCommand(w, contribute(w, bottom, top, 10))).toEqual(refused('circle'));
    expect(applyCommand(w, contribute(w, top, works[0]!, 10, bottom))).toEqual(refused('circle'));
    expect(applyCommand(w, contribute(w, top, top, 10))).toEqual(refused('ownShares'));
    sound(w);
  });
});

/** What the player would have at the bottom if they undid it all: by company, the shares, through all the ways there are. */
const atBottom = (w: World, me: Id, works: Id[]) => works.map((id) => moneyPart(w, me, id) * w.companies[id]!.sharesOutstanding);

describe('a group turned upside down and back is what it was', () => {
  it('300 random moves: worth the same but for what founding costs, costs to the cent, no circle, never more than five levels', () => {
    let done = 0;
    for (let seed = 0; seed < 6; seed++) {
      const { w, me, works } = owner(6);
      const u = (...key: number[]) => hash01(seed, 46, ...key);
      const worth = () => balance(w, me) + companiesOf(w, me).reduce((sum, id) => sum + (publicWorth(w, w.companies[id]!) * all(w, me, id)) / w.companies[id]!.sharesOutstanding, 0);
      const start = { bottom: atBottom(w, me, works), worth: worth(), cost: costs(w) };
      let [paid, putIn, made] = [0, 0, 0];
      for (let i = 0; made < 50 && i < 2_000; i++) {
        const mine = companiesOf(w, me);
        const pick = <T>(list: readonly T[], key: number): T | undefined => list[Math.floor(u(i, key) * list.length)];
        const h = pick(w.holdingIds, 1), what = u(i, 2);
        let cmd: Command | null = null;
        if (h === undefined || (what < 0.15 && w.holdingIds.length < 8)) {
          const shares = mine.filter((id) => u(i, 3, id) < 0.4).map((id): [Id, number] => [id, Math.max(1, Math.floor(all(w, me, id) * u(i, 4, id)))]);
          cmd = { c: 'foundHolding', name: `Gruppo ${seed} ${i}`, capital: 500_000_00, shares, logo: null };
        } else if (what < 0.55) {
          const giver = u(i, 5) < 0.5 ? undefined : pick(w.holdingIds, 6);
          const given = pick(companiesOf(w, giver ?? me), 7);
          if (given !== undefined) cmd = contribute(w, h, given, Math.max(1, Math.floor(all(w, giver ?? me, given) * (u(i, 8) < 0.5 ? 1 : u(i, 9)))), giver);
        } else if (what < 0.8) {
          const given = pick(companiesOf(w, h), 10);
          if (given !== undefined) cmd = { c: 'handUp', holdingId: h, companyId: given, shares: Math.max(1, Math.floor(all(w, h, given) * (u(i, 11) < 0.5 ? 1 : u(i, 12)))) };
        } else if (what < 0.95) cmd = { c: 'mergeHoldings', fromId: h, intoId: pick(w.holdingIds, 13)! };
        if (cmd === null) continue;
        const before = worth();
        if (!applyCommand(w, cmd).ok) continue;
        made += 1;
        if (cmd.c === 'foundHolding') {
          paid += w.pack.params.holding.foundingCost;
          putIn += 500_000_00;
        }
        const now = worth();
        expect(Math.abs(now - before + (cmd.c === 'foundHolding' ? w.pack.params.holding.foundingCost : 0)), JSON.stringify(cmd)).toBeLessThan(start.worth * 1e-5);
        expect(costs(w), JSON.stringify(cmd)).toBe(start.cost + putIn);
        for (const id of w.holdingIds) {
          expect(levelsUnder(w, id)).toBeLessThanOrEqual(5);
          expect(isAllTheirs(w, me, id)).toBe(true);
        }
        atBottom(w, me, works).forEach((shares, n) => expect(shares).toBeCloseTo(start.bottom[n]!, 4));
        sound(w);
      }
      done += made;
      expect(w.player!.taxPaidTotal).toBe(0);
      expect(Math.abs(worth() - start.worth + paid)).toBeLessThan(start.worth * 1e-4);
    }
    expect(done).toBe(300);
  }, 120_000);

  it('and dissolved from the top down, it is all in the hands it came from', () => {
    const { w, me, works } = owner(3);
    const [cost, had] = [costs(w), balance(w, me)];
    const h = found(w, works.map((id) => [id, all(w, me, id)]));
    let top = h;
    for (let level = 0; level < 3; level++) top = found(w, [[top, all(w, me, top)]]);
    while (w.holdingIds.length > 0) {
      const highest = w.holdingIds.find((id) => all(w, me, id) > 0)!;
      expect(applyCommand(w, { c: 'dissolveHolding', holdingId: highest })).toEqual(OK);
      sound(w);
    }
    expect(works.map((id) => all(w, me, id))).toEqual([10_000, 10_007, 10_014]);
    // To the cent what they have paid themself, less the money that came back, but for what of it was taxed as a gain.
    const putIn = 4 * 1_000_000_00, taxed = w.player!.taxPaidTotal / w.pack.params.taxRate;
    expect(balance(w, me)).toBe(had - 4 * w.pack.params.holding.foundingCost - w.player!.taxPaidTotal);
    expect(Math.abs(costs(w) - (cost + taxed))).toBeLessThan(50);
    expect(costs(w)).toBeLessThanOrEqual(cost + putIn);
    // Nobody is taxed on their own money: it had only been in there (R217).
    expect(w.player!.taxPaidTotal).toBe(0);
    expect(costs(w)).toBe(cost);
  });

  it('closed soon, it gives back the money put in untaxed, and what the shares had cost with them; what it had earned is taxed when it comes out', () => {
    for (const earned of [0, 300_000_00]) {
      const { w, me, works } = owner(2);
      const [cost, had] = [costs(w), balance(w, me)];
      const h = found(w, works.map((id) => [id, all(w, me, id)]));
      if (earned > 0) transfer(w, WORLD, h, earned, 'dividend');
      expect(applyCommand(w, { c: 'dissolveHolding', holdingId: h })).toEqual(OK);
      const tax = w.player!.taxPaidTotal, back = 1_000_000_00 + earned;
      expect(balance(w, me)).toBe(had - w.pack.params.holding.foundingCost + earned - tax);
      // The cost goes to the cash first: the tax on what is beyond it is not lost, for that much less goes with the shares.
      expect(tax).toBe(0);
      expect(costs(w)).toBe(cost - (back - 1_000_000_00));
      sound(w);
    }
    // Beyond all that it had cost them, it is a gain.
    const { w, me, works } = owner(1);
    const cost = costs(w), h = found(w, [[works[0]!, all(w, me, works[0]!)]]);
    transfer(w, WORLD, h, cost + 700_000_00, 'dividend');
    expect(applyCommand(w, { c: 'dissolveHolding', holdingId: h })).toEqual(OK);
    expect(w.player!.taxPaidTotal).toBe(Math.round(700_000_00 * w.pack.params.taxRate));
    expect(costs(w)).toBe(0);
    sound(w);
  });
});

describe('joining two', () => {
  it('each holder of both has what they had, to a share', () => {
    const { w, me, works } = owner();
    const [a, b] = [mkPerson(w).id, mkPerson(w).id];
    const from = found(w, [[works[0]!, 10_000], [works[1]!, 10_007]]), into = found(w, [[works[2]!, 10_014]]);
    transferShares(w, from, me, a, Math.floor(all(w, me, from) * 0.2));
    transferShares(w, into, me, b, Math.floor(all(w, me, into) * 0.3));
    const worthOf = (holderId: Id) => w.holdingIds.reduce((sum, id) => sum + (all(w, holderId, id) / w.companies[id]!.sharesOutstanding) * publicWorth(w, w.companies[id]!), 0);
    const before = [me, a, b].map(worthOf);
    expect(applyCommand(w, { c: 'mergeHoldings', fromId: from, intoId: into })).toEqual(OK);
    // Both must agree, one after the other, on the same terms.
    expect([pendingMotions(w, from).length, pendingMotions(w, into).length]).toEqual([1, 0]);
    agree(w, from);
    expect(w.companies[from]).toBeDefined();
    agree(w, into);
    expect(w.companies[from]).toBeUndefined();
    const share = publicWorth(w, w.companies[into]!) / w.companies[into]!.sharesOutstanding;
    [me, a, b].forEach((id, i) => expect(Math.abs(worthOf(id) - before[i]!)).toBeLessThan(3 * share));
    expect(companiesOf(w, into)).toEqual(works.slice(0, 3));
    const { paidIn, books } = w.companies[into]!.holding!;
    expect(paidIn).toBe(2_000_000_00 + Object.values(books.costBasis).reduce((sum, cost) => sum + cost, 0));
    sound(w);
  });

  it('one with the one above it, and one with the one below: no shares of itself are left', () => {
    for (const way of ['up', 'down'] as const) {
      const { w, me, works } = owner();
      const bottom = found(w, [[works[0]!, 10_000]]);
      const top = found(w, [[works[1]!, 10_007], [bottom, Math.floor(all(w, me, bottom) * 0.6)]]);
      const cost = costs(w);
      expect(applyCommand(w, { c: 'mergeHoldings', fromId: way === 'up' ? bottom : top, intoId: way === 'up' ? top : bottom })).toEqual(OK);
      const [left] = w.holdingIds;
      expect(w.holdingIds).toHaveLength(1);
      expect([all(w, left!, works[0]!), all(w, left!, works[1]!), all(w, left!, left!)]).toEqual([10_000, 10_007, 0]);
      expect(balance(w, left!)).toBe(2_000_000_00);
      expect(costs(w)).toBe(cost);
      sound(w);
    }
  });
});

describe('who buys a sub-holding buys what is under it', () => {
  it('the companies beneath are untouched, another decides for them, and their seats change the same day', () => {
    const { w, me, works } = owner();
    const partner = mkPerson(w).id;
    transferShares(w, works[0]!, me, partner, 3_000);
    const sub = found(w, [[works[0]!, 7_000], [works[1]!, 10_007]]);
    const top = found(w, [[sub, all(w, me, sub)], [works[2]!, 10_014]]);
    const beneath = () => works.slice(0, 2).map((id) => JSON.stringify([w.companies[id]!.shares, w.companies[id]!.stage, w.companies[id]!.revenueM, balance(w, id)]));
    const before = beneath();
    const fund = mkFund(w, { kind: 'pe' }).id;
    transfer(w, WORLD, fund, 10_000_000_000_00, 'seed');
    mkInvestor(w, fund, { ticketMax: 10_000_000_000_00 });
    expect(voiceOf(w, sub)).toBe(me);
    const pricePerShare = Math.max(1, Math.floor((0.5 * publicWorth(w, w.companies[sub]!)) / w.companies[sub]!.sharesOutstanding));
    const id = w.nextId++;
    w.player!.bids[id] = { id, companyId: sub, buyerId: fund, via: top, shares: all(w, top, sub), pricePerShare, openedDay: w.day, expiresDay: w.day + 20 };
    const cash = balance(w, top);
    expect(applyCommand(w, { c: 'acceptBid', bidId: id, shares: all(w, top, sub), via: top })).toEqual(OK);
    expect(beneath()).toEqual(before);
    expect([voiceOf(w, sub), w.companies[sub]!.shares]).toEqual([fund, { [fund]: w.companies[sub]!.sharesOutstanding }]);
    expect(balance(w, top) + w.companies[top]!.holding!.taxPaid).toBe(cash + pricePerShare * w.companies[sub]!.sharesOutstanding);
    // Whoever sat there for the player goes, and the fund sends its own.
    expect(w.companies[works[0]!]!.board?.seats.some(({ personId }) => personId === me) ?? false).toBe(false);
    sound(w);
  });
});

describe('a branch leaves with its own and no more', () => {
  it('what is given is worth what is taken, to a share, whoever has how much', () => {
    for (let i = 0; i < 60; i++) {
      const { w, me, works } = owner(4);
      const other = mkPerson(w).id;
      const u = (n: number) => hash01(i, 46, n);
      const sub = found(w, [[works[0]!, 10_000], [works[1]!, 10_007]], 1_000_000_00 + Math.floor(u(1) * 1_000_000_00));
      const h = found(w, [[sub, all(w, me, sub)], [works[2]!, 10_014], [works[3]!, 10_021]], 20_000_000_00);
      transferShares(w, h, me, other, Math.floor(all(w, me, h) * (0.2 + 0.4 * u(2))));
      const shares = Math.max(1, Math.floor(all(w, me, h) * u(3)));
      const per = (id: Id) => publicWorth(w, w.companies[id]!) / w.companies[id]!.sharesOutstanding;
      const [given, branch, left] = [shares * per(h), per(sub), per(h)];
      const [cash, cost, tax] = [balance(w, h), costs(w), w.player!.taxPaidTotal];
      const asked = applyCommand(w, { c: 'takeBranch', holdingId: h, subId: sub, shares });
      if (!asked.ok) {
        // Worth more than the whole branch and all the cash there is.
        expect(asked).toEqual(refused('insufficientCash'));
        continue;
      }
      expect(all(w, me, sub)).toBe(0);
      agree(w, h);
      const paid = cash - balance(w, h);
      expect(Math.abs(all(w, me, sub) * branch + paid - given)).toBeLessThanOrEqual(branch);
      // Nobody else is richer or poorer for it.
      expect(Math.abs(per(h) - left) / left).toBeLessThan(1e-4);
      expect(costs(w)).toBeLessThanOrEqual(cost);
      expect(w.player!.taxPaidTotal - tax).toBeLessThanOrEqual(Math.ceil(paid * w.pack.params.taxRate) + 1);
      sound(w);
    }
  });

  it('who has shares of it may ask, though another decides; not for what is not under it, nor for all of it', () => {
    const { w, me, works } = owner();
    const other = mkPerson(w).id;
    const h = mkHolding(w, { ceoId: other, holders: [[other, 700], [me, 300]], owns: [[works[0]!, 1]], cash: 100_000_000_00 }).id;
    expect(applyCommand(w, { c: 'takeBranch', holdingId: h, subId: works[1]!, shares: 10 })).toEqual(refused('notFound'));
    expect(applyCommand(w, { c: 'takeBranch', holdingId: h, subId: works[0]!, shares: 301 })).toEqual(refused('insufficientShares'));
    expect(applyCommand(w, { c: 'takeBranch', holdingId: h, subId: works[0]!, shares: 10 })).toEqual(OK);
    const alone = found(w, [[works[1]!, 10_007]]);
    expect(applyCommand(w, { c: 'takeBranch', holdingId: alone, subId: works[1]!, shares: all(w, me, alone) })).toEqual(refused('nobodyElse'));
  });
});

describe('consent is asked again on the day', () => {
  /** A holding with somebody else in it, and another below, which owns the company that is about to move. */
  const shared = () => {
    const s = owner();
    const { w, me, works } = s;
    const h = found(w, [[works[0]!, 10_000]]);
    transferShares(w, h, me, mkPerson(w).id, Math.floor(all(w, me, h) * 0.3));
    return { ...s, h };
  };
  const spoil: Record<string, (s: ReturnType<typeof shared>, id: Id) => void> = {
    'is sold': ({ w, h, me }, id) => transferShares(w, id, all(w, h, id) > 0 ? h : me, mkFund(w).id, 9_999),
    'is raising capital': ({ w }, id) => void openRound(w, id, 1_000_000_00),
    'is about to be bought': ({ w }, id) => void openMotion(w, id, 'acquisition', null, { acquirerId: mkFund(w).id, pricePerShare: 1 }),
    'is no more': ({ w }, id) => endCompany(w, id, 'bankrupt'),
    'is worth half': ({ w }, id) => void Object.assign(w.companies[id]!, { listed: true, price: 1 }),
  };
  const ways: Record<string, (s: ReturnType<typeof shared>) => [Command, Id]> = {
    'bringing it in': ({ w, h, works }) => [contribute(w, h, works[1]!, 10_000), works[1]!],
    'handing it up': ({ h, works }) => [{ c: 'handUp', holdingId: h, companyId: works[0]!, shares: 9_000 }, works[0]!],
    'leaving with it': ({ w, me, h, works }) => [{ c: 'takeBranch', holdingId: h, subId: works[0]!, shares: Math.floor(all(w, me, h) / 10) }, works[0]!],
  };
  for (const [way, ask] of Object.entries(ways)) for (const [what, happens] of Object.entries(spoil)) {
    it(`${way}, if it ${what} between the vote and the deal: nothing half done`, () => {
      const s = shared();
      const { w, h } = s;
      const [cmd, id] = ask(s);
      expect(applyCommand(w, cmd)).toEqual(OK);
      const m = pendingMotions(w, h)[0]!;
      happens(s, id);
      const tables = () => JSON.stringify([w.companies, w.cash, w.player!.costBasis, w.holdings]);
      passed(w, m);
      const before = tables();
      settleReshape(w, m);
      // What is worth less than they agreed to give for it may still be handed up: nobody is paid for that.
      if (way === 'handing it up' && what === 'is worth half') expect(m.status).toBe('passed');
      else expect([m.status, m.voidWhy, tables() === before]).toEqual(['void', what === 'is worth half' ? 'priceChanged' : 'termsChanged', true]);
      expect(totalCash(w)).toBe(0);
    });
  }
});

describe('the others vote, and it is done, as the days go by', () => {
  /** A holding of the player's with one partner, run by the game; their votes are those of any day. */
  const together = () => {
    const s = owner();
    const { w, me, works } = s;
    const partner = mkPerson(w).id;
    const h = found(w, [[works[0]!, 10_000], [works[1]!, 10_007]], 5_000_000_00);
    transferShares(w, h, me, partner, Math.floor(all(w, me, h) * 0.3));
    syncBoards(w);
    return { ...s, partner, h };
  };
  const wait = (w: World, h: Id) => {
    const m = pendingMotions(w, h).find(({ kind }) => kind === 'reshape')!;
    expect(applyCommand(w, { c: 'castVote', motionId: m.id, vote: 'yes' })).toEqual(OK);
    for (let day = 0; day < 40 && w.motions[m.id]!.reported === false; day++) advanceDay(w);
    return w.motions[m.id]!;
  };

  it('a company handed up to both', () => {
    const { w, me, partner, works, h } = together();
    expect(applyCommand(w, { c: 'handUp', holdingId: h, companyId: works[0]!, shares: 1_000 })).toEqual(OK);
    expect(wait(w, h).status).toBe('passed');
    expect([all(w, me, works[0]!), all(w, partner, works[0]!)]).toEqual([700, 300]);
    expect(w.news.some(({ kind, data }) => kind === 'groupChanged' && data.what === 'handUp')).toBe(true);
    sound(w);
  });

  it('dissolved, or left standing if the player says no', () => {
    for (const vote of ['yes', 'no'] as const) {
      const { w, h } = together();
      expect(applyCommand(w, { c: 'dissolveHolding', holdingId: h })).toEqual(OK);
      expect(applyCommand(w, { c: 'dissolveHolding', holdingId: h })).toEqual(refused('alreadyOpen'));
      if (vote === 'yes') wait(w, h);
      else expect(applyCommand(w, { c: 'castVote', motionId: pendingMotions(w, h).find(({ kind }) => kind === 'reshape')!.id, vote })).toEqual(OK);
      advanceDay(w);
      if (vote === 'no') {
        expect(w.companies[h]).toBeDefined();
        // They have just said no: not every day.
        expect(applyCommand(w, { c: 'dissolveHolding', holdingId: h })).toEqual(refused('cooldown'));
      } else expect(w.motionIds.map((id) => w.motions[id]!).find(({ kind }) => kind === 'reshape')!.status).not.toBe('open');
      sound(w);
    }
  });
});

describe('dissolving one', () => {
  it('asks two thirds where there are others, and gives each their part', () => {
    const { w, me, works } = owner();
    const other = mkPerson(w).id;
    const h = found(w, [[works[0]!, 10_000]], 1_000_000_00);
    transferShares(w, h, me, other, all(w, me, h) / 4);
    expect(applyCommand(w, { c: 'dissolveHolding', holdingId: h })).toEqual(OK);
    expect(pendingMotions(w, h)[0]).toMatchObject({ kind: 'reshape', threshold: 'twoThirds' });
    agree(w, h);
    expect(w.companies[h]).toBeUndefined();
    expect([all(w, me, works[0]!), all(w, other, works[0]!), balance(w, other)]).toEqual([7_500, 2_500, 250_000_00]);
    sound(w);
  });

  it('not while it is listed and has private shares, which the public may not have; nor below zero', () => {
    const { w, me, works } = owner();
    const h = found(w, [[works[0]!, 10_000]]);
    transferShares(w, h, me, PUBLIC, 100);
    Object.assign(w.companies[h]!, { listed: true, price: 1_00 });
    w.companies[h]!.holding!.listedOn = w.day;
    expect(applyCommand(w, { c: 'dissolveHolding', holdingId: h })).toEqual(refused('hasPrivate'));
    expect(applyCommand(w, { c: 'handUp', holdingId: h, companyId: works[0]!, shares: 10 })).toEqual(refused('hasPrivate'));
    const low = found(w, [[works[1]!, 10_007]]);
    transfer(w, low, WORLD, 1_000_001_00, 'costs');
    // Below zero it is closed only by who pays what is missing.
    const cash = balance(w, me);
    transfer(w, me, WORLD, cash - 50, 'costs');
    expect(applyCommand(w, { c: 'dissolveHolding', holdingId: low })).toEqual(refused('insufficientCash'));
    transfer(w, WORLD, me, 100_000_00, 'seed');
    expect(applyCommand(w, { c: 'dissolveHolding', holdingId: low })).toEqual(OK);
    expect([balance(w, me), all(w, me, works[1]!)]).toEqual([50 + 100_000_00 - 1_00, 10_007]);
  });

  it('what they have brought in they do not take out as a branch within two years, where others are in it', () => {
    const { w, me, works } = owner();
    const h = found(w, [[works[0]!, 10_000]], 5_000_000_00);
    transferShares(w, h, me, mkPerson(w).id, Math.floor(all(w, me, h) * 0.3));
    expect(applyCommand(w, contribute(w, h, works[1]!, 10_007))).toEqual(OK);
    agree(w, h);
    const leave = (subId: Id): Command => ({ c: 'takeBranch', holdingId: h, subId, shares: 1_000 });
    expect(applyCommand(w, leave(works[1]!))).toEqual(refused('dealtLately'));
    w.day += 729;
    expect(applyCommand(w, leave(works[1]!))).toEqual(refused('dealtLately'));
    w.day += 1;
    expect(applyCommand(w, leave(works[1]!))).toEqual(OK);
  });

  it('only who has part of it asks, and only who decides moves what it has', () => {
    const { w, works } = owner();
    const other = mkPerson(w).id;
    const h = mkHolding(w, { ceoId: other, holders: [[other, 700]], owns: [[works[0]!, 1]] }).id;
    expect(applyCommand(w, { c: 'dissolveHolding', holdingId: h })).toEqual(refused('notInCharge'));
    expect(applyCommand(w, { c: 'handUp', holdingId: h, companyId: works[0]!, shares: 1 })).toEqual(refused('notInCharge'));
    expect(applyCommand(w, { c: 'handUp', holdingId: works[1]!, companyId: works[0]!, shares: 1 })).toEqual(refused('notAHolding'));
    expect(throughValue(w, h, () => 1)).toBe(1);
    expect(booksOf(w, h)).not.toBeNull();
  });
});
