/** What the player reads about abilities, studies, the career, the Chair's desk and what is known from inside; part of `it`. */
import type { Brake, InsidePicture, Outlook } from '../engine/inside';
import type { Sureness } from '../engine/knowledge';
import type { Ability, ErrorCode, ExecArea, JobOffer, LostWhy, LeaveHow, RefusalWhy, SchoolLevel, StandingBlock, TradeBlock } from '../engine/types';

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
const tradingBlock: Record<'inPost' | 'left', Record<TradeBlock | 'atRiskPrivate' | 'setbackSettledPrivate' | 'talkOfFace' | 'talkOfBefore' | 'talkWaits', string>> = {
  inPost: {
    quarter: 'Chi ha un incarico qui può comprare e vendere queste azioni solo nei primi 30 giorni di ogni trimestre, e non mentre il consiglio ha una decisione aperta.',
    item: 'Il consiglio ha una decisione aperta: finché non è chiusa, chi ha un incarico qui non può comprare o vendere queste azioni.',
    atRisk: 'Questa azienda potrebbe essere superata da un’altra. Finché non si sa come va a finire, chi ha un incarico qui non può comprarne né venderne le azioni.',
    atRiskPrivate: 'Questa azienda potrebbe essere superata da un’altra. Finché non si sa come va a finire, chi ha un incarico qui non può offrirsi di comprarne le azioni né mettere in vendita le sue. Puoi accettare un’offerta che ti arriva.',
    setback: 'In questa azienda c’è un imprevisto che aspetta la tua decisione: finché non hai scelto non puoi comprarne o venderne le azioni.',
    setbackSettled: 'Di un imprevisto di questa azienda hai saputo prima degli altri, e gli effetti non sono ancora nei conti: puoi comprare e vendere queste azioni solo dopo i prossimi conti trimestrali, nei soliti 30 giorni.',
    setbackSettledPrivate: 'Di un imprevisto di questa azienda hai saputo prima degli altri, e gli effetti non sono ancora nei conti: puoi comprare e vendere queste azioni solo dopo i prossimi conti trimestrali.',
    jobOffer: 'Questa azienda ti ha offerto un lavoro, e gli altri ancora non lo sanno: finché l’offerta è aperta non puoi comprare o vendere le sue azioni.',
    purchase: 'Sai che un’altra azienda sta per fare un’offerta per comprarla, e gli altri ancora non lo sanno: per ora non puoi comprarne o venderne le azioni.',
    talk: 'Si parla di te, e questa azienda ne perde clienti: i conti ancora non lo dicono. Puoi comprare e vendere queste azioni solo dopo i prossimi conti trimestrali.',
    talkOfFace: 'Si parla male di chi fa pubblicità a questa azienda, che ne perde clienti: i conti ancora non lo dicono. Puoi comprare e vendere queste azioni solo dopo i prossimi conti trimestrali.',
    talkOfBefore: 'Si è parlato di chi c’era prima di te, e questa azienda ne perde clienti: i conti ancora non lo dicono. Puoi comprare e vendere queste azioni solo dopo i prossimi conti trimestrali.',
    talkWaits: 'Si parla di te, e questa azienda può perdere clienti: dipende da che cosa rispondi. Finché non hai risposto non puoi comprare o vendere le sue azioni.',
  },
  left: {
    quarter: 'Hai lasciato da poco un incarico qui: per ora vale ancora la regola di chi ce l’ha, e queste azioni si comprano e si vendono solo nei primi 30 giorni di ogni trimestre.',
    item: 'Quando hai lasciato il tuo incarico il consiglio aveva una decisione aperta, e non l’ha ancora chiusa. Fino ad allora non puoi comprare o vendere queste azioni; dopo, solo nei primi 30 giorni di un trimestre.',
    atRisk: 'Quando hai lasciato il tuo incarico questa azienda rischiava di essere superata da un’altra, e non si sa ancora come va a finire: per ora non puoi comprarne né venderne le azioni.',
    atRiskPrivate: 'Quando hai lasciato il tuo incarico questa azienda rischiava di essere superata da un’altra, e non si sa ancora come va a finire: per ora non puoi offrirti di comprarne le azioni né mettere in vendita le tue. Puoi accettare un’offerta che ti arriva.',
    setback: 'Quando hai lasciato il tuo incarico c’era un imprevisto da decidere: per ora non puoi comprare o vendere queste azioni.',
    setbackSettled: 'Quando avevi un incarico qui hai saputo di un imprevisto prima degli altri, e gli effetti non sono ancora nei conti: per comprare o vendere queste azioni aspetta i prossimi conti trimestrali.',
    setbackSettledPrivate: 'Quando avevi un incarico qui hai saputo di un imprevisto prima degli altri, e gli effetti non sono ancora nei conti: per comprare o vendere queste azioni aspetta i prossimi conti trimestrali.',
    jobOffer: 'Questa azienda ti ha offerto un lavoro, e gli altri ancora non lo sanno: finché l’offerta è aperta non puoi comprare o vendere le sue azioni.',
    purchase: 'Sai che un’altra azienda sta per fare un’offerta per comprarla, e gli altri ancora non lo sanno: per ora non puoi comprarne o venderne le azioni.',
    talk: 'Si parla di te, e questa azienda ne perde clienti: i conti ancora non lo dicono. Puoi comprare e vendere queste azioni solo dopo i prossimi conti trimestrali.',
    talkOfFace: 'Si parla male di chi fa pubblicità a questa azienda, che ne perde clienti: i conti ancora non lo dicono. Puoi comprare e vendere queste azioni solo dopo i prossimi conti trimestrali.',
    talkOfBefore: 'Si è parlato di chi c’era prima di te, e questa azienda ne perde clienti: i conti ancora non lo dicono. Puoi comprare e vendere queste azioni solo dopo i prossimi conti trimestrali.',
    talkWaits: 'Si parla di te, e questa azienda può perdere clienti: dipende da che cosa rispondi. Finché non hai risposto non puoi comprare o vendere le sue azioni.',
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
  purchase: 'Potrai farlo quando si saprà com’è finita.',
  talk: 'Potrai farlo dopo i prossimi conti trimestrali.',
  talkWaits: 'Se l’azienda non perde niente, potrai farlo dopo avere risposto. Se perde clienti, dopo i prossimi conti trimestrali.',
} as const;

const standing: Record<StandingBlock, string> = {
  alreadyOpen: 'Il consiglio deve già votare chi lo presiede.',
  cooldown: 'Il consiglio ti ha detto di no da poco: aspetta prima di candidarti ancora.',
};

/** Why a post is free: with anything but `vacant`, whoever leads the company stays until the player has answered. */
const whyFree: Record<JobOffer['why'], string> = {
  vacant: 'Il posto è vuoto.',
  dismissed: 'Il consiglio sostituisce chi la guida oggi, che resta finché non rispondi.',
  resigned: 'Chi la guida oggi ha deciso di andarsene, e resta finché non rispondi.',
  retired: 'Chi la guida oggi va in pensione, e resta finché non rispondi.',
  poached: 'Chi la guida oggi passa a un’altra azienda, e resta finché non rispondi.',
  laidOff: 'Chi la guida oggi lascia, e resta finché non rispondi.',
  died: 'Il posto è vuoto.',
};

/** Why a company said no: after a colon. */
const refusedWhy: Record<RefusalWhy, string> = {
  betterCandidate: 'un’altra persona le è sembrata più adatta',
  notHiring: 'per ora non prende nessuno per questo posto',
};

/** Why a post cannot be asked for now, where the usual message would not fit. */
const applyBlock: Partial<Record<ErrorCode, string>> = {
  pending: 'Hai già una richiesta o un’offerta aperta con questa azienda: aspetta la risposta.',
  cooldown: 'Con questa azienda è andata male da meno di un anno: riprova più avanti.',
  notAllowed: 'Questo posto non lo puoi chiedere: forse hai già un incarico in questa azienda.',
};

/** A post that is lost, by how it went: `{role}` is a post, `{company}` its company. */
const lost: Partial<Record<LeaveHow, string>> & { other: string } = {
  dismissed: '{company} ti ha tolto l’incarico: {role}. Anche la tua fama ne risente.',
  laidOff: '{company} rinuncia al tuo incarico: {role}.',
  other: 'Non hai più il tuo incarico in {company}: {role}.',
};

/** The same where the company itself is the reason. */
const laidOff: Record<LostWhy, string> = {
  noCash: '{company} non ha più i soldi per pagarti: perdi il tuo incarico ({role}).',
  bankrupt: '{company} è fallita: perdi il tuo incarico ({role}).',
  liquidated: '{company} ha chiuso: perdi il tuo incarico ({role}).',
  acquired: '{company} è stata comprata da un’altra azienda: perdi il tuo incarico ({role}).',
};

/** A post in a sentence; `{area}` is what an executive looks after. */
const roleInText: Record<JobOffer['kind'], string> = {
  ceo: 'amministratore delegato', chair: 'Presidente', director: 'consigliere', cLevel: 'dirigente per {area}',
};
const areaOfRole: Record<ExecArea, string> = { finance: 'la finanza', operations: 'le operazioni', commercial: 'le vendite', product: 'il prodotto' };

/** Posts offered, asked for, taken and left. */
const jobs = {
  roleInText,
  areaOfRole,
  offers: 'Offerte di lavoro',
  offersLead: 'Il lavoro ti dà uno stipendio, ma prende attenzione e mette limiti alle azioni dell’azienda.',
  days: 'Hai {n} giorni: rispondi entro il {date}',
  lastDay: 'Rispondi oggi: da domani non vale più',
  /** After why the post is free: the last day on which they can answer. */
  kept: 'Fino al {date} il posto è tenuto per te: se non rispondi, l’azienda sceglie qualcun altro e per un anno non ti cerca più.',
  whyFree,
  gives: 'Che cosa ti dà',
  gross: 'Al mese, prima delle tasse',
  net: 'Al mese, in tasca',
  unpaid: 'Nessun compenso',
  shares: 'Azioni in regalo',
  sharesPart: '{part} dell’azienda',
  sharesLocked: 'Le azioni si possono vendere dal {date}; se te ne vai prima, tornano all’azienda.',
  stops: 'Il tuo stipendio base di {amount} al mese si ferma: {change}.',
  more: 'in tutto prendi {amount} al mese in più',
  less: 'in tutto prendi {amount} al mese in meno',
  same: 'in tutto prendi quanto oggi',
  attention: 'Quanta attenzione prende',
  takes: 'Attenzione che prende',
  now: 'Oggi ne usi',
  then: 'Dopo ne useresti',
  of: '{n} su {limit}',
  within: 'Resti dentro il limite: segui bene tutto.',
  beyond: 'Oltre il limite: i tuoi incarichi operativi renderanno circa {part} di ora.',
  changes: 'Che cosa cambia per te',
  starts: 'Se accetti, cominci oggi.',
  votedByHolders: 'Se accetti, l’azienda ti propone ai soci: entri in consiglio solo se votano sì.',
  votedByBoard: 'Se accetti, vota il consiglio: presiedi solo se dice sì.',
  /** What a post keeps them from. */
  limits: {
    already: 'Hai già un incarico qui: per le sue azioni valgono i limiti di adesso.',
    window: 'Potrai comprare e vendere le sue azioni solo nei primi 30 giorni di ogni trimestre, e mai mentre il consiglio ha una decisione aperta.',
    atRisk: 'L’azienda rischia di essere superata da un’altra: finché non si sa come va a finire non potrai comprarne o venderne le azioni.',
    private: 'Non è quotata: potrai comprarne e venderne le azioni, ma non mentre rischia di essere superata da un’altra azienda.',
  },
  /** How the money of the company looks to them; `sound` is said by who offers its lead, and is certain. */
  money: {
    sound: 'Chi ti offre il posto lo garantisce: oggi l’azienda guadagna, o ha soldi per almeno un anno.',
    underAYear: 'Attenzione: sembra avere soldi per meno di un anno. Se non ne trova altri chiude, e perdi l’incarico.',
    underSixMonths: 'Attenzione: sembra avere soldi per meno di sei mesi. Se non ne trova altri chiude, e perdi l’incarico.',
  },
  /** For who sits on that board, and so knows. */
  rivals: {
    none: 'Non c’è nessun altro in corsa.',
    one: 'C’è un’altra persona in corsa.',
    many: 'Ci sono altre {n} persone in corsa.',
  },
  accept: 'Accetta',
  refuse: 'Rifiuta',
  /** `{act}` is what a button says: for who cannot see which post it is about. */
  named: '{act}: {role}, {company}',
  acceptConfirm: 'Accetti l’incarico?',
  acceptText: {
    works: '{role} in {company}. Cominci oggi.',
    director: '{role} in {company}. L’azienda ti propone ai soci: entri in consiglio solo se votano sì.',
    chair: '{role} di {company}. Vota il consiglio: presiedi solo se dice sì.',
  },
  accepted: {
    works: 'Hai accettato: da oggi lavori in {company}.',
    director: 'Hai accettato: ora i soci di {company} votano se farti entrare in consiglio.',
    chair: 'Hai accettato: ora il consiglio di {company} vota se farti presiedere.',
  },
  refuseConfirm: 'Rifiuti l’offerta?',
  refuseText: '{role} in {company}: l’azienda sceglierà qualcun altro. Per un anno non ti cercherà più, e tu non potrai chiederle un posto.',
  refused: 'Hai detto di no a {company}.',
  gone: 'Questa offerta non c’è più: è scaduta, o l’azienda ha cambiato idea.',
  pay: {
    title: 'Che cosa guadagni al mese',
    net: 'Dai tuoi incarichi, in tasca',
    gross: 'Prima delle tasse',
    generic: 'Stipendio base',
    genericStops: 'Si ferma quando prendi un incarico pagato da dirigente o da amministratore delegato.',
    genericStopped: 'Lo stipendio base non arriva finché ti paga un incarico da dirigente o da amministratore delegato.',
  },
  resign: {
    button: 'Dimettiti',
    confirm: 'Ti dimetti?',
    text: '{role} in {company}: te ne vai oggi, e l’azienda sceglierà qualcun altro.',
    pay: 'Non prenderai più {amount} al mese.',
    genericBack: 'Dal mese prossimo torna lo stipendio base, se ne avevi uno.',
    /** `{stars}` is a number, with a comma. */
    fame: 'Perdi {stars} stelle di fama: {why}.',
    fameWhy: {
      leftEarly: 'te ne vai dopo meno di un anno',
      inCrisis: 'lasci un’azienda in difficoltà',
      both: 'te ne vai dopo meno di un anno, e lasci un’azienda in difficoltà',
    },
    noFame: 'La tua fama non ne risente.',
    shares: 'Restituisci {n} azioni che avevi ricevuto con l’incarico.',
    sharesOne: 'Restituisci l’azione che avevi ricevuto con l’incarico.',
    done: 'Hai lasciato il tuo incarico in {company}.',
    gone: 'Questo incarico non è più tuo.',
    seats: 'La presidenza e i posti in consiglio si lasciano dalla scheda dell’azienda.',
  },
  applications: {
    title: 'Le tue candidature',
    since: 'chiesto il {date}',
    answers: 'Risponde il {date}.',
    waits: 'Aspetta che chi la guida se ne vada: un anno al massimo, poi ti dice di no.',
    refused: 'Ha detto di no: {why}. Potrai riprovare dal {date}.',
    /** Counts as a no: the company is not asked again at once. */
    takenBack: 'Hai ritirato la candidatura. Potrai riprovare dal {date}.',
    withdraw: 'Ritira',
    /** Those that got a no, folded away. */
    refusedOnes: { one: '1 candidatura respinta o ritirata', many: '{n} candidature respinte o ritirate' },
    withdrawConfirm: 'Ritiri la candidatura?',
    withdrawText: '{role} in {company}: l’azienda non ti risponderà più, e per un anno non potrai chiederle altri posti.',
    withdrawn: 'Hai ritirato la candidatura a {company}.',
    gone: 'Questa candidatura non c’è più: forse l’azienda ha già risposto.',
  },
  refusedWhy,
  search: {
    title: 'Cerca un incarico',
    lead: 'Le offerte arrivano da sole, più spesso a chi è famoso. Se non vuoi aspettare, candidati tu: qui trovi solo aziende che stanno assumendo.',
    needsAYear: 'Per ricevere offerte di guidare un’azienda serve almeno un anno in un posto di guida o da dirigente.',
    onlyNewborn: 'Hai guidato solo aziende appena nate: finché è così, nessuno viene a offrirti di guidare la sua. Puoi sempre candidarti tu.',
    show: 'Vedi chi cerca qualcuno',
    hide: 'Chiudi l’elenco',
    filter: 'Quale incarico',
    size: 'Grandezza dell’azienda',
    sizes: { any: 'Tutte', small: 'Piccole', medium: 'Medie', large: 'Grandi' },
    sizesHelp: 'Piccole: ancora agli inizi. Medie: in crescita. Grandi: mature o in calo.',
    sectors: 'Settori',
    noneSuch: 'Oggi nessuna azienda con queste caratteristiche cerca qualcuno: cambia i filtri.',
    any: 'Tutti',
    cLevel: 'Dirigente',
    director: 'Consigliere',
    ceo: 'Amministratore delegato',
    /** Under what a post pays before tax. */
    net: '{amount} in tasca',
    none: 'Oggi nessuna azienda cerca qualcuno per questi posti.',
    /** Of the head: no company says beforehand that it will change. */
    noneToLead: 'Nessuna azienda annuncia che cambierà chi la guida. Se ne vuoi guidare una, candidati dalla sua scheda: ti risponde quando il posto si libera.',
    more: 'Mostra altri {n}',
  },
  apply: {
    button: 'Candidati',
    /** On the page of a company there is no need to say which. */
    named: 'Candidati: {role}',
    confirm: 'Ti candidi?',
    text: 'Chiedi a {company} questo posto: {role}. Risponde in qualche settimana: il giorno lo trovi in Carriera.',
    head: 'Chiedi a {company} di guidarla. Ti risponde solo quando chi la guida se ne va, e aspetta un anno al massimo.',
    /** Where its name is not known yet. */
    thisCompany: 'questa azienda',
    /** The player's own ability that the post asks for. */
    counts: 'La tua capacità: {ability}',
    others: 'L’azienda guarda anche altre persone: sceglie te solo se le sembri la persona più adatta.',
    yes: {
      works: 'Se dice di sì cominci subito, senza un’altra conferma.',
      director: 'Se dice di sì ti propone ai soci: entri in consiglio solo se votano sì.',
    },
    notLooking: 'Adesso l’azienda non sta assumendo per questo posto: quasi di sicuro ti dirà di no.',
    done: 'Candidatura inviata a {company}.',
    block: applyBlock,
    /** With as many waiting as there may be. */
    tooMany: 'Hai già {n} candidature in attesa, e di più non si può: aspetta una risposta, o ritirane una.',
    /** On the page of a company, in place of the buttons. */
    asked: 'Hai chiesto il posto di {role}: risponde il {date}.',
    askedHead: 'Hai chiesto di guidarla: risponde quando chi la guida se ne va, o quando il consiglio lo sostituisce.',
    saidNo: 'Ha detto di no alla tua candidatura: {why}. Potrai riprovare dal {date}.',
    offered: 'Ti offre un posto: {role}.',
  },
  toOffer: 'Vedi l’offerta',
  toOffers: 'Vedi le offerte',
  toCareer: 'Apri Carriera',
  /** What the number next to Carriera counts. */
  badge: 'Offerte di lavoro che aspettano risposta',
  notice: {
    /** After what has stopped it. */
    stopped: 'Il tempo è in pausa.',
    offer: '{company} ti offre un incarico: {role}.',
    offers: 'Hai {n} nuove offerte di lavoro.',
    setback: 'Un imprevisto in {company} aspetta la tua decisione.',
    setbacks: '{n} imprevisti aspettano la tua decisione.',
    /** Something in the life of the player, by the title of its card. */
    card: 'Ti è successo qualcosa, e aspetta una tua risposta.',
    cardNamed: 'Ti è successo qualcosa: «{title}».',
    lost,
    laidOff,
    answered: {
      works: '{company} ha detto sì: è tuo il posto di {role}.',
      director: '{company} ha detto sì: ora i soci votano se farti entrare in consiglio.',
      chair: '{company} ha detto sì: ora il consiglio vota se farti presiedere.',
      refused: '{company} ha detto di no alla tua candidatura: {why}.',
      refusedPlain: '{company} ha detto di no alla tua candidatura.',
    },
    overload: 'Hai troppi impegni: nei tuoi incarichi operativi ora rendi circa {part} di quanto potresti.',
    shortOfCash: '{company} ha soldi per meno di sei mesi, e non cercherà capitale da sola: pensaci adesso.',
    shortOfCashAlone: '{company} ha soldi per meno di sei mesi: cercherà capitale da sola, ma puoi pensarci tu.',
    /** Of somebody they had chosen, and what to do to have it no more. */
    execLet: {
      laidOff: '{company} ha mandato via da sola {person}, che avevi scelto tu per seguire {area}: in cassa restano pochi soldi.',
      dismissed: '{company} ha mandato via da sola {person}, che avevi scelto tu per seguire {area}: non sembrava la persona giusta.',
      keep: 'Se vuoi decidere sempre tu, nella pagina dell’azienda togli la spunta a «Lascia che l’azienda assuma e mandi via da sola».',
    },
  },
} as const;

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
  jobs,
} as const;
