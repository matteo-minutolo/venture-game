/** Sample people whose traits are known, on which screens are built before the engine tells of any: see ../samples.test.ts. */
import type { CandidateView, CharacterView, PersonView, SeatView } from '../../../src/engine/viewTypes';
import { character, personView, seat } from '../helpers';
import { CANDIDATES } from './career';

/** Lia Sala, of whom one trait is known and there is more; she has known the family of the player for years. */
export const PERSON_WITH_TRAITS: PersonView = personView({ relation: 'parent', traits: ['analitico'], moreTraits: true, familyFriend: true });

/** The player: every trait, one that life has given, and where they come from. */
export const MYSELF_WITH_ORIGIN: PersonView = personView({
  id: 801, name: 'Dario Venturoli', isPlayer: true, traits: ['prudente', 'leale', 'temprato'], moreTraits: false,
  origin: { family: 'business', trade: 'finance', place: 'Emilia-Romagna' },
  life: [
    { year: 1995, kind: 'born', companyId: null, name: null }, { year: 2028, kind: 'studied', companyId: null, name: null, course: { courseId: 'breve', ability: 'finance', sectorId: null } },
    { year: 2029, kind: 'trait', companyId: null, name: null, trait: 'temprato' },
  ],
  family: {
    id: 33, name: 'Venturoli',
    relatives: [{ id: 802, name: 'Ada Venturoli', sex: 'f', tie: 'parent' }, { id: 803, name: 'Bruno Venturoli', sex: 'm', tie: 'parent', isDead: true }],
  },
});

export const CANDIDATE_WITH_TRAITS: CandidateView = { ...CANDIDATES[0]!, traits: ['ambizioso', 'schietto'] };
export const SEAT_WITH_TRAITS: SeatView = seat(310, 'Dora Lai', { traits: ['prudente'] });

/** The player's page, with two who have known their family for years: of one a trait is known, and the other has no post now. */
export const CHARACTER_WITH_CONTACTS: CharacterView = character({
  contacts: [
    { person: { id: 501, name: 'Nora Galli', fameStars: 2.5 }, post: { kind: 'cLevel', companyId: 50, companyName: 'Delta' }, traits: ['leale'] },
    { person: { id: 502, name: 'Piero Zanon', fameStars: 1.5 }, post: null },
  ],
});

/** In a game begun before characters: the choice that waits, for as long as they like. */
export const CHARACTER_TO_CHOOSE: CharacterView = character({
  choose: { pairs: [['visionario', 'metodico'], ['prudente', 'temerario'], ['carismatico', 'schivo'], ['paziente', 'impaziente']], howMany: [2, 4] },
});
