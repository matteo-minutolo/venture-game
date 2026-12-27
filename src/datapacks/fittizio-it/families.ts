/** The numbers of relations, of life events, of families, of what they leave and of the great ones, as the pack has them: those of families and of what they leave add new kinds of notes to those that people keep in mind. */
import estateAndNotes from './estate.json';
import family from './family.json';
import houses from './houses.json';
import relations from './relations.json';

const { notes, ...families } = family;
const { notes: ofEstates, ...estate } = estateAndNotes;
const { bonds } = relations;

export const relationsAndFamilies = {
  ...relations, ...families, estate, houses,
  bonds: { ...bonds, weights: { ...bonds.weights, ...notes.weights, ...ofEstates.weights }, years: { ...bonds.years, ...notes.years, ...ofEstates.years } },
};
