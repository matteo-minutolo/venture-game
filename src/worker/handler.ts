/**
 * What the simulation worker does with its messages and its time. It knows
 * nothing about the Worker API, so that it can be driven directly in tests.
 */
import { rawFittizioIt, rawFittizioItProfiles } from '../datapacks/fittizio-it';
import { loadDataPack, loadProfileContent } from '../engine/datapack';
import type { DataPack, ProfileContent } from '../engine/datapack';
import { addPlayer, applyCommand } from '../engine/player';
import { checkInvariants } from '../engine/invariants';
import { overlayIdentities } from '../engine/overlay';
import { profileView } from '../engine/profile';
import { deserialize, SaveError, serialize } from '../engine/save';
import { advanceDay } from '../engine/tick';
import { WORLD } from '../engine/types';
import type { Id, NewsKind, World } from '../engine/types';
import type { BoardPreviewChange, CompanyFilter, CompanySort } from '../engine/viewTypes';
import {
  boardPreviewView, characterView, companiesView, companyView, dealsView, decisionsView, fameRankingView, headerView, identitiesView,
  newsView, overviewView, personView, portfolioView, rankingsView, rulesView, sectorsView,
} from '../engine/views';
import { createWorld } from '../engine/worldgen';
import { textOf } from '../storage/file';
import { gzip } from '../storage/gzip';
import type { PackedWorld } from '../storage/saves';
import { alertsOf, seatsAfterCommand, seatsToday } from './alerts';
import type { FromWorker, Speed, TickNotice, ToWorker } from './protocol';

/** At most 10 ticks a second. */
const TICK_INTERVAL_MS = 100;
/** Longest pause made up for, as after the machine has been asleep. */
const MAX_ELAPSED_MS = 1000;

type Query = (w: World, obs: Id, args: unknown[]) => unknown;

let profiles: ProfileContent | null = null;

/**
 * The words about companies that come with the game, checked once. They are not in
 * the saved world: a game begun before they were written reads them all the same.
 */
function profileContent(pack: DataPack): ProfileContent {
  profiles ??= loadProfileContent(rawFittizioItProfiles, pack);
  return profiles;
}

const QUERIES: Record<string, Query> = {
  header: (w, obs) => headerView(w, obs),
  companies: (w, obs, [filter, sort, offset, limit]) =>
    companiesView(
      w, obs, filter as CompanyFilter, sort as CompanySort, offset as number, limit as number,
    ),
  company: (w, obs, [id]) => companyView(w, obs, id as Id),
  profile: (w, obs, [id]) => profileView(w, obs, id as Id, profileContent(w.pack)),
  news: (w, obs, [offset, limit, onlyMine, kinds]) =>
    newsView(
      w, obs, offset as number, limit as number, onlyMine as boolean, kinds as NewsKind[] | undefined,
    ),
  sectors: (w) => sectorsView(w),
  rankings: (w, obs, [kind, n]) =>
    rankingsView(w, obs, kind as 'persons' | 'companies', n as number),
  portfolio: (w, obs) => portfolioView(w, obs),
  deals: (w, obs) => dealsView(w, obs),
  decisions: (w, obs) => decisionsView(w, obs),
  character: (w, obs) => characterView(w, obs),
  overview: (w, obs) => overviewView(w, obs),
  rules: (w) => rulesView(w),
  identities: (w) => identitiesView(w),
  person: (w, obs, [id]) => personView(w, obs, id as Id),
  fameRanking: (w, obs, [n]) => fameRankingView(w, obs, n as number),
  boardPreview: (w, obs, [companyId, change]) => boardPreviewView(w, obs, companyId as Id, change as BoardPreviewChange),
};

const observerOf = (w: World): Id => w.playerId ?? WORLD;

