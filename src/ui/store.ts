/** The state of the interface: the running game, the time controls and the screen on show. */
import { create } from 'zustand';
import type { GainWhy } from '../engine/traits';
import type { CharacterView, CompanyFilter, CompanySort, FamilyAskView, GreatDayView, Header, HeirDayView, IdentitiesView, MarksView, NewsView, PeopleGroup, PeopleSort, RulesView, SoughtAmong, SoughtSort } from '../engine/viewTypes';
import { isHoldingId } from '../engine/holdingIds';
import type { Command, Day, Id, LeaveHow, LostWhy, PlayerSetup, SavedShape, TraitId, World, SoughtPost } from '../engine/types';
import type { Look } from '../engine/looks';
import type { WorldSource } from '../engine/worldSource';
import { readWorld } from '../storage/packs';
import { PackError } from '../storage/realPack';
import { listSaves, MAX_MANUAL, readPacked } from '../storage/saves';
import type { SaveMeta, Slot } from '../storage/saves';
import type { SimClient } from '../worker/client';
import type {
  AnswerAlert, BidAlert, CashAlert, CourseAlert, ExecLetAlert, FaceSaidAlert, FaceDroppedAlert, FaceUnpaidAlert, FailedAlert, LifeAlert, OfferAlert, PurchaseAlert, PostAlert, RoundAlert, SeatAlert, SetbackAlert, Speed, TickNotice,
} from '../worker/protocol';
import { Autosave } from './autosave';
import type { SaveReport } from './autosave';
import { CrisisWatch } from './crisis';
import type { CrisisNote, CrisisStart } from './crisis';
import { Keeper } from './keeper';
import {
  download, downloadDamaged, newestOf, refreshLibrary, removeGame, removeSave, savesOf, useLibrary,
} from './library';
import { isUnfit, OpenElsewhereError, refusalOf } from './refusals';
import type { Refusal } from './refusals';
import { startSimulation } from './simulation';
import type { Simulation } from './simulation';

import { it } from '../i18n/it';

export type { Refusal } from './refusals';

export type Screen =
  | 'title' | 'newGame' | 'overview' | 'portfolio' | 'market' | 'company' | 'deals' | 'decisions'
  | 'news' | 'sectors' | 'rankings' | 'character' | 'career' | 'found' | 'games' | 'person' | 'people' | 'family' | 'group' | 'foundHolding' | 'publicLife';

/** What the list of operations can show. */
export type DealsTab = 'rounds' | 'subscriptions' | 'offers' | 'received' | 'listings';

/** The kinds of news the player can choose to see. */
export type NewsGroup = 'all' | 'births' | 'capital' | 'deals' | 'exchange' | 'growth' | 'sectors' | 'ends' | 'houses' | 'public';

/** How far down a list was left, and which list it was: another choice of rows starts at the top. */
export interface KeptScroll {
  key: string;
  top: number;
}

export interface Params {
  companyId?: Id;
  /** Whose card is on show. */
  personId?: Id;
  /** Of the page of the family: whose page among the great families, by family. */
  houseId?: Id;
  /** Of a card: they have come for what may be asked of that person. */
  ask?: true;
  /** The vote to bring into view. */
  motionId?: Id;
  /** The search for people that was open on that page: whoever comes back from the card of one of them finds it as it was. */
  search?: SearchState;
}

/** What the player was looking for, and how far down they were. */
export interface SearchState {
  post: SoughtPost;
  among: SoughtAmong;
  name: string;
  sort: SoughtSort;
  onlyComing: boolean;
  scroll: KeptScroll;
  /** Whose card they have opened. */
  personId: Id | null;
}

/** What the player was looking at in the market, kept while they visit other screens. */
export interface MarketState {
  filter: CompanyFilter;
  sort: CompanySort;
  scroll: KeptScroll;
}

/** The same for the news. */
export interface NewsState {
  group: NewsGroup;
  scroll: KeptScroll;
}

/** Which of the people they know the player was looking at. */
export interface PeopleState { group: PeopleGroup; sort: PeopleSort; scroll: KeptScroll }

/** Where each of the league tables was left. */
export interface RankingsState { persons: KeptScroll; companies: KeptScroll; groups: KeptScroll; fame: KeptScroll }

/** A round the player is told about, until they react or can no longer subscribe. */
export interface RoundNews extends RoundAlert {
  stage: 'opened' | 'closing';
  /** When it was told, on the player's own clock. */
  at: number;
  /** True if time stopped to say it: it then waits for the player. */
  stopped: boolean;
}

/** A post offered; `stopped`: time is still for it, which is the player's choice. */
export type OfferNews = OfferAlert & { stopped: boolean };

/** Something of their life that waits for a choice; `stopped`: as for offers. */
export type CardNews = LifeAlert & { stopped: boolean };

/** Something of their family that waits for a choice; `stopped`: as for offers. */
export type FamilyAskNews = FamilyAskView & { stopped: boolean };
/** One of the days that one remembers. */
export type GreatNews = GreatDayView & { stopped: boolean };

/** A seat won or lost that the player is told about, for a while. */
export interface SeatNews extends SeatAlert {
  /** When it was told, on the player's own clock. */
  at: number;
}

/** What the player is told about their work, for a while: a post lost, an answer, too much to do, a company they lead that is short of cash. */
export type WorkNews = {
  /** Tells one from another. */
  key: string;
  /** When it was told, on the player's own clock. */
  at: number;
  /** True if time stopped to say it: it then waits for the player. */
  stopped: boolean;
} & (
  | ({ kind: 'postLost'; how: LeaveHow; why: LostWhy | null } & PostAlert)
  | ({ kind: 'answer' } & AnswerAlert)
  | { kind: 'overload'; focus: number }
  | ({ kind: 'shortOfCash' } & CashAlert)
  | ({ kind: 'failed' } & FailedAlert)
  | ({ kind: 'execLet' } & ExecLetAlert)
  | ({ kind: 'purchase' } & PurchaseAlert)
  | ({ kind: 'faceSaid' } & FaceSaidAlert)
  | ({ kind: 'faceUnpaid' } & FaceUnpaidAlert)
  | ({ kind: 'faceDropped' } & FaceDroppedAlert)
  | { kind: 'course'; end: CourseAlert }
  | { kind: 'trait'; trait: TraitId; why: GainWhy }
  /** What has come of something in their life, in the words of the news. */
  | { kind: 'told'; news: NewsView }
);

/** For how long what is told of a round can be read at least, however fast it closes. */
const READING_MS = 6000;
/** After this, what did not stop time goes by itself: the lists still tell of it. */
const LASTING_MS = 12_000;

/** A save that could not be opened. */
export interface LoadProblem {
  gameId: string;
  slot: Slot;
  why: Refusal;
}

/** Something that has just been done, said for a moment. */
export type Done =
  | { kind: 'saved'; slot: number } | { kind: 'exported'; hasRealNames: boolean } | { kind: 'chooseSlot' } | { kind: 'imported'; name: string }
  /** In words, for what has a sentence of its own. */
  | { kind: 'done'; text: string };

