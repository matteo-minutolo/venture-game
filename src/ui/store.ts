/** The state of the interface: the running game, the time controls and the screen on show. */
import { create } from 'zustand';
import type { CompanyFilter, CompanySort, Header } from '../engine/viewTypes';
import type { Command, Id, PlayerSetup, World } from '../engine/types';
import { MAX_MANUAL, readPacked } from '../storage/saves';
import type { Slot } from '../storage/saves';
import type { SimClient } from '../worker/client';
import type { Speed } from '../worker/protocol';
import { Autosave } from './autosave';
import type { SaveReport } from './autosave';
import { Keeper } from './keeper';
import { download, newestOf, refreshLibrary, savesOf, useLibrary } from './library';
import { refusalOf } from './refusals';
import type { Refusal } from './refusals';
import { startSimulation } from './simulation';
import type { Simulation } from './simulation';

export type { Refusal } from './refusals';

export type Screen =
  | 'title' | 'newGame' | 'overview' | 'portfolio' | 'market' | 'company' | 'deals' | 'decisions'
  | 'news' | 'rankings' | 'character' | 'games';

/** What the list of operations can show. */
export type DealsTab = 'rounds' | 'subscriptions' | 'offers' | 'listings';

/** The kinds of news the player can choose to see. */
export type NewsGroup = 'all' | 'births' | 'capital' | 'deals' | 'exchange' | 'ends';

/** How far down a list was left, and which list it was: another choice of rows starts at the top. */
export interface KeptScroll {
  key: string;
  top: number;
}

