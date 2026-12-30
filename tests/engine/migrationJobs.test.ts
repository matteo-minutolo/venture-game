/**
 * Games saved before the player was offered posts, led companies and was asked to choose when something
 * happens there: they get all of it for the player, and nothing of it for the others.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { unpackColumns } from '../../src/engine/columns';
import { applyCommand } from '../../src/engine/commands';
import { loadDataPack } from '../../src/engine/datapack';
import { mayTrade } from '../../src/engine/inside';
import { checkInvariants } from '../../src/engine/invariants';
import {
  ANSWER_FOR_OLD_GAMES, JOBS_FOR_OLD_GAMES, SETBACK_RULES_FOR_OLD_GAMES, SETBACKS_FOR_OLD_GAMES,
} from '../../src/engine/migrations/jobs';
import { addPlayer } from '../../src/engine/player';
import { deserialize, problemsInSave, SAVE_VERSION, SaveError, serialize } from '../../src/engine/save';
import { advanceDays } from '../../src/engine/tick';
import type { Application, JobOffer, World } from '../../src/engine/types';
import { addWork, NO_LEGACY, HOUSE_FIELDS, FERMO, PLAYER, smallWorld } from './helpers';
import { fingerprintOf8, playOn, unknownToAll } from './playOn';

const folder = new URL('../fixtures/', import.meta.url);
const names = readdirSync(folder).filter((name) => /^v[1-8]-/.test(name)).sort();
const textOf = (name: string) => gunzipSync(readFileSync(new URL(name, folder))).toString('utf8');

/**
 * Made with `scripts/make-old-save.ts` by the published engine of version 8, f96b31a: a game of its own, whose
 * people have five abilities, and one that came to it from version 7, whose player chairs the board of a
 * company and may not trade its shares, and where everybody has one ability for ever.
 */
const V8 = 'v8-f96b31a.vgsave';
const V8_CHAIR = 'v8-presidente.vgsave';

/* eslint-disable @typescript-eslint/no-explicit-any -- old saves have no type */
function asWritten(name: string): any {
  const raw = JSON.parse(textOf(name));
  unpackColumns(raw);
  return raw;
}

it('has saves of every published version', () => {
  expect(new Set(names.map((name) => name[1]))).toEqual(new Set(['1', '2', '4', '5', '6', '7', '8']));
  expect([V8, V8_CHAIR].map((name) => JSON.parse(textOf(name)).version)).toEqual([8, 8]);
});

describe.each(names)('%s', (name) => {
  it('opens with nothing pending, and with numbers that change nothing for the others', () => {
    const w = deserialize(textOf(name));
    expect(w.version).toBe(SAVE_VERSION);
    expect(checkInvariants(w)).toEqual([]);
    expect(w.setbacks).toEqual({});
    expect(w.player).toMatchObject({ jobOffers: {}, applications: {}, delegated: {} });
    expect(w.player ?? {}).not.toHaveProperty('seenSetbacks');
    for (const c of Object.values(w.companies)) {
      expect(c).not.toHaveProperty('effects');
      expect(c.challenge ?? {}).not.toHaveProperty('effort');
    }
    const { jobs, setbacks, model } = w.pack.params;
    // Written out, not read from the step: nobody but the player is paid to sit on a board, chosen for or defended.
    expect(jobs.fee).toEqual({ chair: 0, independent: 0 });
    expect(setbacks).toMatchObject({ perYear: 3, worldPerYear: 0 });
    expect(model.long.overtaken.answer.gameEffort).toBe(0);
  });

  it('is the same once saved again, and written shorter', () => {
    const w = deserialize(textOf(name));
    const once = serialize(w);
    expect(JSON.stringify(deserialize(once))).toBe(JSON.stringify(w));
    expect(serialize(deserialize(once))).toBe(once);
    expect(once.length).toBeLessThan(JSON.stringify(w).length);
  });
});

it.each([V8, V8_CHAIR])('%s: everything there was is still there', (name) => {
  const before = asWritten(name);
  const w = deserialize(textOf(name));
  const { pack, version, player, ...others } = before;
  expect(version).toBe(8);
  expect(unknownToAll(w)).toMatchObject(others);
  expect(w.player).toMatchObject(player);
  expect(w.pack).toMatchObject(pack);
  expect(Object.keys(w)).toEqual([...Object.keys(before), 'nextWorkId', 'setbacks', 'bonds', 'dynasty', 'holdingIds', 'nextHoldingId', ...Object.keys(NO_LEGACY), ...HOUSE_FIELDS, 'holdingCash']);
});

