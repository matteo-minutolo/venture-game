/** The groups of the world (Task H7): who has a holding from the first day, in new games alone, and what it does in the years after. */
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { blocOf, voiceOf } from '../../src/engine/blocs';
import { addMonths, dayFromIso } from '../../src/engine/calendar';
import { controllerOf, syncBoard } from '../../src/engine/board';
import { companiesOf, holdersOf, isFounder, issueShares, transferShares } from '../../src/engine/captable';
import { loadDataPack } from '../../src/engine/datapack';
import { foundGroups, layGroup, stepGroupsMonth } from '../../src/engine/groups';
import { isHolding, levelsUnder, topHoldings } from '../../src/engine/holdings';
import { checkInvariants } from '../../src/engine/invariants';
import { balance, transfer } from '../../src/engine/ledger';
import { executeAcquisition, stepAcquisitionsMonth } from '../../src/engine/mna';
import { stepHoldingsQuarter } from '../../src/engine/partners';
import { addPlayer } from '../../src/engine/player';
import { realNameOf } from '../../src/engine/teamViews';
import { deserialize, serialize } from '../../src/engine/save';
import { advanceDays } from '../../src/engine/tick';
import { PUBLIC, WORLD } from '../../src/engine/types';
import type { Id, World } from '../../src/engine/types';
import { appointCeo } from '../../src/engine/team';
import { foundersOf, newsView } from '../../src/engine/views';
import { alertsOf } from '../../src/worker/alerts';
import { createWorld } from '../../src/engine/worldgen';
import type { RealWorld } from '../../src/engine/worldSource';
import { mkCompany, mkPerson, mkWorld, PLAYER, withPlayer } from './helpers';

type Groups = World['pack']['params']['holding']['groups'];

/** A new world, with groups or as a game begun before them; `say`: other numbers for them. */
function born(seed: number, scale: number, reach: 'world' | 'player' = 'world', say: Partial<Groups> = {}, source?: RealWorld): World {
  const raw = structuredClone(rawFittizioIt);
  raw.params.holding.reach = reach;
  Object.assign(raw.params.holding.groups, say);
  for (const sector of raw.sectors as { marketSize: number }[]) sector.marketSize = Math.round(sector.marketSize * scale);
  return createWorld(loadDataPack(raw), { seed, scale, ...(source !== undefined && { source: { kind: 'pack' as const, pack: source } }) });
}
/** Who decides on each company that works, and who sits on its board. */
const hands = (w: World) => w.companyIds.map((id) => {
  const c = w.companies[id]!;
  return [c.name, c.ceoId, controllerOf(blocOf(w, c), c.sharesOutstanding), blocOf(w, c), c.board];
});
/** What a year brings, all at once. */
const stepAll = (w: World) => stepGroupsMonth(w, () => true);
const sound = (w: World) => {
  expect(checkInvariants(w)).toEqual([]);
  expect(serialize(deserialize(serialize(w)))).toBe(serialize(w));
};