export interface Params {
  companyId?: Id;
  /** The vote to bring into view. */
  motionId?: Id;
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

/** A save that could not be opened. */
export interface LoadProblem {
  gameId: string;
  slot: Slot;
  why: Refusal;
}

/** Something that has just been done, said for a moment. */
export type Done =
  | { kind: 'saved'; slot: number } | { kind: 'exported' } | { kind: 'chooseSlot' } | { kind: 'imported'; name: string };

interface State {
  client: SimClient | null;
  gameName: string;
  /** Where the running game is saved; null without one. */
  keeper: Keeper | null;
  autosave: Autosave | null;
  /** The same as in `keeper`, for the screens to follow. */
  gameId: string | null;
  saving: 'idle' | 'saving' | 'saved';
  /** Why the last save was not made; null again once one is. */
  saveProblem: Refusal | null;
  /** The running game is open in another tab as well: this one no longer saves it. */
  isTaken: boolean;
  /** The place last saved in by hand since the game was opened. */
  lastSlot: number | null;
  done: Done | null;
  /** True while a save is being opened. */
  loading: boolean;
  loadProblem: LoadProblem | null;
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
  /** The error the simulation stopped on. */
  crash: string | null;
  screen: Screen;
  params: Params;
  market: MarketState;
  news: NewsState;
  dealsTab: DealsTab;
  /** Grows with each command, so that what is on show is asked for again at once. */
  commands: number;
  go(screen: Screen, params?: Params): void;
  setSpeed(speed: Speed): void;
  /** Stops time while something is being decided; returns the function that lets it go on as before. */
  holdTime(): () => void;
  togglePause(): void;
  dismissNotice(): void;
  setMarket(change: Partial<MarketState>): void;
  setNews(change: Partial<NewsState>): void;
  setDealsTab(tab: DealsTab): void;
  /** Asks the simulation to do something; returns why it did not, or null once done. */
  run(command: Command): Promise<Refusal | null>;
  /** Drops the game under way, as it is, and goes to the screen for a new one or to the first one. */
  leaveGame(to?: 'newGame' | 'title'): void;
  /** Rejects if the world could not be created, or with `StorageError('tooManyGames')`. */
  startGame(name: string, seed: number, player: PlayerSetup | null): Promise<void>;
  /** Goes on, as a new game, from a world that exists already; rejects if it cannot be opened. */
  loadGame(name: string, world: World | Blob): Promise<void>;
  /**
   * Opens a stored save in place of the game under way, if any, which stays as it was if
   * something goes wrong. Returns why it did, which is also in `loadProblem`.
   */
  loadSave(gameId: string, slot: Slot): Promise<Refusal | null>;
  /** The same for the save of the game made last. */
  resume(gameId: string): Promise<Refusal | null>;
  /** Saves the running game in a place of the player's choice; returns why it did not. */
  saveTo(slot: Exclude<Slot, 'auto'>, label: string): Promise<Refusal | null>;
  /** Saves without asking anything, or goes where the player can choose the place. */
  quickSave(): Promise<void>;
  /** Has the browser download the running game. */
  exportGame(): Promise<Refusal | null>;
  tellDone(done: Done | null): void;
}

const AT_TOP: KeptScroll = { key: '', top: 0 };

const FIRST_MARKET: MarketState = {
  filter: {},
  sort: { by: 'valuation', dir: 'desc' },
  scroll: AT_TOP,
};

const FIRST_NEWS: NewsState = { group: 'all', scroll: AT_TOP };

/** What changes from one game to the next. */
const NO_GAME = {
  client: null, gameName: '', hasPlayer: false, header: null, speed: 0, lastSpeed: 7, hasRun: false,
  stoppedToDecide: false, crash: null,
  keeper: null, autosave: null, gameId: null, saving: 'idle', saveProblem: null, isTaken: false, lastSlot: null,
  done: null, loadProblem: null,
  params: {}, market: FIRST_MARKET, news: FIRST_NEWS, dealsTab: 'rounds', commands: 0,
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
  market: 'mercato',
  company: 'azienda',
  news: 'notizie',
  rankings: 'classifiche',
  games: 'partite',
};

/** The address of a screen. Only for show: after a reload the player starts from the list of games. */
export function hrefOf(screen: Screen, params: Params = {}): string {
  const id = params.companyId === undefined ? '' : `/${params.companyId}`;
  return `#/${PATHS[screen]}${id}`;
}

export const useStore = create<State>()((set, get) => ({
  ...NO_GAME,
  loading: false,
  screen: 'title',

  go(screen, params = {}) {
    // The screens before the game are not places to go back to.
    if (get().client !== null) {
      visit(screen, params);
    }
    set({ screen, params });
  },

  setSpeed(speed) {
    const { client, crash } = get();
    if (client === null || crash !== null) return;
    client.setSpeed(speed);
    if (speed === 0 && get().speed !== 0) get().autosave?.paused();
    set(speed === 0 ? { speed } : { speed, lastSpeed: speed, hasRun: true, stoppedToDecide: false });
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
      // A decision that arrived meanwhile keeps time stopped.
      if (get().client === client && !get().stoppedToDecide) get().setSpeed(speed);
    };
  },

  dismissNotice() {
    set({ stoppedToDecide: false });
  },

  setMarket(change) {
    set({ market: { ...get().market, ...change } });
  },

  setNews(change) {
    set({ news: { ...get().news, ...change } });
  },

  setDealsTab(tab) {
    set({ dealsTab: tab });
  },

  async run(command) {
    const { client } = get();
    if (client === null) return 'failed';
    let refusal: Refusal | null;
    try {
      const result = await client.command(command);
      refusal = result.ok ? null : result.error;
    } catch {
      refusal = 'failed';
    }
    // After a refusal too: what is on show was out of date.
    if (get().client === client) {
      set({ commands: get().commands + 1 });
      if (refusal === null) {
        get().autosave?.acted();
        // What is done while time is stopped would otherwise wait for the next quarter.
        if (get().speed === 0) get().autosave?.paused();
      }
      // The others vote the day after: time waits for the player, who has not voted by proposing.
      if (command.c === 'proposeMotion' && refusal === null) stopToDecide(client);
    }
    return refusal;
  },

  leaveGame(to = 'newGame') {
    closeGame();
    set({ ...NO_GAME, screen: to });
    void refreshLibrary();
  },

  async startGame(name, seed, player) {
    const simulation = await startSimulation((client) => client.newGame({ seed }, player));
    await openNew(name, simulation, player !== null);
  },

  async loadGame(name, world) {
    const simulation = await startSimulation((client) => client.load(world));
    await openNew(name, simulation, await hasPlayerIn(simulation));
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
      show(simulation, keeper, await hasPlayerIn(simulation), false);
      return null;
    } catch (error) {
      if (!isSame) keeper?.release();
      const why = refusalOf(error, 'loadFailed');
      set({ loadProblem: { gameId, slot, why } });
      if (why === 'saveNotFound') void refreshLibrary();
      return why;
    } finally {
      set({ loading: false });
    }
  },

  async resume(gameId) {
    const newest = newestOf(savesOf(gameId));
    const why = newest === undefined ? 'saveNotFound' : await get().loadSave(gameId, newest.slot);
    // The other saves of the game are there.
    if (why !== null && get().client !== null) get().go('games');
    return why;
  },

  async saveTo(slot, label) {
    const { client, keeper, autosave } = get();
    if (client === null || keeper === null || autosave === null) return 'saveFailed';
    const mark = autosave.mark();
    try {
      const packed = await client.pack();
      await keeper.write(slot, packed, label);
      autosave.kept({ ...mark, day: packed.day });
    } catch (error) {
      void refreshLibrary();
      return refusalOf(error);
    }
    await refreshLibrary();
    if (get().client === client) {
      set({ lastSlot: slot, saveProblem: null, gameId: keeper.gameId, done: { kind: 'saved', slot } });
    }
    return null;
  },

  async quickSave() {
    const { client, crash, gameId, lastSlot } = get();
    if (client === null || crash !== null) return;
    if (quickSaving) {
      // The one under way may have missed what the player did just before asking.
      saveAgain = true;
      return;
    }
    const saves = savesOf(gameId);
    const places = Array.from({ length: MAX_MANUAL }, (_, i) => i + 1);
    const slot = lastSlot ?? places.find((n) => !saves.some((s) => s.slot === n));
    if (slot === undefined) {
      get().go('games');
      set({ done: { kind: 'chooseSlot' } });
      return;
    }
    quickSaving = true;
    const label = saves.find((s) => s.slot === slot)?.label ?? '';
    const why = await get().saveTo(slot as Exclude<Slot, 'auto'>, label);
    quickSaving = false;
    const isWanted = saveAgain;
    saveAgain = false;
    if (get().client !== client) return;
    if (why !== null) set({ saveProblem: why });
    else if (isWanted) await get().quickSave();
  },

  async exportGame() {
    const { client, gameName } = get();
    if (client === null) return 'failed';
    try {
      const { data, dateIso } = await client.pack();
      download(data, gameName, dateIso);
    } catch {
      return 'failed';
    }
    set({ done: { kind: 'exported' } });
    return null;
  },

  tellDone(done) {
    set({ done });
  },
}));

