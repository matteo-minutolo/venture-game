/** What the pages of public life read of who is played: their life in public, and the companies they lead. */
import { isHoldingId } from '../../../engine/holdingIds';
import type { Id } from '../../../engine/types';
import type { CareerView, CharacterView, PublicLifeView } from '../../../engine/viewTypes';
import { useSimQuery } from '../../useSimQuery';

export interface Me { id: Id; name: string }

/** Null until all of it is known, and for who is not played. */
export function usePublicLife(): { life: PublicLifeView; me: Me } | null {
  const life = useSimQuery<PublicLifeView | null>('publicLife').answer?.value ?? null, me = useSimQuery<CharacterView | null>('character').answer?.value ?? null;
  return life === null || me === null ? null : { life, me };
}

/** The companies that who is played leads today, and that sell something. */
export function useCompaniesLed(): { id: Id; name: string }[] {
  const { answer } = useSimQuery<CareerView | null>('career');
  return (answer?.value?.posts ?? []).filter(({ kind, companyId }) => kind === 'ceo' && !isHoldingId(companyId)).map(({ companyId, companyName }) => ({ id: companyId, name: companyName }));
}
