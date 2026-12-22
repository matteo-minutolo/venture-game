/** Keeps a save from before the player ran out of money, which the automatic one would soon replace. */
import type { Header } from '../engine/viewTypes';
import type { Cents } from '../engine/types';

/** An automatic save, as it was stored. */
export interface KeptSave {
  data: ArrayBuffer;
  dateIso: string;
  savedAt: number;
}

/** Why there is no such save, for the player to know: `none` if there was nothing to keep. */
export type CrisisNote = 'noPlace' | 'failed' | 'none' | null;

interface Deps {
  /** For how many month ends in a row the player has been in the red; null without a player. */
  months(): Promise<number | null>;
  /** Puts a copy in a free place; false if there is none. */
  keep(save: KeptSave): Promise<boolean>;
  /** Whether a save from before a crisis is there already. */
  hasEarlier(): boolean;
  report(note: CrisisNote): void;
}

export interface CrisisStart {
  months: number;
  /** The automatic save the game was opened from, or `opened` if one by hand: neither in the red. */
  save: KeptSave | 'opened' | null;
}

export class CrisisWatch {
  private isOn: boolean;
  /** The last save made before any trouble, until it is used. */
  private before: CrisisStart['save'];
  private month: string;
  private isAsking = false;
  /** A month has ended while the answer about another was awaited. */
  private askAgain = false;
  private note: CrisisNote = null;

  constructor(private readonly deps: Deps, start: CrisisStart, private header: Header) {
    this.isOn = start.months > 0;
    this.before = start.save;
    this.month = header.dateIso.slice(0, 7);
  }

  /** The game is on show. */
  begin(): void {
    if (this.isOn || this.header.cash < 0) this.miss();
  }

  /** The automatic save has been stored. What it says of itself counts, not what the page knows by now. */
  saved({ cash, monthsInRed }: { cash: Cents; monthsInRed: number }, save: KeptSave): void {
    if (cash >= 0 && monthsInRed === 0) this.before = save;
  }

  /** A crisis begins and ends with a month, so that is when to ask. */
  tick(header: Header): void {
    this.header = header;
    const month = header.dateIso.slice(0, 7);
    if (month === this.month) return;
    this.month = month;
    if (this.isAsking) this.askAgain = true;
    else void this.ask();
  }

  private async ask(): Promise<void> {
    this.isAsking = true;
    try {
      do {
        this.askAgain = false;
        await this.follow(await this.deps.months());
      } while (this.askAgain);
    } catch {
      // The game has been closed or has stopped.
    } finally {
      this.isAsking = false;
    }
  }

  private async follow(months: number | null): Promise<void> {
    if (months === null) return;
    if (months > 0 && !this.isOn) {
      this.isOn = true;
      await this.keep();
    } else if (months === 0) {
      this.isOn = false;
      if (this.header.cash >= 0) this.tell(null);
    }
  }

  private async keep(): Promise<void> {
    const save = this.before;
    this.before = null;
    if (save === 'opened') return;
    if (save === null) return this.miss();
    try {
      this.tell((await this.deps.keep(save)) ? null : 'noPlace');
    } catch {
      this.tell('failed');
    }
  }

  private miss(): void {
    if (this.before === null && !this.deps.hasEarlier()) this.tell('none');
  }

  private tell(note: CrisisNote): void {
    if (note === this.note) return;
    this.note = note;
    this.deps.report(note);
  }
}
