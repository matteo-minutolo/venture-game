/** What the rules of holdings, the views and the screens have agreed on, whoever builds each of them; and what each loop over companies does with a holding. */
import { readdirSync, readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as books from '../../src/engine/books';
import { issueShares, returnShares, transferShares } from '../../src/engine/captable';
import * as groups from '../../src/engine/groups';
import { isHoldingId } from '../../src/engine/holdingIds';
import * as holdingMonth from '../../src/engine/holdingMonth';
import * as holdings from '../../src/engine/holdings';
import { checkInvariants } from '../../src/engine/invariants';
import { balance, transfer } from '../../src/engine/ledger';
import { endCompany, payDividend } from '../../src/engine/lifecycle';
import { tradeListed } from '../../src/engine/listed';
import { executeAcquisition } from '../../src/engine/mna';
import * as partners from '../../src/engine/partners';
import { applyCommand } from '../../src/engine/player';
import * as reshape from '../../src/engine/reshape';
import { hash01 } from '../../src/engine/rng';
import { attentionOf } from '../../src/engine/roles';
import { deserialize, serialize } from '../../src/engine/save';
import { isInOwnHands } from '../../src/engine/success';
import * as through from '../../src/engine/through';
import { advanceDay, advanceDays } from '../../src/engine/tick';
import { HOLDING_SECTOR, PUBLIC, WORLD } from '../../src/engine/types';
import type { Command, Id, PartnerCommand, ReshapeCommand, World } from '../../src/engine/types';
import { trueValuation, trueValuePerShare } from '../../src/engine/valuation';
import { marksView } from '../../src/engine/views';
import { createSimHandler } from '../../src/worker/handler';
import { moves as holdingMoves } from './fuzz/holding';
import { moves as trades } from './fuzz/trades';
import { moves as votes } from './fuzz/votes';
import { addGroups, mkCompany, mkFund, mkHolding, mkPerson, mkWorld, smallWorld, withPlayer } from './helpers';

vi.mock('../../src/engine/books', { spy: true });
vi.mock('../../src/engine/groups', { spy: true });
vi.mock('../../src/engine/holdingMonth', { spy: true });
vi.mock('../../src/engine/holdings', { spy: true });
vi.mock('../../src/engine/partners', { spy: true });
vi.mock('../../src/engine/reshape', { spy: true });
vi.mock('../../src/engine/through', { spy: true });
beforeEach(() => void vi.resetAllMocks());

/** Companies that work, each wholly the player's and worth its cash, and as many holdings one above the other as are asked for: all of it the player's. */
function tower(levels: number, cash = 1_000_00): { w: World; me: Id; line: Id[]; works: Id } {
  const w = withPlayer('large');
  const me = w.playerId!;
  const { holding } = w.pack.params, { maxLevels } = holding;
  // A real group may come with more than a game would make.
  holding.maxLevels = levels;
  const works = mkCompany(w, { stage: 'growth', ceoId: mkPerson(w).id }).id;
  issueShares(w, works, me, 1_000);
  const line: Id[] = [];
  for (let level = 0; level < levels; level++) line.unshift(mkHolding(w, { ceoId: me, holders: [[me, 100]], owns: [[line[0] ?? works, 1]], cash }).id);
  holding.maxLevels = maxLevels;
  return { w, me, line, works };
}

describe('the commands', () => {
  const asked: ReshapeCommand[] = [
    { c: 'foundHolding', name: 'Gruppo Alfa', capital: 1, shares: [], logo: null }, { c: 'contribute', holdingId: 1, companyId: 2, shares: 1, newShares: 1 }, { c: 'handUp', holdingId: 1, companyId: 2, shares: 1 },
    // Of a company within a group: the holding whose shares they are is a term of the command, and not who acts.
    { c: 'contribute', holdingId: 1, companyId: 2, shares: 1, newShares: 1, via: 3 },
    { c: 'mergeHoldings', fromId: 1, intoId: 2 }, { c: 'dissolveHolding', holdingId: 1 }, { c: 'takeBranch', holdingId: 1, subId: 2, shares: 1 },
  ];
  const between: PartnerCommand[] = [
    { c: 'askToJoin', holdingId: 1, personId: 3, companyId: 2, shares: 1, newShares: 1 }, { c: 'offerBuyout', holdingId: 1, pricePerShare: 1 }, { c: 'answerBuyout', holdingId: 1, how: 'buy' },
  ];
  it.each(asked.map((cmd) => [cmd.c, cmd] as const))('%s is answered by reshape.ts', (_, cmd) => {
    const w = withPlayer('medium');
    vi.mocked(reshape.carryOutReshape).mockReturnValueOnce({ ok: false, error: 'circle' });
    expect(applyCommand(w, cmd)).toEqual({ ok: false, error: 'circle' });
    expect(reshape.carryOutReshape).toHaveBeenCalledExactlyOnceWith(w, w.playerId, cmd);
  });
  it.each(between.map((cmd) => [cmd.c, cmd] as const))('%s is answered by partners.ts', (_, cmd) => {
    const w = withPlayer('medium');
    vi.mocked(partners.carryOutPartner).mockReturnValueOnce({ ok: false, error: 'nobodyElse' });
    expect(applyCommand(w, cmd)).toEqual({ ok: false, error: 'nobodyElse' });
    expect(partners.carryOutPartner).toHaveBeenCalledExactlyOnceWith(w, w.playerId, cmd);
  });

  const via = 900_000_000;
  const done: Command[] = [
    { c: 'subscribeRound', roundId: 1, amount: 1, via }, { c: 'cancelSubscription', roundId: 1, via }, { c: 'tradeListed', companyId: 1, side: 'buy', shares: 1, via },
    { c: 'offerBuyPrivate', companyId: 1, sellerId: 2, shares: 1, pricePerShare: 1, via }, { c: 'listForSale', companyId: 1, shares: 1, pricePerShare: 1, via }, { c: 'acceptBid', bidId: 1, shares: 1, via },
    { c: 'castVote', motionId: 1, vote: 'yes', via }, { c: 'proposeMotion', companyId: 1, kind: 'dividend', via },
  ];
  it('those done through a holding are answered by through.ts, and by nobody else', () => {
    const w = withPlayer('medium');
    expect(done.map(({ c }) => c)).toEqual(through.THROUGH);
    for (const cmd of done) {
      vi.mocked(through.carryOutThrough).mockReturnValueOnce({ ok: false, error: 'notInCharge' });
      expect(applyCommand(w, cmd), cmd.c).toEqual({ ok: false, error: 'notInCharge' });
      expect(through.carryOutThrough).toHaveBeenLastCalledWith(w, w.playerId, cmd);
    }
    // Without one, as ever.
    expect(applyCommand(w, { c: 'castVote', motionId: 1, vote: 'yes' })).toEqual({ ok: false, error: 'notFound' });
    expect(through.carryOutThrough).toHaveBeenCalledTimes(done.length);
  });
});

describe('the hooks', () => {
  it('each day, month, quarter and year, once', () => {
    const w = withPlayer('large', { world: smallWorld(782, 0.03) });
    const every = [partners.stepHoldingPricesDay, partners.stepPartnersDay, holdingMonth.stepHoldingsMonth, partners.stepHoldingsQuarter, groups.stepGroupsMonth];
    vi.clearAllMocks();
    const calls = () => every.map((step) => vi.mocked(step).mock.calls.length);
    for (let day = 0; day < 366; day++) advanceDay(w);
    expect(calls()).toEqual([366, 366, 12, 4, 12]);
  }, 60_000);

  it('groups are made when it is known who is real, and none in the warm-up', () => {
    smallWorld(783, 0.02);
    expect(groups.foundGroups).toHaveBeenCalledTimes(1);
  });

  it('whoever pays a holder says so to books.ts: for shares sold on the market, a dividend, the end of a company', () => {
    const { w, line: [top], works } = tower(1);
    transfer(w, WORLD, works, 5_000_00, 'seed');
    payDividend(w, works, 1_000_00);
    expect(books.onProceeds).toHaveBeenLastCalledWith(w, top, works, 'dividend', 1_000_00, 0);
    Object.assign(w.companies[works]!, { listed: true, price: 1_00 });
    transferShares(w, works, top!, PUBLIC, 100);
    expect(tradeListed(w, top!, works, 'sell', 1)).toBe('ok');
    expect(books.onProceeds).toHaveBeenLastCalledWith(w, top, works, 'sale', 1_00, 1, PUBLIC);
    expect(tradeListed(w, top!, works, 'buy', 1)).toBe('ok');
    expect(books.onPurchase).toHaveBeenLastCalledWith(w, top, works, 1_00, 1);
    endCompany(w, works, 'liquidated');
    expect(vi.mocked(books.onProceeds).mock.calls.filter(([, holder, , kind]) => holder === top && kind === 'liquidation')).toHaveLength(1);
  });
});

describe('who is above and who is under', () => {
  it('counts the levels, from either end', () => {
    const { w, line, works } = tower(5);
    expect(line.map((id) => holdings.levelsUnder(w, id))).toEqual([5, 4, 3, 2, 1]);
    expect(line.map((id) => holdings.levelsOver(w, id))).toEqual([1, 2, 3, 4, 5]);
    expect([holdings.levelsUnder(w, works), holdings.levelsOver(w, works)]).toEqual([0, 5]);
  });

  it('refuses who would own themself at every length, through companies that work too, and more levels than there may be', () => {
    for (let levels = 1; levels <= 5; levels++) {
      const { w, line, works } = tower(levels);
      const [top, bottom] = [line[0]!, line.at(-1)!];
      expect(holdings.mayOwn(w, bottom, top), `${levels}`).toBe(levels === 1 ? 'ownShares' : 'circle');
      expect(holdings.mayOwn(w, works, top)).toBe('circle');
      expect(holdings.mayOwn(w, top, works)).toBeNull();
      const more = mkHolding(w, { ceoId: w.playerId!, holders: [[w.playerId!, 10]] }).id;
      expect(holdings.mayOwn(w, more, top)).toBe(levels === 5 ? 'tooManyLevels' : null);
      // Beside the line, and not on it.
      expect(holdings.mayOwn(w, more, bottom)).toBeNull();
      expect(holdings.mayOwn(w, w.playerId!, top)).toBeNull();
    }
  });

  it('leaves what the player has founded, as long as it is valued for its idea, with people', () => {
    const { w, line: [top] } = tower(1);
    const idea = mkCompany(w, { stage: 'seed' });
    issueShares(w, idea.id, w.playerId!, 100);
    expect(holdings.mayOwn(w, top!, idea.id)).toBeNull();
    w.player!.founded = { [idea.id]: { id: idea.id, day: w.day, sectorId: idea.sectorId, paidIn: 0, own: 0, taken: 0, worked: 0 } };
    expect(holdings.mayOwn(w, top!, idea.id)).toBe('stillAnIdea');
    idea.stage = 'early';
    expect(holdings.mayOwn(w, top!, idea.id)).toBeNull();
  });

  it('a save may have eight levels, for the groups of real companies, and no more', () => {
    for (const [levels, opens] of [[8, true], [9, false]] as const) {
      const { w } = tower(levels);
      expect(checkInvariants(w)).toEqual(opens ? [] : [expect.stringContaining('9 levels')]);
      if (opens) expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
    }
  });
});

describe('what a group is worth', () => {
  it('is the same however many levels it goes through, but for the cash of each', () => {
    const through = [1, 2, 3, 4, 5].map((levels) => {
      const { w, line } = tower(levels, 0);
      transfer(w, WORLD, line.at(-1)!, 77_00, 'seed');
      return holdings.throughValue(w, line[0]!, (c) => trueValuation(w, c));
    });
    expect(new Set(through).size).toBe(1);
    const { w, line, works } = tower(5);
    expect(holdings.throughValue(w, line[0]!, (c) => trueValuation(w, c))).toBe(trueValuation(w, w.companies[works]!) + 5 * 1_000_00);
    // And that is what each goes for, less its own discount: nothing on top of it, or off it, for those beneath.
    for (const id of line) {
      const c = w.companies[id]!, under = holdings.throughValue(w, id, (one) => trueValuation(w, one));
      expect(trueValuation(w, c)).toBe(Math.round(under * (1 - holdings.discountOf(w, c))));
    }
  });

  it('adds up the ways to the same company, and says apart what part of the money comes to somebody', () => {
    const w = withPlayer('large');
    const me = w.playerId!, other = mkPerson(w).id;
    const works = mkCompany(w, { stage: 'growth', ceoId: other });
    issueShares(w, works.id, other, 1_000);
    const [left, right] = [0.5, 0.3].map((part) => mkHolding(w, { ceoId: me, holders: [[me, 60], [other, 40]], owns: [[works.id, part]] }).id) as [Id, Id];
    const top = mkHolding(w, { ceoId: me, holders: [[me, 50], [other, 50]], owns: [[left, 1], [right, 1]] }).id;
    // Half of 50% and of 30%, for the shares of the two are all the highest's.
    expect(holdings.moneyPart(w, me, works.id)).toBeCloseTo(0.4, 12);
    expect(holdings.moneyPart(w, top, works.id)).toBeCloseTo(0.8, 12);
    expect(holdings.moneyPart(w, other, works.id)).toBeCloseTo(0.2 + 0.4, 12);
    expect([holdings.ownsPartOf(w, me, works.id), holdings.ownsPartOf(w, works.id, me)]).toEqual([true, false]);
  });
});

describe('what a company has when it ends, or is sold', () => {
  it('goes to its holders in whole shares, a level at a time, and nothing is left with nobody', () => {
    const { w, me, line: [top, middle], works } = tower(2);
    const other = mkPerson(w).id;
    issueShares(w, middle!, other, 50);
    endCompany(w, middle!, 'bankrupt');
    expect(w.companies[works]!.shares).toEqual({ [top!]: 667, [other]: 333 });
    expect(w.tombstones[middle!]).toMatchObject({ sectorId: HOLDING_SECTOR, fate: 'bankrupt' });
    expect(checkInvariants(w)).toEqual([]);
    endCompany(w, top!, 'liquidated');
    expect(w.companies[works]!.shares).toEqual({ [me]: 667, [other]: 333 });
    expect([w.holdingIds, w.holdings[top!], w.holdings[middle!]]).toEqual([[], undefined, undefined]);
    expect(checkInvariants(w)).toEqual([]);
  });

  it('a company bought whole by a holding lives on under it, and one bought by a company that works does not', () => {
    const { w, line: [top] } = tower(1);
    const target = mkCompany(w, { stage: 'growth', ceoId: mkPerson(w).id });
    const seller = mkPerson(w).id;
    issueShares(w, target.id, seller, 1_000);
    transfer(w, WORLD, top!, 100_000_000_00, 'seed');
    expect(executeAcquisition(w, target.id, top!, trueValuePerShare(w, target))).toBe(true);
    expect(w.companies[target.id]!.shares).toEqual({ [top!]: 1_000 });
    expect(balance(w, seller)).toBeGreaterThan(0);
    expect(checkInvariants(w)).toEqual([]);
  });
});

describe('a holding', () => {
  it('takes the shares of who has a part of it, and they are not said to have sold out', () => {
    const { w, me, line: [top] } = tower(1);
    const [mine, sold] = [mkCompany(w, { stage: 'mature' }).id, mkCompany(w, { stage: 'mature' }).id];
    for (const id of [mine, sold]) issueShares(w, id, me, 100);
    transferShares(w, mine, me, top!, 100);
    transferShares(w, sold, me, mkPerson(w).id, 100);
    expect((w.persons[me]!.deeds ?? []).flatMap(([kind, , companyId]) => (kind === 'soldOut' ? [companyId] : []))).toEqual([sold]);
  });

  it('takes no id of the world and draws nothing, whoever founds it', () => {
    const w = withPlayer('large', { world: smallWorld(784, 0.02) });
    const before = JSON.stringify([w.rng, w.nextId, w.nextWorkId, w.companyIds, w.news.length]);
    const { id } = mkHolding(w, { ceoId: w.playerId!, holders: [[w.playerId!, 100]] });
    expect(isHoldingId(id)).toBe(true);
    expect(JSON.stringify([w.rng, w.nextId, w.nextWorkId, w.companyIds, w.news.length])).toBe(before);
  });

  it('is always in the hands of who has a part of it or leads it (R127), by however many levels', () => {
    const { w, me, line } = tower(4);
    for (const id of line) expect(isInOwnHands(w, me, id)).toBe(true);
    const fund = mkFund(w).id, theirs = mkHolding(w, { ceoId: mkPerson(w).id, holders: [[fund, 100]] }).id;
    expect(isInOwnHands(w, me, theirs)).toBe(false);
    issueShares(w, theirs, line.at(-1)!, 1);
    expect(isInOwnHands(w, me, theirs)).toBe(true);
    returnShares(w, theirs, line.at(-1)!, 1);
  });

  it('takes the attention its rules say from the player, and from nobody run by the game', () => {
    const w = withPlayer('large');
    const other = mkPerson(w).id;
    mkHolding(w, { ceoId: other, holders: [[other, 10]] });
    mkHolding(w, { ceoId: w.playerId!, holders: [[w.playerId!, 10]] });
    vi.mocked(holdings.holdingAttention).mockImplementation((_, id) => (id === w.playerId ? 7 : 0));
    expect([attentionOf(w, w.playerId!), attentionOf(w, other)]).toEqual([7, 0]);
  });

  it('has its mark told every time, whatever was told before: its id is above those still to come', () => {
    const w = withPlayer('large', { world: smallWorld(785, 0.02) });
    const { id, name } = mkHolding(w, { ceoId: w.playerId!, holders: [[w.playerId!, 100]] });
    const { sectors, companies } = marksView(w, w.companyIds.at(-1)!);
    expect(companies).toEqual([[id, sectors.indexOf(HOLDING_SECTOR), name]]);
  });
});

/**
 * Every place that goes through companies: how many times each file does, and what it does with holdings. `works`: only the companies that work, and why; `every`: them too.
 * Whoever writes a new loop says here which of the two it is.
 */
const LOOPS: Record<string, [times: number, what: string]> = {
  'worldgen.ts': [3, 'works: the past of a world, before there is any group'],
  'overlay.ts': [2, 'works: names of a file, given before there is any group'],
  'success.ts': [1, 'works: growth of sales'],
  'views/rankings.ts': [2, 'works: sectors, and the largest companies; groups have a table of their own (Task H8)'],
  'views/companies.ts': [2, 'works: the market, and whom a company may buy; holdings are found from the page of the group (Task H8)'],
  'views/sought.ts': [1, 'works: who is at the top of a company; to lead a holding is no work'],
  'views/career.ts': [1, 'works: posts, for a holding has no executives and names its own head'],
  'views/deals.ts': [1, 'every holding of the player: what each has put in a round'],
  'views/group.ts': [5, 'every holding: groups, through whom the player may act, who waits for an answer to a price, with which one may be made one, and which are no more the player\'s alone'],
  'views/motions.ts': [1, 'every holding: what the player has put to the others and does not vote on'],
  'views/marks.ts': [1, 'every: any of them may be on show'],
  'rankings.ts': [1, 'works: what is owned by others is not worth twice'],
  'fame.ts': [2, 'works: the year of a company, and as many of the rich as there are companies'],
  'memory.ts': [3, 'every: who sits on a board is named; works: how many idle people a world keeps, and who led companies in saves of before'],
  'family.ts': [1, 'works: people with a post, on the first day'],
  'lifeFits.ts': [3, 'works: strangers who lead or direct, and who leads a large company; every holding for which the player decides: who is in it with them'],
  'commands.ts': [1, 'every: which boards are voting on the day somebody else is played'],
  'challenges.ts': [1, 'works: a product that is overtaken'],
  'identities.ts': [1, 'every: two companies have never the same name'],
  'mna.ts': [4, 'works: buyers of a sector, and who is bought by chance; every holding: who buys as one of the world, and who is bought whole by a fund, as it is (`offerForHoldings`)'],
  'houses.ts': [2, 'works: who decides for one that is established, and where one could come to do so; the holdings through which they do are found by `blocOf`'],
  'houseMarkets.ts': [1, 'works: who sells in a market, of which a family has lost some'],
  'houseEstates.ts': [1, 'every holding: those that relatives of a great family have together'],
  'groups.ts': [5, 'works for who may have a holding; every holding of the world, a twelfth of them a month'],
  'jobs.ts': [2, 'works: who offers the player a post'],
  'voices.ts': [1, 'every holding, once: which companies each has, kept from then on'],
  'util.ts': [2, 'works: the list itself'],
  'setbacks.ts': [2, 'works: what happens to a company that works'],
  'lifecycle.ts': [8, 'every: names, births and ends'],
  'tick.ts': [1, 'works: the month, the quarter and the year of who works; those of holdings are steps of their own'],
  'cycles.ts': [1, 'works: prices of a sector'],
  'longRun.ts': [1, 'works: how full a market is'],
  'meetings.ts': [1, 'every: of a holding the board sees to its chair and seats alone'],
  'captable.ts': [1, 'every holding, through which a founder is one still'],
  'budget.ts': [3, 'every: amounts; works: sales of a sector, and how many companies there are'],
  'board.ts': [1, 'every'],
  'listed.ts': [2, 'works: prices of the day, those of holdings are `stepHoldingPricesDay`; every: shares that split; every holding: whose trades of the day are counted together'],
  'groupPreview.ts': [1, 'every holding: the tax they have paid, before and after'],
  'ownDeals.ts': [5, 'every holding: those that remember a deal, wherever it was made, and with whom once somebody else is played'],
  'partners.ts': [5, 'every holding: quarrels, prices named, those of who is played no more, and what it is listed for'],
  'team.ts': [2, 'works: people open to a post, and who takes an executive from others'],
  'holdings.ts': [6, 'every: they are told apart here'],
  'holdingMonth.ts': [1, 'every holding: the month that is theirs'],
  'holdingMoney.ts': [1, 'every holding: the dividends that go up a level'],
  'invariants.ts': [7, 'every'],
  'pending.ts': [1, 'every holding: a price named to one that ends'],
  'save.ts': [2, 'every, for the way they are kept (loosen.ts); and every holding, for its logo'],
  'saveDamage.ts': [5, 'every'],
  'faces.ts': [5, 'every: a holding sells nothing, nobody lends it their face and it pays nobody for theirs'],
  'worldPublic.ts': [2, 'works: which of those that sell something would have somebody known in their advertising, and who is in that of one with a real name: a holding pays nobody for their face'],
  'publicLife.ts': [2, 'every, to see that what there is holds; and nobody is known by everybody for a holding: only for the companies that sell something'],
  'succession.ts': [1, 'every: whom the one played before had chosen for a post, and what they had with one'],
};

it('every loop over companies has said what it does with holdings', () => {
  const root = new URL('../../src/engine/', import.meta.url);
  const GOES_THROUGH = /w\.companyIds|companiesById\(w|companiesInOrder\(w|everyCompany\(w|holdingsById\(w|w\.holdingIds(?!\.length)|Object\.(values|keys|entries)(<[^>]*>)?\(w\.companies\)|in w\.companies\b/;
  const found = Object.fromEntries(readdirSync(root, { recursive: true }).map(String).filter((name) => name.endsWith('.ts') && !name.startsWith('migrations')).flatMap((name) => {
    const times = readFileSync(new URL(name, root), 'utf8').split('\n').filter((line) => GOES_THROUGH.test(line)).length;
    return times === 0 ? [] : [[name, times]];
  }));
  expect(found).toEqual(Object.fromEntries(Object.entries(LOOPS).map(([name, [times]]) => [name, times])));
});

describe('nothing that asks for a sector falls on a holding', () => {
  /** Everything that may be asked of a world, of each holding and of who has to do with one. */
  function askAll(w: World): void {
    const out: { t: string; ok?: boolean; error?: string }[] = [];
    const handler = createSimHandler((message) => out.push(message as (typeof out)[number]));
    handler.handle({ t: 'load', world: w });
    expect(out.filter(({ t }) => t === 'loadError')).toEqual([]);
    const ask = (q: string, ...args: unknown[]) => {
      handler.handle({ t: 'query', rid: 1, q, args });
      const answer = out.at(-1)!;
      expect(answer.ok, `${q} ${JSON.stringify(args)}: ${answer.error}`).toBe(true);
    };
    for (const q of ['header', 'sectors', 'portfolio', 'deals', 'decisions', 'character', 'overview', 'rules', 'career', 'courses', 'family', 'adoption', 'openPosts', 'founding', 'holdingTerms', 'via']) ask(q);
    ask('marks', 0);
    ask('news', 0, 200, false);
    for (const kind of ['persons', 'companies']) ask('rankings', kind, 50);
    ask('people', 'all', 'opinion', 0, 100);
    ask('companies', {}, { by: 'valuation', dir: 'desc' }, 0, 500);
    for (const id of [...w.holdingIds, ...w.companyIds.slice(0, 8)]) {
      for (const q of ['company', 'profile', 'group']) ask(q, id);
      ask('purchaseTargets', id, '', 100, 0, 5);
      ask('boardPreview', id, { sharesDelta: 100, viaRoundId: null, amount: 0, wantsSeat: false, otherId: null });
      for (const kind of ['ceo', 'director', 'chair'] as const) ask('jobPreview', { companyId: id, kind, area: null });
      for (const post of ['ceo', 'director', 'finance']) ask('candidates', id, post);
      ask('groupPreview', { c: 'dissolveHolding', holdingId: id });
      ask('person', w.companies[id]!.ceoId);
      ask('places', w.companies[id]!.ceoId);
    }
  }

  it.each([786, 787])('twenty of them, up to five levels, with a player who does with them whatever may be done with a company (seed %i)', (seed) => {
    const w = withPlayer('large', { world: smallWorld(seed, 0.05) });
    transfer(w, WORLD, w.playerId!, 5_000_000_00, 'seed');
    w.pack.params.lifestyles = [0, 0, 0];
    addGroups(w);
    expect(checkInvariants(w)).toEqual([]);
    const u = (...key: number[]) => hash01(w.seed, w.day, ...key, 992);
    const run = (cmd: Command) => {
      applyCommand(w, cmd);
      expect(checkInvariants(w), `day ${w.day}, after ${JSON.stringify(cmd)}`).toEqual([]);
    };
    for (let day = 0; day < 400 && !w.player!.gameOver; day++) {
      advanceDay(w);
      expect(checkInvariants(w), `day ${w.day}`).toEqual([]);
      for (const moves of [holdingMoves, votes, trades]) moves(w, run, u);
      // Now and then a company ends, or is bought whole, among those of a group too.
      const all = [...w.holdingIds, ...w.companyIds];
      if (u(1) < 0.03) endCompany(w, all[Math.floor(u(2) * all.length)]!, u(3) < 0.5 ? 'bankrupt' : 'liquidated');
      if (day % 100 === 0) askAll(w);
    }
    advanceDays(w, 200);
    askAll(w);
    expect(w.holdingIds.length).toBeGreaterThan(3);
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
  }, 300_000);
});

it('a world without holdings asks nothing of any of this', () => {
  const w = mkWorld(1);
  expect(holdings.everyCompany(w)).toEqual([]);
  mkCompany(w);
  expect(holdings.everyCompany(w)).toEqual(w.companyIds.map((id) => w.companies[id]));
});
