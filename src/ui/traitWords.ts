/** That life has given the player a trait: the same words in the notices and in the news. */
import type { GainWhy } from '../engine/traits';
import type { TraitId } from '../engine/types';
import { fill, it } from '../i18n/it';
import { gainWhy } from '../i18n/traits';
import { myTraitText } from '../i18n/myTraits';

export function traitGainedText(trait: TraitId, why: GainWhy, sex: 'm' | 'f', reach: 'world' | 'player'): string {
  const words = myTraitText(trait, sex, reach);
  const t = it.news.traitGained;
  if (words === null || !Object.hasOwn(gainWhy, why)) return t.plain;
  return fill(t.told, { name: words.name, why: gainWhy[why], good: words.good, bad: words.bad });
}
