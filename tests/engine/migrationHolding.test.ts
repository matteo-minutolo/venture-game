/** Games saved before a company could own others. And what a save may hold of holdings. */
import { readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import rawHoldingCards from '../../src/datapacks/fittizio-it/holdingEvents.json';
import rawHoldingNotes from '../../src/datapacks/fittizio-it/holdingNotes.json';
import { syncBoard } from '../../src/engine/board';
import { applyCommand } from '../../src/engine/commands';
import { unpackColumns } from '../../src/engine/columns';
import { loadDataPack } from '../../src/engine/datapack';
import { HOLDING_FROM } from '../../src/engine/holdingIds';
import { levelsUnder } from '../../src/engine/holdings';
import { checkInvariants } from '../../src/engine/invariants';
import { ESTATE_CARDS_FOR_OLD_GAMES } from '../../src/engine/migrations/estate';
import { PUBLIC_CARDS_FOR_OLD_GAMES } from '../../src/engine/migrations/publicLife';
import { HOLDING_CARDS_FOR_OLD_GAMES, HOLDINGS_FOR_OLD_GAMES, NOTES_OF_HOLDINGS } from '../../src/engine/migrations/holding';
import { deserialize, problemsInSave, SAVE_VERSION, SaveError, serialize } from '../../src/engine/save';
import { advanceDays } from '../../src/engine/tick';
import type { World } from '../../src/engine/types';
import { addGroups, HOUSE_FIELDS, mkHolding, NO_HOLDINGS, NO_LEGACY, NO_OTHER_HOUSES, NO_PUBLIC, smallWorld, withHoldings, withPlayer } from './helpers';
import { familyMovesOf, fingerprintOf13, playOn, unknownToAll } from './playOn';

const folder = new URL('../fixtures/', import.meta.url);
/** From version 14 on they may have holdings: see migrationEstate.test.ts. */
const names = readdirSync(folder).filter((name) => /^v\d+-/.test(name) && Number(name.slice(1).split('-')[0]) < 14).sort();
const textOf = (name: string) => gunzipSync(readFileSync(new URL(name, folder))).toString('utf8');

/** Made with `scripts/make-old-save.ts … family` by the engine of version 13, as it is published (71640c5). */
const V13 = 'v13-71640c5.vgsave';

/* eslint-disable @typescript-eslint/no-explicit-any -- old saves have no type */
describe.each(names)('%s', (name) => {
  it('opens with no holding, plays on with some and is saved', () => {
    const w = deserialize(textOf(name));
    expect(w.version).toBe(SAVE_VERSION);
    expect({ holdingIds: w.holdingIds, nextHoldingId: w.nextHoldingId, holdingCash: w.holdingCash }).toEqual(NO_HOLDINGS);
    // Nobody but the player founds any there.
    expect(w.pack.params.holding.reach).toBe('player');
    const [mine] = w.companyIds.filter((id) => w.companies[id]!.sharesOutstanding > 0);
    const low = mkHolding(w, { ceoId: w.playerId!, holders: [[w.companies[mine!]!.ceoId, 1_000]], owns: [[mine!, 0.6]], cash: 10_000_00 });
    const top = mkHolding(w, { ceoId: w.playerId!, holders: [[w.playerId!, 1_000]], owns: [[low.id, 0.7]], cash: 10_000_00 });
    expect([low.id, top.id]).toEqual([HOLDING_FROM, HOLDING_FROM + 1]);
    advanceDays(w, 40);
    expect(checkInvariants(w)).toEqual([]);
    expect(levelsUnder(w, top.id)).toBe(2);
    expect(JSON.stringify(deserialize(serialize(w)))).toBe(JSON.stringify(w));
  }, 20_000);
});

describe(V13, () => {
  const before = JSON.parse(textOf(V13));
  unpackColumns(before);

  it('keeps everything there was, and has only what is new besides', () => {
    const w = deserialize(textOf(V13));
    const { pack: { params, ...pack }, version, ...others } = before;
    expect(version).toBe(13);
    expect(Object.keys(w)).toEqual([...Object.keys(before), 'holdingIds', 'nextHoldingId', ...Object.keys(NO_LEGACY), ...HOUSE_FIELDS, 'holdingCash']);
    expect({ ...unknownToAll(w), pack: null, version: null }).toEqual({ ...others, pack: null, version: null, player: { ...others.player, ...NO_PUBLIC }, ...NO_HOLDINGS, ...NO_LEGACY, houses: w.houses, ...NO_OTHER_HOUSES });
    expect(w.pack).toEqual({ ...pack, params: withHoldings(params), lifeEvents: [...pack.lifeEvents, ...HOLDING_CARDS_FOR_OLD_GAMES, ...ESTATE_CARDS_FOR_OLD_GAMES, ...PUBLIC_CARDS_FOR_OLD_GAMES] });
  });

  /** What the engine of version 13 (71640c5) makes of its own save, with a player who works, founds, studies and has a family: with no reload and with one every 97 days. */
  const EXPECTED = '6937e86c2338d3949d4047feed59794c7de53873d3d64875c5c5c6a0d872b74b';

  it.each([null, 97])('goes on for 800 days as with its own engine, opened again every so many days: %s', (reloadEvery) => {
    const { w, answers } = playOn({ deserialize, serialize, advanceDays, applyCommand }, textOf(V13), 800, reloadEvery, undefined, familyMovesOf);
    expect(checkInvariants(w)).toEqual([]);
    expect(fingerprintOf13(w)).toBe(EXPECTED);
    expect(answers).toMatchObject({ 'court ok': 52, 'startCourse ok': 1, 'tryForChild ok': 1, 'answerJobOffer ok': 1 });
  }, 120_000);
});

it('gives old games the numbers of the pack as they were, but for whom they are', () => {
  // While 4B is not published, the two go together: whoever changes holding.json, or the cards about a group, changes the copy too.
  const { params: { holding } } = loadDataPack(rawFittizioIt);
  expect(holding.reach).toBe('world');
  expect(HOLDINGS_FOR_OLD_GAMES).toEqual({ ...holding, reach: 'player' });
  expect(HOLDING_CARDS_FOR_OLD_GAMES).toEqual(rawHoldingCards);
  expect(NOTES_OF_HOLDINGS).toEqual(rawHoldingNotes);
});

describe('what a save may hold of holdings', () => {
  const good = withPlayer('large', { world: smallWorld(781, 0.05) });
  const { line, halved, listed, small } = addGroups(good);
  const [top, second, , , last] = line as [number, number, number, number, number];
  const all = good.companies[halved]!.holding!;
  Object.assign(all, {
    taxPaid: 12_00, lastReceived: good.day - 100, lastPaidOut: good.day - 10, blockedSince: good.day - 5, lastBuyout: good.day - 3,
    buyout: { byId: good.playerId!, toId: Number(Object.keys(good.companies[halved]!.shares).find((id) => Number(id) !== good.playerId)), pricePerShare: 10_00, openedDay: good.day - 3, until: good.day + 27 },
    logo: [2, 'linea', 90, '1d4ed8', [['c', 50, 50, [1, 2]]]],
  });
  // Nobody decides for it now: the seats under it are no more of who leads it.
  syncBoard(good, good.companies[halved]!);
  const under = Number(Object.keys(good.companies).find((id) => (good.companies[Number(id)]!.shares[halved] ?? 0) > 0));
  all.books = { costBasis: { [under]: 5_000_00 }, costDay: { [under]: good.day - 400 }, lossCarry: 7_00 };
  const asked = Number(Object.keys(good.companies).find((id) => !good.companies[Number(id)]!.listed && (good.companies[Number(id)]!.shares[top] ?? 0) > 0));
  const seller = Object.keys(good.companies[asked]!.shares).map(Number)[0]!;
  good.player!.listings[900_001] = { id: 900_001, companyId: asked, via: top, shares: 1, pricePerShare: 1_00, openedDay: good.day };
  good.player!.bids[900_002] = { id: 900_002, companyId: asked, buyerId: seller, via: top, shares: 1, pricePerShare: 1_00, openedDay: good.day, expiresDay: good.day + 30 };
  good.attention.bidIds.push(900_002);
  good.nextId = 900_003;
  const of = (w: World, id: number) => w.companies[id]! as any;

  it('is written and opened the same, key by key', () => {
    expect(problemsInSave(good)).toEqual([]);
    expect(JSON.stringify(deserialize(serialize(good)))).toBe(JSON.stringify(good));
  });

  it('is played on for a year', () => {
    const w = structuredClone(good);
    advanceDays(w, 370);
    expect(checkInvariants(w)).toEqual([]);
  }, 60_000);

  it('drops a logo that is of no shape, and opens', () => {
    const w = structuredClone(good);
    of(w, halved).holding.logo = ['x'];
    expect(deserialize(serialize(w)).companies[halved]!.holding).not.toHaveProperty('logo');
  });

  it.each<[string, (w: World) => void, string]>([
    ['no list of holdings', (w) => delete (w as any).holdingIds, 'holdingIds'],
    ['a list with one that is not there', (w) => w.holdingIds.push(w.nextHoldingId - 1), 'holdingIds'],
    ['a list with one missing', (w) => w.holdingIds.pop(), 'holdingIds'],
    ['a list out of order', (w) => w.holdingIds.reverse(), 'holdingIds'],
    ['a list with one that works', (w) => w.holdingIds.unshift(w.companyIds.shift()!), 'holdingIds'],
    ['a list of words', (w) => (w.holdingIds[0] = 'x' as any), 'holdingIds'],
    ['a next id that is not of holdings', (w) => (w.nextHoldingId = 12), 'nextHoldingId'],
    ['a next id that is taken', (w) => (w.nextHoldingId = last + 1), 'the next id of a holding'],
    ['a holding in a sector', (w) => (of(w, top).sectorId = w.pack.sectors[0]!.id), 'a holding by half'],
    ['a company that works in none', (w) => (of(w, w.companyIds[0]!).sectorId = 'holding'), 'a holding by half'],
    ['a holding that is none', (w) => (of(w, top).holding = null), 'holding'],
    ['a holding with sales', (w) => (of(w, top).revenueM = 100), 'sales, debts or people at work'],
    ['a holding with a head of finance', (w) => (of(w, top).execs.finance = { personId: w.playerId, sinceDay: w.day, salaryM: 0 }), 'sales, debts or people at work'],
    ['a holding with a debt', (w) => (of(w, top).debt = 100), 'sales, debts or people at work'],
    ['one that owns who owns it', (w) => {
      const c = w.companies[top]!, me = w.playerId!;
      c.shares[me]! -= 10;
      c.shares[last] = 10;
      w.holdings[last]!.push(top);
      w.heldSince[`${last}:${top}`] = w.day;
    }, 'it owns itself'],
    ['one that owns itself', (w) => {
      const c = w.companies[top]!;
      c.shares[w.playerId!]! -= 10;
      c.shares[top] = 10;
      w.holdings[top] = [...w.holdings[top]!, top].sort((a, b) => a - b);
      w.heldSince[`${top}:${top}`] = w.day;
    }, 'it owns itself'],
    ['money put in below nothing', (w) => (of(w, top).holding.paidIn = -1), 'holding.paidIn'],
    ['half a cent of tax', (w) => (of(w, top).holding.taxPaid = 0.5), 'holding.taxPaid'],
    ['a month that has earned half a cent', (w) => (of(w, top).holding.earnedM = 0.5), 'holding.earnedM'],
    ['a holding with people at work', (w) => (of(w, top).employees = 500), 'people at work'],
    ['a price named to oneself', (w) => (of(w, halved).holding.buyout.toId = w.playerId), 'a price to oneself'],
    ['a price that stands for a century', (w) => (of(w, halved).holding.buyout.until = w.day + 36_500), 'for longer than it stands'],
    ['a dividend of tomorrow', (w) => (of(w, halved).holding.lastReceived = w.day + 1), 'holding.lastReceived'],
    ['a dividend paid tomorrow', (w) => (of(w, halved).holding.lastPaidOut = w.day + 1), 'holding.lastPaidOut'],
    ['a quarrel of tomorrow', (w) => (of(w, halved).holding.blockedSince = w.day + 1), 'holding.blockedSince'],
    ['a price named tomorrow', (w) => (of(w, halved).holding.lastBuyout = 'x'), 'holding.lastBuyout'],
    ['a price of nothing', (w) => (of(w, halved).holding.buyout.pricePerShare = 0), 'holding.buyout'],
    ['a price without an end', (w) => delete of(w, halved).holding.buyout.until, 'holding.buyout'],
    ['a price named to who has no shares', (w) => (of(w, halved).holding.buyout.toId = 1), 'a price between who has no shares'],
    ['a price that is no price', (w) => delete of(w, halved).holding.buyout, 'holding.buyout'],
    ['a listing of tomorrow', (w) => (of(w, listed).holding.listedOn = w.day + 1), 'holding.listedOn'],
    ['a listing that nobody dated', (w) => delete of(w, listed).holding.listedOn, 'listed on day'],
    ['a listing of one that is not', (w) => (of(w, small).holding.listedOn = w.day), 'listed on day'],
    ['no books', (w) => delete of(w, halved).holding.books, 'holding.books'],
    ['a loss below nothing', (w) => (of(w, halved).holding.books.lossCarry = -1), 'books.lossCarry'],
    ['a cost that is a word', (w) => (of(w, halved).holding.books.costBasis[under] = 'x'), 'books.costBasis'],
    ['a cost of tomorrow', (w) => (of(w, halved).holding.books.costDay[under] = w.day + 1), 'books.costDay'],
    ['a cost of what it has not', (w) => (of(w, halved).holding.books.costBasis[second] = 5), 'but no shares'],
    ['shares of a holding for sale that it has not', (w) => (w.player!.listings[900_001]!.shares = 1e9), `holding ${top}`],
    ['shares for sale through no holding', (w) => (w.player!.listings[900_001]!.via = w.companyIds[0]!), 'listings.900001.via'],
    ['a bid to no holding', (w) => (w.player!.bids[900_002]!.via = 'x' as any), 'bids.900002.via'],
  ])('refuses %s', (_, damage, named) => {
    const w = structuredClone(good);
    damage(w);
    expect(problemsInSave(w).join('\n')).toContain(named);
    expect(() => deserialize(serialize(w))).toThrow(SaveError);
  });
});
