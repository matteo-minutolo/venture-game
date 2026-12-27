/** The numbers of relations, of life events and of families, as the pack has them: those of families, and those of holdings, add new kinds of notes to those that people keep in mind; and what never fades. */
import family from './family.json';
import holdingNotes from './holdingNotes.json';
import relations from './relations.json';

const { notes, ...families } = family;
const { bonds } = relations;

export const relationsAndFamilies = {
  ...relations, ...families, bonds: { ...bonds, weights: { ...bonds.weights, ...notes.weights, ...holdingNotes.weights }, years: { ...bonds.years, ...notes.years, ...holdingNotes.years }, kin: notes.kin, childhood: notes.childhood },
};
