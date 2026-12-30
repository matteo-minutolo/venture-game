/**
 * What the simulation worker does with its messages and its time. It knows
 * nothing about the Worker API, so that it can be driven directly in tests.
 */
import { rawFittizioIt, rawFittizioItProfiles } from '../datapacks/fittizio-it';
import { loadDataPack, loadProfileContent } from '../engine/datapack';
import type { DataPack, ProfileContent } from '../engine/datapack';
import { isoFromDay } from '../engine/calendar';
import { monthsOfMoney, nameProblem } from '../engine/founding';
import { addPlayer, applyCommand } from '../engine/player';
import { profileView } from '../engine/profile';
import { deserialize, problemsInSave, SaveError, serialize, serializeDamaged } from '../engine/save';
import { courseOffers } from '../engine/study';
import { advanceDay } from '../engine/tick';
import { foretelling } from '../engine/traits';
import { WORLD } from '../engine/types';
import type { AskTerms, Cents, Command, ExecArea, Id, MeetingPlace, NewsKind, PostRef, SoughtPost, Will, World } from '../engine/types';
import type { BoardPreviewChange, CompanyFilter, CompanySort, HouseSort, OpenPostFilter, PeopleGroup, PeopleSort, SoughtQuery } from '../engine/viewTypes';
import {
  actingView, adoptionView, bargainView, boardPreviewView, characterView, companiesView, companyFacesView, companyView, dealsView, decisionsView, estateNowView, estateView, facesView, fameRankingView, familyView, foundingView, giftView, groupPreviewView, groupsView, groupView, headerView, holdingTermsView, housesView, houseView, joinersView,
  heirDayView, identitiesView, retirementView, leadersView, marksView, newsView, overviewView, pactView, partnersView, passingView, payOutView, peopleView, personView, placesView, popularView, portfolioView, publicLifeView, purchaseTargetsView, rankingsView, rulesView, sectorsView, soughtView, storyView, talksShutView, talksView, treeView, viaView,
} from '../engine/views';
import { candidatesView, careerView, jobPreviewView, openPostsView } from '../engine/views/career';
import { createWorld } from '../engine/worldgen';
import { MAX_IMPORT_BYTES, textOf } from '../storage/file';
import type { RescueCopy } from '../storage/file';
import { gzip } from '../storage/gzip';
import type { PackedWorld } from '../storage/saves';
import { alertsOf, focusOfPlayer, seatsAfterCommand, seatsToday, workAfterCommand, workToday } from './alerts';
import type { FromWorker, Speed, TickNotice, ToWorker, Unfit } from './protocol';

