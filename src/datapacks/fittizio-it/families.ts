/** The numbers of relations, of life events, of families and of what they leave, as the pack has them: the last two add new kinds of notes to those that people keep in mind. */
import estateAndNotes from './estate.json';
import family from './family.json';
import relations from './relations.json';

const { notes, ...families } = family;
const { notes: ofEstates, ...estate } = estateAndNotes;
const { bonds } = relations;

export const relationsAndFamilies = {
  ...relations, ...families, estate,
  bonds: { ...bonds, weights: { ...bonds.weights, ...notes.weights, ...ofEstates.weights }, years: { ...bonds.years, ...notes.years, ...ofEstates.years } },
};
