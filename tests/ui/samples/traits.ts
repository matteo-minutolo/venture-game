/** Sample people whose traits are known, on which screens are built before the engine tells of any: see ../samples.test.ts. */
import type { CandidateView, CharacterView, PersonView, SeatView } from '../../../src/engine/viewTypes';
import { character, personView, seat } from '../helpers';
import { CANDIDATES } from './career';

/** Lia Sala, of whom one trait is known and there is more. */
export const PERSON_WITH_TRAITS: PersonView = personView({ traits: ['analitico'], moreTraits: true });

/** The player: every trait, one that life has given, and where they come from. */
export const MYSELF_WITH_ORIGIN: PersonView = personView({
  id: 801, name: 'Dario Venturoli', isPlayer: true, traits: ['prudente', 'leale', 'temprato'], moreTraits: false,
  origin: { family: 'business', trade: 'finance', place: 'Emilia-Romagna' },
  family: {
    id: 33, name: 'Venturoli',
    relatives: [{ id: 802, name: 'Ada Venturoli', tie: 'parent' }, { id: 803, name: 'Bruno Venturoli', tie: 'parent', isDead: true }],
  },
});

export const CANDIDATE_WITH_TRAITS: CandidateView = { ...CANDIDATES[0]!, traits: ['ambizioso', 'schietto'] };
export const SEAT_WITH_TRAITS: SeatView = seat(310, 'Dora Lai', { traits: ['prudente'] });

/** In a game begun before characters: the choice that waits, for as long as they like. */
export const CHARACTER_TO_CHOOSE: CharacterView = character({
  choose: { pairs: [['visionario', 'metodico'], ['prudente', 'temerario'], ['carismatico', 'schivo'], ['leale', 'spregiudicato']], howMany: [2, 4] },
});
