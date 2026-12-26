/** The heart of the player: whom they meet, court and marry, and how it ends. STUBS of Task 3, but for what closes a courtship. */
import type { Cents, CommandResult, Id, MarriageCommand, MeetingPlace, World } from './types';
import type { Closeness, PartnerOffer, SeparationTerms, WeddingTerms } from './viewTypes';

/** Whom the player may meet in that place this quarter: `MarriageCommand.quarter` is its first day (`quarterStart`). `sex`: whom they would like to meet, null for either (R192). STUB of Task 3: nobody. */
export function partnersFor(w: World, place: MeetingPlace, sex: 'm' | 'f' | null): PartnerOffer[] {
  void [w, place, sex];
  return [];
}

/** What a wedding with who they court would cost today, and what they would answer; null if they court nobody. STUB of Task 3. */
export function weddingTerms(w: World): WeddingTerms | null {
  void w;
  return null;
}

/** What it would take to separate today; null for who is not married. STUB of Task 3. */
export function separationTerms(w: World): SeparationTerms | null {
  void w;
  return null;
}

/** What the player may ask for their heart. STUB of Task 3: nothing yet. */
export function carryOutMarriage(w: World, playerId: Id, cmd: MarriageCommand): CommandResult {
  void [w, playerId, cmd];
  return { ok: false, error: 'notAllowed' };
}

/** Each first of the month: warmth fades, the other may propose, say that they think of leaving, or leave. STUB of Task 3. */
export function stepMarriageMonth(w: World): void {
  void w;
}

/** How close two are, in a word: the number is never told. */
export function closenessOf(w: World, warmth: number): Closeness {
  const { warmth: { yes }, cold } = w.pack.params.marriage;
  return warmth < cold.below ? 'cold' : warmth < yes / 2 ? 'distant' : warmth < yes ? 'close' : 'inLove';
}

/** So much closer, or less, to who the player courts or is married to, within 0 and 100: of a card, too. */
export function warm(w: World, by: number): void {
  const close = w.player?.courtship ?? (w.playerId === null ? undefined : w.persons[w.playerId]?.wed);
  if (close?.warmth !== undefined) close.warmth = Math.max(0, Math.min(100, close.warmth + by));
}

/** What who they are married to adds to their living costs in a month. STUB of Task 3: nothing. */
export function spouseCostM(w: World): Cents {
  void w;
  return 0;
}
