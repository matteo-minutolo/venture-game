/** How the face at the head of a card is dressed. */
import type { PersonView } from '../../../engine/viewTypes';
import type { Dress, Means } from '../../../faces/sizes';

const [MODEST, RICH] = [300_000_00, 20_000_000_00];

/** How they dress: for the most formal of their posts, and for what they are thought to have. */
export function outfitOf({ roles, pastRoles, wealth, wealthOf, wealthAtDeath, diedIso }: PersonView): { dress: Dress; means: Means } {
  // Of the dead one remembers what they were.
  const kinds = new Set((diedIso === null ? roles : pastRoles).map(({ kind }) => kind));
  const dress = kinds.has('chair') || kinds.has('director') || kinds.has('ceo') ? 'formal' : kinds.has('cLevel') ? 'smart' : 'relaxed';
  const known = wealth ?? wealthAtDeath;
  // Of who is known for their shares alone nobody can tell that they have little.
  const isPart = diedIso === null && wealthOf === 'shares';
  if (known === null) return { dress, means: 'comfortable' };
  const about = (known.low + known.high) / 2;
  return { dress, means: about >= RICH ? 'rich' : about < MODEST && !isPart ? 'modest' : 'comfortable' };
}
