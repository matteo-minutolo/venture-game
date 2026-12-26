/** What the card of a person adds to what the game tells of them: how their face is drawn. */
import type { Look } from '../../../engine/looks';
import type { Cents, Id } from '../../../engine/types';
import type { PersonView } from '../../../engine/viewTypes';
import type { Dress, Means } from '../../../faces/sizes';

/** What it takes to draw a face; `look` is null for who has the name of a real person: the game does not invent their face. */
export interface FaceFacts { look: Look | null; sex: 'm' | 'f'; age: number }
export type Faces = ReadonlyMap<Id, FaceFacts>;

const [MODEST, RICH] = [300_000_00, 20_000_000_00];

/** How they dress: for the most formal of their posts, and for what they are thought to have. */
export function outfitOf({ roles, pastRoles, wealth, wealthAtDeath, diedIso }: PersonView): { dress: Dress; means: Means } {
  // Of the dead one remembers what they were.
  const kinds = new Set((diedIso === null ? roles : pastRoles).map(({ kind }) => kind));
  const dress = kinds.has('chair') || kinds.has('director') || kinds.has('ceo') ? 'formal' : kinds.has('cLevel') ? 'smart' : 'relaxed';
  const known = wealth ?? wealthAtDeath;
  if (known === null) return { dress, means: 'comfortable' };
  return { dress, means: meansFor((known.low + known.high) / 2) };
}

const meansFor = (worth: Cents): Means => (worth >= RICH ? 'rich' : worth < MODEST ? 'modest' : 'comfortable');
/** The same for somebody with no post, who has so much. */
export const outfitFor = (worth: Cents): { dress: Dress; means: Means } => ({ dress: 'relaxed', means: meansFor(worth) });
