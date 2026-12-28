/** What nobody under age may do is said before it is begun, and not at the last step. */
import type { ReactNode } from 'react';
import type { CharacterView } from '../../../engine/viewTypes';
import { estatePage } from '../../../i18n/estatePage';
import { useSimQuery } from '../../useSimQuery';

const OF_AGE = 18;

/** Whether who is played is under age; not until it is known. */
export function useTooYoung(): boolean {
  const me = useSimQuery<CharacterView | null>('character').answer?.value;
  return me != null && me.age < OF_AGE;
}

export function OfAge({ title, children }: { title: string; children: ReactNode }) {
  if (!useTooYoung()) return children;
  return (
    <div className="screen" data-testid="too-young">
      <header className="screen-head"><h1>{title}</h1></header>
      <p className="empty">{estatePage.tooYoung}</p>
    </div>
  );
}