it('keeps the player in the chair they had, unable to trade until its board has decided', () => {
  const w = deserialize(textOf(V8_CHAIR));
  const chaired = Object.values(w.companies).filter((c) => c.board?.chairId === w.playerId);
  expect(chaired).toHaveLength(1);
  expect(mayTrade(w, w.playerId!, chaired[0]!).ok).toBe(false);
  expect(w.pack.params.abilities.grows).toBe(false);
  expect(Object.values(w.persons).every((p) => p.flat !== undefined && p.abilities === undefined)).toBe(true);
});

/**
 * What the published engine makes of its own saves after 800 days with a player who trades, votes, proposes,
 * orders the items of a board, leaves the chair, stands for it again and leaves the seat (see playOn.ts):
 * taken with f96b31a, the same with no reload and with one every 97 days.
 */
const V8_800_DAYS_ON: [string, string][] = [
  [V8, 'aac494ea695860bfe51658ccfbcb3f73ae820ccbfe1f8e4923180dc2b55848a8'],
  [V8_CHAIR, 'f2266c72ece2659a18359859c776fddd09c507e53fcdb30bff52d2029c94a35c'],
];

/** What only the player gets: posts offered, and things to choose. It takes ids and adds news, and would hide any other difference. */
function withNothingNew(w: World): void {
  Object.assign(w.pack.params.jobs, { offersPerYear: 0, perFameStar: 0 });
  w.pack.params.setbacks.perYear = 0;
}

describe.each(V8_800_DAYS_ON)('%s goes on for 800 days as with its own engine', (name, expected) => {
  it.each([null, 97])('opened again every so many days: %s', (reloadEvery) => {
    const { w, answers } = playOn({ deserialize, serialize, advanceDays, applyCommand }, textOf(name), 800, reloadEvery, withNothingNew);
    expect(checkInvariants(w)).toEqual([]);
    expect(fingerprintOf8(w)).toBe(expected);
    expect(answers['tradeListed ok']).toBeGreaterThan(50);
    if (name === V8_CHAIR) expect(answers).toMatchObject({ 'leaveSeat ok': 3, 'standForChair ok': 1, 'castVote ok': 8 });
  }, 120_000);
});

/** What the companies are and do, and whatever draws them. */
const economyOf = ({ companies, rounds, motions, rng, nextId, cash, day }: World) => JSON.stringify({ companies, rounds, motions, rng, nextId, cash, day });

/**
 * Offers and cards are on here. What comes to a player who does nothing takes neither a number nor an id of the
 * world (see workIds.ts); but a post is kept for them while they decide, and from then on the world is another.
 */
it.each(names)('%s: until a post is kept for a player who does nothing, the companies go on the same', (name) => {
  const [w, quiet] = [deserialize(textOf(name)), deserialize(textOf(name))];
  withNothingNew(quiet);
  let days = 0;
  for (; days < 800; days++) {
    for (const world of [w, quiet]) advanceDays(world, 1);
    if (Object.keys(w.player!.jobOffers).length > 0) break;
    if (economyOf(w) !== economyOf(quiet)) throw new Error(`the companies differ after ${days + 1} days, and no post is kept`);
  }
  expect(Object.keys(quiet.player!.jobOffers)).toEqual([]);
  expect(days).toBeGreaterThan(0);
}, 120_000);

it.each(names)('%s: with what comes to a player who does nothing, it is one life, opened again or not', (name) => {
  const lives = [null, null, 97].map((reloadEvery) => {
    let w = deserialize(textOf(name));
    for (let day = 1; day <= 800; day++) {
      advanceDays(w, 1);
      if (reloadEvery !== null && day % reloadEvery === 0) w = deserialize(serialize(w));
      if (day % 50 === 0) expect(checkInvariants(w)).toEqual([]);
    }
    return serialize(w);
  });
  expect(lives[1]).toBe(lives[0]);
  expect(lives[2]).toBe(lives[0]);
}, 120_000);

