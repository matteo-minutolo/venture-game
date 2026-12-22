/** The state of the interface: the running game, the time controls and the screen on show. */
import { create } from 'zustand';
import type { CompanyFilter, CompanySort, Header } from '../engine/viewTypes';
import type { Command, Id, PlayerSetup, World } from '../engine/types';
import type { it } from '../i18n/it';
import { SimClient } from '../worker/client';
import type { Speed } from '../worker/protocol';

export type Screen =
  | 'title' | 'newGame' | 'overview' | 'portfolio' | 'market' | 'company' | 'deals' | 'decisions'
  | 'news' | 'rankings' | 'character';

/** What the list of operations can show. */
export type DealsTab = 'rounds' | 'subscriptions' | 'offers' | 'listings';

/** Why something was not done: the key of its message. */
export type Refusal = keyof typeof it.errors;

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

interface State {
  client: SimClient | null;
  gameName: string;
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
  togglePause(): void;
  dismissNotice(): void;
  setMarket(change: Partial<MarketState>): void;
  setNews(change: Partial<NewsState>): void;
  setDealsTab(tab: DealsTab): void;
  /** Asks the simulation to do something; returns why it did not, or null once done. */
  run(command: Command): Promise<Refusal | null>;
  /** Drops the game under way and goes to the screen for a new one. */
  leaveGame(): void;
  /** Rejects if the world could not be created. */
  startGame(name: string, seed: number, player: PlayerSetup | null): Promise<void>;
  /** Goes on from a world that exists already; rejects if it cannot be opened. */
  loadGame(name: string, world: World): Promise<void>;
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
};

/** The address of a screen. Only for show: a game does not survive a reload. */
export function hrefOf(screen: Screen, params: Params = {}): string {
  const id = params.companyId === undefined ? '' : `/${params.companyId}`;
  return `#/${PATHS[screen]}${id}`;
}

export const useStore = create<State>()((set, get) => ({
  ...NO_GAME,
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
    set(speed === 0 ? { speed } : { speed, lastSpeed: speed, hasRun: true, stoppedToDecide: false });
  },

  togglePause() {
    const { speed, lastSpeed, setSpeed } = get();
    setSpeed(speed === 0 ? lastSpeed : 0);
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
      // The others vote the day after: time waits for the player, who has not voted by proposing.
      if (command.c === 'proposeMotion' && refusal === null) stopToDecide(client);
    }
    return refusal;
  },

  leaveGame() {
    get().client?.close();
    set({ ...NO_GAME, screen: 'newGame' });
  },

  startGame(name, seed, player) {
    return openGame(name, player !== null, (client) => client.newGame({ seed }, player));
  },

  loadGame(name, world) {
    return openGame(name, world.playerId !== null, (client) => client.load(world));
  },
}));

/** Starts a worker, has it open a world, and shows the game. */
async function openGame(
  gameName: string,
  hasPlayer: boolean,
  open: (client: SimClient) => Promise<void>,
): Promise<void> {
  const { getState: get, setState: set } = useStore;
  const worker = new Worker(new URL('../worker/sim.worker.ts', import.meta.url), {
    type: 'module',
  });
  const client = new SimClient(worker);
  try {
    await open(client);
  } catch (error) {
    client.close();
    throw error;
  }
  worker.addEventListener('error', (e) => {
    // Once is enough: stopping may itself raise another error.
    if (get().crash !== null || get().client !== client) return;
    set({ crash: e.message, speed: 0, stoppedToDecide: false });
    client.setSpeed(0);
  });
  client.onTick((header, autoPaused) => {
    if (autoPaused) {
      set({ header });
      stopToDecide(client);
    } else {
      set(header.pendingDecisions === 0 ? { header, stoppedToDecide: false } : { header });
    }
  });
  game += 1;
  set({ ...NO_GAME, client, gameName, hasPlayer });
  get().go(hasPlayer ? 'overview' : 'market');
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
