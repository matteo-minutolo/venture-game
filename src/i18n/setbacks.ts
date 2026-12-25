/** The words of what happens to companies and asks for a choice, with the names of the company and the people in them. */
import texts from '../datapacks/fittizio-it/setbackTexts.json';
import type { SetbackTexts } from '../engine/datapack';
import { fill } from './it';

/** Checked with the pack they belong to (see `loadSetbackTexts`). */
const words: SetbackTexts = texts;

/** Whom it is about, where nobody says who they are. */
const SOMEBODY = 'un dirigente';

/** What a setback says; null for one without words. The name of the executive is needed only by those that are about one. */
export function setbackText(def: string, { company, executive = SOMEBODY }: { company: string; executive?: string }): SetbackTexts[string] | null {
  if (!Object.hasOwn(words, def)) return null;
  const { title, situation, options } = words[def]!;
  // A sentence may begin with somebody whose name is not known.
  const named = (text: string) => fill(text, { azienda: company, dirigente: executive })
    .replace(/(^|[.?!] )(un dirigente)/g, (_, before: string) => `${before}Un dirigente`);
  return {
    title: named(title),
    situation: named(situation),
    options: options.map(({ label, good, bad }) => ({ label: named(label), good: named(good), bad: named(bad) })),
  };
}