/** `compress` makes the gzip of a text, for `pack`. */
export function createSimHandler(post: (m: FromWorker) => void, compress = gzip) {
  let world: World | null = null;
  let speed: Speed = 0;
  /** A slice has thrown: the world may be half way through a day and must not go on. */
  let broken = false;
  /** When the days were last counted; null right after a change of speed. */
  let countedAt: number | null = null;
  /** Days owed but not yet run, at a numeric speed. */
  let owed = 0;
  /** Null right after a tick sent out of turn: the interval starts at the next slice. */
  let tickedAt: number | null = null;
  let tickedDay = 0;

  function sendTick(w: World, autoPaused = false, notices: TickNotice[] = []): void {
    tickedDay = w.day;
    post({
      t: 'tick', header: headerView(w, observerOf(w)), autoPaused, ...(notices.length > 0 && { notices }),
    });
  }

  function tickNow(autoPaused = false, notices: TickNotice[] = []): void {
    if (world === null) return;
    tickedAt = null;
    sendTick(world, autoPaused, notices);
  }

  function setSpeed(next: Speed): void {
    speed = broken ? 0 : next;
    countedAt = null;
    owed = 0;
  }

  function open(next: World): void {
    // Before anything changes: a world that cannot even be looked at is not opened.
    headerView(next, observerOf(next));
    world = next;
    broken = false;
    setSpeed(0);
    post({ t: 'ready' });
    tickNow();
  }

  /** Replies with what `answer` returns, or with its error. */
  function reply(rid: number, answer: (w: World) => unknown): void {
    try {
      if (world === null) throw new Error('no game');
      post({ t: 'reply', rid, ok: true, value: answer(world) });
    } catch (error) {
      post({ t: 'reply', rid, ok: false, error: String(error) });
    }
  }

  /** The world, unless it broke: it may only be looked at, neither changed nor saved. */
  function sound(w: World): World {
    if (broken) throw new Error('the simulation has stopped');
    return w;
  }

  /**
   * Opens a saved game, paused. What waits for a decision shows in the header,
   * but does not count as having just come up (see `runDay`).
   */
  function load(save: World | string): void {
    let next: World;
    try {
      // Text even for an object, to have it checked exactly as a save is.
      next = deserialize(typeof save === 'string' ? save : JSON.stringify(save));
    } catch (error) {
      refuse(error);
      return;
    }
    open(next);
  }

  function refuse(error: unknown): void {
    if (error instanceof SaveError) {
      const { code, details } = error;
      post({ t: 'loadError', code, ...(details && { details }) });
    } else {
      post({ t: 'loadError', code: 'failed', details: [String(error)] });
    }
  }

  /**
   * Answers with the world as it is now, compressed while time goes on. A world that
   * could not be loaded again is refused: it would take the place of one that can.
   */
  function pack(rid: number): void {
    const refusePack = (error: unknown) => post({ t: 'reply', rid, ok: false, error: String(error) });
    try {
      if (world === null) throw new Error('no game');
      const w = sound(world);
      const problems = checkInvariants(w);
      if (problems.length > 0) throw new Error(problems.slice(0, 10).join('; '));
      const { day, dateIso, cash, netWorth: worth, gameOver } = headerView(w, observerOf(w));
      const netWorth = Math.round((worth.low + worth.high) / 2);
      const { seed } = w;
      const monthsInRed = characterView(w, observerOf(w))?.negativeMonths ?? 0;
      compress(serialize(w)).then((data) => {
        const value: PackedWorld = { data, seed, day, dateIso, cash, monthsInRed, netWorth, worth, gameOver };
        post({ t: 'reply', rid, ok: true, value });
      }, refusePack);
    } catch (error) {
      refusePack(error);
    }
  }

  /** Errors of `new` are thrown: the worker reports them as its own. */
  function handle(msg: ToWorker): void {
    switch (msg.t) {
      case 'new': {
        const next = createWorld(loadDataPack(rawFittizioIt), msg.options);
        // Before the player, who is nobody else.
        if (msg.identities !== undefined) overlayIdentities(next, msg.identities);
        if (msg.player !== null) addPlayer(next, msg.player);
        open(next);
        break;
      }
      case 'load':
        if (msg.world instanceof Blob) textOf(msg.world).then(load).catch(refuse);
        else load(msg.world);
        break;
      case 'speed':
        setSpeed(msg.speed);
        tickNow();
        break;
      case 'query':
        reply(msg.rid, (w) => {
          const query = Object.hasOwn(QUERIES, msg.q) ? QUERIES[msg.q] : undefined;
          if (query === undefined) throw new Error(`unknown query ${msg.q}`);
          return query(w, observerOf(w), msg.args);
        });
        break;
      case 'command': {
        // A seat won or lost by what the player has just done is told with the answer, as one that a day brings is.
        const before = world === null ? [] : seatsToday(world);
        reply(msg.rid, (w) => applyCommand(sound(w), msg.cmd));
        const changes = world === null ? [] : seatsAfterCommand(world, before);
        tickNow(false, changes.length > 0 ? [{ kind: 'seat', changes }] : []);
        break;
      }
      case 'pack':
        pack(msg.rid);
        break;
    }
  }

  /**
   * Runs the days due, stopping after `budgetMs` so that messages get answered.
   * If it throws, time stops for good, until another world is opened.
   */
  function runSlice(budgetMs: number, now: () => number): void {
    if (world === null || broken) return;
    try {
      runDays(world, budgetMs, now);
    } catch (error) {
      broken = true;
      setSpeed(0);
      throw error;
    }
  }

  /** Runs a day and tells what came up for the player; stops time and returns true if it is worth it. */
  function runDay(w: World): boolean {
    advanceDay(w);
    const { stops, notices } = alertsOf(w);
    if (stops) setSpeed(0);
    if (notices.length > 0) tickNow(stops, notices);
    return stops;
  }

  function runDays(world: World, budgetMs: number, now: () => number): void {
    const start = now();
    if (speed === 'max') {
      do if (runDay(world)) return;
      while (now() - start < budgetMs);
    } else if (speed !== 0) {
      const elapsed = countedAt === null ? 0 : Math.min(MAX_ELAPSED_MS, start - countedAt);
      countedAt = start;
      // A machine too slow for the speed falls behind by a second of days at most.
      owed = Math.min(speed, owed + (elapsed * speed) / 1000);
      while (owed >= 1 && now() - start < budgetMs) {
        if (runDay(world)) return;
        owed -= 1;
      }
    }
    const time = now();
    tickedAt ??= time;
    if (world.day !== tickedDay && time - tickedAt >= TICK_INTERVAL_MS) {
      tickedAt = time;
      sendTick(world);
    }
  }

  return {
    handle,
    runSlice,
    get world() {
      return world;
    },
    get speed() {
      return speed;
    },
    /** True while time passes. */
    get running() {
      return world !== null && speed !== 0;
    },
  };
}
