/** Keeps a save from before the player ran out of money, which the automatic one would soon replace. */
import { addMonths, dayFromIso, isoFromDay } from '../engine/calendar';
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
  /** Whether the game has any save, the player's own too, from that day or before. */
  hasSaveUpTo(dateIso: string): boolean;
  report(note: CrisisNote): void;
}

export interface CrisisStart {
  months: number;
  /** The automatic save the game was opened from, or `opened` if one by hand: neither in the red. */
  save: KeptSave | 'opened' | null;
}

/**
 * The last day known to be before the crisis: the start of the last month that did not begin in
 * the red. The money ran out some time after it; the exact day is not to be known.
 */
function lastGoodDay(dateIso: string, months: number): string {
  return isoFromDay(addMonths(dayFromIso(`${dateIso.slice(0, 7)}-01`), -months));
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

  constructor(private readonly deps: Deps, private readonly start: CrisisStart, private header: Header) {
    this.isOn = start.months > 0;
    this.before = start.save;
    this.month = header.dateIso.slice(0, 7);
  }

  /** The game is on show. */
  begin(): void {
    if (this.isOn || this.header.cash < 0) this.miss(this.start.months);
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
      await this.keep(months);
    } else if (months === 0) {
      this.isOn = false;
      if (this.header.cash >= 0) this.tell(null);
    }
  }

  private async keep(months: number): Promise<void> {
    const save = this.before;
    this.before = null;
    if (save === 'opened') return;
    if (save === null) return this.miss(months);
    try {
      this.tell((await this.deps.keep(save)) ? null : 'noPlace');
    } catch {
      this.tell('failed');
    }
  }

  private miss(months: number): void {
    const isCovered = this.before !== null || this.deps.hasSaveUpTo(lastGoodDay(this.header.dateIso, months));
    if (!isCovered) this.tell('none');
  }

  private tell(note: CrisisNote): void {
    if (note === this.note) return;
    this.note = note;
    this.deps.report(note);
  }
}
