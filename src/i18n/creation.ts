/** The words of the five steps in which a character is made. Those of the steps themselves come with the screen. */
import type { Difficulty } from '../engine/creation';
import type { FamilyKind } from '../engine/types';

export const creation: { families: Record<FamilyKind, string>; difficulty: Record<Difficulty, string> } = {
  families: { unknown: 'Sconosciuta', comfortable: 'Benestante', business: 'Imprenditori locali', famous: 'Famosa' },
  difficulty: { hard: 'Difficile', normal: 'Normale', easy: 'Facile' },
};