/** Of `quickSave`, which the keys can ask for at any time. */
let quickSaving = false;
let saveAgain = false;

async function hasPlayerIn({ client }: Simulation): Promise<boolean> {
  return (await client.query<unknown>('character')) !== null;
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
  show(simulation, keeper, hasPlayer, true);
}

/** Puts the game on the screen, in place of the one under way. */
function show({ client, worker, header }: Simulation, keeper: Keeper, hasPlayer: boolean, isNew: boolean): void {
  const { getState: get, setState: set } = useStore;
  const isCurrent = () => get().client === client;
  closeGame(keeper);
  worker.addEventListener('error', (e) => {
    // Once is enough: stopping may itself raise another error.
    if (get().crash !== null || !isCurrent()) return;
    get().autosave?.stop();
    set({ crash: e.message, speed: 0, stoppedToDecide: false });
    client.setSpeed(0);
  });
  client.onTick((h, autoPaused) => {
    if (!isCurrent()) return;
    if (autoPaused) {
      set({ header: h });
      stopToDecide(client);
    } else {
      set(h.pendingDecisions === 0 ? { header: h, stoppedToDecide: false } : { header: h });
    }
    get().autosave?.tick(h);
  });
  const first = header();
  const autosave = first && new Autosave({
    pack: () => client.pack(),
    write: async (packed) => {
      await keeper.write('auto', packed, '');
      await refreshLibrary();
    },
    report: (r) => isCurrent() && set({ ...reported(r), gameId: keeper.gameId }),
  }, first, isNew);
  game += 1;
  set({
    ...NO_GAME, client, gameName: keeper.name, hasPlayer, header: first, keeper, autosave, gameId: keeper.gameId,
  });
  get().go(hasPlayer ? 'overview' : 'market');
  if (isNew) autosave?.begin();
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

function onTaken(): void {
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

/** Said to the worker even if it has stopped: the player may have changed the speed meanwhile. */
function stopToDecide(client: SimClient): void {
  client.setSpeed(0);
  useStore.setState({ speed: 0, stoppedToDecide: true });
}

function visit(screen: Screen, params: Params): void {
  const state: Visit = { game, screen, params };
  history.pushState(state, '', hrefOf(screen, params));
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
