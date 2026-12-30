/** When the running game is saved by itself. It never stops time: it only asks for the world as it is. */
import type { Header } from '../engine/viewTypes';
import type { PackedWorld, Slot } from '../storage/saves';
import { refusalOf } from './refusals';
import type { Refusal } from './refusals';

/**
 * At the start of a quarter, the least time since the last save began. So what is lost with
 * the page is no more than a quarter or ten seconds of play, whichever is longer.
 */
const QUARTER_GAP_MS = 10_000;
/** On a pause, when the player is most likely to go, the least time since the last save ended. */
const PAUSE_GAP_MS = 2_000;
/** After a save that failed, how long before the next attempt if nothing else asks for one. */
const RETRY_MS = 15_000;

export type SaveReport = { phase: 'idle' | 'saving' | 'saved' } | { phase: 'failed'; why: Refusal };

interface Deps {
  pack(): Promise<PackedWorld>;
  write(packed: PackedWorld): Promise<unknown>;
  report(r: SaveReport): void;
}

/** A moment of the game: the day, and how many things the player had done. */
export interface Mark {
  day: number;
  acts: number;
}

const quarterOf = (iso: string) => `${iso.slice(0, 4)}/${Math.ceil(Number(iso.slice(5, 7)) / 3)}`;
const isSame = (a: Mark, b: Mark) => a.day === b.day && a.acts === b.acts;

export class Autosave {
  private now: Mark;
  private quarter: string;
  /** The moment each save of this game was made, for those made or opened since; the latest at the end. */
  private readonly saves = new Map<Slot, Mark>();
  private startedAt = -Infinity;
  /** When the last save that went well was over. */
  private endedAt = -Infinity;
  private running: Promise<void> | null = null;
  /** Asked for while it could not be made. */
  private wanted = false;
  /** The automatic save is to be made even if another holds the present, because it was deleted. */
  private isMissing = false;
  private isPaused = false;
  private holds = 0;
  /** A save put off, and when it is due. */
  private timer: ReturnType<typeof setTimeout> | undefined;
  private dueAt = Infinity;
  private retry: ReturnType<typeof setTimeout> | undefined;
  /** No more saves: the game is over, broken or closed. */
  private ended = false;

  /** `from` is the save the game was opened from; null if it has none. */
  constructor(private readonly deps: Deps, header: Header, from: Slot | null) {
    this.now = { day: header.day, acts: 0 };
    this.quarter = quarterOf(header.dateIso);
    if (from !== null) this.saves.set(from, this.now);
    this.ended = header.gameOver;
  }

  /** The first save of a game that has none. */
  begin(): void {
    this.request();
  }

  tick({ day, dateIso, gameOver, ended }: Header): void {
    // The save from before the end is the one worth keeping, but for a story that has come to its own: that is kept, once.
    const isStory = ended === true && !this.ended;
    if (gameOver && !isStory) this.ended = true;
    if (day !== this.now.day) {
      this.now = { ...this.now, day };
      // The days that passed just before the pause are heard of after it.
      if (this.isPaused) this.requestAt(() => this.endedAt + PAUSE_GAP_MS);
    }
    if (isStory) return this.request();
    const quarter = quarterOf(dateIso);
    if (quarter === this.quarter) return;
    this.quarter = quarter;
    this.requestAt(() => this.startedAt + QUARTER_GAP_MS);
  }

  /** The player has done something that changes the game. */
  acted(): void {
    this.now = { ...this.now, acts: this.now.acts + 1 };
  }

  /** What has just been done is not to be undone by opening the page again: saved at once, whether time runs or not. */
  atOnce(): void {
    this.request();
  }

  /** The player has stopped time, or done something since. If a save has just ended, this one is only put off. */
  paused(): void {
    this.isPaused = true;
    this.requestAt(() => this.endedAt + PAUSE_GAP_MS);
  }

  resumed(): void {
    this.isPaused = false;
  }

  /** The player is going away. Resolves once nothing is being saved any more, for better or worse. */
  async leaving(): Promise<void> {
    this.request();
    await this.settled();
  }

  /** Resolves once nothing is being saved. */
  async settled(): Promise<void> {
    while (this.running !== null) await this.running;
  }

  /** Leaves the automatic save alone until the function returned is called. */
  hold(): () => void {
    this.holds++;
    let done = false;
    return () => {
      if (done) return;
      done = true;
      this.holds--;
      if (this.wanted) this.request();
    };
  }

  /** For good. */
  stop(): void {
    this.ended = true;
    clearTimeout(this.timer);
    clearTimeout(this.retry);
  }

  mark(): Mark {
    return this.now;
  }

  /** The save of the place holds the game as it was at the mark. */
  kept(slot: Slot, mark: Mark): void {
    this.saves.delete(slot);
    this.saves.set(slot, mark);
  }

  /**
   * The player has deleted the save of the place. After any deletion an automatic save of the
   * present follows at once, without the waits above, unless there is one already: the game must
   * never be left with no save, or with only an older one, by something the player deleted.
   */
  dropped(slot: Slot): void {
    this.saves.delete(slot);
    if (slot === 'auto') this.isMissing = true;
    this.request();
  }

  /** The day of the last save made or opened that is still there; null if there is none. */
  lastDay(): number | null {
    return [...this.saves.values()].at(-1)?.day ?? null;
  }

  /** True if the game as it is now is in no save. */
  hasUnsaved(): boolean {
    return ![...this.saves.values()].some((mark) => isSame(mark, this.now));
  }

  private isNeeded(): boolean {
    return !this.ended && (this.isMissing || this.hasUnsaved());
  }

  /** At once if the time has come, or as soon as it does. */
  private requestAt(due: () => number): void {
    const dueAt = due();
    if (dueAt <= Date.now()) return this.request();
    if (dueAt >= this.dueAt) return;
    clearTimeout(this.timer);
    this.dueAt = dueAt;
    this.timer = setTimeout(() => {
      this.dueAt = Infinity;
      // Another save may have been made meanwhile.
      this.requestAt(due);
    }, dueAt - Date.now());
  }

  private request(): void {
    if (!this.isNeeded()) return;
    if (this.holds > 0 || this.running !== null) {
      this.wanted = true;
      return;
    }
    this.running = this.run().finally(() => {
      this.running = null;
      if (this.wanted) this.request();
    });
  }

  private async run(): Promise<void> {
    do {
      this.wanted = false;
      await this.save();
    } while (this.wanted && this.holds === 0 && this.isNeeded());
  }

  private async save(): Promise<void> {
    const { pack, write, report } = this.deps;
    const { acts } = this.now;
    this.startedAt = Date.now();
    clearTimeout(this.retry);
    report({ phase: 'saving' });
    try {
      const packed = await pack();
      if (packed.gameOver) this.ended = true;
      if (packed.gameOver && packed.ended !== true) return report({ phase: 'idle' });
      await write(packed);
      this.kept('auto', { day: packed.day, acts });
      this.isMissing = false;
      this.endedAt = Date.now();
      report({ phase: 'saved' });
    } catch (error) {
      const why = refusalOf(error);
      // Where nothing can be stored at all, as in a private window, trying again is no use.
      if (!this.ended && why !== 'storageUnavailable') {
        this.retry = setTimeout(() => this.request(), RETRY_MS);
      }
      report(this.ended ? { phase: 'idle' } : { phase: 'failed', why });
    }
  }
}
