/** The face of a person, or their initials where the game must not invent one. */
import type { Look } from '../../../engine/looks';
import type { Id } from '../../../engine/types';
import type { Dress, Means, Size } from '../../../faces/sizes';
import { useFace } from '../../faces';
import { late } from '../late';
import { hueOf, initialsOf } from './familyLook';
import './portrait.css';

/** What draws the faces: a part of the game of its own, loaded with the first of them. */
export const useFaceDrawer = late(async () => (await import('../../../faces/Face')).Face);

/** What it takes to draw a face; `look` is null for who has the name of a real person: the game does not invent their face. */
export interface FaceFacts { look: Look | null; sex: 'm' | 'f'; age: number }
interface Manner { name: string; size: Size; dress?: Dress; means?: Means; dead?: boolean }

export function Portrait({ id, name, size, facts, dress, means, dead = false }: Manner & { id: Id; facts: FaceFacts | undefined }) {
  const Face = useFaceDrawer();
  const className = `portrait portrait-${size}${dead ? ' portrait-dead' : ''}`;
  if (facts?.look === null) {
    return (
      <span className={`${className} portrait-initials`} style={{ backgroundColor: `hsl(${hueOf(id)} 24% 26%)` }} aria-hidden="true">
        {initialsOf(name)}
      </span>
    );
  }
  // Not yet known, or nothing to draw it with: its place is kept.
  if (facts === undefined || Face === null) return <span className={className} aria-hidden="true" />;
  return (
    <span className={className}>
      <Face look={facts.look} sex={facts.sex} age={facts.age} size={size} dress={dress} means={means} />
    </span>
  );
}

/** The face of a person of the game being played, by their id. */
export function PersonFace({ id, ...manner }: Manner & { id: Id }) {
  return <Portrait id={id} {...manner} facts={useFace(id, manner.dead)} />;
}
