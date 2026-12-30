/**
 * Who lends their face to a company, so that who sells to the public sells more. One contract (`FaceDeal`), whoever has asked for it and whoever is played; one worth, what it would bring to that company; and the price is agreed as any other (bargain.ts).
 * Found with the search there is (`SoughtPost` of kind `face`), or offered to the player by a company that wants to be known. Between companies and people with a real name the world makes nothing up by itself: those contracts are
 * only of the player.
 */
import { signTalks } from './bargain';
import { addMonths } from './calendar';
import { personName } from './people';
import { tellPublic } from './publicLife';
import type { Cents, Company, FaceDeal, Id, World } from './types';

const NOBODY: readonly FaceDeal[] = [];
export const facesOf = ({ faces }: Pick<Company, 'faces'>): readonly FaceDeal[] => faces ?? NOBODY;
/** The companies to which somebody lends their face, ascending. */
export const facedBy = (w: World, personId: Id): Company[] => Object.values(w.companies).filter((c) => facesOf(c).some((one) => one.personId === personId));

/** The two have signed: for a year, from today, at that price. Nothing if they have already. Whoever calls it has seen to it that both may. */
export function signFace(w: World, companyId: Id, personId: Id, feeM: Cents): void {
  const c = w.companies[companyId], { faces } = w.pack.params.publicLife;
  if (c === undefined || facesOf(c).length >= faces.most || facesOf(c).some((one) => one.personId === personId) || facedBy(w, personId).length >= faces.most) return;
  (c.faces ??= []).push({ personId, feeM, since: w.day, until: addMonths(w.day, 12 * faces.years), paid: 0 });
  const isOurs = personId === w.playerId || c.ceoId === w.playerId;
  signTalks(w, { kind: 'face', companyId }, personId, null);
  tellPublic(w, 'faceSigned', { name: personName(w, personId) ?? '', feeM }, { personId, companyId, isOurs });
}

/** Whom the contracts there are need to find. */
export const namedByFaces = (w: World): Id[] => Object.values(w.companies).flatMap((c) => facesOf(c).map(({ personId }) => personId));

/** Whoever has died is the face of nobody; what a company that is no more had goes with it. Once empty the list stays, as that of `Company.effects`. */
export function closeFacesOf(w: World, personId: Id): void {
  for (const key in w.companies) {
    const c = w.companies[key]!;
    if (c.faces?.some((one) => one.personId === personId)) c.faces = c.faces.filter((one) => one.personId !== personId);
  }
}
