/**
 * A world as text and back. A saved world is its JSON and nothing else, with the parts
 * that repeat themselves written shorter (see columns.ts); what is read is brought up to the current shape and checked before anyone plays it.
 *
 * When the shape of `World` changes after saves are in players' hands:
 * 1. raise `SAVE_VERSION` by one;
 * 2. add `migrations[previous]`, which takes the parsed JSON of a `previous`
 *    save and returns it in the new shape (the version number is set for it);
 * 3. if a field was added or removed, `SHAPE` below no longer compiles: update it.
 * A change of the data pack's schema needs a migration of `raw.pack` as well.
 * Migrations are never edited nor removed once released.
 */
import { packColumns, unpackColumns } from './columns';
import { loadDataPack, DataPackError } from './datapack';
import { identityProblems } from './identities';
import { checkInvariants } from './invariants';
import { toLongShape } from './migrations/long';
import { toTeamShape } from './migrations/team';
import { THRESHOLDS } from './governance';
import type { Motion, RoleKind, VoidWhy, World } from './types';
import { upgradeLoaded } from './upgrade';

export const SAVE_VERSION = 7;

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
      return JSON.stringify(value, (_, x: unknown) =>
        x === undefined || (typeof x === 'number' && !Number.isFinite(x)) ? String(x) : x);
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

/** All but what a world may do without: `identities` has a check of its own. */
const SHAPE: Record<Exclude<keyof World, 'identities'>, Kind> = {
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
};

const isRecord = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x);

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

