/**
 * A world as text and back. A saved world is its JSON and nothing else, with the parts
 * that repeat themselves written shorter (see columns.ts); what is read is brought up to the current shape and checked before anyone plays it.
 *
 * When the shape of `World` changes after saves are in players' hands:
 * 1. raise `SAVE_VERSION` (types.ts) by one;
 * 2. add `migrations[previous]`, which takes the parsed JSON of a `previous`
 *    save and returns it in the new shape (the version number is set for it);
 * 3. if a field was added or removed, `SHAPE` below no longer compiles: update it.
 * A change of the data pack's schema needs a migration of `raw.pack` as well.
 * Migrations are never edited nor removed once released.
 */
import { packColumns, unpackColumns } from './columns';
import { loadDataPack, DataPackError } from './datapack';
import { checkInvariants } from './invariants';
import { asksOfThemself, mendOwn } from './founded';
import { mendWedding } from './household';
import { holdingsById } from './holdings';
import { isLogoShape } from './logoShape';
import { isLook } from './looks';
import { isToCome, loosen, withRoom } from './loosen';
import { toFiveAbilities } from './migrations/abilities';
import { toCharacters } from './migrations/character';
import { toFamilies } from './migrations/family';
import { toEstates, toOneRate } from './migrations/estate';
import { toHouses } from './migrations/houses';
import { toHoldings } from './migrations/holding';
import { toPublicLife } from './migrations/publicLife';
import { toRelations } from './migrations/relations';
import { toFounding } from './migrations/founding';
import { toJobs } from './migrations/jobs';
import { toLongShape } from './migrations/long';
import { toTalk } from './migrations/talk';
import { toTeamShape } from './migrations/team';
import { damageIn, isRecord } from './saveDamage';
import { SAVE_VERSION } from './types';
import type { World } from './types';
import { upgradeLoaded } from './upgrade';

export { SAVE_VERSION };