it('gives old games the numbers of the pack as they were, but for what is of the others', () => {
  const { params, setbacks } = loadDataPack(rawFittizioIt);
  // While the balance of B2 is not published, the two go together.
  expect(JOBS_FOR_OLD_GAMES).toEqual({ ...params.jobs, fee: { chair: 0, independent: 0 } });
  expect(SETBACK_RULES_FOR_OLD_GAMES).toEqual({ ...params.setbacks, worldPerYear: 0 });
  expect(ANSWER_FOR_OLD_GAMES).toEqual({ ...params.model.long.overtaken.answer, gameEffort: 0 });
  // Red as soon as the catalogue is there and its copy is not: see the step.
  // Those for who has a certain trait came with the characters (see migrationCharacter.test.ts).
  expect(SETBACKS_FOR_OLD_GAMES).toEqual(setbacks.map((def) => ({ ...def, options: def.options.filter(({ trait }) => trait === undefined) })));
});

describe('what a save may hold of the working life of the player', () => {
  const good = smallWorld(716, 0.02);
  addPlayer(good, PLAYER);
  const led = addWork(good).id;
  advanceDays(good, 1);
  Object.values(good.rounds)[0]!.askedBelow = good.playerId!;
  good.careers[good.playerId!] = [
    { companyId: led, companyName: 'Alfa', kind: 'ceo', area: null, from: 0, to: good.day, major: true, card: { id: 1, until: good.day + 9 } },
  ];
  const only = <T>(record: Record<number, T>) => Object.values(record)[0]!;
  const offerOf = (w: World) => only(w.player!.jobOffers) as JobOffer & Record<string, any>;
  const askedOf = (w: World) => only(w.player!.applications) as Application & Record<string, any>;
  const refusedOf = (w: World) => Object.values(w.player!.applications)[1]! as Application & Record<string, any>;
  const cardOf = (w: World) => only(w.setbacks) as any;
  const companyOf = (w: World) => w.companies[led]! as any;

  it('comes back the same, key by key', () => {
    expect(problemsInSave(good)).toEqual([]);
    expect(JSON.stringify(deserialize(serialize(good)))).toBe(JSON.stringify(good));
  });

  it.each<[string, (w: World) => void, string]>([
    ['an offer under another id', (w) => (offerOf(w).id += 1), 'jobOffers'],
    ['an offer of no post', (w) => (offerOf(w).kind = 're' as any), 'kind: not a post'],
    ['an executive of no area', (w) => (offerOf(w).kind = 'cLevel'), 'area'],
    ['a CEO of one area', (w) => (offerOf(w).area = 'finance'), 'area'],
    ['an offer of no company', (w) => delete (offerOf(w) as any).companyId, 'companyId'],
    ['an offer without its pay', (w) => (offerOf(w).payM = NaN), 'payM'],
    ['an offer of more than there is', (w) => (offerOf(w).sharesPart = 1.1), 'sharesPart'],
    ['an offer of the whole company', (w) => (offerOf(w).sharesPart = 1), 'sharesPart'],
    ['an offer that never expires', (w) => (offerOf(w).expiresDay = null as any), 'expiresDay'],
    ['an offer that lasts for ever', (w) => (offerOf(w).expiresDay = 1e15), 'expiresDay'],
    ['an offer made before there were days', (w) => (offerOf(w).openedDay = -1e15), 'openedDay'],
    ['an offer of more than anybody is paid', (w) => (offerOf(w).payM = 1e15), 'payM'],
    ['an offer of less than nothing', (w) => (offerOf(w).payM = -1), 'payM'],
    ['an application made before there were days', (w) => (askedOf(w).sinceDay = -1e15), 'sinceDay'],
    ['an application answered at the end of time', (w) => (askedOf(w).answersDay = 1e15), 'answersDay'],
    ['a refusal before there were days', (w) => (refusedOf(w).refused!.day = -1e15), 'refused.day'],
    ['a refusal half way through a day', (w) => (refusedOf(w).refused!.day -= 0.5), 'refused.day'],
    ['an offer for no reason', (w) => (offerOf(w).why = 'boh' as any), 'why'],
    ['an application with no answer', (w) => delete (askedOf(w) as any).answersDay, 'answersDay'],
    ['an application on no day', (w) => (askedOf(w).sinceDay = 'ieri' as any), 'sinceDay'],
    ['a refusal on no day', (w) => (refusedOf(w).refused!.day = NaN), 'refused.day'],
    ['a refusal for no reason', (w) => (refusedOf(w).refused!.why = 'boh' as any), 'refused.why'],
    ['a refusal that is not one', (w) => (refusedOf(w).refused = 3 as any), 'refused'],
    ['offers that are a list', (w) => (w.player!.jobOffers = [] as any), 'jobOffers: not a record'],
    ['no applications', (w) => delete (w.player as any).applications, 'applications: not a record'],
    ['no delegations', (w) => delete (w.player as any).delegated, 'delegated: not a record'],
    ['a delegation of half', (w) => delete (w.player!.delegated[led] as any).funding, 'funding'],
    ['a delegation that is a number', (w) => (w.player!.delegated[led]!.hiring = 1 as any), 'hiring'],
    ['a setback under another id', (w) => (cardOf(w).id += 1), 'setbacks'],
    ['a setback nobody has written', (w) => (cardOf(w).def = 'altro'), 'no such setback'],
    ['a setback without a deadline', (w) => delete cardOf(w).deadlineDay, 'deadlineDay'],
    ['effects that are not a list', (w) => (companyOf(w).effects = {} as never), 'effects'],
    ['an effect without an end', (w) => delete companyOf(w).effects[0].until, 'until'],
    ['an effect that is not a number', (w) => (companyOf(w).effects[0].growthM = 'tanto'), 'growthM'],
    ['costs that are nothing', (w) => (companyOf(w).effects[1].costs = 0), 'costs'],
    ['an effort there is not', (w) => (companyOf(w).challenge.effort = 3), 'effort'],
    ['no effort, written', (w) => (companyOf(w).challenge.effort = 0), 'effort'],
    ['an id already taken', (w) => (w.nextWorkId = offerOf(w).id), 'next work id'],
    ['a price asked by nobody', (w) => ((Object.values(w.rounds)[0] as any).askedBelow = 'lei'), 'askedBelow'],
    ['a card with no last day', (w) => ((w.careers[w.playerId!]![0]!.card as any).until = null), 'card.until'],
    ['a card that is not one', (w) => (w.careers[w.playerId!]![0]!.card = 3 as any), 'card'],
  ])('refuses %s', (_, damage, named) => {
    const w = structuredClone(good);
    damage(w);
    expect(problemsInSave(w).join('\n')).toContain(named);
    expect(() => deserialize(serialize(w))).toThrow(SaveError);
  });

  it.each([['setbacks', null], ['setbacks', []], ['setbacks', undefined]] as const)('refuses a world whose %s are %j', (field, value) => {
    expect(() => deserialize(JSON.stringify({ ...good, [field]: value }))).toThrow(SaveError);
  });
});

