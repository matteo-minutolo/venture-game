/** The words of the traits: what each is called, what it gives and what it costs. */
import texts from '../datapacks/fittizio-it/traitTexts.json';
import type { TraitTexts } from '../engine/characterPack';
import type { TraitId } from '../engine/types';

/** Checked with the pack they belong to (see `loadTraitTexts`). */
const words: TraitTexts = texts;

/** Null for a trait of a later game, which has no words here. */
export function traitText(id: TraitId, sex: 'm' | 'f'): { name: string; good: string; bad: string } | null {
  if (!Object.hasOwn(words, id)) return null;
  const { name, good, bad } = words[id]!;
  return { name: name[sex], good, bad };
}