describe('on the first day', () => {
  it('the same companies are in the same hands, with the same boards, and nothing was drawn for it', () => {
    for (const seed of [3, 4]) {
      const [w, plain] = [born(seed, 0.4, 'world', { chance: 1 }), born(seed, 0.4, 'world', { chance: 0 })];
      expect(plain.holdingIds).toEqual([]);
      expect(w.holdingIds.length).toBeGreaterThan(2);
      expect(hands(w)).toEqual(hands(plain));
      expect([w.rng, w.nextId, w.companyIds, w.news]).toEqual([plain.rng, plain.nextId, plain.companyIds, plain.news]);
      const founders = (one: World) => one.companyIds.map((id) => Object.keys(blocOf(one, one.companies[id]!)).map(Number).filter((personId) => isFounder(one, one.companies[id]!, personId)));
      expect(founders(w)).toEqual(founders(plain));
      // And the pages name the same people.
      const named = (one: World) => one.companyIds.map((id) => foundersOf(one, one.companies[id]!).sort((a, b) => a.id - b.id));
      expect(named(w)).toEqual(named(plain));
      sound(w);
    }
  }, 60_000);

  it('they are few, one for each family, under who has a large company, named after them and led by them', () => {
    const w = born(3, 0.4, 'world', { chance: 1 });
    const { most } = w.pack.params.holding.groups;
    expect(w.holdingIds.length).toBeLessThanOrEqual(most);
    const families = topHoldings(w).map(({ ceoId }) => w.persons[ceoId]!.familyId);
    expect(new Set(families).size).toBe(families.length);
    const names = w.holdingIds.map((id) => w.companies[id]!.name);
    expect(new Set(names).size).toBe(names.length);
    for (const id of w.holdingIds) {
      const c = w.companies[id]!;
      expect(voiceOf(w, id)).toBe(c.ceoId);
      expect(c.name).toContain(w.persons[c.ceoId]!.lastName);
      expect(levelsUnder(w, id)).toBeLessThanOrEqual(3);
      expect(companiesOf(w, id).length).toBeGreaterThan(0);
      expect(c.foundedDay).toBeLessThan(w.day);
    }
  }, 60_000);

  it('nobody with the name of a real person or family has one, nor does one have a company with a real name', () => {
    const plain = born(3, 0.4, 'world', { chance: 1 });
    const w = born(3, 0.4, 'player');
    // The world is told who is real before anybody has a group.
    w.pack.params.holding.reach = 'world';
    w.pack.params.holding.groups.chance = 1;
    const [first, second, third] = topHoldings(plain).map(({ ceoId }) => ceoId) as [Id, Id, Id];
    const real = companiesOf(plain, topHoldings(plain).find(({ ceoId }) => ceoId === third)!.id).find((id) => !isHolding(plain.companies[id]!))!;
    w.identities = {
      packId: 'x', title: 'x', createdOn: '2026-12-24', companies: { [real]: {} as never }, personIds: [first], familyIds: [w.persons[second]!.familyId], drawnNames: {},
      taken: { companies: [], people: [] },
    } as unknown as NonNullable<World['identities']>;
    foundGroups(w);
    const heads = w.holdingIds.map((id) => w.persons[w.companies[id]!.ceoId]!);
    expect(heads.length).toBeGreaterThan(0);
    expect(heads.every((head) => realNameOf(w, head) === null)).toBe(true);
    for (const id of w.holdingIds) expect(w.companies[real]!.shares[id]).toBeUndefined();
  }, 60_000);

  it('an old world has only the player\'s: nothing of this happens in it', () => {
    const w = born(5, 0.1, 'player', { chance: 1, found: 1 });
    const before = serialize(w);
    foundGroups(w);
    stepAll(w);
    expect(serialize(w)).toBe(before);
    advanceDays(w, 800);
    expect(w.holdingIds).toEqual([]);
  }, 60_000);
});

/** A world made by hand with somebody who has so many mature companies, each with 60% of it, in these sectors. */
function estate(sectors: string[], say: Partial<Groups> = {}, listed = 0) {
  const w = withPlayer('large', { world: mkWorld(41) });
  w.pack.params.holding.reach = 'world';
  Object.assign(w.pack.params.holding.groups, { most: 1_000, chance: 1, second: 0, found: 0, end: 0, branch: 0, gift: 0, list: 0, split: 0, fold: 0, pact: 0, quarrel: 0, elsewhere: 0, ...say });
  w.startDay = w.day - 1;
  w.nextId = 2_000;
  const owner = mkPerson(w, { birthDay: w.day - 50 * 365, familyId: 901 }).id;
  transfer(w, WORLD, owner, 500_000_000_00, 'seed');
  const others = sectors.map((_, i) => mkPerson(w, { familyId: 910 + i }).id);
  const works = sectors.map((sectorId, i) => {
    const c = mkCompany(w, { stage: 'mature', sectorId, ceoId: mkPerson(w, { familyId: 920 + i }).id, foundedDay: w.day - 9_000, revenueM: 10_000_000_00, listed: i < listed, price: i < listed ? 100_000_00 : null });
    issueShares(w, c.id, owner, 6_000);
    issueShares(w, c.id, others[i]!, 3_000);
    if (i < listed) issueShares(w, c.id, PUBLIC, 1_000);
    transfer(w, WORLD, c.id, 200_000_000_00, 'seed');
    syncBoard(w, c);
    return c.id;
  });
  return { w, owner, others, works };
}
const lay = (w: World, owner: Id, ...levels: Id[][]) => layGroup(w, owner, levels, { cash: 1_000_000_00 });