/** At most 10 ticks a second. */
const TICK_INTERVAL_MS = 100;
/** Longest pause made up for, as after the machine has been asleep. */
const MAX_ELAPSED_MS = 1000;
/** The most that a copy of a damaged world lists of what is wrong: the rest can be found again in it. */
const MAX_PROBLEMS = 200;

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
  purchaseTargets: (w, obs, [companyId, text, premiumPermille, offset, limit]) =>
    purchaseTargetsView(w, obs, companyId as Id, text as string, premiumPermille as number, offset as number, limit as number),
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
  marks: (w, _obs, [above]) => marksView(w, above as Id),
  faces: (w, _obs, [ids]) => facesView(w, ids as Id[]),
  person: (w, obs, [id]) => personView(w, obs, id as Id),
  fameRanking: (w, obs, [n]) => fameRankingView(w, obs, n as number),
  boardPreview: (w, obs, [companyId, change]) => boardPreviewView(w, obs, companyId as Id, change as BoardPreviewChange),
  career: (w, obs) => careerView(w, obs),
  courses: (w, obs) => courseOffers(w, obs),
  people: (w, obs, [group, sort, offset, limit]) => peopleView(w, obs, group as PeopleGroup, sort as PeopleSort, offset as number, limit as number),
  family: (w, obs) => familyView(w, obs),
  tree: (w, obs, [id, generations]) => treeView(w, obs, id as Id, generations as number),
  partners: (w, obs, [place, sex]) => partnersView(w, obs, place as MeetingPlace, (sex ?? null) as 'm' | 'f' | null),
  adoption: (w, obs) => adoptionView(w, obs),
  places: (w, obs, [id]) => placesView(w, obs, id as Id),
  openPosts: (w, obs, [filter]) => openPostsView(w, obs, (filter ?? null) as OpenPostFilter),
  jobPreview: (w, obs, [post]) => jobPreviewView(w, obs, post as PostRef),
  candidates: (w, obs, [companyId, post]) => candidatesView(w, obs, companyId as Id, post as ExecArea | 'ceo' | 'director'),
  founding: (w, obs) => foundingView(w, obs),
  acting: (w, obs, [companyId, holdingId]) => actingView(w, obs, companyId as Id, holdingId as Id),
  joiners: (w, obs, [holdingId]) => joinersView(w, obs, holdingId as Id),
  groups: (w, obs) => groupsView(w, obs),
  group: (w, obs, [companyId]) => groupView(w, obs, companyId as Id),
  groupPreview: (w, obs, [command]) => groupPreviewView(w, obs, command as Command),
  holdingTerms: (w, obs, [underId]) => holdingTermsView(w, obs, (underId ?? null) as Id | null),
  payOut: (w, obs, [holdingId, payout]) => payOutView(w, obs, holdingId as Id, payout as number),
  via: (w, obs) => viaView(w, obs),
  estateNow: (w, obs) => estateNowView(w, obs),
  estate: (w, obs, [will]) => estateView(w, obs, will as Omit<Will, 'day'> | null | undefined),
  gift: (w, obs, [to, companyId, amount]) => giftView(w, obs, to as Id, companyId as Id | null, amount as number),
  pact: (w, obs, [companyId]) => pactView(w, obs, companyId as Id),
  passing: (w, obs) => passingView(w, obs),
  retirement: (w, obs, [heirId]) => retirementView(w, obs, (heirId ?? null) as Id | null),
  heirDay: (w, obs, [personId]) => heirDayView(w, obs, personId as Id),
  story: (w, obs) => storyView(w, obs),
  houses: (w, obs, [sort, offset, limit]) => housesView(w, obs, sort as HouseSort | undefined, offset as number | undefined, limit as number | undefined),
  house: (w, obs, [familyId]) => houseView(w, obs, familyId as Id),
  publicLife: (w, obs) => publicLifeView(w, obs),
  companyFaces: (w, obs, [companyId]) => companyFacesView(w, obs, companyId as Id),
  popular: (w, obs, [offset, limit]) => popularView(w, obs, offset as number | undefined, limit as number | undefined),
  talks: (w, obs) => talksView(w, obs),
  talksShut: (w, obs) => talksShutView(w, obs),
  bargain: (w, obs, [post, personId, terms]) => bargainView(w, obs, post as SoughtPost, personId as Id, terms as AskTerms | null | undefined),
  sought: (w, obs, [asked]) => soughtView(w, obs, asked as SoughtQuery),
  leaders: (w, obs, [sectorId]) => leadersView(w, obs, sectorId as string),
  moneyMonths: (w, _obs, [sectorId, capital, payM]) => monthsOfMoney(w, sectorId as string, capital as Cents, payM as Cents | null),
  nameProblem: (w, _obs, [name]) => nameProblem(w, name as string),
};

/** Empty if the day is not a day. */
function dateOf(w: World): string {
  try {
    return isoFromDay(w.day);
  } catch {
    return '';
  }
}

/** The name of the file this code is in, which is another for every published build. */
const BUILD = new URL(import.meta.url).pathname.split('/').at(-1)!;

const observerOf = (w: World): Id => w.playerId ?? WORLD;

