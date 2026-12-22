/** Keeps a game from being played in two tabs at once, where each would save over the other. */

/** How long another tab has to say that the game is its own. */
const ANSWER_MS = 300;

/** `held` is for the tab `to`, and says that `from` has the game. */
type Message = { t: 'claim'; from: string } | { t: 'held'; from: string; to: string };

export interface Hold {
  /** Stops answering the other tabs. */
  release(): void;
  /** Asks the other tabs again: true if one has the game as well. */
  isShared(): Promise<boolean>;
}

/**
 * Listens to the other tabs, and tells those that ask that the game is taken. `onHeld` is
 * called when another tab says the same to this one.
 */
function join(gameId: string, isHolding: () => boolean, onHeld: () => void) {
  if (typeof BroadcastChannel === 'undefined') return { claim() {}, release() {}, isShared: async () => false };
  let wasHeld = false;
  const channel = new BroadcastChannel(`venture-game/${gameId}`);
  const me = crypto.randomUUID();
  const say = (m: Message) => channel.postMessage(m);
  channel.onmessage = ({ data }: MessageEvent<Message>) => {
    if (data.t === 'held') {
      if (data.to !== me) return;
      wasHeld = true;
      onHeld();
    } else if (isHolding() || me < data.from) {
      // Of two tabs that ask together, one must win.
      say({ t: 'held', from: me, to: data.from });
    } else {
      onHeld();
    }
  };
  const claim = () => say({ t: 'claim', from: me });
  return {
    claim,
    release: () => channel.close(),
    async isShared() {
      claim();
      await new Promise((resolve) => setTimeout(resolve, ANSWER_MS));
      return wasHeld;
    },
  };
}

/** Takes a game just made, which no other tab can have. */
export function holdNewGame(gameId: string, onTaken: () => void): Hold {
  return join(gameId, () => true, onTaken);
}

/**
 * Takes the game for this tab; null if another one has it. A tab asleep may answer
 * late: `onTaken` is then called, and this tab is the one that must give way.
 */
export function holdGame(gameId: string, onTaken: () => void = () => {}): Promise<Hold | null> {
  return new Promise((resolve) => {
    let holding = false;
    const seat = join(gameId, () => holding, () => {
      if (holding) return onTaken();
      clearTimeout(timer);
      seat.release();
      resolve(null);
    });
    const timer = setTimeout(() => {
      holding = true;
      resolve(seat);
    }, ANSWER_MS);
    seat.claim();
  });
}

/** True if another tab has the game. */
export async function isHeldElsewhere(gameId: string): Promise<boolean> {
  const hold = await holdGame(gameId);
  hold?.release();
  return hold === null;
}