describe('in the years after', () => {
  it('whoever has come to have a large company founds one, by the road of the player, and pays for it', () => {
    const { w, owner, works } = estate(['software', 'moda'], { found: 1 });
    const cash = balance(w, owner);
    stepAll(w);
    expect(w.holdingIds).toHaveLength(1);
    const h = w.companies[w.holdingIds[0]!]!;
    expect([h.ceoId, h.shares[owner] === h.sharesOutstanding, companiesOf(w, h.id)]).toEqual([owner, true, works]);
    expect(cash - balance(w, owner)).toBe(w.pack.params.holding.foundingCost + balance(w, h.id));
    // It is no news of the player's.
    expect(w.news.filter(({ kind, concernsPlayer }) => kind === 'holdingFounded' && !concernsPlayer)).toHaveLength(1);
    // One for each family, and no more than there may be.
    stepAll(w);
    expect(w.holdingIds).toHaveLength(1);
    sound(w);
    const full = estate(['software', 'moda'], { found: 1, most: 0 });
    stepAll(full.w);
    expect(full.w.holdingIds).toEqual([]);
  });

  it('with a second level for those of one sector, now and then', () => {
    const { w, owner, works } = estate(['software', 'moda', 'moda'], { found: 1, second: 1 });
    stepAll(w);
    expect(w.holdingIds).toHaveLength(2);
    const top = topHoldings(w)[0]!;
    expect([levelsUnder(w, top.id), voiceOf(w, top.id)]).toEqual([2, owner]);
    const sub = w.holdingIds.find((id) => id !== top.id)!;
    expect(companiesOf(w, sub)).toEqual(works.slice(1));
    expect(companiesOf(w, top.id)).toEqual([works[0], sub]);
    sound(w);
  });

  it('each has one turn a year, in a month that is another the year after', () => {
    const { w } = estate(['software', 'moda'], { found: 1, end: 1 });
    w.day = dayFromIso('2031-01-01');
    // Founded in the month of the owner; ended in that of the holding, and founded again.
    const born: number[] = [], ended: number[] = [];
    for (let month = 0; month < 48; month++) {
      const [before] = w.holdingIds;
      stepGroupsMonth(w);
      const [after] = w.holdingIds;
      if (before !== undefined && before !== after) ended.push(month);
      if (after !== undefined && before !== after) born.push(month);
      w.day = addMonths(w.day, 1);
    }
    expect([born.length, ended.length]).toEqual([3, 3]);
    expect(born.every((month, i) => i === 0 || (month - born[i - 1]!) % 12 !== 0)).toBe(true);
  });

  it('nobody of the player\'s does, nor the player', () => {
    const { w, works } = estate(['software', 'moda'], { found: 1 });
    for (const id of works) for (const { holderId, shares } of holdersOf(w, id)) transferShares(w, id, holderId, w.playerId!, shares);
    transfer(w, WORLD, w.playerId!, 100_000_000_00, 'seed');
    const mine = lay(w, w.playerId!, works)[0]!;
    Object.assign(w.pack.params.holding.groups, { branch: 1, list: 1, split: 1, fold: 1, end: 1, gift: 1, quarrel: 1 });
    const before = serialize(w);
    stepAll(w);
    expect(serialize(w)).toBe(before);
    expect(voiceOf(w, mine)).toBe(w.playerId);
  });

  it('one with companies in several sectors puts those of one under a holding of their own', () => {
    const { w, owner, works } = estate(['software', 'moda', 'moda'], { split: 1 });
    const [top] = lay(w, owner, works) as [Id];
    stepAll(w);
    expect(w.holdingIds).toHaveLength(2);
    const sub = w.holdingIds[1]!;
    expect(companiesOf(w, sub)).toEqual(works.slice(1));
    expect(companiesOf(w, top)).toEqual([works[0], sub]);
    expect(w.companies[sub]!.name).toContain('Moda');
    for (const id of works) expect(blocOf(w, w.companies[id]!)[owner]).toBe(6_000);
    sound(w);
  });

  it('two of one person become one', () => {
    const { w, owner, works } = estate(['software', 'moda'], { fold: 1 });
    const [a, b] = works.map((id) => lay(w, owner, [id])[0]!) as [Id, Id];
    stepAll(w);
    expect(w.holdingIds).toEqual([a]);
    expect(w.companies[b]).toBeUndefined();
    expect(companiesOf(w, a)).toEqual(works);
    sound(w);
  });

  it('goes to the market when it may, and puts a branch up for sale', () => {
    const listed = estate(['software', 'moda'], { list: 1 });
    const [top] = lay(listed.w, listed.owner, listed.works) as [Id];
    listed.w.companies[top]!.foundedDay -= 10 * 365;
    listed.w.macro.sentiment = 0.5;
    stepAll(listed.w);
    advanceDays(listed.w, 40);
    expect(listed.w.companies[top]!.listed).toBe(true);
    sound(listed.w);

    const selling = estate(['software', 'moda', 'media'], { branch: 1 });
    lay(selling.w, selling.owner, selling.works);
    stepAll(selling.w);
    advanceDays(selling.w, 40);
    expect(selling.works.filter((id) => selling.w.companies[id]!.seekingSaleUntil !== null)).toHaveLength(1);
  });

  it('one with a single company may come under another of the family, up to three levels; and a level of no more use goes', () => {
    const { w, owner, works } = estate(['software'], { split: 1 });
    lay(w, owner, works);
    for (let year = 0; year < 4; year++) {
      stepAll(w);
      w.day += 365;
    }
    const top = topHoldings(w);
    expect([top.length, levelsUnder(w, top[0]!.id), w.holdingIds.length]).toEqual([1, 3, 3]);
    expect(blocOf(w, w.companies[works[0]!]!)[owner]).toBe(6_000);
    Object.assign(w.pack.params.holding.groups, { split: 0, fold: 1 });
    for (let year = 0; year < 3; year++) {
      stepAll(w);
      w.day += 365;
    }
    expect(w.holdingIds).toHaveLength(1);
    expect(companiesOf(w, w.holdingIds[0]!)).toEqual(works);
    sound(w);
  });

  it('one ends, and what it had is its owner\'s again; a branch goes to the next generation', () => {
    const ended = estate(['software', 'moda'], { end: 1 });
    lay(ended.w, ended.owner, ended.works);
    stepAll(ended.w);
    expect(ended.w.holdingIds).toEqual([]);
    for (const id of ended.works) expect(ended.w.companies[id]!.shares[ended.owner]).toBe(6_000);
    sound(ended.w);

    const { w, owner, works } = estate(['software', 'moda'], { gift: 1 });
    const [h] = lay(w, owner, works) as [Id];
    // Neither a child nor a brother: who is of age, and a generation younger.
    mkPerson(w, { familyId: 901, birthDay: w.day - 48 * 365 });
    mkPerson(w, { familyId: 901, birthDay: w.day - 9 * 365 });
    const heir = mkPerson(w, { familyId: 901, birthDay: w.day - 25 * 365 }).id;
    stepAll(w);
    expect(companiesOf(w, h)).toHaveLength(1);
    expect(companiesOf(w, heir)).toHaveLength(1);
    expect(w.companies[companiesOf(w, heir)[0]!]!.shares[heir]).toBe(6_000);
    sound(w);
    // Of a head whose children the world has not heard of yet, one comes of age.
    const alone = estate(['software', 'moda'], { gift: 1 });
    lay(alone.w, alone.owner, alone.works);
    stepAll(alone.w);
    const child = alone.w.families[901]!.memberIds.find((id) => id !== alone.owner)!;
    expect(companiesOf(alone.w, child)).toHaveLength(1);
    sound(alone.w);
  });

  it('two who have nearly as much go halves; when they fall out nobody decides, and it is told if everybody knows it', () => {
    for (const isFamous of [true, false]) {
      const { w, owner, others: [other], works: [work] } = estate(['software'], { pact: 1 }, 1);
      const c = w.companies[work!]!;
      transferShares(w, c.id, owner, PUBLIC, 2_600);
      if (!isFamous) Object.assign(c, { listed: false, price: null });
      if (!isFamous) transferShares(w, c.id, PUBLIC, mkPerson(w, { familyId: 940 }).id, 2_000);
      if (!isFamous) transferShares(w, c.id, PUBLIC, mkPerson(w, { familyId: 941 }).id, 1_600);
      syncBoard(w, c);
      transfer(w, WORLD, other!, 500_000_000_00, 'seed');
      stepAll(w);
      const h = w.companies[w.holdingIds[0]!]!;
      expect(h.shares).toEqual({ [owner]: 500_000, [other!]: 500_000 });
      // What the one had more of is still theirs, and counts with it.
      expect([c.shares[h.id], c.shares[owner], voiceOf(w, h.id)]).toEqual([6_000, 400, owner]);
      sound(w);
      w.pack.params.holding.groups.quarrel = 1;
      w.day += 400;
      stepAll(w);
      for (let day = 0; day < 35 && h.holding!.blockedSince === null; day++) advanceDays(w, 1);
      expect(h.holding!.blockedSince).not.toBeNull();
      expect(voiceOf(w, h.id)).toBeNull();
      expect(w.news.filter(({ kind }) => kind === 'holdingBlocked')).toHaveLength(isFamous ? 1 : 0);
      expect(checkInvariants(w)).toEqual([]);
      // It comes to an end by itself: one buys, or they divide it, or a year goes by.
      w.pack.params.holding.groups.quarrel = 0;
      for (let day = 0; day < 500 && w.companies[h.id] !== undefined && h.holding!.blockedSince !== null; day++) advanceDays(w, 1);
      expect(w.companies[h.id] === undefined || h.holding!.blockedSince === null).toBe(true);
    }
  }, 60_000);

  it('of one that they have with others somebody may put their part under a holding of their family', () => {
    const { w, owner, others: [other], works: [work] } = estate(['software'], { pact: 1 }, 1);
    const c = w.companies[work!]!;
    transferShares(w, c.id, owner, PUBLIC, 2_600);
    syncBoard(w, c);
    transfer(w, WORLD, other!, 500_000_000_00, 'seed');
    stepAll(w);
    const [both] = w.holdingIds as [Id];
    Object.assign(w.pack.params.holding.groups, { pact: 0, split: 1 });
    for (let year = 0; year < 3; year++) {
      stepAll(w);
      w.day += 365;
    }
    const top = topHoldings(w).map(({ id }) => id);
    expect(top).toHaveLength(1);
    expect(levelsUnder(w, top[0]!)).toBe(3);
    expect(Object.values(w.companies[both]!.shares)).toEqual([500_000, 500_000]);
    expect([voiceOf(w, both), w.companies[both]!.shares[other!]]).toEqual([owner, 500_000]);
    sound(w);
  });

  it('of two who agree one may end it too: they divide what it has', () => {
    const { w, owner, others: [other], works: [work] } = estate(['software'], { pact: 1 }, 1);
    const c = w.companies[work!]!;
    transferShares(w, c.id, owner, PUBLIC, 2_600);
    syncBoard(w, c);
    transfer(w, WORLD, other!, 500_000_000_00, 'seed');
    stepAll(w);
    Object.assign(w.pack.params.holding.groups, { pact: 0, end: 1 });
    stepAll(w);
    advanceDays(w, 40);
    expect(w.holdingIds).toEqual([]);
    expect([c.shares[owner], c.shares[other!]]).toEqual([3_400, 3_000]);
    sound(w);
  });

  it('two of whom one has much more put what they have in a holding of both, and it is theirs as long as they agree', () => {
    const { w, owner, others: [other], works: [work] } = estate(['software'], { pact: 1 }, 1);
    const c = w.companies[work!]!;
    transferShares(w, c.id, owner, PUBLIC, 1_300);
    transferShares(w, c.id, other!, PUBLIC, 1_600);
    syncBoard(w, c);
    transfer(w, WORLD, other!, 1_000_000_00, 'seed');
    expect(controllerOf(blocOf(w, c), c.sharesOutstanding)).toBeNull();
    stepAll(w);
    const h = w.companies[w.holdingIds[0]!]!;
    expect(c.shares).toEqual({ [PUBLIC]: 3_900, [h.id]: 6_100 });
    expect(Object.keys(h.shares).map(Number).sort((a, b) => a - b)).toEqual([owner, other].sort((a, b) => a! - b!));
    expect([h.ceoId, controllerOf(blocOf(w, c), c.sharesOutstanding)]).toEqual([owner, owner]);
    sound(w);
    // Once they disagree nobody decides, there or beneath.
    h.shares[owner] = h.shares[other!] = 1;
    h.sharesOutstanding = 2;
    h.holding!.blockedSince = w.day;
    expect(voiceOf(w, h.id)).toBeNull();
  });

  it('of three nobody has more than half: who leads it decides, until the others are against them', () => {
    const { w, owner, others: [other], works: [work] } = estate(['software'], { pact: 1 });
    const c = w.companies[work!]!, third = mkPerson(w, { familyId: 930 }).id;
    transferShares(w, c.id, owner, third, 1_500);
    issueShares(w, c.id, PUBLIC, 1_000);
    transferShares(w, c.id, owner, PUBLIC, 2_100);
    Object.assign(c, { listed: true, price: 100_000_00 });
    syncBoard(w, c);
    transferShares(w, c.id, other!, PUBLIC, 700);
    syncBoard(w, c);
    stepAll(w);
    const h = w.companies[w.holdingIds[0]!]!;
    expect(Object.keys(h.shares)).toHaveLength(3);
    expect(controllerOf(h.shares, h.sharesOutstanding)).toBeNull();
    expect([voiceOf(w, h.id), c.shares[h.id]]).toEqual([owner, 6_200]);
    sound(w);
    // Three years with nothing paid.
    h.holding!.lastPaidOut = null;
    h.foundedDay -= 4 * 365;
    for (const id of [other!, third]) w.heldSince[`${id}:${h.id}`] = w.day - 4 * 365;
    stepHoldingsQuarter(w);
    const asked = h.pendingMotionIds.map((id) => w.motions[id]!).find(({ kind }) => kind === 'replaceCeo')!;
    expect(asked.proposerId).toBe(other);
    for (let day = 0; day < 40 && h.ceoId === owner; day++) advanceDays(w, 1);
    expect(h.ceoId).not.toBe(owner);
    expect(voiceOf(w, h.id)).toBe(h.ceoId);
  });

  it('one with nothing left under it is closed', () => {
    const { w, owner, works } = estate(['software']);
    const [h] = lay(w, owner, works) as [Id];
    transferShares(w, works[0]!, h, owner, 6_000);
    const cash = balance(w, owner) + balance(w, h);
    stepAll(w);
    expect(w.holdingIds).toEqual([]);
    expect(balance(w, owner)).toBe(cash);
    sound(w);
  });

  it('buys companies of its sectors with its own cash when somebody would, and they live on under it', () => {
    const { w, owner, works } = estate(['software', 'moda']);
    const [h] = lay(w, owner, works) as [Id];
    transfer(w, WORLD, h, 5_000_000_000_00, 'dividend');
    const seller = mkPerson(w).id;
    const target = mkCompany(w, { stage: 'growth', sectorId: 'moda', ceoId: seller, revenueM: 500_000_00, foundedDay: w.day - 3_000 });
    issueShares(w, target.id, seller, 1_000);
    const elsewhere = mkCompany(w, { stage: 'growth', sectorId: 'media', ceoId: seller, revenueM: 500_000_00, foundedDay: w.day - 3_000 });
    issueShares(w, elsewhere.id, seller, 1_000);
    w.pack.params.model.mna.offerProbabilityM.growth = 1;
    stepAcquisitionsMonth(w);
    const offers = w.motionIds.map((id) => w.motions[id]!).filter(({ kind }) => kind === 'acquisition' || kind === 'acquire');
    expect(offers.map(({ companyId, payload }) => [companyId, payload.acquirerId ?? payload.targetId])).toEqual([[target.id, h]]);
    expect(executeAcquisition(w, target.id, h, offers[0]!.payload.pricePerShare!)).toBe(true);
    expect([w.companies[target.id]!.shares, voiceOf(w, h)]).toEqual([{ [h]: 1_000 }, owner]);
    // The player's own buys nothing by itself.
    transferShares(w, h, owner, w.playerId!, w.companies[h]!.shares[owner]!);
    issueShares(w, elsewhere.id, owner, 1);
    w.companies[elsewhere.id]!.sectorId = 'software';
    const asked = w.motionIds.length;
    stepAcquisitionsMonth(w);
    expect(w.motionIds.slice(asked).map((id) => w.motions[id]!).filter(({ payload }) => payload.acquirerId === h)).toEqual([]);
  });

  it('weigh little: of those in which the player has no part only the last year is told month by month', () => {
    const w = born(6, 0.12, 'world', { chance: 1, end: 0, fold: 0 });
    advanceDays(w, 900);
    const all = w.holdingIds.map((id) => w.companies[id]!).filter(({ foundedDay }) => w.day - foundedDay > 400);
    expect(all.length).toBeGreaterThan(0);
    expect(all.every(({ history }) => history.length >= 12 && history.length <= 13)).toBe(true);
    expect(JSON.stringify(all).length / all.length).toBeLessThan(3_500);
    const [mine] = all;
    addPlayer(w, PLAYER);
    issueShares(w, mine!.id, w.playerId!, 1);
    advanceDays(w, 400);
    expect(mine!.history.length).toBeGreaterThan(20);
  }, 60_000);

  it('a world lives on with them, with no word out of place, and the same twice over', () => {
    const run = (every: number | null) => {
      let w = born(6, 0.12, 'world', { chance: 1, found: 0.5, end: 0.1, branch: 0.3, gift: 0.3, list: 1, split: 0.4, fold: 0.2, pact: 0.5, quarrel: 0.5 });
      for (let i = 0; i < 24; i++) {
        advanceDays(w, 91);
        expect(checkInvariants(w)).toEqual([]);
        if (every !== null && i % every === 0) w = deserialize(serialize(w));
      }
      return w;
    };
    const w = run(null);
    expect(w.holdingIds.length).toBeGreaterThan(0);
    expect(serialize(run(5))).toBe(serialize(w));
  }, 120_000);
});

