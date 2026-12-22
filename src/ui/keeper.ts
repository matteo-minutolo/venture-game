/** The place of the running game in the browser's storage, and this tab's right to write there. */
import { createGame, keepCopy, writePacked } from '../storage/saves';
import type { PackedWorld, SaveMeta, Slot } from '../storage/saves';
import type { KeptSave } from './crisis';
import { OpenElsewhereError } from './refusals';
import { holdGame, holdNewGame } from './tabs';
import type { Hold } from './tabs';

export class Keeper {
  private hold: Hold | null = null;
  private registering: Promise<string> | null = null;
  private released = false;
  /** Another tab has the game too, and this one no longer writes. */
  isTaken = false;

  private constructor(
    readonly name: string,
    /** Null until the game is among those stored. */
    public gameId: string | null,
    private readonly onTaken: (keeper: Keeper) => void,
  ) {}

  /** For a game not stored yet. `onTaken` is called if another tab turns out to have the game. */
  static ofNew(name: string, onTaken: (keeper: Keeper) => void): Keeper {
    return new Keeper(name, null, onTaken);
  }

  /** For a stored game; throws `OpenElsewhereError`. */
  static async of(name: string, gameId: string, onTaken: (keeper: Keeper) => void): Promise<Keeper> {
    const keeper = new Keeper(name, gameId, onTaken);
    keeper.hold = await holdGame(gameId, () => keeper.taken());
    if (keeper.hold === null) throw new OpenElsewhereError();
    return keeper;
  }

  /** Puts the game among those stored, if it is not there yet. Can be tried again if it fails. */
  register(): Promise<string> {
    if (this.gameId !== null) return Promise.resolve(this.gameId);
    this.registering ??= (async () => {
      const { id } = await createGame(this.name);
      this.gameId = id;
      if (!this.released) this.hold = holdNewGame(id, () => this.taken());
      return id;
    })().finally(() => (this.registering = null));
    return this.registering;
  }

  /** `expected` is as in `writePacked`. */
  async write(slot: Slot, packed: PackedWorld, label: string, expected?: number | null): Promise<SaveMeta> {
    if (this.isTaken) throw new OpenElsewhereError();
    return writePacked(await this.register(), slot, packed, label, { expected });
  }

  /** Copies an automatic save to a free place; false if there is none. */
  async keep(save: KeptSave, label: string): Promise<boolean> {
    if (this.isTaken) throw new OpenElsewhereError();
    return (await keepCopy(await this.register(), save, label)) !== null;
  }

  /** Asks the other tabs; if one has the game, this one gives way. */
  async isShared(): Promise<boolean> {
    return this.isTaken || (await this.hold?.isShared()) === true;
  }

  /** Lets other tabs open the game. */
  release(): void {
    this.released = true;
    this.hold?.release();
  }

  private taken(): void {
    if (this.isTaken || this.released) return;
    this.isTaken = true;
    // It no longer has a claim to defend, or the other tab would in turn give way to it.
    this.hold?.release();
    this.onTaken(this);
  }
}
