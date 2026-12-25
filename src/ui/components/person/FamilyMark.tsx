/** The mark of a family: its initials on a shield of its own colour, always the same. */
import type { Id } from '../../../engine/types';
import { hueOf, initialsOf } from './familyLook';

const SHIELD = 'M1.5 1.5h27v16.2c0 8.4-6.2 13.8-13.5 16.8C7.7 31.5 1.5 26.1 1.5 17.7z';

export function FamilyMark({ id, name, size = 30 }: { id: Id; name: string; size?: number }) {
  const initials = initialsOf(name);
  const isLong = initials.length > 1;
  return (
    <svg className="family-mark" width={size} height={(size * 36) / 30} viewBox="0 0 30 36" aria-hidden="true">
      <path d={SHIELD} fill={`hsl(${hueOf(id)} 38% 27%)`} />
      <path d="M1.5 1.5h27v5h-27z" fill={`hsl(${hueOf(id)} 40% 44%)`} />
      <path className="family-mark-edge" d={SHIELD} />
      <text x="15" y={isLong ? 22 : 23} fontSize={isLong ? 12 : 15} textAnchor="middle">{initials}</text>
    </svg>
  );
}