describe('others who join against the player (R240)', () => {
  /** A listed company of which two others together have more than half, the player so much, and leads it or not. */
  const joined = (mine: number, leads: boolean) => {
    const { w, owner, others: [other], works: [work] } = estate(['software'], { pact: 1 }, 1), me = w.playerId!;
    const c = w.companies[work!]!;
    transferShares(w, c.id, owner, PUBLIC, 3_200);
    if (mine > 0) transferShares(w, c.id, PUBLIC, me, mine);
    if (leads) appointCeo(w, c, me, 'dismissed');
    syncBoard(w, c);
    transfer(w, WORLD, other!, 500_000_000_00, 'seed');
    w.news = [];
    w.playerNewsCount = 0;
    stepAll(w);
    return { w, me, c, told: w.news.filter(({ kind }) => kind === 'othersJoined') };
  };

  it('are told of the same day, with who they are and how much they have, to who has a part of it or leads it', () => {
    const { w, me, c, told } = joined(2_000, true), [holding] = w.holdingIds as [Id];
    expect(told).toHaveLength(1);
    expect(told[0]).toMatchObject({ companyId: c.id, concernsPlayer: true, data: { holdingId: holding, theirs: 580, mine: 200, leads: 1 } });
    expect(String(told[0]!.data.names).split(', ')).toHaveLength(2);
    expect(alertsOf(w).notices).toContainEqual(expect.objectContaining({ kind: 'lifeNews', rows: [expect.objectContaining({ kind: 'othersJoined' })] }));
    expect(newsView(w, me, 0, 5, true, ['othersJoined']).rows[0]!.data).toMatchObject({ mine: 200, leads: 1 });
    sound(w);
    expect(joined(0, true).told[0]!.data).toMatchObject({ mine: 0, leads: 1 });
    expect(joined(500, false).told[0]!.data).not.toHaveProperty('leads');
  });

  it('with all that they have, in the holding and outside it: halves may be of two parts that are not the same (R247)', () => {
    const { w, owner, others: [other], works: [work] } = estate(['software'], { pact: 1 }, 1), me = w.playerId!;
    const c = w.companies[work!]!;
    // 35 hundredths and 18, against the 17 of the player.
    transferShares(w, c.id, owner, PUBLIC, 2_500);
    transferShares(w, c.id, other!, PUBLIC, 1_200);
    transferShares(w, c.id, PUBLIC, me, 1_700);
    syncBoard(w, c);
    transfer(w, WORLD, other!, 500_000_000_00, 'seed');
    w.news = [];
    w.playerNewsCount = 0;
    stepAll(w);
    const told = w.news.filter(({ kind }) => kind === 'othersJoined');
    expect(told).toHaveLength(1);
    expect(c.shares[Number(told[0]!.data.holdingId)]).toBeLessThan(5_300);
    expect(told[0]!.data).toMatchObject({ theirs: 530, mine: 170 });
  });

  it('and to nobody who has nothing to do with it', () => {
    const { w, told } = joined(0, false);
    expect([w.holdingIds.length, told]).toEqual([1, []]);
  });
});
