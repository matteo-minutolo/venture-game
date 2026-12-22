/** Keeps a save from before the player ran out of money, which the automatic one would soon replace. */
import type { Header } from '../engine/viewTypes';
import type { Cents } from '../engine/types';

/** An automatic save, as it was stored. */
export interface KeptSave {
  data: ArrayBuffer;
  dateIso: string;
  savedAt: number;
}

/** Why there is no such save, for the player to know. */
export type CrisisNote = 'noPlace' | 'failed' | null;

interface Deps {
  /** For how many month ends in a row the player has been in the red; null without a player. */
  months(): Promise<number | null>;
  /** Puts a copy in a free place; false if there is none. */
  keep(save: KeptSave): Promise<boolean>;
  report(note: CrisisNote): void;
}

export class CrisisWatch {
  private isOn: boolean;
  /** The last automatic save made with money in hand, until it is used. */
  private before: KeptSave | null;
  private isAsking = false;
  private note: CrisisNote = null;

  constructor(private readonly deps: Deps, start: { months: number; save: KeptSave | null }) {
    this.isOn = start.months > 0;
    this.before = start.save;
  }

  /** The automatic save has been stored. */
  saved({ cash }: { cash: Cents }, save: KeptSave): void {
    if (cash >= 0 && !this.isOn) this.before = save;
  }

  tick({ cash }: Header): void {
    // The months are worth asking for only when they may have changed.
    if ((cash < 0 || this.isOn) && !this.isAsking) void this.ask();
  }

  private async ask(): Promise<void> {
    this.isAsking = true;
    try {
      const months = await this.deps.months();
      if (months === null) return;
      if (months === 0) {
        this.isOn = false;
        this.tell(null);
      } else if (!this.isOn) {
        this.isOn = true;
        await this.keep();
      }
    } catch {
      // The game has been closed or has stopped.
    } finally {
      this.isAsking = false;
    }
  }

  private async keep(): Promise<void> {
    const save = this.before;
    this.before = null;
    if (save === null) return;
    try {
      this.tell((await this.deps.keep(save)) ? null : 'noPlace');
    } catch {
      this.tell('failed');
    }
  }

  private tell(note: CrisisNote): void {
    if (note === this.note) return;
    this.note = note;
    this.deps.report(note);
  }
}