/** What founds a company, and how that went. */
export type FoundCommand = Extract<Command, { c: 'foundCompany' | 'foundHolding' }>;
export type Founded = { companyId: Id } | { refusal: Refusal };

/** What draws the marks of the companies of the running game. */
export interface Marks {
  seed: number;
  sectors: readonly string[];
  /** The sector, as a place in `sectors`, the name, and the logo the player has given it, if any. */
  byId: ReadonlyMap<Id, readonly [sector: number, name: string, logo?: SavedShape]>;
  /** All the companies that work up to this id have been told, and the holdings up to the other: whoever is not there is no longer known to the world. */
  upTo: Id;
  upToHolding: Id;
}

/** What a face is drawn from; no look for who has the name of a real person. */
export interface KnownFace { look: Look | null; sex: 'm' | 'f'; birthDay: Day; deathDay: Day | null }

interface State {
  client: SimClient | null;
  gameName: string;
  /** Where the running game is saved; null without one. */
  keeper: Keeper | null;
  autosave: Autosave | null;
  /** The same as in `keeper`, for the screens to follow. */
  gameId: string | null;
  saving: 'idle' | 'saving' | 'saved';
  savingByHand: boolean;
  /** Why the last save was not made; null again once one is. */
  saveProblem: Refusal | null;
  /** Why the last copy asked for of a game that cannot be saved was not made. */
  copyProblem: 'failed' | 'noAnswer' | null;
  /** The running game is open in another tab as well: this one no longer saves it. */
  isTaken: boolean;
  /** Why there is no save from before the crisis the player is in. */
  crisisNote: CrisisNote;
  /** The place last saved in by hand since the game was opened. */
  lastSlot: number | null;
  done: Done | null;
  /** True while a save is being opened. */
  loading: boolean;
  loadProblem: LoadProblem | null;
  /** Who has a real name in this game; null if nobody has. */
  identities: IdentitiesView | null;
  /** Null until known, together with `identities`: who has a real name must not be taken for one who has not. */
  marks: Marks | null;
  /** Of the people shown so far: see faces.ts. */
  faces: ReadonlyMap<Id, KnownFace>;
  /** Where traits count in this game: see reach.ts. Null until it is asked. */
  traitsReach: RulesView['traits'] | null;
  /** Whether there is public life in the game being played; null until it is known. */
  hasPublicLife: boolean | null;
  /** Of the player; null until somebody asks (`useMySex`). */
  mySex: 'm' | 'f' | null;
  /** False when only watching. */
  hasPlayer: boolean;
  /** Null until the world exists. */
  header: Header | null;
  speed: Speed;
  /** The speed to go back to after a pause. */
  lastSpeed: Exclude<Speed, 0>;
  /** True once time has passed in this game. */
  hasRun: boolean;
  /** Time has stopped because of a decision that came or was proposed, and the player has not reacted yet. */
  stoppedToDecide: boolean;
  /** The same because of a round that has opened in a company of the player. */
  stoppedForRound: boolean;
  /** What the notice about rounds says. */
  roundNews: readonly RoundNews[];
  /** The same because somebody has bid for shares of the player. */
  stoppedForBid: boolean;
  /** The bids the player has been told of and has not looked at yet. */
  bidNews: readonly BidAlert[];
  /** Seats on a board the player has just won or lost, the latest for each company, until they have seen them or a while has passed. */
  seatNews: readonly SeatNews[];
  /** The same as for a decision, because of an offer of work, a setback or a post lost. */
  stoppedForWork: boolean;
  /** The posts offered, and the setbacks, that the player has been told of and has not looked at yet. */
  offerNews: readonly OfferNews[];
  /** The company whose page is about to open from where nothing is left for the keyboard, a step of the founding or a notice: its title takes the focus. */
  landsOn: Id | null;
  /** What whoever goes on after who has just retired has found, until it has been read. */
  justRetired: HeirDayView | null;
  setbackNews: readonly SetbackAlert[];
  /** The same for what has happened in their life. */
  cardNews: readonly CardNews[];
  /** And in their family. */
  familyNews: readonly FamilyAskNews[];
  greatNews: readonly GreatNews[];
  /** The great days that the player has read and put away: by the entry that tells them. */
  closedDays: readonly Id[];
  workNews: readonly WorkNews[];
  /** The game has just got rules it was begun without: told until the player has read it. */
  rulesNews: boolean;
  /** The error the simulation stopped on. */
  crash: string | null;
  screen: Screen;
  params: Params;
  market: MarketState;
  news: NewsState;
  rankings: RankingsState;
  people: PeopleState;
  dealsTab: DealsTab;
  /** Grows with each command, so that what is on show is asked for again at once. */
  commands: number;
  /** `instead`: the screen being left is not one to come back to. */
  go(screen: Screen, params?: Params, how?: { instead?: boolean }): void;
  /** Keeps with the screen on show, for whoever comes back to it, the search that is open there; null once it is closed. */
  keepSearch(search: SearchState | null): void;
  setSpeed(speed: Speed): void;
  /** Stops time while something is being decided; returns the function that lets it go on as before. */
  holdTime(): () => void;
  togglePause(): void;
  dismissNotice(): void;
  dismissRounds(roundIds: Id[]): void;
  dismissBids(): void;
  setMarket(change: Partial<MarketState>): void;
  setNews(change: Partial<NewsState>): void;
  setRankings(change: Partial<RankingsState>): void;
  setPeople(change: Partial<PeopleState>): void;
  setDealsTab(tab: DealsTab): void;
  /**
   * Asks the simulation to do something; returns why it did not, or null once done. `quiet`: what
   * was proposed goes to a board and leaves nothing for the player to vote on now, so time does not stop.
   */
  run(command: Command, how?: { quiet?: boolean }): Promise<Refusal | null>;
  /** The same for the founding of a company, which says which one was born. */
  found(command: FoundCommand): Promise<Founded>;
  dismissSeat(companyId: Id): void;
  dismissOffers(): void;
  dismissSetbacks(): void;
  dismissCards(): void;
  dismissFamily(): void;
  dismissGreat(): void;
  closeDay(newsId: Id): void;
  dismissWork(key: string): void;
  dismissRules(): void;
  /** Drops the game under way, as it is, and goes to the screen for a new one or to the first one. */
  leaveGame(to?: 'newGame' | 'title'): void;
  /**
   * From a real world of the player's, if `packId` says which. Rejects if the world could not be
   * created, or with `StorageError('tooManyGames')`, or with `PackError('missing')` if there is no such file.
   */
  startGame(name: string, seed: number, player: PlayerSetup | null, packId?: string | null): Promise<void>;
  /** Goes on, as a new game, from a world that exists already; rejects if it cannot be opened. */
  loadGame(name: string, world: World | Blob): Promise<void>;
  /**
   * Opens a stored save in place of the game under way, if any, which stays as it was if
   * something goes wrong. Returns why it did, which is also in `loadProblem`.
   */
  loadSave(gameId: string, slot: Slot): Promise<Refusal | null>;
  /** The same for the save of the game made last. */
  resume(gameId: string): Promise<Refusal | null>;
  /**
   * Saves the running game in a place of the player's choice; returns why it did not. `expected` is
   * when the save now in that place was made, or null if it is empty: anything else is not replaced.
   */
  saveTo(slot: Exclude<Slot, 'auto'>, label: string, expected: number | null): Promise<Refusal | null>;
  /** Deletes a save of any game; returns why it did not. */
  deleteSave(gameId: string, slot: Slot): Promise<Refusal | null>;
  /** Deletes a game and its saves. The running one is left only once it is gone. */
  deleteGame(gameId: string): Promise<Refusal | null>;
  /** Saves without asking anything, or goes where the player can choose the place. */
  quickSave(): Promise<void>;
  /** Has the browser download the running game. One that cannot be saved is refused: `saveProblem` then says why. */
  exportGame(): Promise<Refusal | null>;
  /**
   * The same with a marked copy that can be neither played nor stored, whatever is wrong with the game.
   * If it does not come, `copyProblem` says why; if there is no answer at all, the game counts as stopped.
   */
  exportDamaged(): Promise<void>;
  tellDone(done: Done | null): void;
  /** Asks for the marks of the companies born since they were last told, for one of them is on show. */
  askMark(id: Id): void;
}

