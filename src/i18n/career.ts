/** What the player reads about abilities, studies, the career, the Chair's desk and what is known from inside; part of `it`. */
import type { Brake, InsidePicture, Outlook } from '../engine/inside';
import type { Sureness } from '../engine/knowledge';
import type { Ability, SchoolLevel, StandingBlock, TradeBlock } from '../engine/types';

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
  // Not «lo conosci bene»: the game cannot tell how to say it of a woman, and it is said of companies too.
  well: 'stima molto buona',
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

/** Why somebody may not trade: who has a post there, and who has left one, for whom only what they knew then counts. */
const tradingBlock: Record<'inPost' | 'left', Record<TradeBlock | 'atRiskPrivate', string>> = {
  inPost: {
    quarter: 'Chi ha un incarico qui può comprare e vendere queste azioni solo nei primi 30 giorni di ogni trimestre, e non mentre il consiglio ha una decisione aperta.',
    item: 'Il consiglio ha una decisione aperta: finché non è chiusa, chi ha un incarico qui non può comprare o vendere queste azioni.',
    atRisk: 'Questa azienda potrebbe essere superata da un’altra. Finché non si sa come va a finire, chi ha un incarico qui non può comprarne né venderne le azioni.',
    atRiskPrivate: 'Questa azienda potrebbe essere superata da un’altra. Finché non si sa come va a finire, chi ha un incarico qui non può offrirsi di comprarne le azioni né mettere in vendita le sue. Puoi accettare un’offerta che ti arriva.',
    setback: 'In questa azienda c’è un imprevisto che aspetta la tua decisione: finché non hai scelto non puoi comprarne o venderne le azioni.',
    setbackSettled: 'Di un imprevisto di questa azienda hai saputo prima degli altri, e gli effetti non sono ancora nei conti: puoi comprare e vendere queste azioni solo dopo i prossimi conti trimestrali e, se l’azienda è quotata, nei soliti 30 giorni.',
    jobOffer: 'Questa azienda ti ha offerto un lavoro, e gli altri ancora non lo sanno: finché l’offerta è aperta non puoi comprare o vendere le sue azioni.',
  },
  left: {
    quarter: 'Hai lasciato da poco un incarico qui: per ora vale ancora la regola di chi ce l’ha, e queste azioni si comprano e si vendono solo nei primi 30 giorni di ogni trimestre.',
    item: 'Quando hai lasciato il tuo incarico il consiglio aveva una decisione aperta, e non l’ha ancora chiusa. Fino ad allora non puoi comprare o vendere queste azioni; dopo, solo nei primi 30 giorni di un trimestre.',
    atRisk: 'Quando hai lasciato il tuo incarico questa azienda rischiava di essere superata da un’altra, e non si sa ancora come va a finire: per ora non puoi comprarne né venderne le azioni.',
    atRiskPrivate: 'Quando hai lasciato il tuo incarico questa azienda rischiava di essere superata da un’altra, e non si sa ancora come va a finire: per ora non puoi offrirti di comprarne le azioni né mettere in vendita le tue. Puoi accettare un’offerta che ti arriva.',
    setback: 'Quando hai lasciato il tuo incarico c’era un imprevisto da decidere: per ora non puoi comprare o vendere queste azioni.',
    setbackSettled: 'Quando avevi un incarico qui hai saputo di un imprevisto prima degli altri, e gli effetti non sono ancora nei conti: per comprare o vendere queste azioni aspetta i prossimi conti trimestrali.',
    jobOffer: 'Questa azienda ti ha offerto un lavoro, e gli altri ancora non lo sanno: finché l’offerta è aperta non puoi comprare o vendere le sue azioni.',
  },
};

/** When they may again: a date only where it is sure, or else what must happen first. */
const tradingWhen = {
  exact: 'Potrai farlo dal {date}.',
  earliest: 'Non prima del {date}, e solo quando il consiglio avrà chiuso le decisioni aperte: spesso ne apre proprio a inizio trimestre.',
  latest: 'Potrai farlo al più tardi dal {date}.',
  item: 'Potrai farlo quando sarà chiusa, se i 30 giorni non sono già passati; altrimenti bisogna aspettare il trimestre dopo.',
  atRisk: 'Potrai farlo quando si saprà com’è finita, nei primi 30 giorni di un trimestre.',
  atRiskPrivate: 'Potrai farlo quando si saprà com’è finita.',
  setback: 'Potrai farlo dopo avere deciso, se non ci sono altri limiti.',
  setbackSettled: 'Potrai farlo dopo i prossimi conti trimestrali.',
  jobOffer: 'Potrai farlo dopo avere risposto, se non ci sono altri limiti.',
} as const;

