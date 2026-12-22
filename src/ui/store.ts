/** The state of the interface: the running game, the time controls and the screen on show. */
import { create } from 'zustand';
import type { CompanyFilter, CompanySort, Header } from '../engine/viewTypes';
import type { Id } from '../engine/types';
import { SimClient } from '../worker/client';
import type { Speed } from '../worker/protocol';

export type Screen = 'title' | 'newGame' | 'market' | 'company' | 'news' | 'rankings';

export interface Params {
  companyId?: Id;
}

/** What the player was looking at in the market, kept while they visit other screens. */
export interface MarketState {
  filter: CompanyFilter;
  sort: CompanySort;
  scrollTop: number;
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
  /** The simulation stopped on an error. */
  crashed: boolean;
  screen: Screen;
  params: Params;
  market: MarketState;
  go(screen: Screen, params?: Params): void;
  setSpeed(speed: Speed): void;
  togglePause(): void;
  setMarket(change: Partial<MarketState>): void;
  /** Rejects if the world could not be created. */
  startGame(name: string, seed: number): Promise<void>;
}

const FIRST_MARKET: MarketState = {
  filter: {},
  sort: { by: 'valuation', dir: 'desc' },
  scrollTop: 0,
};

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
  client: null,
  gameName: '',
  header: null,
  speed: 0,
  lastSpeed: 7,
  hasRun: false,
  crashed: false,
  screen: 'title',
  params: {},
  market: FIRST_MARKET,

  go(screen, params = {}) {
    // The screens before the game are not places to go back to.
    if (get().client !== null) {
      history.pushState({ screen, params }, '', hrefOf(screen, params));
    }
    set({ screen, params });
  },

  setSpeed(speed) {
    const { client, crashed } = get();
    if (client === null || crashed) return;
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

  async startGame(name, seed) {
    const worker = new Worker(new URL('../worker/sim.worker.ts', import.meta.url), {
      type: 'module',
    });
    const client = new SimClient(worker);
    try {
      await client.newGame({ seed }, null);
    } catch (error) {
      worker.terminate();
      throw error;
    }
    worker.addEventListener('error', () => set({ crashed: true, speed: 0 }));
    client.onTick((header, autoPaused) => set(autoPaused ? { header, speed: 0 } : { header }));
    set({ client, gameName: name, market: FIRST_MARKET });
    get().go('market');
  },
}));

/**
 * Makes the browser's back button move between screens. Going back past the first
 * one would lose the game, so it stays where it is. Returns the function that stops it.
 */
export function followHistory(): () => void {
  const onPop = (e: PopStateEvent) => {
    const { client, screen, params } = useStore.getState();
    if (client === null) return;
    const target = e.state as { screen: Screen; params: Params } | null;
    if (target === null) history.pushState({ screen, params }, '', hrefOf(screen, params));
    else useStore.setState({ screen: target.screen, params: target.params });
  };
  window.addEventListener('popstate', onPop);
  return () => window.removeEventListener('popstate', onPop);
}