/** From version n to n + 1. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- old shapes have no type
export const migrations: Record<number, (raw: any) => any> = {
  /** 2: the player chooses the stake from which the game stops for a decision. */
  1: (raw) => ({ ...raw, settings: { pauseThreshold: 0.01, ...raw.settings } }),
  /**
   * 3: prices follow the public stars; a game begun before keeps the numbers it began
   * with, where every name is neutral and stays so. Stars no longer change every year in
   * any game, so on loading they change once.
   */
  2: (raw) => {
    const { params } = raw.pack;
    const reputation = {
      perQualityStar: 0, perCeoStar: 0, band: [1, 1], fadesFromRevenueY: 100_000_000, monthlyStep: 0.025, crowding: 0,
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- as above
    const named = Object.entries<any>(raw.companies).map(([id, c]) => [id, { nameFactor: 1, ...c }]);
    return {
      ...raw,
      companies: Object.fromEntries(named),
      pack: {
        ...raw.pack,
        params: {
          ...params,
          knowledge: { holderStarsMinStake: 0, ...params.knowledge },
          model: { reputation, ...params.model },
        },
      },
    };
  },
  /**
   * 4: a forced sale raises some months of expenses too, investors bid for the
   * player's private shares, and everybody is told how revenue is going and who
   * doubles it, in games begun before as well. The player sees a company better after
   * years with enough of it: whoever has enough now is taken to have had it all along.
   * Only versions 1 and 2 were ever published: this migration and the one before could
   * change until then, and saves made by versions 3 and 4 in between need not load.
   */
  3: (raw) => {
    const { params } = raw.pack;
    const bids = { perYear: 0.6, perStar: 0.4, price: [0.8, 0.95], days: 14 };
    const trend = { boom: 1, growing: 0.15, shrinking: -0.1, outsiderError: 0.5 };
    const least: number = params.knowledge.holderStarsMinStake;
    const insiderSince: Record<string, number> = {};
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- as above
    for (const c of Object.values<any>(raw.companies)) {
      const held = (c.shares[raw.playerId] ?? 0) / c.sharesOutstanding;
      if (held > 0 && held >= least) insiderSince[c.id] = raw.heldSince[`${raw.playerId}:${c.id}`] ?? raw.day;
    }
    // Games begun before the cycles of the sectors and the opinions of the stock market never have them.
    const phase = (heat: number) => ({ heat, months: 12, next: { normal: 1 } });
    const still = [0, 0];
    const cycle = {
      on: false,
      phases: { boom: phase(1), expansion: phase(0), normal: phase(0), slowdown: phase(0), crisis: phase(-1) },
      leastMonths: 0, macroTilt: 0, heatReversion: 0, moodReversion: 0,
      growth: { idea: still, seed: still, early: still, growth: still, mature: still, decline: still },
      boomPerGrowth: 0, crisisPerCyclicality: 0, edgeInBoom: 0, marketSwing: 0, multiple: 0, listedMultiple: 0,
      appraisal: 0, inflow: 0, founding: 0, crisisOffers: 0, crisisPremium: 0, listings: 0,
    };
    const stockMarket = { halfLifeDays: 60, dealingCost: 0, view: { perStar: 0, reversion: 0, sd: 0 } };
    const market = { phase: 'normal', phaseSince: raw.day, heat: 0, mood: 0, index: [] };
    const markets = Object.fromEntries(
      Object.entries<object>(raw.markets).map(([id, m]) => [id, { ...market, ...m }]),
    );
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- as above
    const viewed = Object.entries<any>(raw.companies).map(([id, c]) => {
      // Of listed companies their hidden worth was kept, not their price: the chart starts again.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- as above
      const history = c.listed ? c.history.map((p: any) => ({ ...p, valuation: 0 })) : c.history;
      const maturity = c.stage === 'mature' || c.stage === 'decline' ? 1 : 0;
      return [id, { marketView: 1, maturity, ...c, history }];
    });
    const growthNews = { minRevenueY: 60_000_000, sizeSpread: 1.5 };
    return {
      ...raw,
      companies: Object.fromEntries(viewed),
      markets,
      player: raw.player === null ? null : { bids: {}, insiderSince, ...raw.player },
      attention: { bidIds: [], ...raw.attention },
      pack: {
        ...raw.pack,
        params: {
          forcedSaleBufferMonths: 3,
          ...params,
          knowledge: { trend, ...params.knowledge },
          model: { bids, growthNews, cycle, stockMarket, matureFloor: 0, maturingMonths: 30, floorsMeet: false, ...params.model },
        },
      },
    };
  },
  /**
   * 5: every company has a story, of what everybody could see happen to it, and the
   * player's books know when their money was spent. Of games begun before, the story
   * holds what can still be told: what the log remembers, when the public first held
   * the shares of a listed company, the companies bought by one that lives on, and
   * since when the CEO has led. Nothing is made up: rounds of long ago stay untold,
   * and the shares the player holds already have no day of purchase.
   */
  4: (raw) => {
    const most = 24;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- as above
    const stories: Record<string, any[]> = {};
    const tell = (companyId: unknown, day: number, kind: string, ref: number | null = null, label: string | null = null) => {
      if (typeof companyId !== 'number' || raw.companies[companyId] === undefined) return;
      const story = (stories[companyId] ??= []);
      if (!story.some((e) => e.day === day && e.kind === kind && e.ref === ref)) story.push({ day, kind, ref, label });
    };
    const told: Record<string, string> = { roundClosed: 'round', roundFailed: 'roundFailed', ipo: 'ipo', doubled: 'doubled' };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- as above
    for (const n of raw.news as any[]) {
      if (told[n.kind] !== undefined) tell(n.companyId, n.day, told[n.kind]!, null, n.data.label ?? null);
      else if (n.kind === 'ceoChanged') tell(n.companyId, n.day, 'ceo', n.personId);
      // Of a company that lives on: a fund took it over.
      else if (n.kind === 'acquired' && typeof n.data.acquirerId === 'number') tell(n.companyId, n.day, 'takenOver', n.data.acquirerId);
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- as above
    for (const t of Object.values<any>(raw.tombstones)) {
      if (t.fate === 'acquired' && t.acquirerId !== undefined) tell(t.acquirerId, t.endedDay, 'bought', t.id);
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- as above
    for (const c of Object.values<any>(raw.companies)) {
      const since = raw.heldSince[`1:${c.id}`];
      if (c.listed && since !== undefined && !(stories[c.id] ?? []).some((e) => e.kind === 'ipo')) tell(c.id, since, 'ipo');
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- as above
    for (const role of raw.roles as any[]) {
      const company = raw.companies[role.companyId];
      if (role.kind !== 'ceo' || company === undefined || role.sinceDay <= company.foundedDay) continue;
      if (company.ceoId === role.personId) tell(role.companyId, role.sinceDay, 'ceo', role.personId);
    }
    // Beyond the most a story holds, the oldest of the least that happened goes first: never a listing.
    const weight: Record<string, number> = { roundFailed: 0, doubled: 1, ceo: 2, round: 3, bought: 4, takenOver: 5, ipo: 5 };
    for (const story of Object.values(stories)) {
      story.sort((a, b) => a.day - b.day);
      while (story.length > most) {
        const least = Math.min(...story.map((e) => weight[e.kind]!));
        story.splice(story.findIndex((e) => weight[e.kind] === least), 1);
      }
    }
    return {
      ...raw,
      stories,
      player: raw.player === null ? null : { costDay: {}, ...raw.player },
    };
  },
  /**
   * 6: companies have a course, executives and a board, and people their posts, their
   * attention and a fame. A game begun before gets all of it with numbers that leave
   * its accounts as they were (see `migrations/team.ts`); who sits where is then
   * decided by the engine, once, on loading (see `upgrade.ts`).
   */
  5: toTeamShape,
  /**
   * 7: whoever has more than half of a company has the majority of its board. Nothing
   * changes shape for it: the boards of a game begun before follow the rule from the day
   * it is opened, once, as the engine decides (see `upgrade.ts`). And the work on a product
   * is kept apart from the idea, for it to fade: not in a game begun before, which keeps
   * its numbers and whose products are taken as they are.
   *
   * What fame brings in sales is a table by stars, where it was so much a month for each
   * point of fame up to a level: such a game gets the table that says the same as its own
   * numbers. Its gains of fame do not shrink towards the top.
   *
   * And a world is fit to last for centuries: see `migrations/long.ts`.
   */
  6: (raw) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- as above
    const companies = Object.entries<any>(raw.companies).map(([id, c]) => [id, { polish: 0, ...c }]);
    const { team, fame } = raw.pack.params;
    const { fameGrowth, fameGrowthUpTo, ...others } = team.effects;
    const effects = { productFadeM: 0, ...others };
    // Absent in a game from before version 6, which the step above has just given a table of nothing.
    if (fameGrowth !== undefined) {
      effects.fameSalesY = [0, 0.25, 0.5, 0.75, 1].map((level) => (1 + fameGrowth * Math.min(level, fameGrowthUpTo)) ** 12 - 1);
    }
    return toLongShape({
      ...raw,
      companies: Object.fromEntries(companies),
      pack: { ...raw.pack, params: { ...raw.pack.params, team: { ...team, effects }, fame: { gainsShrinkAbove: 0.6, gainAtTop: 1, ...fame } } },
    });
  },
  /**
   * 8: people have five abilities, and a potential for each, that come from who they are and grow
   * with what they do. Everybody in a game begun before keeps for ever the one they had, which
   * counts for every post: its companies go on as they would have (see `migrations/abilities.ts`).
   */
  7: toFiveAbilities,
  /**
   * 9: the player is offered posts, leads companies and is asked to choose when something happens there.
   * In a game begun before nothing of it is for the others (see `migrations/jobs.ts`). Abilities and
   * families are written shorter too, which `columns.ts` reads either way.
   */
  8: toJobs,
  /**
   * 10: the player can found companies, in a game begun before as well and by the same rules; as long as
   * they do not, it goes on as it would have (see `migrations/founding.ts`).
   */
  9: toFounding,
  /**
   * 11: people have traits, the player a face, a family and studies of their own, and what somebody thinks of somebody else has a
   * place. In a game begun before, traits count for the player alone (see `migrations/character.ts`).
   */
  10: toCharacters,
  /**
   * 12: what somebody thinks of the player counts, and their life brings something to choose now and then. In a game begun before characters neither
   * does until the player has chosen one (see `lifeEvents.ts`); in one of version 11, from the day it is opened.
   */
  11: toRelations,
  /**
   * 13: the player may marry, have children and fall ill, and is the first of a dynasty. In a game begun before, only their family and who marries into it follow the new
   * rules, and as long as they do nothing it goes on as it would have (see `migrations/family.ts`).
   */
  12: toFamilies,
  /**
   * 14: companies may own others and do nothing else, on several levels. In a game begun before, only the player founds any, and as long as they do not it goes on as it would
   * have (see `migrations/holding.ts`).
   */
  13: toHoldings,
  /**
   * 15: who is played may die, and the game goes on as somebody of their family, who has what the rules and the will say. In a game begun before, only what the player and their relatives leave follows
   * the new rules, and who plays somebody already old has some years for sure (see `migrations/estate.ts`).
   */
  14: toEstates,
  /** 16: there are great families. In a game begun before, that of who is played alone (see `migrations/houses.ts`). */
  15: toHouses,
  /** 17: people are known by everybody, more or less, and it brings and costs something. In a game begun before, of who is played alone (see `migrations/publicLife.ts`). */
  16: toPublicLife,
  /** 18: people are talked about, and who is known is invited. In a game begun before version 17, who is played alone (see `migrations/talk.ts`). */
  17: toTalk,
};

/**
 * `corrupt`: not a save at all; `tooNew`: from a later game; `invalid`: a save that cannot be
 * played; `damaged`: the marked copy of a game that went wrong (see `serializeDamaged`).
 */
export type SaveErrorCode = 'corrupt' | 'tooNew' | 'invalid' | 'damaged';

export class SaveError extends Error {
  constructor(
    readonly code: SaveErrorCode,
    /** What is wrong, for a report; not for the player. */
    readonly details?: string[],
  ) {
    super(details === undefined ? code : `${code}: ${details.join('; ')}`);
    this.name = 'SaveError';
  }
}

const MAX_DETAILS = 10;

export function serialize(w: World): string {
  return JSON.stringify({ ...packColumns(w), version: SAVE_VERSION });
}

/** What a copy of a damaged game says of itself, before the world. */
export interface DamageReport {
  problems: string[];
  day: number;
  /** The error the simulation stopped on, half way through a day; null if it did not. */
  broken: string | null;
  /** Which build of the game made it. */
  app: string;
  /** It holds names from a file of the player's: to be kept private. */
  realNames: boolean;
}

/** How the text of such a copy begins, for it to be known without reading it all. */
export const DAMAGED_MARK = '{"damaged":';

/** About how many characters are put together at a time. */
const PIECE = 1_000_000;

/**
 * The JSON of a world that is not fit for a save, marked so that `deserialize` refuses it: it is
 * only for whoever looks into what went wrong. Nothing goes unsaid: what JSON does not know, as NaN,
 * is written as text, and in place of an entry that cannot be written there is the reason. It is made
 * in pieces, since the text of a whole world may be longer than the browser can hold.
 */
export function serializeDamaged(w: World, report: DamageReport): Blob {
  const pieces: Blob[] = [];
  let piece = '';
  const write = (text: string) => {
    piece += text;
    if (piece.length < PIECE) return;
    pieces.push(new Blob([piece]));
    piece = '';
  };
  const json = (value: unknown): string => {
    try {
      return JSON.stringify(value, (key, x: unknown) =>
        (x === undefined && !isToCome(key)) || (typeof x === 'number' && !Number.isFinite(x)) ? String(x) : x);
    } catch (error) {
      return JSON.stringify(`not written: ${String(error)}`);
    }
  };

  write(`${DAMAGED_MARK}${json(report)}`);
  for (const [field, value] of Object.entries({ ...w, version: SAVE_VERSION })) {
    write(`,${JSON.stringify(field)}:`);
    if (Array.isArray(value)) {
      write('[');
      value.forEach((item, i) => write(`${i > 0 ? ',' : ''}${json(item)}`));
      write(']');
    } else if (isRecord(value)) {
      let separator = '';
      write('{');
      for (const [key, item] of Object.entries(value)) {
        write(`${separator}${JSON.stringify(key)}:${json(item)}`);
        separator = ',';
      }
      write('}');
    } else {
      write(json(value));
    }
  }
  write('}');
  return new Blob([...pieces, piece]);
}

type Kind = 'integer' | 'positive' | 'record' | 'array' | 'integerOrNull' | 'recordOrNull';

/** All but what a world may do without: `identities` has a check of its own, and `holdingCash` is in no save. */
const SHAPE: Record<Exclude<keyof World, 'identities' | 'holdingCash'>, Kind> = {
  version: 'integer',
  seed: 'integer',
  scale: 'positive',
  pack: 'record',
  day: 'integer',
  startDay: 'integer',
  rng: 'record',
  nextId: 'integer',
  cash: 'record',
  persons: 'record',
  families: 'record',
  past: 'record',
  careers: 'record',
  roles: 'record',
  talent: 'array',
  companies: 'record',
  companyIds: 'array',
  tombstones: 'record',
  holdings: 'record',
  playerId: 'integerOrNull',
  player: 'recordOrNull',
  motions: 'record',
  motionIds: 'array',
  funds: 'record',
  investorProfiles: 'record',
  rounds: 'record',
  roundIds: 'array',
  news: 'array',
  stories: 'record',
  playerNewsCount: 'integer',
  heldSince: 'record',
  tradedToday: 'record',
  macro: 'record',
  markets: 'record',
  settings: 'record',
  attention: 'record',
  nextWorkId: 'integer',
  setbacks: 'record',
  bonds: 'record',
  dynasty: 'recordOrNull',
  holdingIds: 'array',
  nextHoldingId: 'integer',
  wills: 'record',
  gifts: 'array',
  taxDue: 'array',
  pacts: 'record',
  passing: 'recordOrNull',
  houses: 'record',
  houseTies: 'array',
  houseNews: 'array',
  nextHouseKinId: 'integer',
};

const IS: Record<Kind, (x: unknown) => boolean> = {
  integer: Number.isSafeInteger,
  positive: (x) => Number.isFinite(x) && (x as number) > 0,
  record: isRecord,
  array: Array.isArray,
  integerOrNull: (x) => x === null || Number.isSafeInteger(x),
  recordOrNull: (x) => x === null || isRecord(x),
};

function invalid(details: string[]): SaveError {
  return new SaveError('invalid', details.slice(0, MAX_DETAILS));
}

function parse(json: string): Record<string, unknown> {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new SaveError('corrupt');
  }
  if (!isRecord(raw)) throw new SaveError('corrupt');
  return raw;
}

/** The version of the save. To be asked before anything of how it is written: a later game may write it in ways this one cannot read. */
function versionOf({ version }: Record<string, unknown>): number {
  if (typeof version !== 'number' || !Number.isInteger(version)) {
    throw invalid([`version is ${JSON.stringify(version)}`]);
  }
  if (version > SAVE_VERSION) throw new SaveError('tooNew');
  return version;
}

function migrate(save: Record<string, unknown>, version: number): Record<string, unknown> {
  let raw = save;
  for (let v = version; v < SAVE_VERSION; v++) {
    const step = migrations[v];
    if (step === undefined) throw invalid([`no migration from version ${v}`]);
    try {
      raw = step(raw);
      raw.version = v + 1;
    } catch (error) {
      throw invalid([`migration from version ${v}: ${String(error)}`]);
    }
  }
  return raw;
}

/**
 * Problems of the parsed world, the cheapest checks first; each step relies on those
 * before. A world brought up from `fromVersion` is completed by today's engine before
 * the last of them, which expects what that builds.
 */
function problemsOf(raw: Record<string, unknown>, fromVersion: number): string[] {
  const shape = Object.entries(SHAPE)
    .filter(([field, kind]) => !IS[kind](raw[field]))
    .map(([field, kind]) => `${field}: missing or not ${kind}`);
  if (shape.length > 0) return shape;
  try {
    // Checked only: the parsed pack is kept, so that the world stays byte for byte the same.
    loadDataPack(raw.pack);
    const w = raw as unknown as World;
    const damage = damageIn(w);
    if (damage.length > 0) return damage;
    if (fromVersion < SAVE_VERSION) upgradeLoaded(w, fromVersion);
    return checkInvariants(w);
  } catch (error) {
    // The checks expect a world of the right shape, and may trip over anything else.
    return error instanceof DataPackError ? error.problems : [String(error)];
  }
}

/**
 * What would keep the save of a world from opening: to be asked before it takes the place of one
 * that opens. They are the checks that `deserialize` makes, on the world itself, which costs much
 * less than reading its text back. A test spoils every number there is to see that they agree.
 */
export function problemsInSave(w: World): string[] {
  return problemsOf(w as unknown as Record<string, unknown>, SAVE_VERSION);
}

/** The world of a save; throws `SaveError`. */
export function deserialize(json: string): World {
  const save = parse(json);
  // Before anything else: a migration could make it pass for a good one.
  if (Object.hasOwn(save, 'damaged')) throw new SaveError('damaged');
  const fromVersion = versionOf(save);
  try {
    unpackColumns(save);
  } catch (error) {
    throw invalid([String(error)]);
  }
  // Those that there are have been taken out of the rest already (columns.ts): last of all, as in a new world, whatever the migrations have put after them.
  const { holdingCash, ...rest } = toOneRate(migrate(save, fromVersion));
  const raw: Record<string, unknown> = { ...rest, holdingCash: isRecord(holdingCash) ? holdingCash : {} };
  if (isRecord(raw.player)) mendOwn(raw.player.founded);
  const problems = problemsOf(raw, fromVersion);
  if (problems.length > 0) throw invalid(problems);
  const w = raw as unknown as World;
  for (const id in w.companies) withRoom(loosen(w.companies[id]!));
  dropBrokenLogos(w);
  dropBrokenLooks(w);
  mendWedding(w);
  asksOfThemself(w);
  return w;
}

/** A logo that is not even of the shape of one is left out, and the automatic one shows: no reason to refuse a game. */
function dropBrokenLogos(w: World): void {
  for (const company of Object.values(w.player?.founded ?? {})) {
    if (company.logo !== undefined && !isLogoShape(company.logo)) delete company.logo;
  }
  for (const { holding } of holdingsById(w)) if (holding.logo !== undefined && !isLogoShape(holding.logo)) delete holding.logo;
}

/** The same of a face that cannot be drawn: the one they were born with shows. */
function dropBrokenLooks(w: World): void {
  for (const people of [w.persons, w.past]) {
    for (const key in people) {
      const person = people[key]!;
      if (person.look !== undefined && !isLook(person.look)) delete person.look;
    }
  }
}
