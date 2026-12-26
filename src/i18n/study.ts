/** The words of the courses for adults: by id, as the pack has them. */
const courses: Record<string, { name: string; what: string }> = {
  breve: { name: 'Corso breve', what: 'Tre mesi per imparare le basi di una materia.' },
  specializzazione: { name: 'Specializzazione', what: 'Nove mesi per approfondire una materia.' },
  master: { name: 'Master', what: 'Un anno e mezzo impegnativo: impari molto e puoi arrivare un po’ più lontano.' },
  serale: { name: 'Laurea serale', what: 'Tre anni di lezioni la sera: alla fine hai un titolo di studio più alto.' },
  coach: { name: 'Coach personale', what: 'Sei mesi con chi ti insegna a guidare le persone.' },
  settore: { name: 'Scuola di settore', what: 'Quattro mesi dentro un settore: contano come un anno di esperienza per chi ci fonda un’azienda.' },
};

/** Null for a course of a later game. */
export const courseText = (id: string): { name: string; what: string } | null => (Object.hasOwn(courses, id) ? courses[id]! : null);
