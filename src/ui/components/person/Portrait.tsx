/** The face of a person, or their initials where the game must not invent one. */
import type { Id } from '../../../engine/types';
import { Face } from '../../../faces/Face';
import type { Dress, Means, Size } from '../../../faces/sizes';
import { hueOf, initialsOf } from './familyLook';
import type { FaceFacts } from './view';

interface Props { id: Id; name: string; size: Size; facts: FaceFacts | undefined; dress?: Dress; means?: Means; dead?: boolean }

export function Portrait({ id, name, size, facts, dress, means, dead = false }: Props) {
  const className = `portrait portrait-${size}${dead ? ' portrait-dead' : ''}`;
  // Not yet known: its place is kept.
  if (facts === undefined) return <span className={className} aria-hidden="true" />;
  if (facts.look === null) {
    return (
      <span className={`${className} portrait-initials`} style={{ backgroundColor: `hsl(${hueOf(id)} 24% 26%)` }} aria-hidden="true">
        {initialsOf(name)}
      </span>
    );
  }
  return (
    <span className={className}>
      <Face look={facts.look} sex={facts.sex} age={facts.age} size={size} dress={dress} means={means} />
    </span>
  );
}
