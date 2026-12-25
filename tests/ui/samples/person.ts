/** Sample people, on which the interface is built before the engine can answer: see ../samples.test.ts. */
import type { AbilityView, PersonView } from '../../../src/engine/viewTypes';
import { ability, personView } from '../helpers';

/** Seen from outside: good at finance, and still able to go far. */
export const ABILITIES_FROM_OUTSIDE: AbilityView[] = [
  ability('lead', { at: 2.5, upTo: 3.5 }),
  ability('finance', { at: 3, upTo: 4.5 }),
  ability('operations', { at: 2, upTo: 2.5 }),
  ability('commercial', { at: 2, upTo: 3 }),
  ability('product', { at: 1.5, upTo: 1.5 }),
];

/** Lia Sala, head of finance. */
export const PERSON: PersonView = personView({
  abilities: ABILITIES_FROM_OUTSIDE,
  schooling: { level: 'degree', field: 'finance' },
});

/** The same, for who works with her. */
export const COLLEAGUE: PersonView = personView({
  abilities: ABILITIES_FROM_OUTSIDE.map(({ ability: which, at, upTo }) => ability(which, { at, upTo, sureness: 'well' })),
  schooling: { level: 'degree', field: 'finance' },
});

/** The same in a game begun before abilities were five: all alike, as far as she can go, and no studies. */
export const PERSON_OF_OLD: PersonView = personView({
  abilities: ABILITIES_FROM_OUTSIDE.map(({ ability: which }) => ability(which, { at: 3, upTo: 3 })),
  schooling: null,
});