const AT_TOP: KeptScroll = { key: '', top: 0 };

const FIRST_MARKET: MarketState = {
  filter: {},
  sort: { by: 'valuation', dir: 'desc' },
  scroll: AT_TOP,
};

const FIRST_NEWS: NewsState = { group: 'all', scroll: AT_TOP };
const FIRST_PEOPLE: PeopleState = { group: 'all', sort: 'opinion', scroll: AT_TOP };
const FIRST_RANKINGS: RankingsState = { persons: AT_TOP, companies: AT_TOP, groups: AT_TOP, fame: AT_TOP };

/** What changes from one game to the next. */
const NO_GAME = {
  client: null, gameName: '', identities: null, marks: null, faces: new Map() as ReadonlyMap<Id, KnownFace>, traitsReach: null as RulesView['traits'] | null, hasPublicLife: null as boolean | null, mySex: null as 'm' | 'f' | null, hasPlayer: false, header: null, speed: 0, lastSpeed: 7, hasRun: false,
  stoppedToDecide: false, stoppedForRound: false, roundNews: [], stoppedForBid: false, bidNews: [], seatNews: [],
  stoppedForWork: false, offerNews: [], setbackNews: [], cardNews: [], familyNews: [], greatNews: [], closedDays: [], workNews: [], rulesNews: false,
  crash: null,
  keeper: null, autosave: null, gameId: null, saving: 'idle', savingByHand: false, saveProblem: null, copyProblem: null, isTaken: false, lastSlot: null,
  crisisNote: null,
  done: null, loadProblem: null,
  params: {}, landsOn: null, justRetired: null as HeirDayView | null, market: FIRST_MARKET, news: FIRST_NEWS, rankings: FIRST_RANKINGS, people: FIRST_PEOPLE, dealsTab: 'rounds', commands: 0,
} as const;

/** Written in the browser's history, where the screens of earlier games also remain. */
interface Visit {
  game: number;
  screen: Screen;
  params: Params;
}
let game = 0;

const PATHS: Record<Screen, string> = {
  title: '',
  newGame: '',
  overview: 'panoramica',
  portfolio: 'portafoglio',
  deals: 'operazioni',
  decisions: 'decisioni',
  character: 'personaggio',
  career: 'carriera',
  found: 'fonda',
  market: 'mercato',
  company: 'azienda',
  news: 'notizie',
  sectors: 'settori',
  rankings: 'classifiche',
  games: 'partite',
  person: 'persona',
  people: 'persone',
  family: 'famiglia',
  group: 'gruppo',
  foundHolding: 'fonda-holding',
  publicLife: 'vita-pubblica',
};

/** The address of a screen. Only for show: after a reload the player starts from the list of games. */
export function hrefOf(screen: Screen, params: Params = {}): string {
  const shown = screen === 'person' || screen === 'family' ? params.personId : params.companyId;
  const id = shown === undefined ? '' : `/${shown}`;
  return `#/${PATHS[screen]}${id}`;
}

