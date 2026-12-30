/** What the pages of public life read of who is played: their life in public, what is on the table with whoever would pay them, and the companies they lead. */
import { useMemo } from 'react';
import { isHoldingId } from '../../../engine/holdingIds';
import type { Id } from '../../../engine/types';
import type { CareerView, CharacterView, TalksView } from '../../../engine/viewTypes';
import { useSimQuery } from '../../useSimQuery';
import type { FaceOfferView, LifeInPublic } from './wanted';

/** An offer as the contract has it, in the talks; and all that the engine may say of it besides. */
export type Offer = Pick<FaceOfferView, 'companyId' | 'companyName' | 'payM' | 'untilIso'> & Partial<FaceOfferView>;

const fromTalks = (talks: readonly TalksView[], meId: Id): Offer[] => talks.flatMap(({ post, companyName, person, theirs, untilIso }) =>
  (post.kind === 'face' && person.id === meId ? [{ companyId: post.companyId, companyName: companyName ?? '', payM: theirs.payM, untilIso }] : []));

export interface Me { id: Id; name: string }

/** Null until all of it is known, and for who is not played. `offers` are at what is said today, for whoever bargains and comes back. */
export function usePublicLife(): { life: LifeInPublic; me: Me; offers: Offer[] } | null {
  const life = useSimQuery<LifeInPublic | null>('publicLife').answer?.value ?? null, me = useSimQuery<CharacterView | null>('character').answer?.value ?? null;
  const talks = useSimQuery<TalksView[]>('talks').answer?.value ?? null, meId = me?.id;
  const offers = useMemo(() => {
    if (life === null || meId === undefined) return [];
    const onTable = fromTalks(talks ?? [], meId);
    return life.offers?.map((one) => ({ ...one, payM: onTable.find(({ companyId }) => companyId === one.companyId)?.payM ?? one.payM })) ?? onTable;
  }, [life, talks, meId]);
  return life === null || me === null ? null : { life, me, offers };
}

/** The companies that who is played leads today, and that sell something. */
export function useCompaniesLed(): { id: Id; name: string }[] {
  const { answer } = useSimQuery<CareerView | null>('career');
  return (answer?.value?.posts ?? []).filter(({ kind, companyId }) => kind === 'ceo' && !isHoldingId(companyId)).map(({ companyId, companyName }) => ({ id: companyId, name: companyName }));
}
