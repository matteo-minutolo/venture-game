/** When the running game is saved by itself. It never stops time: it only asks for the world as it is. */
import type { Header } from '../engine/viewTypes';
import type { PackedWorld, Slot } from '../storage/saves';
import { refusalOf } from './refusals';
import type { Refusal } from './refusals';

/**
 * The least time since the last save, at the start of a quarter and on a pause. So what is lost
 * with the page is no more than a quarter or ten seconds of play, whichever is longer.
 */
const QUARTER_GAP_MS = 10_000;
const PAUSE_GAP_MS = 20_000;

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
  /** The moment each save of this game was made, for those made or opened since. */
  private readonly saves = new Map<Slot, Mark>();
  private startedAt = -Infinity;
  private running: Promise<void> | null = null;
  /** Asked for while it could not be made. */
  private wanted = false;
  private holds = 0;
  /** A save put off, and when it is due. */
  private timer: ReturnType<typeof setTimeout> | undefined;
  private dueAt = Infinity;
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

  tick({ day, dateIso, gameOver }: Header): void {
    // The save from before the end is the one worth keeping.
    if (gameOver) this.ended = true;
    if (day !== this.now.day) this.now = { ...this.now, day };
    const quarter = quarterOf(dateIso);
    if (quarter === this.quarter) return;
    this.quarter = quarter;
    this.requestAfter(QUARTER_GAP_MS);
  }

  /** The player has done something that changes the game. */
  acted(): void {
    this.now = { ...this.now, acts: this.now.acts + 1 };
  }

  /** The player has stopped time. If the last save is too recent, this one is only put off. */
  paused(): void {
    this.requestAfter(PAUSE_GAP_MS);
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

  /** The save of the place holds the game as it was at the mark. */
  kept(slot: Slot, mark: Mark): void {
    this.saves.set(slot, mark);
  }

  /** The save of the place is gone. There is always an automatic one: another is made at once. */
  dropped(slot: Slot): void {
    this.saves.delete(slot);
    if (slot === 'auto') this.request();
  }

  /** True if the game as it is now is in no save. */
  hasUnsaved(): boolean {
    return ![...this.saves.values()].some((mark) => isSame(mark, this.now));
  }

  /** At once if the last save is old enough, or as soon as it is. */
  private requestAfter(gap: number): void {
    const dueAt = this.startedAt + gap;
    if (dueAt <= Date.now()) return this.request();
    if (dueAt >= this.dueAt) return;
    clearTimeout(this.timer);
    this.dueAt = dueAt;
    this.timer = setTimeout(() => {
      this.dueAt = Infinity;
      // Another save may have been made meanwhile.
      this.requestAfter(gap);
    }, dueAt - Date.now());
  }

  private request(): void {
    if (this.ended || !this.hasUnsaved()) return;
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
    } while (this.wanted && !this.ended && this.holds === 0 && this.hasUnsaved());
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
      this.kept('auto', { day: packed.day, acts });
      report({ phase: 'saved' });
    } catch (error) {
      report(this.ended ? { phase: 'idle' } : { phase: 'failed', why: refusalOf(error) });
    }
  }
}