/** `compress` makes the gzip of a text, for `pack`; no save may have a text longer than `maxBytes`, or it would not open. */
export function createSimHandler(
  post: (m: FromWorker) => void,
  compress: (text: string) => Promise<ArrayBuffer> = gzip,
  maxBytes = MAX_IMPORT_BYTES,
) {
  let world: World | null = null;
  let speed: Speed = 0;
  /** The error a slice has thrown: the world may be half way through a day and must not go on. */
  let broken: string | null = null;
  /** Why the world was last found unfit for a save, for its copy to say. */
  let unfit: string[] = [];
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
      t: 'tick', header: foretelling(observerOf(w), () => headerView(w, observerOf(w))), autoPaused, ...(notices.length > 0 && { notices }),
    });
  }

  function tickNow(autoPaused = false, notices: TickNotice[] = []): void {
    if (world === null) return;
    tickedAt = null;
    sendTick(world, autoPaused, notices);
  }

  function setSpeed(next: Speed): void {
    speed = broken !== null ? 0 : next;
    countedAt = null;
    owed = 0;
  }

  function open(next: World): void {
    // Before anything changes: a world that cannot even be looked at is not opened.
    headerView(next, observerOf(next));
    world = next;
    broken = null;
    unfit = [];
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
    if (broken !== null) throw new Error('the simulation has stopped');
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
   * Answers with the world as it is now, compressed while time goes on. A world whose save
   * would not open is refused: it would take the place of one that does.
   */
  function pack(rid: number): void {
    const refusePack = (error: string) => post({ t: 'reply', rid, ok: false, error });
    const refuseWorld = (why: Unfit, problems: string[]) => {
      unfit = problems;
      post({ t: 'reply', rid, ok: false, error: `the world is unfit for a save: ${why}`, unfit: why, problems });
    };
    if (world === null) return refusePack('no game');
    if (broken !== null) return refusePack('the simulation has stopped');
    const w = world;
    const problems = problemsInSave(w).slice(0, MAX_PROBLEMS);
    if (problems.length > 0) return refuseWorld('damaged', problems);
    unfit = [];

    let text: string;
    try {
      text = serialize(w);
    } catch (error) {
      // Longer than any text the browser can hold.
      return refuseWorld(error instanceof RangeError ? 'tooLarge' : 'failed', [String(error)]);
    }
    // A character takes three bytes at most: only of a very long text are they worth counting.
    if (text.length > maxBytes / 3 && new Blob([text]).size > maxBytes) {
      return refuseWorld('tooLarge', [`more than ${maxBytes} bytes`]);
    }
    try {
      const { day, dateIso, cash, netWorth: worth, gameOver, ended } = headerView(w, observerOf(w));
      const netWorth = Math.round((worth.low + worth.high) / 2);
      const { seed } = w;
      const hasRealNames = w.identities !== undefined;
      const monthsInRed = characterView(w, observerOf(w))?.negativeMonths ?? 0;
      compress(text).then((data) => {
        const value: PackedWorld = { data, seed, day, dateIso, cash, monthsInRed, netWorth, worth, gameOver, ...(ended === true && { ended: true as const }), hasRealNames };
        post({ t: 'reply', rid, ok: true, value });
      }, (error: unknown) => refuseWorld('failed', [String(error)]));
    } catch (error) {
      refuseWorld('failed', [String(error)]);
    }
  }

  /** Answers with a marked copy of the world, however damaged: it can be neither stored nor played. */
  function rescue(rid: number): void {
    const refuseRescue = (error: unknown) => post({ t: 'reply', rid, ok: false, error: String(error) });
    try {
      if (world === null) throw new Error('no game');
      const found = problemsInSave(world).slice(0, MAX_PROBLEMS);
      const problems = found.length > 0 ? found : unfit;
      const isDamaged = found.length > 0 || broken !== null;
      const dateIso = dateOf(world);
      // Text already, so that time may go on; compressed here, since the other thread takes one whole text.
      const copy = serializeDamaged(world, { problems, day: world.day, broken, app: BUILD, realNames: world.identities !== undefined });
      gzip(copy).then((data) => {
        const value: RescueCopy = { data, dateIso, problems, isDamaged };
        post({ t: 'reply', rid, ok: true, value });
      }, refuseRescue);
    } catch (error) {
      refuseRescue(error);
    }
  }

  /** Errors of `new` are thrown: the worker reports them as its own. */
  function handle(msg: ToWorker): void {
    switch (msg.t) {
      case 'new': {
        const next = createWorld(loadDataPack(rawFittizioIt), msg.options);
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
          // Whatever is asked, nobody is told what they have not discovered of somebody: not even by what is foretold.
          return foretelling(observerOf(w), () => query(w, observerOf(w), msg.args));
        });
        break;
      case 'command': {
        // What the player has just done brings about is told with the answer, as what a day brings is.
        const before = world === null ? [] : seatsToday(world), playedBefore = world?.playerId;
        const told = <T>(work: (w: World) => T): T | null => (world === null ? null : foretelling(observerOf(world), () => work(world!)));
        const work = told(workToday);
        reply(msg.rid, (w) => applyCommand(sound(w), msg.cmd));
        // Of the seats of somebody who is played no more it is told in the news whose they are now.
        const changes = world === null || world.playerId !== playedBefore ? [] : seatsAfterCommand(world, before);
        tickNow(false, [
          ...(changes.length > 0 ? [{ kind: 'seat' as const, changes }] : []),
          ...(work === null ? [] : told((w) => workAfterCommand(w, work)) ?? []),
        ]);
        break;
      }
      case 'pack':
        pack(msg.rid);
        break;
      case 'rescue':
        rescue(msg.rid);
        break;
    }
  }

  /**
   * Runs the days due, stopping after `budgetMs` so that messages get answered.
   * If it throws, time stops for good, until another world is opened.
   */
  function runSlice(budgetMs: number, now: () => number): void {
    if (world === null || broken !== null) return;
    try {
      runDays(world, budgetMs, now);
    } catch (error) {
      broken = String(error);
      setSpeed(0);
      throw error;
    }
  }

  /** Runs a day and tells what came up for the player; stops time and returns true if it is worth it. */
  function runDay(w: World): boolean {
    const focus = focusOfPlayer(w);
    advanceDay(w);
    const { stops, notices } = foretelling(observerOf(w), () => alertsOf(w, focus));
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
