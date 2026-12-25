/** What the player reads about abilities, studies, the career, the Chair's desk and what is known from inside; part of `it`. */
import type { Brake, InsidePicture, Outlook } from '../engine/inside';
import type { Sureness } from '../engine/knowledge';
import type { Ability, SchoolLevel } from '../engine/types';

const ability: Record<Ability, string> = {
  lead: 'Guida',
  finance: 'Finanza',
  operations: 'Operazioni',
  commercial: 'Commerciale',
  product: 'Prodotto',
};

/** Nothing to add when it is exact. */
const sureness: Record<Sureness, string | null> = {
  uncertain: 'stima incerta',
  good: 'stima buona',
  well: 'lo conosci bene',
  exact: null,
};

const schoolLevel: Record<SchoolLevel, string> = {
  basic: 'scuola dell’obbligo',
  diploma: 'diploma',
  degree: 'laurea',
  top: 'studi di eccellenza',
};

const schoolField: Record<Ability, string> = {
  lead: 'gestione d’impresa',
  finance: 'economia e finanza',
  operations: 'ingegneria',
  commercial: 'commercio e marketing',
  product: 'scienze e design',
};

const outlook: Record<Outlook, string> = {
  strong: 'Le vendite dovrebbero crescere molto',
  up: 'Le vendite dovrebbero crescere',
  flat: 'Le vendite dovrebbero restare come sono',
  down: 'Le vendite dovrebbero calare',
};

const brake: Record<Brake, string> = {
  idea: 'il prodotto',
  lead: 'chi la guida',
  finance: 'la finanza',
  operations: 'le operazioni',
  commercial: 'le vendite',
  product: 'chi segue il prodotto',
  fame: 'la poca fama di chi la guida',
  cash: 'la poca cassa',
};

const opinion: Record<NonNullable<InsidePicture['opinion']>, string> = {
  below: 'Da fuori la stimano meno di quanto vedi tu',
  fair: 'Da fuori la stimano come la vedi tu',
  above: 'Da fuori la stimano più di quanto vedi tu',
};

export const career = {
  title: 'Carriera',
  ability,
  sureness,
  /** `{at}` and `{upTo}` are numbers of stars, `{sureness}` one of the words above. */
  stars: '{at} su 5, può arrivare a {upTo} · {sureness}',
  starsExact: '{at} su 5, può arrivare a {upTo}',
  starsHelp: 'Le stelle piene dicono che cosa sa fare oggi, quelle trasparenti fin dove può arrivare.',
  still: 'In questa partita, cominciata prima, le capacità non cambiano nel tempo.',
  /** `{level}` and `{field}` are words from the two lists that follow. */
  schooling: 'Studi: {level}, {field}',
  schoolLevel,
  schoolField,
  inside: {
    title: 'Quadro riservato',
    outlook,
    brakeTitle: 'Che cosa frena l’azienda',
    brake,
    opinion,
  },
  tradingBlock:
    'Chi ha un incarico qui può comprare e vendere queste azioni solo nei primi 30 giorni di ogni trimestre, e non mentre il consiglio decide.',
} as const;