export const useStore = create<State>()((set, get) => ({
  ...NO_GAME,
  loading: false,
  screen: 'title',

  go(screen, params = {}, { instead = false } = {}) {
    // The screens before the game are not places to go back to.
    if (get().client !== null) {
      visit(screen, params, instead);
    }
    set({
      screen,
      params,
      // The page of the company, or the list of them all, says more than the notice.
      roundNews: get().roundNews.filter((r) =>
        screen !== 'decisions' && !(screen === 'company' && r.companyId === params.companyId)),
      // The page of the company shows its board.
      seatNews: get().seatNews.filter((s) => !(screen === 'company' && s.companyId === params.companyId)),
      // The list of the bids says more than the notice.
      ...(screen === 'deals' && { bidNews: [] }),
      // So do the career for the offers, and the decisions for the setbacks.
      ...(screen === 'career' && { offerNews: [], workNews: get().workNews.filter((n) => ABOUT_COMPANY.includes(n.kind) || isBuyoutTold(n)) }),
      ...(screen === 'family' && { familyNews: [], greatNews: [] }),
      ...(screen === 'decisions' && { setbackNews: [], cardNews: [], workNews: get().workNews.filter((n) => n.kind !== 'told' || (isBuyoutTold(n) && n.news.data.how !== 'asked')) }),
      ...(screen === 'company' && {
        workNews: get().workNews.filter((n) => !(ABOUT_COMPANY.includes(n.kind) && 'companyId' in n && n.companyId === params.companyId) && !(n.kind === 'told' && isBuyoutTold(n) && n.news.companyId === params.companyId)),
      }),
    });
  },

  keepSearch(search) {
    const { screen, params: { search: before, ...params }, client } = get();
    if (client === null || (search === null && before === undefined)) return;
    const next = search === null ? params : { ...params, search };
    visit(screen, next, true);
    set({ params: next });
  },

  setSpeed(speed) {
    const { client, crash } = get();
    if (client === null || crash !== null) return;
    client.setSpeed(speed);
    if (speed !== 0) get().autosave?.resumed();
    else if (get().speed !== 0) get().autosave?.paused();
    if (speed === 0) {
      set({ speed });
      return;
    }
    set({ speed, lastSpeed: speed, hasRun: true, stoppedToDecide: false, stoppedForBid: false });
    if (get().stoppedForWork) {
      set({
        stoppedForWork: false, workNews: get().workNews.filter((n) => !n.stopped),
        offerNews: get().offerNews.map((offer) => ({ ...offer, stopped: false })),
        cardNews: get().cardNews.map((card) => ({ ...card, stopped: false })),
        familyNews: get().familyNews.map((ask) => ({ ...ask, stopped: false })),
        greatNews: get().greatNews.map((day) => ({ ...day, stopped: false })),
      });
    }
    // Going on is an answer to what stopped time, not to what was said while it ran.
    // A reminder is not said again, so it stays.
    if (get().stoppedForRound) {
      set({ stoppedForRound: false, roundNews: get().roundNews.filter((r) => r.stage !== 'opened') });
    }
  },

  togglePause() {
    const { speed, lastSpeed, setSpeed } = get();
    setSpeed(speed === 0 ? lastSpeed : 0);
  },

  holdTime() {
    const { client, speed } = get();
    if (client === null || speed === 0) return () => {};
    // Not a pause of the player's: the automatic save may be what they are about to go back to.
    client.setSpeed(0);
    set({ speed: 0 });
    return () => {
      // What arrived meanwhile keeps time stopped.
      const { stoppedToDecide, stoppedForRound, stoppedForBid, stoppedForWork } = get();
      const isStopped = stoppedToDecide || stoppedForRound || stoppedForBid || stoppedForWork;
      if (get().client === client && !isStopped) get().setSpeed(speed);
    };
  },

  dismissNotice() {
    set({ stoppedToDecide: false });
  },

  dismissRounds(roundIds) {
    set({ roundNews: get().roundNews.filter((r) => !roundIds.includes(r.roundId)) });
  },

  dismissBids() {
    set({ bidNews: [] });
  },

  setMarket(change) {
    set({ market: { ...get().market, ...change } });
  },

  setNews(change) {
    set({ news: { ...get().news, ...change } });
  },

  setRankings(change) {
    set({ rankings: { ...get().rankings, ...change } });
  },

  setPeople(change) {
    set({ people: { ...get().people, ...change } });
  },

  setDealsTab(tab) {
    set({ dealsTab: tab });
  },

  dismissRules() {
    set({ rulesNews: false });
  },

  dismissSeat(companyId) {
    set({ seatNews: get().seatNews.filter((s) => s.companyId !== companyId) });
  },

  dismissOffers() {
    set({ offerNews: [] });
  },

  dismissSetbacks() {
    set({ setbackNews: [] });
  },

  dismissCards() {
    set({ cardNews: [] });
  },

  dismissFamily() {
    set({ familyNews: [] });
  },

  dismissGreat() {
    set({ greatNews: [] });
  },

  closeDay(newsId) {
    set({ closedDays: [...get().closedDays, newsId], greatNews: get().greatNews.filter((day) => day.newsId !== newsId) });
  },

  dismissWork(key) {
    set({ workNews: get().workNews.filter((n) => n.key !== key) });
  },

  async run(command, how) {
    const result = await carryOut(command, how);
    return result.ok ? null : result.error;
  },

  async found(command) {
    const result = await carryOut(command);
    if (!result.ok) return { refusal: result.error };
    if (result.companyId === undefined) return { refusal: 'failed' };
    set({ landsOn: result.companyId });
    return { companyId: result.companyId };
  },

  leaveGame(to = 'newGame') {
    closeGame();
    set({ ...NO_GAME, screen: to });
    void refreshLibrary();
  },

  async startGame(name, seed, player, packId = null) {
    const source = await sourceOf(packId);
    const simulation = await startSimulation((client) => client.newGame({ seed, source }, player));
    await openNew(name, simulation, player !== null);
  },

  async loadGame(name, world) {
    const simulation = await startSimulation((client) => client.load(world));
    await openNew(name, simulation, (await playerIn(simulation)) !== null);
  },

  async loadSave(gameId, slot) {
    if (get().loading) return null;
    set({ loading: true, loadProblem: null });
    const { keeper: before, autosave } = get();
    // The game under way stays in this tab, whichever of its saves is opened.
    const isSame = before !== null && before.gameId === gameId;
    let keeper = isSame ? before : null;
    try {
      const { games } = useLibrary.getState();
      const name = games?.find((g) => g.id === gameId)?.name ?? '';
      keeper ??= await Keeper.of(name, gameId, onTaken);
      // What is being written now must not land after the save is read.
      await autosave?.settled();
      const file = await readPacked(gameId, slot);
      const simulation = await startSimulation((client) => client.load(file));
      const player = await playerIn(simulation);
      // Another tab may have answered only now.
      if (keeper.isTaken) {
        simulation.client.close();
        throw new OpenElsewhereError();
      }
      const isSolvent = player !== null && player.cash >= 0 && player.negativeMonths === 0;
      const meta = savesOf(gameId).find((s) => s.slot === slot);
      show(simulation, keeper, player !== null, {
        from: slot,
        months: player?.negativeMonths ?? 0,
        save: !isSolvent
          ? null
          : slot === 'auto' && meta !== undefined
            ? { data: await file.arrayBuffer(), dateIso: meta.dateIso, savedAt: meta.savedAt }
            : 'opened',
      });
      return null;
    } catch (error) {
      if (!isSame) keeper?.release();
      const why = refusalOf(error, 'loadFailed');
      set({ loadProblem: { gameId, slot, why } });
      // It is said there, next to the other saves of the game.
      if (get().client !== null && get().screen !== 'games') get().go('games');
      if (why === 'saveNotFound') void refreshLibrary();
      return why;
    } finally {
      set({ loading: false });
    }
  },

  async resume(gameId) {
    const newest = newestOf(savesOf(gameId));
    return newest === undefined ? 'saveNotFound' : get().loadSave(gameId, newest.slot);
  },

  async saveTo(slot, label, expected) {
    const { client, keeper, autosave } = get();
    if (client === null || keeper === null || autosave === null) return 'saveFailed';
    const mark = autosave.mark();
    set({ savingByHand: true });
    try {
      const packed = await client.pack();
      await keeper.write(slot, packed, label, expected);
      autosave.kept(slot, { ...mark, day: packed.day });
    } catch (error) {
      const why = refusalOf(error);
      // What the player is asked next must be about what is there now.
      if (get().client === client) set({ savingByHand: false, ...(isUnfit(why) && { saveProblem: why }) });
      await refreshLibrary();
      return why;
    }
    if (get().client === client) set({ savingByHand: false });
    await refreshLibrary();
    if (get().client === client) {
      set({ lastSlot: slot, saveProblem: null, gameId: keeper.gameId, done: { kind: 'saved', slot } });
    }
    return null;
  },

  async deleteSave(gameId, slot) {
    // The game about to open would believe that what it was opened from is still there.
    if (get().loading) return 'loading';
    const { keeper, autosave } = get();
    if (keeper === null || autosave === null || keeper.gameId !== gameId) return removeSave(gameId, slot);
    if (await keeper.isShared()) return 'openElsewhere';
    // No automatic save may land between the deletion and the note taken of it.
    const letGo = autosave.hold();
    await autosave.settled();
    const why = await removeSave(gameId, slot, true);
    if (why === null) {
      autosave.dropped(slot);
      // Always told, for what is said of the saves depends on `autosave`.
      if (get().keeper === keeper) set({ lastSlot: get().lastSlot === slot ? null : get().lastSlot });
    }
    letGo();
    return why;
  },

  async deleteGame(gameId) {
    if (get().loading) return 'loading';
    const { keeper, autosave } = get();
    if (keeper === null || autosave === null || keeper.gameId !== gameId) return removeGame(gameId);
    if (await keeper.isShared()) return 'openElsewhere';
    const letGo = autosave.hold();
    await autosave.settled();
    const why = await removeGame(gameId, true);
    // Until then the player goes on with it, as if nothing had been asked.
    if (why !== null) letGo();
    else if (get().keeper === keeper) get().leaveGame('title');
    return why;
  },

  async quickSave() {
    const { client, crash, header, gameId, lastSlot } = get();
    if (client === null || crash !== null) return;
    if (header?.gameOver === true) {
      // The end is worth keeping only if the player says where: a good save must not make room for it.
      get().go('games');
      return;
    }
    const underWay = quickSaves.get(client);
    if (underWay !== undefined) {
      // It may have missed what the player did just before asking.
      underWay.again = true;
      return;
    }
    const quick = { again: false };
    quickSaves.set(client, quick);
    let saves: SaveMeta[];
    try {
      // Read now: a place must not be taken for free because the list on show is old.
      saves = gameId === null ? [] : await listSaves(gameId);
    } catch (error) {
      quickSaves.delete(client);
      if (get().client === client) set({ saveProblem: refusalOf(error, 'slotsUnreadable') });
      return;
    }
    const places = Array.from({ length: MAX_MANUAL }, (_, i) => i + 1);
    const slot = lastSlot ?? places.find((n) => !saves.some((s) => s.slot === n));
    if (slot === undefined) {
      quickSaves.delete(client);
      get().go('games');
      set({ done: { kind: 'chooseSlot' } });
      return;
    }
    const old = saves.find((s) => s.slot === slot);
    const why = await get().saveTo(slot as Exclude<Slot, 'auto'>, old?.label ?? '', old?.savedAt ?? null);
    quickSaves.delete(client);
    if (get().client !== client) return;
    // If something else has just taken the place, there may be another.
    if (why === 'slotChanged') set({ lastSlot: null });
    if (why === 'slotChanged' || (why === null && quick.again)) await get().quickSave();
    else if (why !== null) set({ saveProblem: why });
  },

  async exportGame() {
    const { client, gameName } = get();
    if (client === null) return 'failed';
    try {
      const { data, dateIso } = await client.pack();
      download(data, gameName, dateIso);
    } catch (error) {
      const why = refusalOf(error, 'failed');
      if (isUnfit(why) && get().client === client) set({ saveProblem: why });
      return why;
    }
    set({ done: { kind: 'exported', hasRealNames: get().identities !== null } });
    return null;
  },

  async exportDamaged() {
    const { client, gameName } = get();
    if (client === null) return;
    set({ copyProblem: null });
    let timer: ReturnType<typeof setTimeout> | undefined;
    const silence = new Promise<null>((resolve) => (timer = setTimeout(() => resolve(null), RESCUE_MS)));
    try {
      const copy = await Promise.race([client.rescue(), silence]);
      if (get().client !== client) return;
      if (copy === null) {
        // Nothing that is still waiting for the simulation may keep the player from leaving it.
        set({ copyProblem: 'noAnswer' });
        stopForGood(client, it.app.noAnswer);
        client.abandon();
        return;
      }
      downloadDamaged(copy, gameName);
      set({ done: { kind: 'done', text: it.save.damaged.copied } });
    } catch (error) {
      console.warn(error);
      if (get().client === client) set({ copyProblem: 'failed' });
    } finally {
      clearTimeout(timer);
    }
  },

  tellDone(done) {
    set({ done });
  },

  askMark(id) {
    const { client, marks } = get();
    // What is under way tells of many; whoever is still missing after it asks again.
    if (client === null || marks === null || isMarkTold(marks, id) || askingMarks.has(client)) return;
    askingMarks.add(client);
    client.query<MarksView>('marks', marks.upTo).then((more) => {
      askingMarks.delete(client);
      // Those of now: a logo may have changed while it answered.
      if (get().client === client) set({ marks: withMore(get().marks!, more, id) });
    }, () => void askingMarks.delete(client));
  },
}));