describe('the pack', () => {
  const problemsOf = (change: (def: any) => void) => {
    const raw = structuredClone({ ...rawFittizioIt, setbacks: [FERMO] }) as any;
    change(raw.setbacks[0]);
    try {
      loadDataPack(raw);
      return '';
    } catch (error) {
      return String(error);
    }
  };

  it('takes setbacks within the bounds, and no others', () => {
    expect(problemsOf(() => {})).toBe('');
    for (const effect of [
      { k: 'growth', monthly: 0.031, months: 3 }, { k: 'growth', monthly: 0.01, months: 13 }, { k: 'costs', factor: 1.11, months: 3 },
      { k: 'costs', factor: 0.94, months: 3 }, { k: 'cash', monthsOfCosts: -3.1 }, { k: 'cash', monthsOfCosts: 1.1 }, { k: 'quality', delta: 0.06 },
      { k: 'fame', delta: -0.031 }, { k: 'soldi' }, { k: 'seekSale', months: 1 },
    ]) expect(problemsOf((def) => def.options[0].always.push(effect)), JSON.stringify(effect)).toContain('setbacks.0.options.0.always.1');
    expect(problemsOf((def) => def.options.pop())).toContain('options');
    expect(problemsOf((def) => def.options.push(def.options[0], def.options[0]))).toContain('options');
    expect(problemsOf((def) => (def.prudent = 2))).toContain('prudent');
    expect(problemsOf((def) => def.needs.push('fortuna'))).toContain('needs');
    expect(() => loadDataPack({ ...rawFittizioIt, setbacks: [FERMO, FERMO] })).toThrow('same id');
  });
});
/* eslint-enable @typescript-eslint/no-explicit-any */
