import { beforeAll, describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { issueShares } from '../../src/engine/captable';
import { loadDataPack } from '../../src/engine/datapack';
import { checkInvariants } from '../../src/engine/invariants';
import { addPlayer, applyCommand } from '../../src/engine/player';
import { deserialize, migrations, problemsInSave, SAVE_VERSION, SaveError, serialize } from '../../src/engine/save';
import { syncBoard } from '../../src/engine/board';
import { openRound } from '../../src/engine/rounds';
import { openMotion } from '../../src/engine/governance';
import { advanceDays } from '../../src/engine/tick';
import type { World } from '../../src/engine/types';
import { createWorld } from '../../src/engine/worldgen';
import { addCharacter, addFounded, addLife, addWork, mkWorld, PLAYER, withoutGroups, withoutTeams } from './helpers';

/** Most of these are made into saves of versions that knew no holdings. */
const pack = withoutGroups(loadDataPack(rawFittizioIt));

/** A mid-month world in which the player has something of every kind under way. */
function busyWorld(): World {
  const w = createWorld(pack, { seed: 5, scale: 0.1 });
  const player = addPlayer(w, { ...PLAYER, start: 'large' });
  advanceDays(w, 75);

  // Not those already asked whether to look for a buyer: they may not be asked again so soon.
  const asked = new Set(w.motionIds.map((id) => w.motions[id]!).filter(({ kind }) => kind === 'seekSale').map(({ companyId }) => companyId));
  const unlisted = Object.values(w.companies).filter((c) => !c.listed && !asked.has(c.id));
  const [owned, wanted] = [unlisted[0]!, unlisted[1]!];
  issueShares(w, owned.id, player, owned.sharesOutstanding);
  // Shares given by hand: the board follows, as after any trade.
  syncBoard(w, owned);
  expect(applyCommand(w, { c: 'proposeMotion', companyId: owned.id, kind: 'seekSale' }))
    .toEqual({ ok: true });
  expect(applyCommand(w, {
    c: 'listForSale', companyId: owned.id, shares: 10, pricePerShare: 1_000_000_00,
  })).toEqual({ ok: true });
  const seller = Object.keys(wanted.shares).map(Number)
    .find((id) => w.persons[id] !== undefined || w.funds[id] !== undefined)!;
  expect(applyCommand(w, {
    c: 'offerBuyPrivate', companyId: wanted.id, sellerId: seller, shares: 1, pricePerShare: 1_00,
  })).toEqual({ ok: true });
  const subscribed = Object.values(w.rounds).some((r) => r.status === 'open' && applyCommand(w, {
    c: 'subscribeRound', roundId: r.id, amount: r.minTicket,
  }).ok);
  expect(subscribed).toBe(true);
  return w;
}

function errorOf(json: string): SaveError {
  try {
    deserialize(json);
  } catch (error) {
    expect(error).toBeInstanceOf(SaveError);
    return error as SaveError;
  }
  throw new Error('it loaded');
}

/** One number of every kind there is in the world, by its path with the ids left out. */
function numbersOf(w: World): Map<string, { record: Record<string, unknown>; key: string }> {
  const found = new Map<string, { record: Record<string, unknown>; key: string }>();
  const visit = (record: Record<string, unknown>, path: string) => {
    for (const [key, value] of Object.entries(record)) {
      const where = `${path}.${/^[\d:]+$/.test(key) ? '*' : key}`;
      if (typeof value === 'number' && !found.has(where)) found.set(where, { record, key });
      else if (typeof value === 'object' && value !== null) visit(value as Record<string, unknown>, where);
    }
  };
  visit(w as unknown as Record<string, unknown>, '');
  return found;
}

describe('serialize / deserialize', () => {
  it('refuses a company whose product owes more than there is to the work on it', () => {
    const w = createWorld(pack, { seed: 3, scale: 0.05 });
    const c = w.companies[w.companyIds[0]!]!;
    for (const polish of [1000, -5, 1.01]) {
      c.polish = polish;
      expect(errorOf(serialize(w))).toMatchObject({ code: 'invalid', details: [expect.stringContaining('work on its product')] });
    }
    // From one end of the scale of quality to the other.
    for (const polish of [-0.96, 0.96]) {
      c.polish = polish;
      expect(problemsInSave(w)).toEqual([]);
    }
  });

  it('refuses a company being overtaken of which it is not known when or by how much, and a past without days', () => {
    const w = busyWorld();
    const c = w.companies[w.companyIds[0]!]!;
    const challenge = { sinceDay: w.day, fallsOn: w.day + 400, endsOn: w.day + 900, keep: 0.5, fallen: false, answer: 0 };
    c.challenge = challenge;
    expect(problemsInSave(w)).toEqual([]);
    for (const key of ['sinceDay', 'fallsOn', 'endsOn', 'keep', 'answer'] as const) {
      c.challenge = { ...challenge, [key]: NaN };
      expect(problemsInSave(w), key).toEqual([expect.stringContaining(`challenge.${key}`)]);
    }
    c.challenge = { ...challenge, fallen: 1 } as never;
    expect(problemsInSave(w)).toEqual([expect.stringContaining('challenge.fallen')]);
    delete c.challenge;
    w.player!.longWorth = [{ day: NaN, value: 0 }];
    expect(problemsInSave(w)).toEqual([expect.stringContaining('longWorth')]);
  });

  it('refuses one of the dead with a fame, or an estimate of wealth, that cannot be', () => {
    const w = busyWorld();
    const past = {
      id: 999_999, name: 'Ada Prova', sex: 'f', birthDay: -9000, deathDay: 10, familyId: 1,
      parentIds: [], spouseIds: [], childIds: [], posts: [], wealth: { low: -5, high: 10 }, fame: 0.4, why: [],
    };
    w.past[past.id] = past as never;
    expect(problemsInSave(w).filter((what) => what.startsWith('past'))).toEqual([]);
    for (const [spoiled, what] of [
      [{ fame: -0.1 }, 'fame'], [{ fame: 1.1 }, 'fame'], [{ wealth: { low: 10, high: 5 } }, 'wealth'],
    ] as const) {
      w.past[past.id] = { ...past, ...spoiled } as never;
      expect(problemsInSave(w)).toContainEqual(expect.stringContaining(`past.${past.id}.${what}`));
    }
  });

  describe('refuses a number no game can come to, on opening and before saving', () => {
    const world = busyWorld();
    const good = serialize(world);
    const sector = pack.sectors[0]!.id;
    const listed = Object.values(world.companies).find((c) => c.listed)!.id;
    const lastId = Math.max(...Object.keys(world.motions).map(Number));
    it.each<[string, (w: World, value: number) => void, number[], number[]]>([
      ['price', (w, x) => (w.companies[listed]!.price = x), [-1, 0], [1]],
      ['employees', (w, x) => (w.companies[listed]!.employees = x), [-1, -1_000_000], [0]],
      ['quality', (w, x) => (w.companies[listed]!.quality = x), [-0.01, 1.01, 1e9], [0.02, 0.98]],
      ['salary', (w, x) => (w.player!.salaryM = x), [-1], [0]],
      ['lifestyle', (w, x) => (w.player!.lifestyle = x as 0), [-1, 0.5, 3], [0, 1, 2]],
      ['sentiment', (w, x) => (w.macro.sentiment = x), [-1.01, 1.01, 1e9], [-1, 1]],
      ['growth', (w, x) => (w.markets[sector]!.growth = x), [-1.01, 1.01, 1e9], [-1, 1]],
      ['size', (w, x) => (w.markets[sector]!.size = x), [-1, -1_000_000], [1]],
      ['scale', (w, x) => (w.scale = x), [101, 1e12], [0.02, 25, 100]],
      ['next id', (w, x) => (w.nextId = x), [0, 10, lastId], [world.nextId, world.nextId + 5]],
    ])('%s', (named, spoil, impossible, possible) => {
      for (const value of impossible) {
        const w = JSON.parse(JSON.stringify(world)) as World;
        spoil(w, value);
        expect(problemsInSave(w), `${value}`).toEqual([expect.stringContaining(named)]);
        const error = errorOf(serialize(w));
        expect(error).toMatchObject({ code: 'invalid', details: [expect.stringContaining(named)] });
      }
      for (const value of possible) {
        const w = deserialize(good);
        spoil(w, value);
        expect(problemsInSave(w), `${value}`).toEqual([]);
        expect(() => deserialize(serialize(w))).not.toThrow();
      }
    });

    it('and does not make a world of a size it would not open', () => {
      expect(() => createWorld(pack, { seed: 1, scale: 101 })).toThrow(RangeError);
    });
  });

  it('refuses to save whatever would not open, for every number in a world, an old one included', () => {
    const w = busyWorld();
    // What only the later decades write.
    for (const { id } of w.pack.sectors) w.markets[id]!.sold = 0.3;
    w.companies[w.companyIds[0]!]!.challenge = { sinceDay: w.day, fallsOn: w.day + 400, endsOn: w.day + 900, keep: 0.5, fallen: false, answer: 0 };
    addWork(w);
    addFounded(w);
    addCharacter(w);
    addLife(w);
    expect(problemsInSave(w)).toEqual([]);
    const numbers = numbersOf(w);
    expect(numbers.size).toBeGreaterThan(300);
    for (const written of ['sold', 'fallsOn', 'effort', 'costs', 'payM', 'answersDay', 'deadlineDay', 'sharesDue', 'paidIn', 'points', 'until', 'tieSince', 'cash', 'sum', 'endDay']) expect([...numbers.keys()].some((where) => where.endsWith(written))).toBe(true);
    const good = serialize(w);
    w.markets[w.pack.sectors[0]!.id]!.sold = -0.1;
    expect(problemsInSave(w)).toEqual([expect.stringContaining('sold: less than nothing')]);
    expect(errorOf(serialize(w))).toMatchObject({ code: 'invalid' });
    const text = JSON.parse(good) as World;
    text.markets[text.pack.sectors[0]!.id]!.sold = -1_000_000;
    expect(errorOf(JSON.stringify(text))).toMatchObject({ code: 'invalid' });
    w.markets[w.pack.sectors[0]!.id]!.sold = 0.3;
    for (const [where, { record, key }] of numbers) {
      const before = record[key];
      for (const spoiled of [NaN, null, undefined]) {
        record[key] = spoiled;
        if (problemsInSave(w).length > 0) continue;
        const json = serialize(w);
        expect(() => deserialize(json), `${where}: ${spoiled}`).not.toThrow();
      }
      record[key] = before;
    }
  }, 120_000);

  it('round-trips exactly and resumes identically', () => {
    const a = createWorld(pack, { seed: 3, scale: 0.1 });
    advanceDays(a, 100);
    const b = deserialize(serialize(a));
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
    advanceDays(a, 100);
    advanceDays(b, 100);
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });

  describe('with a player and pending items', () => {
    let saved: string;
    let original: World;
    beforeAll(() => {
      original = busyWorld();
      saved = serialize(original);
    });

    it('keeps them all and goes on the same way', () => {
      const copy = deserialize(saved);
      expect(JSON.stringify(copy)).toBe(JSON.stringify(original));
      expect(Object.keys(copy.player!.offers)).toHaveLength(1);
      expect(Object.keys(copy.player!.listings)).toHaveLength(1);
      expect(Object.values(copy.motions).some((m) => m.status === 'open')).toBe(true);
      expect(Object.values(copy.rounds).some((r) => r.status === 'open')).toBe(true);
      advanceDays(original, 200);
      advanceDays(copy, 200);
      expect(JSON.stringify(copy)).toBe(JSON.stringify(original));
    });
  });

  it('writes the current version, which new worlds already have', () => {
    const w = createWorld(pack, { seed: 1, scale: 0.02 });
    expect(w.version).toBe(SAVE_VERSION);
    expect(JSON.parse(serialize(w)).version).toBe(SAVE_VERSION);
  });

  it('rejects bad input with a typed error', () => {
    expect(() => deserialize('not json')).toThrowError(expect.objectContaining({ code: 'corrupt' }));
    expect(() => deserialize('{"version":999}'))
      .toThrowError(expect.objectContaining({ code: 'tooNew' }));
    expect(() => deserialize('{"version":1}'))
      .toThrowError(expect.objectContaining({ code: 'invalid' }));
    for (const json of ['', '[]', 'null', '12', '"save"']) expect(errorOf(json).code).toBe('corrupt');
    for (const json of ['{}', '{"version":"1"}', '{"version":1.5}', '{"version":0}']) {
      expect(errorOf(json).code).toBe('invalid');
    }
  });

  it('says which fields are missing or of the wrong type', () => {
    const raw = JSON.parse(serialize(mkWorld(1)));
    delete raw.companies;
    raw.news = {};
    const error = errorOf(JSON.stringify(raw));
    expect(error.code).toBe('invalid');
    expect(error.details).toEqual(expect.arrayContaining([
      expect.stringContaining('companies'), expect.stringContaining('news'),
    ]));
  });

  it('refuses a world with a broken invariant, saying which', () => {
    const w = mkWorld(1);
    w.cash[10] = 5;
    const error = errorOf(serialize(w));
    expect(error.code).toBe('invalid');
    expect(error.details).toContain('total cash is 5');
    expect(error.details!.length).toBeLessThanOrEqual(10);
  });

  it('refuses a world too malformed to be checked', () => {
    const raw = JSON.parse(serialize(mkWorld(1)));
    raw.companies = { 10: null };
    expect(errorOf(JSON.stringify(raw)).code).toBe('invalid');
  });

  it('refuses a world whose data pack is not valid', () => {
    const raw = JSON.parse(serialize(mkWorld(1)));
    raw.pack.sectors = [];
    const error = errorOf(JSON.stringify(raw));
    expect(error.code).toBe('invalid');
    expect(error.details!.join()).toContain('sectors');
    expect(checkInvariants(raw)).toEqual([]);
  });

  it.each<[string, unknown]>([
    ['a string', '0.5'], ['null', null], ['below zero', -0.1], ['above one', 1.1],
  ])('refuses a pause threshold that is %s', (_, value) => {
    const raw = JSON.parse(serialize(mkWorld(1)));
    raw.settings.pauseThreshold = value;
    const error = errorOf(JSON.stringify(raw));
    expect(error.code).toBe('invalid');
    expect(error.details!.join()).toContain('pauseThreshold');
  });

  describe('refuses nested damage that would only show while playing', () => {
    /* eslint-disable @typescript-eslint/no-explicit-any -- damaged saves have no type */
    const world = createWorld(pack, { seed: 2, scale: 0.02 });
    const company = world.companyIds[0]!;
    const round = openRound(world, company, 1_000_000_00).id;
    const motion = openMotion(world, company, 'seekSale', null).id;
    const sector = pack.sectors[1]!.id;
    it.each<[string, (raw: any) => void, string]>([
      ['an empty economy', (raw) => (raw.macro = {}), 'macro.sentiment'],
      ['no markets', (raw) => (raw.markets = {}), `markets.${sector}`],
      ['half a market', (raw) => delete raw.markets[sector].growth, `markets.${sector}`],
      ['an unknown sector', (raw) => (raw.companies[company].sectorId = 'nope'), 'sectorId'],
      ['posts that are not a list', (raw) => (raw.roles = { 5: null }), 'roles.5'],
      ['an empty role', (raw) => (raw.roles = { 5: [null] }), 'roles.5.0'],
      ['a role of nobody', (raw) => (raw.roles = { 5: [{ companyId: company }] }), 'roles.5.0'],
      ['a company without its posts', (raw) => delete raw.companies[company].execs, `companies.${company}.execs`],
      ['a company without one of its posts', (raw) => delete raw.companies[company].execs.product, `companies.${company}.execs.product`],
      ['a post held by nothing', (raw) => (raw.companies[company].execs.finance = 7), `companies.${company}.execs.finance`],
      ['an executive who is nobody', (raw) => (raw.companies[company].execs.finance = { sinceDay: 0, salaryM: 0 }), `companies.${company}.execs.finance.personId`],
      ['a CEO since no day', (raw) => delete raw.companies[company].ceoSinceDay, `companies.${company}.ceoSinceDay`],
      ['a CEO since a day that is not one', (raw) => (raw.companies[company].ceoSinceDay = 'ieri'), `companies.${company}.ceoSinceDay`],
      ['a company with no word about its board', (raw) => delete raw.companies[company].board, `companies.${company}.board`],
      ['a board that is not one', (raw) => (raw.companies[company].board = []), `companies.${company}.board`],
      ['a board without seats', (raw) => (raw.companies[company].board = { size: 3, chairId: null, chairSinceDay: null, investorRights: [] }), `companies.${company}.board.seats`],
      ['a board without rights', (raw) => (raw.companies[company].board = { size: 3, chairId: null, chairSinceDay: null, seats: [] }), `companies.${company}.board.investorRights`],
      ['a seat that is not one', (raw) => (raw.companies[company].board = { size: 3, chairId: null, chairSinceDay: null, seats: [null], investorRights: [] }), `companies.${company}.board.seats.0`],
      ['a board of no size', (raw) => (raw.companies[company].board = { chairId: null, chairSinceDay: null, seats: [], investorRights: [] }), `companies.${company}.board.size`],
      ['a board of a size that is not a number', (raw) => (raw.companies[company].board = { size: '3', chairId: null, chairSinceDay: null, seats: [], investorRights: [] }), `companies.${company}.board.size`],
      ['a Chair who is not a person', (raw) => (raw.companies[company].board = { size: 3, chairId: 'x', seats: [], investorRights: [] }), `companies.${company}.board.chairId`],
      ['a Chair since a day that is not one', (raw) => (raw.companies[company].board = { size: 3, chairId: 1, chairSinceDay: 'ieri', seats: [{ personId: 1, sinceDay: 0, kind: 'independent', holderId: null }], investorRights: [] }), `companies.${company}.board.chairSinceDay`],
      ['a board that does not say since when it has its Chair', (raw) => (raw.companies[company].board = { size: 3, chairId: null, seats: [], investorRights: [] }), `companies.${company}.board.chairSinceDay`],
      ['a board with no word about its Chair', (raw) => (raw.companies[company].board = { size: 3, seats: [], investorRights: [] }), `companies.${company}.board.chairId`],
      ['a seat of no kind', (raw) => (raw.companies[company].board = { size: 3, chairId: null, chairSinceDay: null, seats: [{ personId: 1, sinceDay: 0, holderId: null }], investorRights: [] }), `companies.${company}.board.seats.0.kind`],
      ['a seat of a kind there is not', (raw) => (raw.companies[company].board = { size: 3, chairId: null, chairSinceDay: null, seats: [{ personId: 1, sinceDay: 0, holderId: null, kind: 'throne' }], investorRights: [] }), `companies.${company}.board.seats.0.kind`],
      ['a seat that does not say whose it is', (raw) => (raw.companies[company].board = { size: 3, chairId: null, chairSinceDay: null, seats: [{ personId: 1, sinceDay: 0, kind: 'stake' }], investorRights: [] }), `companies.${company}.board.seats.0.holderId`],
      ['a seat of a holder that is not one', (raw) => (raw.companies[company].board = { size: 3, chairId: null, chairSinceDay: null, seats: [{ personId: 1, sinceDay: 0, kind: 'stake', holderId: 'x' }], investorRights: [] }), `companies.${company}.board.seats.0.holderId`],
      ['a company with no list of the shares given to its executives', (raw) => delete raw.companies[company].grants, `companies.${company}.grants`],
      ['shares given to executives on no day', (raw) => (raw.companies[company].grants = [{ shares: 5 }]), `companies.${company}.grants.0.day`],
      ['a round that does not say whether it offers a seat', (raw) => delete raw.rounds[round].seatOffered, `rounds.${round}.seatOffered`],
      ['a round that offers a seat perhaps', (raw) => (raw.rounds[round].seatOffered = 1), `rounds.${round}.seatOffered`],
      ['a round with no list of who asks for a seat', (raw) => delete raw.rounds[round].seatRequests, `rounds.${round}.seatRequests`],
      ['a round whose seat is asked for by something that is nobody', (raw) => (raw.rounds[round].seatRequests = [null]), `rounds.${round}.seatRequests.0`],
      ['a motion of no body', (raw) => delete raw.motions[motion].body, `motions.${motion}.body`],
      ['a motion of a body there is not', (raw) => (raw.motions[motion].body = 'senate'), `motions.${motion}.body`],
      ['a motion voted from no day', (raw) => delete raw.motions[motion].votingFromDay, `motions.${motion}.votingFromDay`],
      ['a motion voted from a day that is not one', (raw) => (raw.motions[motion].votingFromDay = '1 aprile'), `motions.${motion}.votingFromDay`],
      ['a motion that does not say whether it was put off', (raw) => delete raw.motions[motion].deferredOnce, `motions.${motion}.deferredOnce`],
      ['a motion put off perhaps', (raw) => (raw.motions[motion].deferredOnce = 0), `motions.${motion}.deferredOnce`],
      ['a motion with no list of who asked for it', (raw) => delete raw.motions[motion].backers, `motions.${motion}.backers`],
      ['a motion asked for by something that is nobody', (raw) => (raw.motions[motion].backers = [null]), `motions.${motion}.backers.0`],
      ['a motion with no place in the order of the day', (raw) => delete raw.motions[motion].order, `motions.${motion}.order`],
      ['a motion whose place is not a number', (raw) => (raw.motions[motion].order = 'first'), `motions.${motion}.order`],
      ['a motion with a list for votes', (raw) => (raw.motions[motion].votes = ['yes']), `motions.${motion}.votes`],
      ['a motion with no votes at all', (raw) => delete raw.motions[motion].votes, `motions.${motion}.votes`],
      ['a motion with a vote that is neither yes nor no', (raw) => (raw.motions[motion].votes = { 5: 'maybe' }), `motions.${motion}.votes.5`],
      ['a motion in a state there is not', (raw) => (raw.motions[motion].status = 'pending'), `motions.${motion}.status`],
      ['a motion of a kind there is not', (raw) => (raw.motions[motion].kind = 'coup'), `motions.${motion}.kind`],
      ['a motion of a kind borrowed from every object', (raw) => (raw.motions[motion].kind = 'toString'), `motions.${motion}.kind`],
      ['a motion without terms', (raw) => (raw.motions[motion].payload = null), `motions.${motion}.payload`],
      ['a motion with a pay that nobody asks', (raw) => Object.assign(raw.motions[motion], { kind: 'replaceCeo', payload: { successorId: 1, payM: 1e15 } }), `motions.${motion}.payload.payM`],
      ['a motion with a pay below nothing', (raw) => Object.assign(raw.motions[motion], { kind: 'replaceCeo', payload: { successorId: 1, payM: -5 } }), `motions.${motion}.payload.payM`],
      ['a motion with more than all of a company to be given', (raw) => Object.assign(raw.motions[motion], { kind: 'replaceCeo', payload: { successorId: 1, payM: 5, sharesPermille: 5000 } }), `motions.${motion}.payload.sharesPermille`],
      ['a motion whose terms are not numbers', (raw) => (raw.motions[motion].payload = { personId: 'Anna' }), `motions.${motion}.payload.personId`],
      ['a motion void for no reason there is', (raw) => (raw.motions[motion].voidWhy = 'whim'), `motions.${motion}.voidWhy`],
      ['an empty generator', (raw) => (raw.rng = {}), 'rng.a'],
      ['a broken generator', (raw) => (raw.rng.d = null), 'rng.d'],
      ['a person who is not one', (raw) => (raw.persons[5] = 7), 'persons.5'],
      ['a company under another id', (raw) => (raw.companies[company].id = 1), `companies.${company}`],
      ['a fund without an id', (raw) => (raw.funds[5] = {}), 'funds.5'],
    ])('%s', (_, damage, named) => {
      const raw = JSON.parse(serialize(world));
      damage(raw);
      const error = errorOf(JSON.stringify(raw));
      expect(error.code).toBe('invalid');
      expect(error.details!.join('\n')).toContain(named);
    });
    /* eslint-enable @typescript-eslint/no-explicit-any */
  });

  describe('refuses a damaged story of the player\'s career, written to every 1 January', () => {
    /* eslint-disable @typescript-eslint/no-explicit-any -- damaged saves have no type */
    const world = createWorld(pack, { seed: 2, scale: 0.02 });
    addPlayer(world, PLAYER);
    const FIVE = [0.5, 0.4, 0.3, 0.2, 0.1];
    it.each<[string, (player: any) => void, string]>([
      ['no career at all', (player) => delete player.careerHistory, 'player.careerHistory'],
      ['a career that is not a list', (player) => (player.careerHistory = {}), 'player.careerHistory'],
      ['a year that is not one', (player) => (player.careerHistory = [null]), 'player.careerHistory.0'],
      ['a year without its fame', (player) => (player.careerHistory = [{ day: 1, abilities: FIVE }]), 'player.careerHistory.0.fame'],
      ['a year on a day that is not one', (player) => (player.careerHistory = [{ day: 'ieri', fame: 0.3, abilities: FIVE }]), 'player.careerHistory.0.day'],
      ['a year with four abilities', (player) => (player.careerHistory = [{ day: 1, personId: 1, fame: 0.3, abilities: FIVE.slice(1) }]), 'player.careerHistory.0.abilities'],
    ])('%s', (_, damage, named) => {
      const raw = JSON.parse(serialize(world));
      damage(raw.player);
      const error = errorOf(JSON.stringify(raw));
      expect(error.code).toBe('invalid');
      expect(error.details!.join('\n')).toContain(named);
    });

    it('and opens one that is whole', () => {
      const raw = JSON.parse(serialize(world));
      raw.player.careerHistory = [{ day: world.day, personId: world.playerId, fame: 0.3, abilities: FIVE }];
      expect(deserialize(JSON.stringify(raw)).player!.careerHistory).toHaveLength(1);
    });
    /* eslint-enable @typescript-eslint/no-explicit-any */
  });

  describe('migrations', () => {
    it('are applied in order, from the version of the save to the current one', () => {
      const raw = withoutTeams(JSON.parse(serialize(mkWorld(1))));
      delete raw.settings;
      delete raw.attention;
      raw.version = -1;
      const applied: number[] = [];
      migrations[-1] = (old) => {
        applied.push(old.version as number);
        return { ...old, settings: { autoPauseOnDecision: false } };
      };
      migrations[0] = (old) => {
        applied.push(old.version as number);
        return { ...old, attention: { motionIds: [] } };
      };
      try {
        const w = deserialize(JSON.stringify(raw));
        expect(applied).toEqual([-1, 0]);
        expect(w.version).toBe(SAVE_VERSION);
        expect(w.settings.autoPauseOnDecision).toBe(false);
      } finally {
        delete migrations[-1];
        delete migrations[0];
      }
    });

    it('let a game begun before prices followed the stars go on with its own numbers', () => {
      const raw = withoutTeams(JSON.parse(serialize(createWorld(pack, { seed: 2, scale: 0.02 }))));
      raw.version = 2;
      delete raw.pack.params.model.reputation;
      delete raw.pack.params.knowledge.holderStarsMinStake;
      for (const c of Object.values<{ nameFactor?: number }>(raw.companies)) delete c.nameFactor;
      raw.pack.params.model.qualityGrowth = 0.08;
      const w = deserialize(JSON.stringify(raw));
      expect(w.pack.params.model).toMatchObject({
        qualityGrowth: 0.08,
        reputation: { perQualityStar: 0, perCeoStar: 0, band: [1, 1], crowding: 0 },
      });
      expect(w.pack.params.knowledge.holderStarsMinStake).toBe(0);
      advanceDays(w, 60);
      expect(checkInvariants(w)).toEqual([]);
    });

    it('give a game begun before the months of expenses that a forced sale raises', () => {
      const raw = withoutTeams(JSON.parse(serialize(createWorld(pack, { seed: 2, scale: 0.02 }))));
      raw.version = 3;
      delete raw.pack.params.forcedSaleBufferMonths;
      const w = deserialize(JSON.stringify(raw));
      expect(w.pack.params.forcedSaleBufferMonths).toBe(3);
      expect(w.version).toBe(SAVE_VERSION);
      advanceDays(w, 40);
      expect(checkInvariants(w)).toEqual([]);
    });

    it.each([1, 2, 3])('open a game of version %i with a player, who keeps the years spent inside companies', (version) => {
      const world = busyWorld();
      const player = world.playerId!;
      const [large, small] = world.companyIds.map((id) => world.companies[id]!)
        .filter((c) => !c.listed && c.shares[player] === undefined);
      issueShares(world, large!.id, player, large!.sharesOutstanding);
      issueShares(world, small!.id, player, 1);
      world.heldSince[`${player}:${large!.id}`] = world.startDay;
      const raw = withoutTeams(JSON.parse(serialize(world)));
      raw.version = version;
      const { params } = raw.pack;
      delete raw.player.insiderSince;
      delete raw.player.bids;
      delete raw.attention.bidIds;
      delete params.forcedSaleBufferMonths;
      delete params.knowledge.trend;
      delete params.model.bids;
      delete params.model.growthNews;
      if (version < 3) {
        delete params.model.reputation;
        delete params.knowledge.holderStarsMinStake;
        for (const c of Object.values<{ nameFactor?: number }>(raw.companies)) delete c.nameFactor;
      }
      if (version < 2) delete raw.settings.pauseThreshold;
      const w = deserialize(JSON.stringify(raw));
      expect(w.version).toBe(SAVE_VERSION);
      expect(w.player!.insiderSince[large!.id]).toBe(world.startDay);
      // Before a least stake was asked for, one share was enough.
      expect(w.player!.insiderSince[small!.id]).toBe(version < 3 ? world.day : undefined);
      advanceDays(w, 40);
      expect(checkInvariants(w)).toEqual([]);
    });

    it('report a failure of their own as an invalid save', () => {
      migrations[0] = () => {
        throw new TypeError('unexpected shape');
      };
      try {
        expect(errorOf('{"version":0}').code).toBe('invalid');
      } finally {
        delete migrations[0];
      }
    });
  });
});
