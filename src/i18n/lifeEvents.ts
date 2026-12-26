/** The words of the life cards, with the names of who and what they are about. */
import texts from '../datapacks/fittizio-it/lifeEventTexts.json';
import type { LifeCardTexts } from '../engine/lifeCatalogue';
import { fill } from './it';

/** Checked with the cards they belong to (see `loadLifeCardTexts`). */
const words: LifeCardTexts = texts;

/** «e» becomes «ed» before a name that begins with it, as `withAd` does for «a». */
const withEd = (text: string, names: Record<string, string>): string =>
  text.replace(/(^|[^\p{L}])(e) \{(\w+)\}/giu, (whole, before: string, and: string, key: string) =>
    (/^e/i.test(names[key] ?? '') ? `${before}${and}d {${key}}` : whole));

export interface LifeNames {
  person: { firstName: string; lastName: string; sex: 'm' | 'f' } | null;
  company: string | null;
}

/** What a card says; null for one without words. */
export function lifeCardText(def: string, { person, company }: LifeNames): LifeCardTexts[string] | null {
  if (!Object.hasOwn(words, def)) return null;
  const known: Record<string, string> = {
    ...(person !== null && { nome: `${person.firstName} ${person.lastName}`, battesimo: person.firstName }),
    ...(company !== null && { azienda: company }),
  };
  // By sex first: `fill` knows only single words.
  const named = (text: string) =>
    fill(withEd(text.replace(/\{([^{}|]+)\|([^{}|]+)\}/g, (_, him: string, her: string) => (person?.sex === 'f' ? her : him)), known), known);
  const { title, situation, options } = words[def]!;
  return {
    title: named(title),
    situation: named(situation),
    options: options.map(({ label, now, good, bad }) => ({
      label: named(label), good: named(good), ...(now !== undefined && { now: named(now) }), ...(bad !== undefined && { bad: named(bad) }),
    })),
  };
}
