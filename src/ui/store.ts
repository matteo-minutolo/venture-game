/** The state of the interface: the running game, the time controls and the screen on show. */
import { create } from 'zustand';
import type { CompanyFilter, CompanySort, Header } from '../engine/viewTypes';
import type { Id } from '../engine/types';
import { SimClient } from '../worker/client';
import type { Speed } from '../worker/protocol';

export type Screen = 'title' | 'newGame' | 'market' | 'company' | 'news' | 'rankings';

/** The kinds of news the player can choose to see. */
export type NewsGroup = 'all' | 'births' | 'capital' | 'deals' | 'exchange' | 'ends';

/** How far down a list was left, and which list it was: another choice of rows starts at the top. */
export interface KeptScroll {
  key: string;
  top: number;
}

export interface Params {
  companyId?: Id;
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
  /** Null until the world exists. */
  header: Header | null;
  speed: Speed;
  /** The speed to go back to after a pause. */
  lastSpeed: Exclude<Speed, 0>;
  /** True once time has passed in this game. */
  hasRun: boolean;
  /** The error the simulation stopped on. */
  crash: string | null;
  screen: Screen;
  params: Params;
  market: MarketState;
  news: NewsState;
  go(screen: Screen, params?: Params): void;
  setSpeed(speed: Speed): void;
  togglePause(): void;
  setMarket(change: Partial<MarketState>): void;
  setNews(change: Partial<NewsState>): void;
  /** Drops the game under way and goes to the screen for a new one. */
  leaveGame(): void;
  /** Rejects if the world could not be created. */
  startGame(name: string, seed: number): Promise<void>;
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
  client: null, gameName: '', header: null, speed: 0, lastSpeed: 7, hasRun: false, crash: null,
  params: {}, market: FIRST_MARKET, news: FIRST_NEWS,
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
    set(speed === 0 ? { speed } : { speed, lastSpeed: speed, hasRun: true });
  },

  togglePause() {
    const { speed, lastSpeed, setSpeed } = get();
    setSpeed(speed === 0 ? lastSpeed : 0);
  },

  setMarket(change) {
    set({ market: { ...get().market, ...change } });
  },

  setNews(change) {
    set({ news: { ...get().news, ...change } });
  },

  leaveGame() {
    get().client?.close();
    set({ ...NO_GAME, screen: 'newGame' });
  },

  async startGame(name, seed) {
    const worker = new Worker(new URL('../worker/sim.worker.ts', import.meta.url), {
      type: 'module',
    });
    const client = new SimClient(worker);
    try {
      await client.newGame({ seed }, null);
    } catch (error) {
      client.close();
      throw error;
    }
    worker.addEventListener('error', (e) => {
      // Once is enough: stopping may itself raise another error.
      if (get().crash !== null || get().client !== client) return;
      set({ crash: e.message, speed: 0 });
      client.setSpeed(0);
    });
    client.onTick((header, autoPaused) => set(autoPaused ? { header, speed: 0 } : { header }));
    game += 1;
    set({ ...NO_GAME, client, gameName: name });
    get().go('market');
  },
}));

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