/**
 * After this long without the copy of a game, the simulation is taken for dead. Six hundred
 * megabytes, more than any save may have, take some fifteen seconds.
 */
const RESCUE_MS = 90_000;

/** The game cannot go on: from now on it is only looked at, and no longer saved. */
function stopForGood(client: SimClient, error: string): void {
  const { getState: get, setState: set } = useStore;
  // Once is enough: stopping may itself raise another error.
  if (get().crash !== null || get().client !== client) return;
  get().autosave?.stop();
  set({
    crash: error, speed: 0, stoppedToDecide: false, stoppedForRound: false, roundNews: [],
    stoppedForBid: false, bidNews: [], seatNews: [],
  });
  client.setSpeed(0);
}

/** The longest one waits for a save before something is shown. */
const KEPT_WITHIN_MS = 2_000;
/** Resolves once what has just been done is saved, or as soon as that has taken too long: nobody waits for the disk. */
export async function keptByNow(): Promise<void> {
  const { autosave } = useStore.getState();
  if (autosave === null) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([autosave.settled(), new Promise<void>((resolve) => { timer = setTimeout(resolve, KEPT_WITHIN_MS); })]);
  clearTimeout(timer);
}

/** Has the simulation do something, and brings everything on show up to date. */
async function carryOut(command: Command, { quiet = false }: { quiet?: boolean } = {}): Promise<{ ok: true; companyId?: Id } | { ok: false; error: Refusal }> {
  const { getState: get, setState: set } = useStore;
  const { client } = get();
  if (client === null) return { ok: false, error: 'failed' };
  let result: { ok: true; companyId?: Id } | { ok: false; error: Refusal };
  try {
    result = await client.command(command);
  } catch {
    result = { ok: false, error: 'failed' };
  }
  // After a refusal too: what is on show was out of date.
  if (get().client === client) {
    // Before anything is shown, so that it is not called saved.
    if (result.ok) get().autosave?.acted();
    // Whoever has had an answer has had it.
    if (result.ok && (command.c === 'nameTerms' || command.c === 'leaveTalks')) get().autosave?.atOnce();
    const { marks } = get();
    // The marks already known are not asked for again.
    if (result.ok && command.c === 'setLogo' && marks !== null) set({ marks: withLogo(marks, command.companyId, command.logo) });
    set({ commands: get().commands + 1 });
    // Somebody else is played: what is said of the player is of them, and what was asked of the one before is asked no more.
    if (result.ok && (command.c === 'chooseHeir' || command.c === 'retire')) {
      set({ mySex: null, roundNews: [], bidNews: [], seatNews: [], offerNews: [], setbackNews: [], cardNews: [], familyNews: [], workNews: [] });
      const me = await client.query<CharacterView | null>('character').catch(() => null);
      if (me !== null && get().client === client) set({ mySex: me.sex });
    }
    // They have another face from now on.
    if (result.ok && command.c === 'chooseCharacter') set({ faces: new Map() });
    // That it was short of cash is no longer how it is: its page, where they are, says what the money has changed.
    if (result.ok && command.c === 'addOwnMoney') set({ workNews: get().workNews.filter((n) => !(n.kind === 'shortOfCash' && n.companyId === command.companyId)) });
    // What is done while time is stopped would otherwise wait for the next quarter.
    if (result.ok && get().speed === 0) get().autosave?.paused();
    // The others vote the day after: time waits for the player, who has not voted by proposing.
    if (command.c === 'proposeMotion' && result.ok && !quiet) stopToDecide(client);
  }
  return result;
}

