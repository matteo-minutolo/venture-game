/** The words of the traits: what each is called, what it gives and what it costs; and why life has given one. */
import texts from '../datapacks/fittizio-it/traitTexts.json';
import type { TraitTexts } from '../engine/characterPack';
import type { GainWhy } from '../engine/traits';
import type { TraitId } from '../engine/types';

/** Checked with the pack they belong to (see `loadTraitTexts`). */
const words: TraitTexts = texts;

/**
 * Null for a trait of a later game, which has no words here. `reach` is that of the game (`RulesView.traits`): where traits count only for the
 * player abilities do not come from them, and nothing is said of any.
 */
export function traitText(id: TraitId, sex: 'm' | 'f', reach: 'world' | 'player' = 'world'): { name: string; good: string; bad: string } | null {
  if (!Object.hasOwn(words, id)) return null;
  const { name, good, bad, old } = words[id]!;
  return { name: name[sex], ...(reach === 'player' && old !== undefined ? old : { good, bad }) };
}

/** Said to the player of a trait they have been given: follows «Il tuo carattere è cambiato». */
export const gainWhy: Record<GainWhy, string> = {
  failure: 'dopo il fallimento di un’azienda',
  betrayal: 'dopo che qualcuno ti ha voltato le spalle',
  teacher: 'grazie a chi ti ha insegnato',
};