const standing: Record<StandingBlock, string> = {
  alreadyOpen: 'Il consiglio deve già votare chi lo presiede.',
  cooldown: 'Il consiglio ti ha detto di no da poco: aspetta prima di candidarti ancora.',
};

export const career = {
  title: 'Carriera',
  lead: 'Gli incarichi che hai, che cosa sai fare e quanta fama hai: tutto quello che conta quando qualcuno ti affida un’azienda.',
  ability,
  abilities: 'Capacità',
  sureness,
  /** `{at}` and `{upTo}` are numbers of stars. */
  stars: '{at} su 5, può arrivare a {upTo}',
  /** Of what cannot get better, or has no potential. */
  starsStill: '{at} su 5',
  /** An estimate of which nobody says how sure it is. */
  guess: 'stima',
  range: 'tra {low} e {high}',
  /** Before a range: an ability as it is today. */
  today: 'oggi',
  rangeHelp: 'Il valore di oggi sta {range} stelle.',
  surenessHelp: 'Più vedi da vicino, più la stima è buona: da fuori è incerta, da socio migliora, con un incarico in azienda è molto buona.',
  starsHelp: 'Le stelle piene dicono che cosa sa fare oggi, quelle trasparenti fin dove può arrivare.',
  still: 'In questa partita, cominciata prima, le capacità non cambiano nel tempo.',
  /** What the player can tell of themself. */
  mine: 'Le stelle piene dicono che cosa sai fare oggi: lo conosci con esattezza. Quelle trasparenti dicono fin dove puoi arrivare: è una buona stima.',
  /** The ability that a post asks for. */
  forPost: 'per l’incarico che ha',
  forMyPost: 'per l’incarico che hai',
  /** `{level}` and `{field}` are words from the two lists that follow. */
  schooling: 'Studi: {level}, {field}',
  schoolingPlain: 'Studi: {level}',
  schoolLevel,
  schoolField,
  fame: 'Fama',
  fameRank: 'Posto nella classifica della fama',
  rankOf: '{rank}ª su {total}',
  attentionOf: '{used} su {limit}',
  /** After a post: the points of attention it takes. */
  takes: 'attenzione {n}',
  withinLimit: 'Sei dentro il limite: segui bene tutto quello che hai.',
  overLimit: 'Oltre il limite: dove guidi un’azienda o ne sei dirigente rendi solo {part} di quanto potresti.',
  noCareer: 'Qui non c’è ancora niente da raccontare.',
  history: {
    title: 'La tua crescita',
    none: 'Fama e capacità si segnano qui ogni anno: dal secondo anno vedrai come cambiano.',
    /** Of a game where abilities stand still: nothing is promised of them. */
    noneOfFame: 'La fama si segna qui ogni anno: dal secondo anno vedrai come cambia.',
    year: 'Nel {year}',
    scale: 'Dal {first} al {last}. Ogni riquadro va da 1 a 5 stelle.',
    column: 'Anno',
    /** For who has the drawing read to them. */
    moved: '{name}: da {from} a {to} stelle, dal {first} al {last}',
    steady: '{name}: ferma a {to} stelle, dal {first} al {last}',
  },
  toCareer: 'Vai alla tua carriera',
  toCareerLead: 'Incarichi, capacità e fama hanno una schermata loro.',
  howTheyLead: 'Come guida',
  inside: {
    title: 'Quadro riservato',
    lead: 'Lo vedi perché hai un incarico qui: da fuori non si sa.',
    outlookTitle: 'Nei prossimi dodici mesi',
    outlook,
    brakeTitle: 'Che cosa frena l’azienda',
    brake,
    noBrake: 'niente in particolare',
    opinionTitle: 'Che cosa ne pensano gli altri',
    opinion,
  },
  tradingBlock,
  tradingWhen,
  /** Why a director may not stand for Chair now. */
  standing,
} as const;