/** With another logo for that company; null gives it back the automatic one. */
function withLogo(marks: Marks, id: Id, logo: SavedShape | null): Marks {
  const known = marks.byId.get(id);
  if (known === undefined) return marks;
  const [sector, name] = known;
  return { ...marks, byId: new Map(marks.byId).set(id, logo === null ? [sector, name] : [sector, name, logo]) };
}

/** Whether whoever has that id has been told, if the world still knows them. */
export const isMarkTold = ({ upTo, upToHolding }: Pick<Marks, 'upTo' | 'upToHolding'>, id: Id): boolean => id <= (isHoldingId(id) ? upToHolding : upTo);

/** The games that have been asked for more marks and have not answered yet. */
const askingMarks = new WeakSet<SimClient>();

/** With the companies told now. `wanted` was already in the world: up to it nobody else will come. */
function withMore({ byId, upTo, upToHolding }: Pick<Marks, 'byId' | 'upTo' | 'upToHolding'>, { seed, sectors, companies }: MarksView, wanted: Id): Marks {
  const last = (which: (id: Id) => boolean) => companies.reduce((most, [id]) => (which(id) ? Math.max(most, id) : most), which(wanted) ? wanted : 0);
  return {
    seed, sectors,
    byId: new Map([...byId, ...companies.map(([id, ...rest]) => [id, rest] as const)]),
    upTo: Math.max(upTo, last((id) => !isHoldingId(id))), upToHolding: Math.max(upToHolding, last(isHoldingId)),
  };
}

/** The saves of `quickSave` under way, by game: the keys can ask for another at any time. */
const quickSaves = new Map<SimClient, { again: boolean }>();

/** What a new world is made from. */
async function sourceOf(packId: string | null): Promise<WorldSource> {
  if (packId === null) return { kind: 'invented' };
  const pack = await readWorld(packId);
  if (pack === null) throw new PackError('missing', packId);
  return { kind: 'pack', pack };
}

/** Null when only watching. If there is no answer the simulation is closed. */
async function playerIn({ client }: Simulation): Promise<CharacterView | null> {
  try {
    return await client.query<CharacterView | null>('character');
  } catch (error) {
    client.close();
    throw error;
  }
}

/** Shows a game that is not stored yet, and stores it if the browser lets it. */
async function openNew(name: string, simulation: Simulation, hasPlayer: boolean): Promise<void> {
  const keeper = Keeper.ofNew(name, onTaken);
  try {
    await keeper.register();
  } catch (error) {
    // Any other trouble does not keep the player from playing: the first save will tell it.
    if (refusalOf(error) === 'tooManyGames') {
      simulation.client.close();
      throw error;
    }
  }
  show(simulation, keeper, hasPlayer, {
    from: null, months: 0, save: null,
  });
}

/** How a game starts here: from which save, if any, and what `CrisisWatch` needs to know. */
interface Start extends CrisisStart {
  from: Slot | null;
}

/** Puts the game on the screen, in place of the one under way. */
function show({ client, worker, header }: Simulation, keeper: Keeper, hasPlayer: boolean, start: Start): void {
  const { getState: get, setState: set } = useStore;
  const isCurrent = () => get().client === client;
  closeGame(keeper);
  worker.addEventListener('error', (e) => stopForGood(client, e.message));
  client.onTick((h, autoPaused, notices) => {
    if (!isCurrent()) return;
    // First, so that what is shown of the new day agrees with it.
    autosave.tick(h);
    // The end takes the place of any screen but that of the games, where the player goes after it.
    if (h.gameOver && get().header?.gameOver !== true && get().screen === 'games') get().go('overview');
    const hasVotes = h.pendingDecisions > h.pendingRoundIds.length + h.pendingOfferIds.length + h.pendingSetbackIds.length + h.pendingLifeIds.length + h.pendingFamily;
    set({
      header: h,
      roundNews: roundNewsOf(get().roundNews, notices, h, autoPaused),
      bidNews: bidNewsOf(get().bidNews, notices, h),
      seatNews: seatNewsOf(get().seatNews, notices),
      offerNews: stillOpen(get().offerNews, notices.flatMap((n) => (n.kind === 'jobOffer' ? n.offers.map((o) => ({ ...o, stopped: autoPaused && n.stops })) : [])), (o) => o.offerId, h.pendingOfferIds),
      setbackNews: stillOpen(get().setbackNews, notices.flatMap((n) => (n.kind === 'setback' ? n.setbacks : [])), (s) => s.setbackId, h.pendingSetbackIds),
      cardNews: stillOpen(get().cardNews, notices.flatMap((n) => (n.kind === 'life' ? n.cards.map((c) => ({ ...c, stopped: autoPaused && n.stops })) : [])), (c) => c.cardId, h.pendingLifeIds),
      familyNews: familyNewsOf(get().familyNews, notices, h, autoPaused),
      greatNews: greatNewsOf(get().greatNews, notices, autoPaused),
      workNews: workNewsOf(get().workNews, notices, autoPaused),
      ...(h.newRules === true && get().header?.newRules !== true && { rulesNews: true }),
      ...(!hasVotes && { stoppedToDecide: false }),
    });
    if (autoPaused) stop(client, notices);
    if (notices.some((n) => n.kind === 'round')) {
      // With time stopped there may be no other day to take it away.
      const prune = () => {
        const { roundNews, header } = get();
        if (isCurrent() && header !== null) set({ roundNews: roundNewsOf(roundNews, [], header) });
      };
      setTimeout(prune, READING_MS);
      setTimeout(prune, LASTING_MS);
    }
    if (notices.some((n) => n.kind === 'seat')) {
      // News, not a question: it goes by itself, even if no more days pass. The news list still tells of it.
      setTimeout(() => isCurrent() && set({ seatNews: seatNewsOf(get().seatNews, []) }), LASTING_MS);
    }
    if (notices.some((n) => WORK_NEWS.includes(n.kind))) {
      setTimeout(() => isCurrent() && set({ workNews: workNewsOf(get().workNews, []) }), LASTING_MS);
    }
    if (hasPlayer) crisis.tick(h);
  });
  const first = header();
  const crisis = new CrisisWatch({
    months: async () => (await client.query<CharacterView | null>('character'))?.negativeMonths ?? null,
    keep: async (save) => {
      const isKept = await keeper.keep(save, it.save.crisisLabel);
      await refreshLibrary();
      return isKept;
    },
    hasSaveUpTo: (dateIso) => savesOf(keeper.gameId).some((s) =>
      // A copy of ours is from before a crisis by its making, though the day it began is not known.
      s.dateIso <= dateIso || (s.label === it.save.crisisLabel && s.dateIso < first.dateIso)),
    report: (crisisNote) => isCurrent() && set({ crisisNote }),
  }, start, first);
  const autosave = new Autosave({
    pack: () => client.pack(),
    write: async (packed) => {
      const { dateIso, savedAt } = await keeper.write('auto', packed, '');
      crisis.saved(packed, { data: packed.data, dateIso, savedAt });
      await refreshLibrary();
    },
    report: (r) => isCurrent() && set({ ...reported(r), gameId: keeper.gameId }),
  }, first, start.from);
  game += 1;
  set({
    ...NO_GAME, client, gameName: keeper.name, hasPlayer, header: first, keeper, autosave, gameId: keeper.gameId,
    rulesNews: first.newRules === true,
  });
  // They never change during a game. Without them it is only the marks that are missing. Asked before
  // anything the screens ask, so that they are there with the first names.
  const marked = client.query<MarksView | undefined>('marks', 0).catch(() => undefined);
  client.query<IdentitiesView | null>('identities').then(async (identities) => {
    const marks = await marked;
    if (isCurrent()) set({ identities: identities ?? null, marks: marks === undefined ? null : withMore({ byId: new Map(), upTo: 0, upToHolding: 0 }, marks, 0) });
  }).catch(() => {});
  get().go(hasPlayer ? 'overview' : 'market');
  if (hasPlayer) crisis.begin();
  if (start.from === null) autosave.begin();
}

