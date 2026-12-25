/** What the card of a person shows, beyond what a person's page already asks for. */
import type { Look } from '../../../engine/looks';
import type { Estimate, Id } from '../../../engine/types';
import type { PersonView } from '../../../engine/viewTypes';
import type { Dress, Means } from '../../../faces/sizes';
import type { LifeKind } from '../../../i18n/person';

/** A fact of a life: `name` of the company it is about; `companyId` only if its page can still be opened. */
export interface LifeLine { year: number; kind: LifeKind; companyId: Id | null; name: string | null; n?: number }

export interface PersonCardView extends PersonView {
  /** Their relatives that the world knows. */
  family: { id: Id; name: string; relatives: { id: Id; name: string; tie: 'relative' }[] };
  /** Companies of which everybody knows they have a part, the largest part first; a number is exact. */
  owns: { companyId: Id; companyName: string; stake: Estimate | number }[];
  wealth: Estimate | null;
  /** At most forty, the oldest first. */
  life: LifeLine[];
}

/** What it takes to draw a face; `look` is null for who has the name of a real person: the game does not invent their face. */
export interface FaceFacts { look: Look | null; sex: 'm' | 'f'; age: number }
export type Faces = ReadonlyMap<Id, FaceFacts>;

const [MODEST, RICH] = [300_000_00, 20_000_000_00];

/** How they dress: for the most formal of their posts, and for what they are thought to have. */
export function outfitOf({ roles, pastRoles, wealth, wealthAtDeath, diedIso }: PersonCardView): { dress: Dress; means: Means } {
  // Of the dead one remembers what they were.
  const kinds = new Set((diedIso === null ? roles : pastRoles).map(({ kind }) => kind));
  const dress = kinds.has('chair') || kinds.has('director') || kinds.has('ceo') ? 'formal' : kinds.has('cLevel') ? 'smart' : 'relaxed';
  const known = wealth ?? wealthAtDeath;
  if (known === null) return { dress, means: 'comfortable' };
  const about = (known.low + known.high) / 2;
  return { dress, means: about >= RICH ? 'rich' : about < MODEST ? 'modest' : 'comfortable' };
}
