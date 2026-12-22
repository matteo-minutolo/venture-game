/** When the running game is saved by itself. It never stops time: it only asks for the world as it is. */
import type { Header } from '../engine/viewTypes';
import type { PackedWorld } from '../storage/saves';
import { refusalOf } from './refusals';
import type { Refusal } from './refusals';

/** The least time between two saves, unless a quarter has started or the player is leaving. */
const MIN_GAP_MS = 20_000;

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
const isSame = (a: Mark | null, b: Mark) => a !== null && a.day === b.day && a.acts === b.acts;

export class Autosave {
  private now: Mark;
  private quarter: string;
  /** What the automatic save holds. */
  private saved: Mark | null;
  /** The same for any save, by hand too. */
  private last: Mark | null;
  private startedAt = -Infinity;
  private running: Promise<void> | null = null;
  /** Asked for while it could not be made. */
  private wanted = false;
  private holds = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** No more saves: the game is over, broken or closed. */
  private ended = false;

  constructor(private readonly deps: Deps, header: Header, isNew: boolean) {
    this.now = { day: header.day, acts: 0 };
    this.quarter = quarterOf(header.dateIso);
    this.saved = isNew ? null : this.now;
    this.last = this.saved;
    this.ended = header.gameOver;
  }

  /** The first save of a game that has none. */
  begin(): void {
    this.request();
  }

  tick({ day, dateIso, gameOver }: Header): void {
    // The save from before the end is the one worth keeping.
    if (gameOver) this.ended = true;
    if (day !== this.now.day) this.now = { ...this.now, day };
    const quarter = quarterOf(dateIso);
    if (quarter === this.quarter) return;
    this.quarter = quarter;
    this.request();
  }

  /** The player has done something that changes the game. */
  acted(): void {
    this.now = { ...this.now, acts: this.now.acts + 1 };
  }

  /** The player has stopped time. If the last save is too recent, this one is only put off. */
  paused(): void {
    clearTimeout(this.timer);
    const left = this.startedAt + MIN_GAP_MS - Date.now();
    if (left <= 0) this.request();
    else this.timer = setTimeout(() => this.paused(), left);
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
  }

  mark(): Mark {
    return this.now;
  }

  /** The player has saved by hand the game as it was at the mark. */
  kept(mark: Mark): void {
    this.last = mark;
  }

  /** True if something has happened that is in no save. */
  hasUnsaved(): boolean {
    return !isSame(this.last, this.now);
  }

  private request(): void {
    if (this.ended || isSame(this.saved, this.now)) return;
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
    } while (this.wanted && !this.ended && this.holds === 0 && !isSame(this.saved, this.now));
  }

  private async save(): Promise<void> {
    const { pack, write, report } = this.deps;
    const { acts } = this.now;
    this.startedAt = Date.now();
    report({ phase: 'saving' });
    try {
      const packed = await pack();
      if (packed.gameOver) this.ended = true;
      if (packed.gameOver) return report({ phase: 'idle' });
      await write(packed);
      this.saved = { day: packed.day, acts };
      this.last = this.saved;
      report({ phase: 'saved' });
    } catch (error) {
      report(this.ended ? { phase: 'idle' } : { phase: 'failed', why: refusalOf(error) });
    }
  }
}