function reported(r: SaveReport): Partial<State> {
  if (r.phase === 'failed') return { saving: 'idle', saveProblem: r.why };
  // The reason stays in view until a save goes well.
  return r.phase === 'saved' ? { saving: 'saved', saveProblem: null } : { saving: r.phase };
}

/** Ends the worker of the game under way, and gives up its place unless the next game needs it. */
function closeGame(next?: Keeper): void {
  const { client, keeper, autosave } = useStore.getState();
  autosave?.stop();
  client?.close();
  if (keeper !== next) keeper?.release();
}

/** For the game on show only: one still being opened is refused by `loadSave`. */
function onTaken(keeper: Keeper): void {
  if (useStore.getState().keeper !== keeper) return;
  useStore.getState().autosave?.stop();
  useStore.setState({ isTaken: true });
}

/** Saves the game, if there is time, when the player leaves the page. Returns the function that stops it. */
export function saveOnLeaving(): () => void {
  const onLeave = () => void useStore.getState().autosave?.leaving();
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') onLeave();
    // Another tab may have changed the games.
    else void refreshLibrary();
  };
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', onLeave);
  return () => {
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', onLeave);
  };
}

/** Says why time has stopped. */
function stop(client: SimClient, notices: TickNotice[]): void {
  // Until it is said as whom to go on, and after: whoever comes next begins with time standing still.
  if (notices.some((n) => n.kind === 'passing')) {
    client.setSpeed(0);
    useStore.setState({ speed: 0 });
  }
  if (notices.some((n) => n.kind === 'decision')) stopToDecide(client);
  if (notices.some((n) => n.kind === 'round' && n.stage === 'opened')) {
    client.setSpeed(0);
    useStore.setState({ speed: 0, stoppedForRound: true });
  }
  if (notices.some((n) => n.kind === 'bid')) {
    client.setSpeed(0);
    useStore.setState({ speed: 0, stoppedForBid: true });
  }
  if (notices.some((n) => ((n.kind === 'jobOffer' || n.kind === 'life' || n.kind === 'family' || n.kind === 'greatDay') && n.stops) || n.kind === 'setback' || toldOf(n).some(stopsForWork))) {
    client.setSpeed(0);
    useStore.setState({ speed: 0, stoppedForWork: true });
  }
}

/** What is still to be told of what waits for an answer, with what the day has brought. */
function stillOpen<T>(before: readonly T[], fresh: T[], idOf: (item: T) => Id, open: Id[]): readonly T[] {
  if (before.length + fresh.length === 0) return before;
  return [...before.filter((b) => !fresh.some((f) => idOf(f) === idOf(b))), ...fresh].filter((item) => open.includes(idOf(item)));
}

/** At most so many are told at once: with time running fast they would fill the page. All of them are in the news. */
const MAX_GREAT_NEWS = 3;
/** These wait to be read, whether they have stopped time or not. What the player has just done is told where they are: a wedding of their own, an adoption. */
function greatNewsOf(before: readonly GreatNews[], notices: TickNotice[], autoPaused: boolean): readonly GreatNews[] {
  const fresh = notices.flatMap((n) => (n.kind === 'greatDay' ? n.days.map((day) => ({ ...day, stopped: autoPaused && n.stops })) : [])).filter(({ kind, how }) => kind !== 'myWedding' && how !== 'adopted');
  return fresh.length === 0 ? before : [...before, ...fresh].slice(-MAX_GREAT_NEWS);
}

/** The same for the family, which is answered on its own page: what waits there is counted, not named. */
function familyNewsOf(before: readonly FamilyAskNews[], notices: TickNotice[], today: Header, autoPaused: boolean): readonly FamilyAskNews[] {
  const fresh = notices.flatMap((n) => (n.kind === 'family' ? n.asks.map((ask) => ({ ...ask, stopped: autoPaused && n.stops })) : []));
  if (today.pendingFamily === 0) return before.length === 0 ? before : [];
  return fresh.length === 0 ? before : [...before.filter((b) => (b.untilIso === null || b.untilIso >= today.dateIso) && !fresh.some((f) => f.kind === b.kind && f.person.id === b.person.id)), ...fresh];
}

const WORK_NEWS: TickNotice['kind'][] = ['postLost', 'applicationAnswered', 'overload', 'shortOfCash', 'failed', 'execLet', 'purchaseEnded', 'faceSaid', 'faceUnpaid', 'faceDropped', 'courseEnded', 'traitGained', 'lifeNews', 'buyout'];
/** What the page of a company says more of than the notice, and that of the career nothing. */
const ABOUT_COMPANY: WorkNews['kind'][] = ['shortOfCash', 'failed', 'execLet', 'faceSaid', 'faceUnpaid', 'faceDropped'];
/** At most so many are told at once: the rest is in the news. */
const MAX_WORK_NEWS = 4;

/** What comes of a choice of theirs, or of what they ask of somebody, is said where they have just made it. */
const isTold = ({ kind, data }: NewsView) => kind !== 'approached' && data.by !== 'player' && !(kind === 'courtshipEnded' && data.why === 'player')
  // Of these it is asked what to do.
  && kind !== 'proposalReceived' && kind !== 'marriageCold';

/** Whoever has resigned knows it. */
const isNews = ({ how }: { how: LeaveHow }) => how !== 'resigned';