function migrate(save: Record<string, unknown>): Record<string, unknown> {
  const { version } = save;
  if (typeof version !== 'number' || !Number.isInteger(version)) {
    throw invalid([`version is ${JSON.stringify(version)}`]);
  }
  if (version > SAVE_VERSION) throw new SaveError('tooNew');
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

const isFiniteField = (record: unknown, field: string) =>
  isRecord(record) && Number.isFinite(record[field]);

const AREAS = ['finance', 'operations', 'commercial', 'product'];
const SEAT_KINDS = ['stake', 'investor', 'independent'];

/** The same for who works in a company and who sits on its board, which the checks of the posts walk through. */
function teamDamage(
  what: string,
  company: Record<string, unknown>,
  problems: string[],
  numbers: (what: string, record: unknown, fields: string[]) => void,
): void {
  numbers(what, company, ['ceoSinceDay', 'ceoPayM', 'courseSinceDay']);
  const { execs, board, grants } = company;
  if (!Array.isArray(grants)) problems.push(`${what}.grants: not a list`);
  else grants.forEach((grant: unknown, i) => numbers(`${what}.grants.${i}`, grant, ['day', 'shares']));
  if (!isRecord(execs)) problems.push(`${what}.execs: not a record`);
  else {
    for (const area of AREAS) {
      const exec = execs[area];
      if (exec === null) continue;
      if (!isRecord(exec)) problems.push(`${what}.execs.${area}: neither empty nor held`);
      else numbers(`${what}.execs.${area}`, exec, ['personId', 'sinceDay', 'salaryM']);
    }
  }
  if (board === null) return;
  if (!isRecord(board)) {
    problems.push(`${what}.board: neither null nor a board`);
    return;
  }
  numbers(`${what}.board`, board, ['size']);
  if (board.chairId !== null && !Number.isFinite(board.chairId)) problems.push(`${what}.board.chairId: neither null nor a person`);
  const lists = { seats: ['personId', 'sinceDay'], investorRights: ['holderId', 'roundId', 'shares', 'sinceDay'] };
  for (const [list, fields] of Object.entries(lists)) {
    const entries = board[list];
    if (!Array.isArray(entries)) problems.push(`${what}.board.${list}: not a list`);
    else entries.forEach((entry: unknown, i) => numbers(`${what}.board.${list}.${i}`, entry, fields));
  }
  if (!Array.isArray(board.seats)) return;
  board.seats.forEach((seat: unknown, i) => {
    if (!isRecord(seat)) return;
    if (!SEAT_KINDS.includes(seat.kind as string)) problems.push(`${what}.board.seats.${i}.kind: no such kind of seat`);
    if (seat.holderId !== null && !Number.isFinite(seat.holderId)) {
      problems.push(`${what}.board.seats.${i}.holderId: neither null nor a holder`);
    }
  });
}

/** What is coming for the customers of a company, if anything is: the month of the company reads it all. */
function challengeDamage(
  what: string, challenge: unknown, problems: string[], numbers: (what: string, record: unknown, fields: string[]) => void,
): void {
  numbers(what, challenge, ['sinceDay', 'fallsOn', 'endsOn', 'keep', 'answer']);
  if (!isRecord(challenge)) return;
  if (typeof challenge.fallen !== 'boolean') problems.push(`${what}.fallen: neither true nor false`);
  for (const field of ['keep', 'answer']) {
    const part = challenge[field];
    if (typeof part === 'number' && (part < 0 || part > 1)) problems.push(`${what}.${field}: not a part of 1`);
  }
}

/** Whether a round offers a seat on the board, and who asks for it. */
function roundDamage(what: string, round: Record<string, unknown>, problems: string[]): void {
  const { seatOffered, seatRequests } = round;
  if (typeof seatOffered !== 'boolean') problems.push(`${what}.seatOffered: neither true nor false`);
  if (!Array.isArray(seatRequests)) problems.push(`${what}.seatRequests: not a list`);
  else {
    seatRequests.forEach((holderId: unknown, i) => {
      if (!Number.isFinite(holderId)) problems.push(`${what}.seatRequests.${i}: not a holder`);
    });
  }
}

const POSTS: readonly RoleKind[] = ['director', 'chair', 'cLevel', 'ceo'];

/** The posts of a career, which the page of a person reads one by one. */
function postsDamage(
  what: string, posts: unknown, problems: string[], numbers: (what: string, record: unknown, fields: string[]) => void,
): void {
  if (!Array.isArray(posts)) {
    problems.push(`${what}: not a list`);
    return;
  }
  posts.forEach((post: unknown, i) => {
    numbers(`${what}.${i}`, post, ['companyId', 'from', 'to']);
    if (!isRecord(post)) return;
    if (typeof post.companyName !== 'string') problems.push(`${what}.${i}.companyName: not a name`);
    if (!POSTS.includes(post.kind as RoleKind)) problems.push(`${what}.${i}.kind: not a post`);
    if (post.area !== null && !AREAS.includes(post.area as string)) problems.push(`${what}.${i}.area: neither null nor an area`);
  });
}

const MOTION_STATES: readonly Motion['status'][] = ['open', 'passed', 'rejected', 'void'];
const VOID_REASONS: readonly VoidWhy[] = ['companyEnded', 'ceoChanged', 'candidateGone', 'boardEmpty'];

/** Which body votes a motion, from when, and what a Chair and the directors may have done to it. */
function motionDamage(
  what: string,
  motion: Record<string, unknown>,
  problems: string[],
  numbers: (what: string, record: unknown, fields: string[]) => void,
): void {
  const { body, deferredOnce, backers, votes, status, kind, payload, voidWhy, asked, playerKnows } = motion;
  if (playerKnows !== undefined && playerKnows !== true) problems.push(`${what}.playerKnows: not true`);
  if (asked !== undefined) {
    if (!isRecord(asked)) problems.push(`${what}.asked: not a record`);
    else numbers(`${what}.asked`, asked, Object.keys(asked).length === 1 ? ['day'] : ['day', 'course']);
  }
  if (body !== 'assembly' && body !== 'board') problems.push(`${what}.body: neither the assembly nor the board`);
  if (typeof kind !== 'string' || !Object.hasOwn(THRESHOLDS, kind)) problems.push(`${what}.kind: not a kind of motion`);
  if (!MOTION_STATES.includes(status as Motion['status'])) problems.push(`${what}.status: not a state of a motion`);
  if (!isRecord(votes)) problems.push(`${what}.votes: not a record`);
  else {
    for (const [voter, vote] of Object.entries(votes)) {
      if (vote !== 'yes' && vote !== 'no') problems.push(`${what}.votes.${voter}: neither yes nor no`);
    }
  }
  if (!isRecord(payload)) problems.push(`${what}.payload: not a record`);
  else numbers(`${what}.payload`, payload, Object.keys(payload));
  if (voidWhy !== undefined && !VOID_REASONS.includes(voidWhy as VoidWhy)) problems.push(`${what}.voidWhy: not a reason`);
  numbers(what, motion, ['votingFromDay', 'deadlineDay', 'order']);
  if (typeof deferredOnce !== 'boolean') problems.push(`${what}.deferredOnce: neither true nor false`);
  if (!Array.isArray(backers)) problems.push(`${what}.backers: not a list`);
  else {
    backers.forEach((personId: unknown, i) => {
      if (!Number.isFinite(personId)) problems.push(`${what}.backers.${i}: not a person`);
    });
  }
}

/**
 * Damage inside the fields that `checkInvariants` does not look for, and that
 * would otherwise show only while playing, or not at all. `raw` has the shape of
 * `SHAPE` and a valid pack.
 */
function damageIn(w: World): string[] {
  const problems = identityProblems(w);
  const numbers = (what: string, record: unknown, fields: string[]) => {
    for (const field of fields) {
      if (!isFiniteField(record, field)) problems.push(`${what}.${field}: not a number`);
    }
  };
  numbers('rng', w.rng, ['a', 'b', 'c', 'd']);
  for (const field of ['a', 'b', 'c', 'd'] as const) {
    if (Number.isFinite(w.rng[field]) && !Number.isInteger(w.rng[field])) {
      problems.push(`rng.${field}: not an integer`);
    }
  }
  numbers('macro', w.macro, ['sentiment', 'growth', 'rate']);
  for (const { id } of w.pack.sectors) {
    numbers(`markets.${id}`, w.markets[id], ['size', 'growth', 'heat', 'mood']);
    if (isRecord(w.markets[id]) && w.markets[id].sold !== undefined) {
      numbers(`markets.${id}`, w.markets[id], ['sold']);
      if (w.markets[id].sold < 0) problems.push(`markets.${id}.sold: less than nothing`);
    }
  }
  for (const [key, posts] of Object.entries<unknown>(w.roles)) {
    if (!Array.isArray(posts)) problems.push(`roles.${key}: not a list`);
    else posts.forEach((role: unknown, i) => numbers(`roles.${key}.${i}`, role, ['personId', 'companyId', 'sinceDay']));
  }
  for (const [key, company] of Object.entries<unknown>(w.companies)) {
    if (!isRecord(company)) continue;
    teamDamage(`companies.${key}`, company, problems, numbers);
    if (company.challenge !== undefined) challengeDamage(`companies.${key}.challenge`, company.challenge, problems, numbers);
  }
  for (const [key, round] of Object.entries<unknown>(w.rounds)) {
    if (isRecord(round)) roundDamage(`rounds.${key}`, round, problems);
  }
  for (const [key, motion] of Object.entries<unknown>(w.motions)) {
    if (isRecord(motion)) motionDamage(`motions.${key}`, motion, problems, numbers);
  }
  // Read by the page of a person, and each 1 January by who is remembered.
  for (const [key, past] of Object.entries<unknown>(w.past)) {
    numbers(`past.${key}`, past, ['birthDay', 'deathDay', 'familyId', 'fame']);
    if (!isRecord(past)) continue;
    for (const list of ['why', 'parentIds', 'spouseIds', 'childIds']) if (!Array.isArray(past[list])) problems.push(`past.${key}.${list}: not a list`);
    if (past.wealth !== null) numbers(`past.${key}.wealth`, past.wealth, ['low', 'high']);
    if (isRecord(past.wealth) && (past.wealth.low as number) > (past.wealth.high as number)) problems.push(`past.${key}.wealth: the least above the most`);
    if ((past.fame as number) < 0 || (past.fame as number) > 1) problems.push(`past.${key}.fame: not a part of 1`);
    postsDamage(`past.${key}.posts`, past.posts, problems, numbers);
  }
  for (const [key, posts] of Object.entries<unknown>(w.careers)) postsDamage(`careers.${key}`, posts, problems, numbers);
  for (const list of ['met', 'everHeld', 'received'] as const) {
    if (w.player !== null && !isRecord(w.player[list])) problems.push(`player.${list}: not a record`);
  }
  if (w.player !== null && !Array.isArray(w.player.longWorth)) problems.push('player.longWorth: not a list');
  else w.player?.longWorth.forEach((point: unknown, i) => numbers(`player.longWorth.${i}`, point, ['day', 'value']));
  // Written to every 1 January (see `stepFameYear`).
  const career: unknown = w.player?.careerHistory;
  if (w.player !== null && !Array.isArray(career)) problems.push('player.careerHistory: not a list');
  else if (Array.isArray(career)) {
    career.forEach((year: unknown, i) => numbers(`player.careerHistory.${i}`, year, ['day', 'personId', 'fame', 'skill']));
  }
  for (const name of ['persons', 'past', 'companies', 'funds'] as const) {
    for (const [key, entry] of Object.entries<unknown>(w[name])) {
      if (!isRecord(entry) || entry.id !== Number(key)) {
        problems.push(`${name}.${key}: not an entry with that id`);
      }
    }
  }
  for (const [key, { deathDay }] of Object.entries(w.persons)) {
    // Not in what has been read, where it would be null: the dead would be alive again.
    if (typeof deathDay === 'number' && !Number.isFinite(deathDay)) problems.push(`persons.${key}.deathDay: not a day`);
  }
  const sectors = new Set(w.pack.sectors.map((s) => s.id));
  for (const [key, company] of Object.entries<unknown>(w.companies)) {
    if (isRecord(company) && !sectors.has(company.sectorId as string)) {
      problems.push(`companies.${key}.sectorId: no such sector`);
    }
  }
  return problems;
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
  try {
    unpackColumns(save);
  } catch (error) {
    throw invalid([String(error)]);
  }
  const fromVersion = save.version;
  const raw = migrate(save);
  // `migrate` has checked that it is a number.
  const problems = problemsOf(raw, fromVersion as number);
  if (problems.length > 0) throw invalid(problems);
  return raw as unknown as World;
}
