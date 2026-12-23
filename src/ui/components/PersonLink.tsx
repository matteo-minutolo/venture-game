import type { Id } from '../../engine/types';
import { Link } from './Link';

/** The name of a person, which leads to their card. */
export function PersonLink({ id, name, className }: { id: Id; name: string; className?: string }) {
  return (
    <Link to="person" params={{ personId: id }} className={className}>
      {name}
    </Link>
  );
}