function toldOf(notice: TickNotice): (WorkNews extends infer N ? N extends WorkNews ? Omit<N, 'at' | 'stopped'> : never : never)[] {
  switch (notice.kind) {
    case 'postLost':
      return notice.posts.filter(isNews).map((post) => ({ ...post, kind: 'postLost', key: `lost ${post.companyId} ${post.post} ${post.area}` }));
    case 'applicationAnswered':
      return notice.answers.map((answer) => ({ ...answer, kind: 'answer', key: `answer ${answer.companyId} ${answer.post} ${answer.area}` }));
    case 'overload':
      return [{ kind: 'overload', focus: notice.focus, key: 'overload' }];
    case 'shortOfCash':
      return notice.companies.map((company) => ({ ...company, kind: 'shortOfCash', key: `cash ${company.companyId}` }));
    case 'failed':
      return notice.companies.map((company) => ({ ...company, kind: 'failed', key: `failed ${company.companyId}` }));
    case 'execLet':
      return notice.people.map((one) => ({ ...one, kind: 'execLet', key: `let ${one.companyId} ${one.area}` }));
    case 'purchaseEnded':
      return notice.purchases.map((purchase) => ({ ...purchase, kind: 'purchase', key: `purchase ${purchase.companyId} ${purchase.targetId}` }));
    case 'faceSaid':
      return notice.faces.map((one) => ({ ...one, kind: 'faceSaid', key: `said ${one.companyId} ${one.personId}` }));
    case 'faceUnpaid':
      return notice.faces.map((one) => ({ ...one, kind: 'faceUnpaid', key: `unpaid ${one.companyId} ${one.personId}` }));
    case 'faceDropped':
      return notice.faces.map((one) => ({ ...one, kind: 'faceDropped', key: `dropped ${one.companyId}` }));
    case 'courseEnded':
      return [{ kind: 'course', end: notice.course, key: 'course' }];
    case 'traitGained':
      return [{ kind: 'trait', trait: notice.trait, why: notice.why, key: `trait ${notice.trait}` }];
    case 'lifeNews':
      return notice.rows.filter(isTold).map((news) => ({ kind: 'told', news, key: `told ${news.id}` }));
    case 'buyout':
      return notice.rows.map((news) => ({ kind: 'told', news, key: `buyout ${news.companyId}` }));
    default:
      return [];
  }
}

/** What has come of a price named in a holding of theirs, or one that is for them to answer. */
export const isBuyoutTold = (news: { kind: string; news?: NewsView }): boolean => news.kind === 'told' && news.news?.kind === 'buyoutNamed';

/** What there is still time to do something about. */
export const isWarning = ({ kind }: Pick<NewsView, 'kind'>): boolean => kind === 'taxShort' || kind === 'lineEnds';

/** What of it is worth stopping for: the game stops for the same (`alertsOf`). */
const stopsForWork = (news: ReturnType<typeof toldOf>[number]): boolean =>
  isBuyoutTold(news) || (news.kind === 'told' && isWarning(news.news)) || news.kind === 'postLost' || news.kind === 'shortOfCash' || news.kind === 'failed' || (news.kind === 'answer' && news.outcome === 'accepted');

/** The companies whose money is no longer for the player to think of: they have failed, or somebody else leads them from today. */
const settledToday = (notices: TickNotice[]): Set<Id> => new Set(notices.flatMap((notice) => {
  if (notice.kind === 'failed') return notice.companies.map(({ companyId }) => companyId);
  return notice.kind === 'postLost' ? notice.posts.filter(({ post }) => post === 'ceo').map(({ companyId }) => companyId) : [];
}));

/** The same for the news of their work as for the seats; what stopped time stays until the player goes on, or until it is so no more. */
function workNewsOf(before: readonly WorkNews[], notices: TickNotice[], autoPaused = false): readonly WorkNews[] {
  const now = Date.now();
  const settled = settledToday(notices);
  const holds = (news: ReturnType<typeof toldOf>[number]) => news.kind !== 'shortOfCash' || !settled.has(news.companyId);
  const fresh = notices.flatMap(toldOf).filter(holds)
    .map((news) => ({ ...news, at: now, stopped: autoPaused && stopsForWork(news) }) as WorkNews);
  const kept = before.filter((n) => holds(n) && !fresh.some((f) => f.key === n.key) && (n.stopped || now - n.at < LASTING_MS));
  if (fresh.length === 0 && kept.length === before.length) return before;
  return [...kept, ...fresh].slice(-MAX_WORK_NEWS);
}

/** The bids still to be told of, with those of the day: only as long as they await an answer. */
function bidNewsOf(before: readonly BidAlert[], notices: TickNotice[], today: Header): BidAlert[] {
  const fresh = notices.flatMap((n) => (n.kind === 'bid' ? n.bids : []));
  const isOld = (b: BidAlert) => fresh.some((f) => f.bidId === b.bidId);
  return [...before.filter((b) => !isOld(b)), ...fresh].filter((b) => today.pendingBidIds.includes(b.bidId));
}

/** At most this many seats are told at once: the rest is in the news. */
const MAX_SEAT_NEWS = 3;

/**
 * The seats still to be told of, with those of the day: the latest about a company takes the place
 * of the one before, and what was told long enough ago goes.
 */
function seatNewsOf(before: readonly SeatNews[], notices: TickNotice[]): readonly SeatNews[] {
  const now = Date.now();
  const fresh = notices.flatMap((n) => (n.kind === 'seat' ? n.changes : []));
  const isOld = (s: SeatAlert) => fresh.some((f) => f.companyId === s.companyId);
  const kept = before.filter((s) => !isOld(s) && now - s.at < LASTING_MS);
  // Nothing new and nothing gone: the same list, so that nothing is drawn again.
  if (fresh.length === 0 && kept.length === before.length) return before;
  const latest = fresh.filter((f, i) => !fresh.some((g, j) => j > i && g.companyId === f.companyId));
  return [...kept, ...latest.map((f) => ({ ...f, at: now }))].slice(-MAX_SEAT_NEWS);
}

/** Said to the worker even if it has stopped: the player may have changed the speed meanwhile. */
function stopToDecide(client: SimClient): void {
  client.setSpeed(0);
  useStore.setState({ speed: 0, stoppedToDecide: true });
}

/**
 * What is still to be said of the rounds, with the news of the day: of those that wait for
 * the player, and for a while of those that have closed without them. `autoPaused` is of
 * the day of the notices: only an opening stops time.
 */
function roundNewsOf(
  before: readonly RoundNews[], notices: TickNotice[], today: Header, autoPaused = false,
): RoundNews[] {
  const now = Date.now();
  const fresh = notices.flatMap((n) =>
    n.kind === 'round'
      ? n.rounds.map((r) => ({ ...r, stage: n.stage, at: now, stopped: autoPaused && n.stage === 'opened' }))
      : []);
  const isOld = (r: RoundNews) => fresh.some((f) => f.roundId === r.roundId);
  return [...before.filter((r) => !isOld(r)), ...fresh].filter((r) =>
    (today.pendingRoundIds.includes(r.roundId) && (r.stopped || now - r.at < LASTING_MS))
    || (today.dateIso >= r.closesIso && now - r.at < READING_MS));
}

function visit(screen: Screen, params: Params, instead = false): void {
  const state: Visit = { game, screen, params };
  if (instead) history.replaceState(state, '', hrefOf(screen, params));
  else history.pushState(state, '', hrefOf(screen, params));
}

/**
 * Makes the browser's back button move between screens. Going back past the first
 * one would lose the game, so it stays where it is. Returns the function that stops it.
 */
export function followHistory(): () => void {
  const onPop = (e: PopStateEvent) => {
    const { client, screen, params } = useStore.getState();
    if (client === null) return;
    const target = e.state as Visit | null;
    if (target?.game !== game) visit(screen, params);
    else useStore.setState({ screen: target.screen, params: target.params });
  };
  window.addEventListener('popstate', onPop);
  return () => window.removeEventListener('popstate', onPop);
}
