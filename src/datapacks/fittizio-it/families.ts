/** The numbers of relations, of life events, of families, of holdings, of what they leave and of the great families, as the pack has them: those of families, of holdings and of what they leave add new kinds of notes to those that people keep in mind; and what never fades is of families. */
import estateAndNotes from './estate.json';
import family from './family.json';
import holdingNotes from './holdingNotes.json';
import houses from './houses.json';
import relations from './relations.json';

const { notes, ...families } = family;
const { notes: ofEstates, ...estate } = estateAndNotes;
const { bonds } = relations;

export const relationsAndFamilies = {
  ...relations, ...families, estate, houses,
  bonds: {
    ...bonds, weights: { ...bonds.weights, ...notes.weights, ...holdingNotes.weights, ...ofEstates.weights }, years: { ...bonds.years, ...notes.years, ...holdingNotes.years, ...ofEstates.years },
    kin: notes.kin, childhood: notes.childhood,
  },
};
