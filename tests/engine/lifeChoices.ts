/** What the choices of a life card are worth, to all kinds of people: shared by the tests of the cards of a life and of those of a family. */
import type { LifeCardDef, LifeEffect, LifeOption } from '../../src/engine/lifeCatalogue';

export const effectsOf = ({ always, good, bad }: LifeOption) => [...always, ...good, ...bad];

/** What counts for whoever decides, and how much they look at the worst that may happen, 0..1. */
export interface Taste { people: number; money: number; name: number; time: number; growth: number; caution: number }
export const TASTES: Taste[] = [];
const LITTLE_OR_MUCH = [0.2, 1, 4];
for (const people of LITTLE_OR_MUCH) for (const money of LITTLE_OR_MUCH) for (const name of LITTLE_OR_MUCH) for (const time of LITTLE_OR_MUCH) for (const growth of LITTLE_OR_MUCH) {
  for (const caution of [0, 0.5, 1]) TASTES.push({ people, money, name, time, growth, caution });
}
const SUMS = { small: 0.2, medium: 0.8, large: 2.5 };

/** What effects are worth: ten points of an opinion, a hundredth of fame and twenty points of attention for a month count one each. */
export function valueOf(effects: LifeEffect[], taste: Taste): number {
  let lent = 0;
  return effects.reduce((total, e) => {
    switch (e.k) {
      case 'opinion': return total + (e.delta / 10) * taste.people;
      case 'money': return total - SUMS[e.sum] * taste.money;
      case 'loan': lent = SUMS[e.sum]; return total - lent * taste.money;
      // Money that was away for a year is worth less than money that never left.
      case 'back': return total + 0.95 * e.part * lent * taste.money;
      case 'fame': return total + 100 * e.delta * taste.name;
      case 'attention': return total - ((e.points * e.months) / 20) * taste.time;
      case 'tie': return total + { friend: 1, mentor: 2, pupil: 0.5, rival: -1, none: 0 }[e.tie ?? 'none'] * taste.people;
      case 'trait': return total + taste.growth;
      case 'meets': return total + 0.5 * taste.growth;
      case 'harm': return total - e.times * taste.name;
      case 'learn': return total + 50 * e.part * taste.growth;
      case 'warmth': return total + (e.delta / 10) * taste.people;
      // Something of theirs, and none of the player's: little, whatever one looks at.
      case 'childTrait': return total + 0.2 * taste.growth;
      // For years, and for a whole family.
      case 'house': return total + (e.tie === 'feud' ? -1.5 : 1.5) * taste.people;
      case 'followers': return total + 5 * e.part * taste.name;
      case 'popularity': return total + 50 * e.delta * taste.name;
      case 'credit': return total + 10 * e.delta * taste.name;
      // A year of pay: what it comes to is told by the card, and not here.
      case 'face': return total + taste.money;
    }
  }, 0);
}
export const EVEN: Taste = { people: 1, money: 1, name: 1, time: 1, growth: 1, caution: 0 };
export function worth({ base, always, good, bad }: LifeOption, taste = EVEN): number {
  const well = valueOf([...always, ...good], taste);
  const badly = base === 1 ? well : valueOf([...always, ...bad], taste);
  return (1 - taste.caution) * (base * well + (1 - base) * badly) + taste.caution * Math.min(well, badly);
}
/** What the option gives on average of what `of` counts. */
export const mean = ({ base, always, good, bad }: LifeOption, of: (effects: LifeEffect[]) => number) => of(always) + base * of(good) + (1 - base) * of(bad);
export const fameIn = (effects: LifeEffect[]) => effects.reduce((total, e) => (e.k === 'fame' ? total + e.delta : total), 0);
export const learntIn = (effects: LifeEffect[]) => effects.reduce((total, e) => (e.k === 'learn' ? total + e.part : total), 0);

/** Whether each of these choices is the best for somebody. */
export function bestForSomebody(options: readonly LifeOption[]): boolean[] {
  const best = new Set<LifeOption>();
  for (const taste of TASTES) {
    const values = options.map((option) => worth(option, taste));
    best.add(options[values.indexOf(Math.max(...values))]!);
  }
  return options.map((option) => best.has(option));
}
/** The choices of who has no trait that opens another, and of who has it. */
export const openIn = ({ options }: LifeCardDef): LifeOption[][] => [options, options.filter(({ trait }) => trait === undefined)];

/** The words that every line of a card must be written in: no figure, no straight apostrophe, no space too many. */
export const BADLY_WRITTEN = /[\d%€]|'|"|\s\s|^\s|\s$/;
