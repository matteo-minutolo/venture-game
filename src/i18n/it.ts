/**
 * Every string the player sees, in Italian. Components hold no literals.
 * Words in {braces} are filled in by the interface, some of them with links.
 */
import type { CompanySort, SizeClass } from '../engine/viewTypes';
import type {
  Course, ErrorCode, ExecArea, MotionKind, NewsKind, NotOpened, RoundOver, PlayerSetup, ProposableKind, ProposalBlock, RoleKind, Round,
  SeatKind, Stage, Tombstone, SectorPhase, Trend,
} from '../engine/types';
import { career } from './career';
import { chair } from './chair';
import { estateBlocks, estatePlain, estateTags } from './estate';
import { houseBlocks, housePlain, houseTags } from './houses';
import { publicBlocks, publicPlain, publicTags } from './publicLife';
import { bargainBlocks } from './bargain';
import { holdingBlocks, holdingNews, holdingTags } from './group';

const stage: Record<Stage, string> = {
  idea: 'Idea',
  seed: 'Avvio',
  early: 'Prima crescita',
  growth: 'Espansione',
  mature: 'Maturità',
  decline: 'Declino',
};

/** Short names, in the same alphabetical order as the full ones, by which the engine sorts. */
const sector: Record<string, string> = {
  alimentare: 'Alimentare',
  automotive: 'Automotive',
  biotech: 'Biotecnologie',
  distribuzione: 'Distribuzione',
  energia: 'Energia',
  fintech: 'Fintech',
  immobiliare: 'Immobiliare',
  industria: 'Meccanica',
  media: 'Media',
  moda: 'Moda e lusso',
  salute: 'Salute',
  software: 'Software',
  logistica: 'Trasporti',
  turismo: 'Turismo',
  // Not a sector: what is said of a company that has none.
  holding: 'Holding',
};

const motion: Record<MotionKind, string> = {
  acquisition: 'vendita dell’azienda',
  capitalIncrease: 'aumento di capitale',
  ipo: 'quotazione in borsa',
  liquidation: 'liquidazione',
  seekSale: 'ricerca di un compratore',
  dividend: 'dividendo',
  replaceCeo: 'nuovo amministratore delegato',
  course: 'cambio di rotta',
  ceoPay: 'compenso dell’amministratore',
  electChair: 'elezione del Presidente',
  acquire: 'acquisto di un’altra azienda',
  appointIndependent: 'nomina di un consigliere indipendente',
  revokeIndependent: 'revoca di un consigliere indipendente',
  related: 'affare della holding',
  reshape: 'cambiamento del gruppo',
  face: 'compenso a chi la guida, o a un parente, per fare pubblicità',
};

/**
 * Which one a round is among those of its company, counting those that went well. The
 * usual names (seed, serie A) are not shown: they are taken for the phase of the company.
 */
const roundNumber: Record<Round['label'], string> = {
  'pre-seed': '1°',
  seed: '2°',
  A: '3°',
  B: '4°',
  C: '5°',
  'D+': 'oltre il 5°',
};

/** The same inside a sentence about the company. */
const roundInText: Record<Round['label'], string> = {
  'pre-seed': 'il suo 1° aumento di capitale',
  seed: 'il suo 2° aumento di capitale',
  A: 'il suo 3° aumento di capitale',
  B: 'il suo 4° aumento di capitale',
  C: 'il suo 5° aumento di capitale',
  'D+': 'un aumento di capitale successivo al 5°',
};

/** How a sector is going. */
const sectorPhase = {
  boom: 'Boom',
  expansion: 'Buon momento',
  normal: 'Normale',
  slowdown: 'Rallentamento',
  crisis: 'Crisi',
} as const satisfies Record<SectorPhase, string>;

/** The same as news, after the name of the sector. */
const sectorNews: Record<SectorPhase, string> = {
  boom: 'il settore è in pieno boom',
  expansion: 'il settore attraversa un buon momento',
  normal: 'il settore torna alla normalità',
  slowdown: 'il settore rallenta',
  crisis: 'il settore entra in crisi',
};

const newsTag: Record<NewsKind, string> = {
  founded: 'Nascita',
  roundOpened: 'Aumento',
  roundClosed: 'Aumento',
  roundFailed: 'Aumento fallito',
  acquired: 'Acquisizione',
  ipo: 'Quotazione',
  dividend: 'Dividendo',
  bankrupt: 'Fallimento',
  liquidated: 'Liquidazione',
  ceoChanged: 'Vertici',
  motionOpened: 'Assemblea',
  motionResolved: 'Assemblea',
  death: 'Lutto',
  playerTrade: 'Scambio',
  playerForcedSale: 'Vendita',
  pendingCancelled: 'Annullato',
  playerAllotment: 'Assegnazione',
  playerDividend: 'Dividendo',
  bidReceived: 'Offerta',
  doubled: 'Crescita',
  sectorPhase: 'Settore',
  execHired: 'Vertici',
  execLeft: 'Vertici',
  courseChanged: 'Rotta',
  chairElected: 'Consiglio',
  seatChanged: 'Consiglio',
  playerYear: 'Riepilogo',
  split: 'Azioni',
  challenged: 'Concorrenza',
  overtaken: 'Concorrenza',
  heldOff: 'Concorrenza',
  capitalNotNeeded: 'Aumento ritirato',
  jobOffered: 'Lavoro',
  jobOfferClosed: 'Lavoro',
  applicationAnswered: 'Lavoro',
  postLost: 'Lavoro',
  shortOfCash: 'Cassa',
  purchaseEnded: 'Acquisizione',
  setbackOpened: 'Imprevisto',
  setbackSettled: 'Imprevisto',
  courseEnded: 'Studi',
  traitGained: 'Carattere',
  lifeSettled: 'La tua vita',
  lifeClosed: 'La tua vita',
  loanEnded: 'Prestito',
  tieChanged: 'Persone',
  approached: 'Persone',
  courtshipEnded: 'La tua vita',
  proposalReceived: 'La tua vita',
  married: 'Famiglia',
  parted: 'Famiglia',
  marriageCold: 'Famiglia',
  childCame: 'Famiglia',
  cameOfAge: 'Famiglia',
  healthChanged: 'Salute',
  relativeDied: 'Lutto',
  studiesOver: 'Famiglia',
  ...holdingTags,
  ...estateTags,
  traitFormed: 'Famiglia',
  ...houseTags,
  ...publicTags,
  talksOver: 'Trattativa',
};

/** `withAmount` is used only when the amount is known. */
const newsText: Record<NewsKind, { plain: string; withAmount?: string }> = {
  founded: { plain: 'Nasce {company}.' },
  roundOpened: {
    plain: '{company} apre {round}.',
    withAmount: '{company} cerca {amount} con {round}.',
  },
  roundClosed: {
    plain: '{company} completa {round}.',
    withAmount: '{company} raccoglie {amount} con {round}.',
  },
  roundFailed: {
    plain: '{company} non trova abbastanza investitori per {round}.',
    withAmount: '{company} cercava {amount} con {round}, ma non trova abbastanza investitori.',
  },
  acquired: {
    plain: '{acquirer} acquisisce {company}.',
    withAmount: '{acquirer} acquisisce {company} per {amount}.',
  },
  ipo: {
    plain: '{company} si quota in borsa.',
    withAmount: '{company} si quota in borsa e raccoglie {amount}.',
  },
  dividend: {
    plain: '{company} distribuisce un dividendo ai soci.',
    withAmount: '{company} distribuisce ai soci {amount} di dividendi.',
  },
  bankrupt: { plain: '{company} fallisce.' },
  liquidated: { plain: 'I soci mettono in liquidazione {company}, che chiude.' },
  ceoChanged: { plain: '{company} cambia amministratore delegato: arriva {person}.' },
  motionOpened: { plain: 'I soci di {company} sono chiamati a votare: {motion}.' },
  motionResolved: { plain: 'Si chiude il voto dei soci di {company}: {motion}.' },
  death: { plain: 'Muore {person}.' },
  playerTrade: { plain: 'Scambio di quote di {company}.' },
  playerForcedSale: { plain: 'Vendita forzata di quote di {company}.' },
  pendingCancelled: { plain: 'Operazione su {company} annullata.' },
  playerAllotment: { plain: 'Si chiude l’aumento di capitale di {company} che avevi sottoscritto.' },
  playerDividend: { plain: 'Ricevi un dividendo da {company}.' },
  bidReceived: { plain: 'Ricevi un’offerta per le tue azioni di {company}.' },
  doubled: { plain: '{company} raddoppia il fatturato in un anno.' },
  sectorPhase: { plain: '{sector}: {phase}.' },
  execHired: { plain: '{company} assume un nuovo dirigente.' },
  execLeft: { plain: 'Un dirigente lascia {company}.' },
  courseChanged: { plain: '{company} cambia rotta.' },
  chairElected: { plain: 'Il consiglio di {company} elegge un nuovo Presidente.' },
  seatChanged: { plain: 'Cambiano i tuoi posti nel consiglio di {company}.' },
  challenged: { plain: 'Qualcosa di nuovo attira i clienti di {company}: entro un paio d’anni rischia di essere superata. Il suo valore ne tiene già conto.' },
  overtaken: { plain: '{company} è stata superata: il suo prodotto non è più il migliore e per qualche anno perderà clienti.' },
  capitalNotNeeded: {
    plain: '{company} ha di nuovo abbastanza soldi: la richiesta di nuovo capitale è ritirata.',
    withAmount: '{company} ha di nuovo abbastanza soldi: la richiesta di {amount} è ritirata.',
  },
  heldOff: { plain: '{company} ha tenuto testa ai concorrenti nuovi: resta dov’era.' },
  split: { plain: '{company} divide le sue azioni: ognuna di quelle che avevi ora sono {ratio}, e ognuna vale in proporzione di meno. Quello che possiedi non cambia.' },
  playerYear: { plain: 'Il tuo {year} in {company}.' },
  jobOffered: { plain: '{company} ti offre un incarico.' },
  jobOfferClosed: { plain: 'L’offerta di lavoro di {company} non è più valida.' },
  applicationAnswered: { plain: '{company} risponde alla tua candidatura.' },
  postLost: { plain: 'Non hai più il tuo incarico in {company}.' },
  shortOfCash: { plain: '{company} ha soldi per meno di sei mesi, e non cercherà capitale da sola.' },
  purchaseEnded: { plain: '{company} ha chiuso la trattativa per comprare {target}.' },
  setbackOpened: { plain: 'Un imprevisto in {company}.' },
  setbackSettled: { plain: 'Si chiude un imprevisto in {company}.' },
  courseEnded: { plain: 'Il tuo corso è finito.' },
  traitGained: { plain: 'Quello che hai vissuto ti ha cambiato il carattere.' },
  // Said whole by `lifeNewsText` and `tieText`: these are for what has no words here.
  lifeSettled: { plain: 'Hai fatto una scelta nella tua vita.' },
  lifeClosed: { plain: 'Non c’è più niente da decidere.' },
  loanEnded: { plain: 'Un prestito che avevi fatto è finito.' },
  tieChanged: { plain: 'È cambiato il rapporto con una persona che conosci.' },
  approached: { plain: 'Hai chiesto qualcosa a una persona che conosci.' },
  // The same, by `familyNewsText`.
  courtshipEnded: { plain: 'Una storia è finita.' },
  proposalReceived: { plain: 'Ti chiedono di sposarvi.' },
  married: { plain: 'C’è stato un matrimonio in famiglia.' },
  parted: { plain: 'C’è stata una separazione in famiglia.' },
  marriageCold: { plain: 'Il tuo matrimonio è in crisi.' },
  childCame: { plain: 'La famiglia cresce.' },
  cameOfAge: { plain: 'In famiglia qualcuno ha diciotto anni.' },
  healthChanged: { plain: 'In famiglia è cambiata la salute di qualcuno.' },
  relativeDied: { plain: 'Hai perso un parente.' },
  studiesOver: { plain: 'Un parente ha finito gli studi.' },
  ...holdingNews,
  ...estatePlain,
  traitFormed: { plain: 'Il carattere di tuo figlio prende forma.' },
  ...housePlain,
  ...publicPlain,
  talksOver: { plain: 'Una trattativa è finita senza accordo.' },
};

const column: Record<Exclude<CompanySort['by'], 'myStake'>, string> = {
  name: 'Azienda',
  sector: 'Settore',
  stage: 'Fase',
  founded: 'Fondata',
  revenueY: 'Fatturato annuo',
  valuation: 'Valutazione',
  agreed: 'Concordato',
  offer: 'Confronto',
  trend: 'Andamento',
};

/** How revenue is going, year on year. */
const trend: Record<Trend, string> = {
  boom: 'In forte crescita',
  growing: 'In crescita',
  flat: 'Stabile',
  shrinking: 'In calo',
};

const fate: Record<Tombstone['fate'], string> = {
  bankrupt: 'Fallita',
  acquired: 'Acquisita',
  liquidated: 'Liquidata',
};

const fateText: Record<Tombstone['fate'], string> = {
  bankrupt: 'L’azienda ha finito i soldi ed è fallita. Le sue quote non valgono più nulla.',
  acquired: 'L’azienda è stata acquisita e non esiste più come società a sé.',
  liquidated: 'I soci hanno deciso di chiudere l’azienda e di dividersi quel che restava.',
};

/**
 * The profile of a company. Each list holds several ways of saying the same thing:
 * one is chosen for each company, always the same, so that two companies seldom
 * read alike. `{inTown}` comes with its preposition («a Brescia», «ad Ancona»), and
 * so does `{toClients}`; `{does}` and `{did}` follow the name of the company.
 */
const profile = {
  title: 'Profilo',
  show: 'Mostra il profilo',
  hide: 'Nascondi il profilo',
  storyTitle: 'Storia',
  allStory: 'Mostra tutta la storia ({n})',
  lessStory: 'Mostra solo gli ultimi fatti',
  /** Where and when it was born: without founders, with one, with several. */
  origin: [
    {
      none: '{name} nasce {inTown} nel {year}.',
      one: '{name} nasce {inTown} nel {year}, per iniziativa di {founders}.',
      many: '{name} nasce {inTown} nel {year}, per iniziativa di {founders}.',
    },
    {
      none: '{name} è stata fondata nel {year} {inTown}.',
      one: '{name} è stata fondata nel {year} {inTown} da {founders}.',
      many: '{name} è stata fondata nel {year} {inTown} da {founders}.',
    },
    {
      none: 'La storia di {name} comincia {inTown} nel {year}.',
      one: 'La storia di {name} comincia {inTown} nel {year}, quando {founders} avvia l’attività.',
      many: 'La storia di {name} comincia {inTown} nel {year}, quando {founders} avviano l’attività.',
    },
    {
      none: '{name} ha sede {inTown} ed è attiva dal {year}.',
      one: '{name} ha sede {inTown} ed è attiva dal {year}; l’ha fondata {founders}.',
      many: '{name} ha sede {inTown} ed è attiva dal {year}; l’hanno fondata {founders}.',
    },
  ],
  /** The second way of telling the origin, with what the company does in the same sentence. */
  originWithActivity: {
    none: 'Fondata nel {year} {inTown}, {name} {does}.',
    some: 'Fondata nel {year} {inTown} da {founders}, {name} {does}.',
  },
  /** What it does; `{Does}` begins with a capital letter. */
  activity: ['{Does}.', 'L’azienda {does}.'],
  /** The same of a company that is still setting out to do it: an idea, or one that sells nothing yet. */
  activityIdea: ['Il progetto è un’azienda che {does}.', 'L’idea di partenza: un’azienda che {does}.'],
  /** For whom it works and where its money comes from. */
  money: [
    'I clienti sono soprattutto {clients}; il grosso dei ricavi arriva {from}.',
    'Lavora soprattutto per {clients} e guadagna {from}.',
    'Si rivolge {toClients}, e i ricavi vengono in gran parte {from}.',
    'Tra i clienti ci sono {clients}; gran parte del fatturato arriva {from}.',
  ],
  moneyIdea: [
    'Si rivolge {toClients} e conta di guadagnare {from}.',
    'Ha in mente come clienti {clients}; i ricavi dovrebbero arrivare {from}.',
  ],
  /**
   * Where it stands today. `{listing}` is one of those below, `{Listing}` the same with
   * a capital letter, `{andListing}` the same joined to what comes before.
   */
  today: [
    'Oggi è {size} {stage}{andListing}.',
    '{age} è {size} {stage}; {listing}.',
    '{Listing}: oggi è {size} {stage}.',
  ],
  age: { none: 'Nata da meno di un anno,', one: 'A un anno dalla nascita', many: 'A {n} anni dalla nascita' },
  /** Without a participle, which would have to agree with «azienda» or with «gruppo». */
  listing: {
    no: 'non è in borsa',
    yes: 'è in borsa',
    since: 'è in borsa dal {year}',
  },
  andListing: {
    no: ', e non è in borsa',
    yes: ' ed è in borsa',
    since: ' ed è in borsa dal {year}',
  },
  /** After «è». */
  size: {
    tiny: 'una realtà molto piccola',
    small: 'una piccola azienda',
    medium: 'un’azienda di medie dimensioni',
    large: 'una grande azienda',
    group: 'un grande gruppo',
  } satisfies Record<SizeClass, string>,
  /** After the size. */
  stage: {
    idea: 'ancora allo stadio di idea',
    seed: 'in fase di avvio',
    early: 'alla sua prima crescita',
    growth: 'in piena espansione',
    mature: 'che ha raggiunto la maturità',
    decline: 'in declino',
  } satisfies Record<Stage, string>,
  /** Of a company that is no more: where it came from and what it did. */
  ended: ['{name} era nata {inTown} nel {year} e {did}.', 'Fondata {inTown} nel {year}, {name} {did}.'],
  /** Of one that lasted too little to have done much. */
  endedYoung: [
    '{name} era nata {inTown} nel {year} per diventare un’azienda che {does}.',
    'Fondata {inTown} nel {year}, {name} voleva essere un’azienda che {does}.',
  ],
  endedPlain: ['{name} era nata {inTown} nel {year}.', '{name} era stata fondata {inTown} nel {year}.'],
  /** How it ended; `{life}` is one of those below. */
  fate: {
    bankrupt: ['È fallita nel {end}, dopo {life}.', 'Nel {end}, dopo {life}, è fallita.'],
    liquidated: [
      'Nel {end} i soci l’hanno messa in liquidazione, dopo {life}.',
      'È stata liquidata dai soci nel {end}, dopo {life}.',
    ],
    /** By the player, with no other shareholder. */
    closedAlone: ['Nel {end}, dopo {life}, hai deciso di chiuderla.', 'L’hai chiusa nel {end}, dopo {life}.'],
    acquired: [
      'Nel {end}, dopo {life}, è stata acquisita da {acquirer}.',
      'È stata acquisita da {acquirer} nel {end}: da allora non esiste più come azienda a sé.',
    ],
    acquiredByUnknown: ['Nel {end}, dopo {life}, è stata acquisita.', 'È stata acquisita nel {end}, dopo {life}.'],
  },
  life: { none: 'meno di un anno di attività', one: 'un anno di attività', many: '{n} anni di attività' },
  /** One line of the story; `{name}` may become a link. */
  story: {
    founded: 'Nasce {inTown}.',
    foundedBy: 'Nasce {inTown}, fondata da {founders}.',
    foundedByYou: 'Nasce {inTown}, fondata da te.',
    /** `{n}` is which one it is among the rounds of the company. */
    round: 'Chiude il suo {n}° aumento di capitale.',
    roundUnknown: 'Chiude un aumento di capitale.',
    roundFailed: 'Non trova abbastanza investitori per il suo {n}° aumento di capitale.',
    roundFailedUnknown: 'Non trova abbastanza investitori per un aumento di capitale.',
    ceo: '{name} diventa amministratore delegato.',
    ceoUnknown: 'Cambia amministratore delegato.',
    ipo: 'Si quota in borsa.',
    challenged: 'Qualcosa di nuovo comincia ad attirare i suoi clienti.',
    overtaken: 'È superata da concorrenti più nuovi e perde clienti.',
    heldOff: 'Tiene testa ai concorrenti nuovi.',
    takenOver: '{name} ne compra tutte le azioni.',
    takenOverUnknown: 'Un fondo ne compra tutte le azioni.',
    bought: 'Acquisisce {name}.',
    boughtUnknown: 'Acquisisce un’altra azienda.',
    doubled: 'Raddoppia il fatturato in un anno.',
    bankrupt: 'Fallisce.',
    liquidated: 'I soci la mettono in liquidazione.',
    closedAlone: 'La chiudi.',
    acquired: 'Viene acquisita da {name}.',
    acquiredUnknown: 'Viene acquisita.',
  },
} as const;

/** Why the game says no, one for each refusal of the engine and a few of the interface's own. */
const errors: Record<
  ErrorCode | 'invalidShares' | 'failed' | 'saveCorrupt' | 'saveDamaged' | 'gameDamaged' | 'gameTooLarge' | 'gameUnsavable' | 'saveTooNew' | 'saveInvalid' | 'saveNotFound' | 'saveFailed' | 'loadFailed'
  | 'loading' | 'listFailed' | 'slotsUnreadable' | 'slotChanged'
  | 'storageFull' | 'storageUnavailable' | 'tooManyGames' | 'openElsewhere',
  string
> = {
  gameOver: 'La partita è finita: non puoi più fare operazioni.',
  invalidAmount: 'Scrivi un importo maggiore di zero, per esempio 25.000 oppure 1.250,50.',
  invalidShares: 'Scrivi un numero intero di azioni, per esempio 1.000.',
  insufficientCash: 'Non hai abbastanza soldi in cassa.',
  insufficientShares: 'Non ci sono abbastanza azioni per questa operazione.',
  sharesLocked: 'Alcune delle tue azioni non si possono ancora vendere: puoi vendere solo le altre.',
  belowMinTicket: 'L’importo è più basso dell’ingresso minimo.',
  cheapForFounder: 'Queste azioni costano meno di quanto valgono secondo la tua stima, e l’azienda l’hai fondata e la guidi tu: puoi comprarne solo la tua parte.',
  roundClosed: 'Questo aumento di capitale è già chiuso.',
  notListed: 'Questa azienda non è quotata in borsa.',
  volumeCap: 'Oggi non si possono scambiare così tante azioni. Prova con meno, o aspetta domani.',
  notFound: 'L’azienda o l’operazione non esiste più.',
  notAllowed: 'Questa operazione non è possibile.',
  buyerShort: 'Chi compra non ha abbastanza soldi per tutte queste azioni.',
  insiderPeriod: 'Hai, o hai appena lasciato, un incarico in questa azienda: in questo momento non puoi comprarne o venderne le azioni. In un aumento di capitale puoi sottoscrivere al massimo la tua parte, e non puoi ridurre o ritirare quello che hai già messo.',
  tooLate: 'È tardi per rinviare questo punto: il consiglio lo sta già votando.',
  alreadyDeferred: 'Questo punto è già stato rinviato una volta: non si può rinviare ancora.',
  protected:
    'Questo punto non si può rinviare: lo chiede la maggior parte dei consiglieri, oppure riguarda chi guida l’azienda, il Presidente o i soldi di cui l’azienda ha bisogno.',
  alreadyOpen: 'Hai già un’offerta in corso con questo socio. Ritirala prima di farne un’altra.',
  postTaken: 'Questo posto non è più libero.',
  noPost: 'Per farlo ti serve un incarico in questa azienda.',
  otherArea: 'Questa decisione spetta a chi si occupa di un’altra area.',
  boardDecides: 'Questa decisione spetta al consiglio.',
  pending: 'C’è già una richiesta di questo tipo che aspetta risposta.',
  cooldown: 'È passato troppo poco tempo dall’ultima volta: riprova più avanti.',
  noCash: 'L’azienda non ha abbastanza soldi per farlo.',
  closing: 'I soci stanno votando se chiudere l’azienda: prima si aspetta la loro risposta.',
  raising: 'C’è un aumento di capitale in corso: finché non finisce, l’azienda non si può chiudere.',
  hireMonths: 'Per assumere servono in cassa più mesi di spese di quanti ce ne sono ora.',
  idea: 'È ancora un’idea: nessuno compra un’azienda intera così presto.',
  noProfit: 'L’azienda non ha un utile da distribuire.',
  conflict: 'Non puoi decidere per l’azienda un affare che riguarda te.',
  notReady: 'L’azienda non ha ancora quello che serve per farlo.',
  outOfRange: 'Questa cifra è fuori dai limiti permessi.',
  inDecline: 'L’azienda è in calo: per ora non può farlo.',
  invalidName: 'Scrivi un nome da 2 a 32 caratteri, con almeno una lettera o un numero.',
  nameTaken: 'C’è già un’azienda con questo nome, o con uno troppo simile: scegline un altro.',
  belowMinCapital: 'È meno di quanto serve per fondare un’azienda in questo settore.',
  termsChanged: 'Nel frattempo questa persona ha cambiato quello che chiede: guarda le nuove condizioni, poi scegli.',
  candidateGone: 'Questa persona non è più disponibile: scegli chi altro può guidare l’azienda.',
  invalidLogo: 'Questo logo non si può salvare: riprova a disegnarlo.',
  notMajority: 'Puoi farlo solo se hai più di metà dell’azienda.',
  hasGrown: 'L’azienda è ormai cresciuta: i nuovi soldi si raccolgono con un aumento di capitale.',
  voteOpen: 'I soci stanno votando: aspetta che finiscano.',
  purchaseKnown: 'Sai che un’altra azienda sta per fare un’offerta per comprarla: finché non si sa come va a finire non puoi comprarne o venderne le azioni.',
  failed: 'Qualcosa è andato storto e l’operazione non è stata fatta. Riprova.',
  saveCorrupt: 'Questo non è un salvataggio del gioco, oppure è danneggiato: non si può aprire.',
  saveTooNew:
    'Questo salvataggio viene da una versione più nuova del gioco. Ricarica la pagina per aggiornare il gioco, poi riprova.',
  saveInvalid: 'Questo salvataggio contiene dati sbagliati e non si può giocare.',
  saveDamaged:
    'È la copia di una partita danneggiata, o che non si poteva più salvare: serve per farla esaminare, non si può giocare. I tuoi salvataggi buoni sono al loro posto.',
  gameDamaged:
    'Un errore del gioco ha danneggiato questa partita. Per questo non la salvo più: prenderebbe il posto di un salvataggio buono.',
  gameTooLarge:
    'Questa partita è diventata troppo grande per essere salvata. Puoi ancora giocarla, ma quello che fai da qui in poi non resta.',
  gameUnsavable: 'Per un errore del gioco non riesco a salvare questa partita. Riprovo da solo ogni tanto.',
  saveNotFound: 'Questa partita o questo salvataggio non c’è più: forse è stato eliminato in un’altra scheda.',
  saveFailed:
    'Qualcosa è andato storto e la partita non è stata salvata. I salvataggi precedenti sono intatti. Se continua a succedere, ricarica la pagina: la partita riparte dall’ultimo salvataggio, e quello che hai fatto dopo va perso.',
  loadFailed: 'Qualcosa è andato storto e la partita non si è aperta. Riprova, oppure ricarica la pagina.',
  loading: 'Sto aprendo una partita: aspetta che si apra, poi riprova.',
  listFailed:
    'Non riesco a leggere l’elenco delle partite salvate. Non è stato cancellato nulla: ricarica la pagina per riprovare.',
  slotsUnreadable:
    'Non riesco a vedere quali posti sono liberi, e non ho salvato per non sostituire un salvataggio. Riprova fra poco.',
  slotChanged: 'Questo posto è cambiato nel frattempo e non ho salvato. Controlla che cosa contiene, poi conferma.',
  storageFull:
    'Non c’è più spazio nel browser e la partita non è stata salvata. I salvataggi precedenti sono intatti. Elimina qualche vecchio salvataggio, oppure esporta la partita in un file.',
  storageUnavailable:
    'In questo browser i salvataggi non sono disponibili: succede, per esempio, nella navigazione privata. Puoi giocare, ma prima di chiudere la pagina esporta la partita in un file.',
  invalidCharacter: 'Questo carattere non va bene: scegli da due a quattro tratti, mai due opposti.',
  alreadyChosen: 'Hai già scelto il tuo carattere: non si cambia.',
  alreadyStudying: 'Segui già un corso: finiscilo o lascialo, poi ne scegli un altro.',
  nothingToLearn: 'Hai già seguito questo corso tutte le volte che serviva: non ti insegnerebbe più niente.',
  levelReached: 'Hai già un titolo di studio così alto: questo corso non ti serve.',
  askedLately: 'Hai già chiesto qualcosa a questa persona negli ultimi mesi: lascia passare un po’ di tempo.',
  enoughThisMonth: 'Questo mese hai già dedicato abbastanza tempo alle persone: riprova dal mese prossimo.',
  hasMentor: 'Hai già un mentore: se ne ha uno alla volta.',
  noQuarrel: 'Non c’è nessuna lite da chiudere con questa persona.',
  nothingToTeach: 'In questo campo non ha niente da insegnarti.',
  noWay: 'Nessuno di quelli che conosci può presentarti. Si conoscono persone lavorando, sedendo in un consiglio e nelle aziende di cui hai quote.',
  alreadyWed: 'Una delle due persone è già sposata.',
  closeKin: 'La parentela è troppo stretta.',
  courtsNobody: 'In questo momento non frequenti nessuno.',
  courtsAlready: 'Frequenti già una persona.',
  notYet: 'È ancora presto: prima passate altro tempo insieme.',
  partedLately: 'Dalla separazione è passato troppo poco tempo.',
  notWed: 'Per questo serve un matrimonio.',
  onlyAdoption: 'Insieme non potete avere un figlio: potete adottare.',
  enoughChildren: 'Hai già il massimo di figli piccoli.',
  underAge: 'Non ha ancora diciotto anni.',
  notYours: 'Questa scelta non spetta a te.',
  alreadySo: 'È già così.',
  stillStudies: 'Prima deve finire gli studi.',
  tooGood: 'È troppo in gamba per questa azienda: non verrebbe, nemmeno per te.',
  ...holdingBlocks,
  ...bargainBlocks,
  ...estateBlocks,
  ...houseBlocks,
  ...publicBlocks,
  ...bargainBlocks,
  tooManyGames: 'Hai già 10 partite, il massimo. Elimina una partita per fare posto a un’altra.',
  openElsewhere: 'Questa partita è già aperta in un’altra scheda. Continua da lì, oppure chiudi quella scheda e riprova.',
};

/** What each decision is about, and what follows for the player if it passes. */
const motionText: Record<MotionKind, { title: string; what: string; then: string }> = {
  acquisition: {
    title: 'Vendita dell’azienda',
    what: '{acquirer} vuole comprare tutta l’azienda a {price} per azione.',
    then: 'Se passa vendi anche tu tutte le tue azioni, anche se hai votato contro.',
  },
  capitalIncrease: {
    title: 'Aumento di capitale',
    what: 'L’azienda vuole raccogliere {target} vendendo azioni nuove.',
    then: 'Se passa puoi sottoscrivere anche tu. Se non lo fai, la tua quota diventa più piccola.',
  },
  ipo: {
    title: 'Quotazione in borsa',
    what: 'L’azienda vuole quotarsi in borsa, vendendo azioni nuove al pubblico.',
    then: 'Se passa puoi comprare e vendere le azioni ogni giorno, al prezzo di mercato. La tua quota diventa più piccola.',
  },
  liquidation: {
    title: 'Liquidazione',
    what: 'Si decide se chiudere l’azienda e dividere fra i soci i soldi che ha in cassa.',
    then: 'Se passa l’azienda smette di esistere, e della tua partecipazione ti resta solo la tua parte della cassa.',
  },
  seekSale: {
    title: 'Ricerca di un compratore',
    what: 'Si decide se cercare qualcuno che compri tutta l’azienda.',
    then: 'Se passa, per un anno è più facile che arrivi un’offerta. L’offerta andrà poi votata a parte.',
  },
  dividend: {
    title: 'Dividendo',
    what: 'Si decide se distribuire ai soci {total}, presi dalla cassa dell’azienda.',
    then: 'Se passa ricevi la tua parte il giorno dopo, e l’azienda resta con meno soldi in cassa.',
  },
  replaceCeo: {
    title: 'Cambio dell’amministratore delegato',
    what: 'Si decide se sostituire l’amministratore delegato, {ceo}.',
    then: 'Se passa ne arriva uno nuovo, che sceglie l’azienda. Se ti sei candidato a guidarla, valuta anche te.',
  },
  course: {
    title: 'Cambio di rotta',
    what: 'Il consiglio decide se passare alla rotta «{course}».',
    then: 'Se passa l’azienda segue la nuova rotta finché il consiglio non la cambia di nuovo.',
  },
  ceoPay: {
    title: 'Compenso dell’amministratore delegato',
    what: 'Il consiglio decide se pagare all’amministratore delegato, {ceo}, {pay} al mese.',
    then: 'Se passa l’azienda gli paga il nuovo compenso dal mese dopo.',
  },
  electChair: {
    title: 'Elezione del Presidente',
    what: 'Il consiglio decide se eleggere Presidente {person}.',
    then: 'Se passa il nuovo Presidente guida le riunioni del consiglio.',
  },
  acquire: {
    title: 'Acquisto di un’altra azienda',
    what: 'Il consiglio decide se offrire di comprare {target}, pagandola {premium} più del suo valore di oggi.',
    then: 'Se passa l’offerta va ai soci di quell’azienda, che la votano.',
  },
  appointIndependent: {
    title: 'Nomina di un consigliere indipendente',
    what: 'I soci decidono se far entrare in consiglio {person}, come consigliere indipendente.',
    then: 'Se passa la persona proposta prende un posto in consiglio.',
  },
  revokeIndependent: {
    title: 'Revoca di un consigliere indipendente',
    what: 'I soci decidono se togliere dal consiglio {person}, consigliere indipendente.',
    then: 'Se passa quel posto in consiglio resta libero.',
  },
  related: {
    title: 'Affare della holding',
    what: 'I soci decidono se la holding può fare questo affare: perché è grande, o perché è con chi la controlla.',
    then: 'Se passa l’affare si fa al prezzo indicato, se è ancora possibile. Chi è dall’altra parte dell’affare non vota.',
  },
  face: {
    title: 'Pubblicità in famiglia',
    what: '{person} farebbe pubblicità all’azienda per {pay} al mese. È della tua famiglia.',
    then: 'Decidono gli altri soci. Se passa, l’azienda paga per un anno.',
  },
  reshape: {
    title: 'Cambiamento del gruppo',
    what: 'I soci decidono se cambiare chi possiede che cosa nel gruppo.',
    then: 'Se passa il gruppo cambia il giorno stesso.',
  },
};

/** Why a vote cannot be proposed now. */
const proposalBlock: Record<Exclude<ProposalBlock, 'cooldown' | 'cashBelowReserve'>, string> = {
  ended: 'L’azienda non esiste più.',
  belowThreshold: 'Per proporre una votazione serve almeno il 10% delle quote.',
  alreadyOpen: 'Una votazione di questo tipo è già in corso, o è appena stata approvata.',
  alreadyAsked: 'Lo hai già chiesto al consiglio: aspetta la sua decisione.',
  noProfit: 'Non c’è un utile da distribuire.',
  idea: 'È ancora un’idea: nessuno compra un’azienda intera così presto.',
  hasPrivate: 'Questa holding è in borsa: prima di chiuderla deve vendere o spostare le aziende che non sono quotate.',
  belowZero: 'Questa holding è sotto zero: per chiuderla, chi ne ha le quote (tu, o la tua holding che sta sopra) deve avere in cassa quello che le manca, e pagarlo.',
  dealPending: 'Prima deve chiudersi la vendita, la quotazione o l’aumento di capitale in corso.',
};

/** The same when it is too soon, which depends on what is proposed. */
const proposalCooldown: Record<ProposableKind, string> = {
  replaceCeo:
    'È troppo presto: l’amministratore è cambiato da meno di un anno, oppure la stessa richiesta è stata respinta da meno di un anno.',
  dividend:
    'È troppo presto: un dividendo è già stato approvato nell’ultimo anno, oppure i soci hanno detto no da meno di 90 giorni.',
  seekSale: 'I soci hanno già detto no da poco: deve passare circa un anno prima di chiederlo di nuovo.',
  liquidation: 'I soci hanno già detto no da poco: deve passare circa un anno prima di chiederlo di nuovo.',
  appointIndependent: 'Una votazione di questo tipo c’è già stata da poco: devono passare 90 giorni.',
  revokeIndependent: 'Una votazione di questo tipo c’è già stata da poco: devono passare 90 giorni.',
};

const proposalText: Record<ProposableKind, { name: string; what: string; toBoard?: string }> = {
  replaceCeo: {
    name: 'Cambio dell’amministratore delegato',
    what: 'Chiedi ai soci di {company} di sostituire l’amministratore delegato. Il nuovo lo sceglie l’azienda: se ti sei candidato a guidarla, valuta anche te.',
    toBoard: 'Chiedi al consiglio di {company} di sostituire l’amministratore delegato. Il nuovo lo sceglie l’azienda: se ti sei candidato a guidarla, valuta anche te.',
  },
  dividend: {
    name: 'Dividendo',
    what:
      'Chiedi ai soci di {company} di distribuire un dividendo: il 50% dell’utile dell’ultimo anno, nei limiti della riserva di cassa.',
    toBoard:
      'Chiedi al consiglio di {company} di distribuire un dividendo: il 50% dell’utile dell’ultimo anno, nei limiti della riserva di cassa.',
  },
  seekSale: {
    name: 'Ricerca di un compratore',
    what: 'Chiedi ai soci di {company} di cercare un compratore per tutta l’azienda. Ogni offerta andrà poi votata a parte.',
  },
  liquidation: {
    name: 'Liquidazione',
    what:
      'Chiedi ai soci di {company} di chiudere l’azienda e di dividersi i soldi che ha in cassa. Se passa non si torna indietro.',
  },
  appointIndependent: {
    name: 'Il tuo ingresso in consiglio come indipendente',
    what: 'Chiedi ai soci di {company} di darti un posto libero in consiglio come consigliere indipendente.',
  },
  revokeIndependent: {
    name: 'Revoca di un consigliere indipendente',
    what: 'Chiedi ai soci di {company} di togliere dal consiglio {person}, consigliere indipendente. Il suo posto resta libero.',
  },
};

/** What a company is steered for, and what that means for it. */
const course: Record<Course, string> = { growth: 'Crescita', balance: 'Equilibrio', profit: 'Utile' };
const courseHelp: Record<Course, string> = {
  growth: 'Crescita: spende di più per crescere in fretta, e rischia di più.',
  balance: 'Equilibrio: cresce senza forzare la cassa.',
  profit: 'Utile: cresce meno, risparmia e genera cassa.',
};
const execArea: Record<ExecArea, string> = {
  finance: 'Finanza', operations: 'Operazioni', commercial: 'Commerciale', product: 'Prodotto',
};
const seatKind: Record<SeatKind, string> = { stake: 'per quota', investor: 'da investitore', independent: 'indipendente' };
const roleKind: Record<RoleKind, string> = {
  ceo: 'Amministratore delegato', cLevel: 'Dirigente', chair: 'Presidente', director: 'Consigliere', shareholder: 'Socio',
};

/** Who governs a company: on its page. */
const governance = {
  title: 'Governo',
  show: 'Mostra il governo',
  hide: 'Nascondi il governo',
  oldGame:
    'In questa partita, iniziata prima che esistessero le squadre, dirigenti e rotta non cambiano i conti dell’azienda.',
  course: 'Rotta',
  since: 'dal {date}',
  team: 'Chi la guida',
  /** What moves the company, for a game where it does. */
  teamLead:
    'Le capacità di chi guida spostano i conti dell’azienda: chi è più capace della media la aiuta, chi lo è meno la frena.',
  ceo: 'Amministratore delegato',
  ceoHelp: 'Guida l’azienda: le sue capacità pesano sulla crescita delle vendite.',
  noCeo: 'Nessuno in carica.',
  areaHelp: {
    finance: 'Tiene bassi i costi fissi e ottiene un prezzo migliore negli aumenti di capitale.',
    operations: 'Tiene bassi i costi.',
    commercial: 'Fa crescere le vendite.',
    product: 'Migliora la qualità dell’azienda, mese dopo mese.',
  },
  age: '{n} anni',
  skill: 'Capacità',
  fame: 'Fama',
  fameHelp: 'La fama è pubblica: è la stessa per tutti.',
  pay: 'Compenso',
  payM: '{amount} al mese',
  emptyPost: 'Posto vuoto: lo copre l’amministratore, con meno resa.',
  /** Where an empty post changes nothing. */
  emptyPostPlain: 'Posto vuoto',
  emptyPosts: 'Copre anche {n} posti vuoti: gli costano attenzione.',
  emptyPostsOne: 'Copre anche 1 posto vuoto: gli costa attenzione.',
  /** What fame is worth to the company. */
  fameCounts:
    'Conta anche la fama dell’amministratore e di chi presiede il consiglio: più è alta, più porta clienti (quanti, lo dice la scheda di ogni persona), convince gli investitori e attira dirigenti migliori.',
  /** Asking the board for another course, for who holds enough of the company. */
  askCourse: 'Chiedi al consiglio un’altra rotta',
  askCourseLead: 'Con la tua quota puoi chiedere al consiglio di cambiare rotta: decide il consiglio, alla prossima riunione.',
  askCourseButton: 'Chiedi «{course}»',
  askCourseTitle: 'Chiedi al consiglio la rotta «{course}»?',
  askCourseText: 'Chiedi al consiglio di {company} di passare alla rotta «{course}». {help}',
  askCourseNote:
    'Chiedere non è decidere: il consiglio ne discute alla prossima riunione, a inizio trimestre, e ogni consigliere ha un voto. Se hai un posto in consiglio voti anche tu; altrimenti saprai solo com’è finita.',
  askCourseDone: 'Fatto: il consiglio ne discute alla prossima riunione.',
  courseBlock: {
    alreadyOpen: 'Il consiglio sta già discutendo un cambio di rotta.',
    alreadyAsked: 'Già chiesto: il consiglio ne sta discutendo.',
    cooldown:
      'È troppo presto: la rotta è stata scelta da poco, il consiglio ha respinto questa rotta da meno di 90 giorni, oppure ha respinto una tua richiesta di rotta da meno di un anno.',
  },
  courseAsked: 'Già chiesto, in attesa della riunione del {date}.',
  board: 'Consiglio di amministrazione',
  noBoard: 'Non c’è un consiglio: l’azienda è ancora tutta dei fondatori.',
  boardLead: 'Ogni consigliere ha un voto. {size} posti in tutto. Chi possiede più della metà delle quote ha la maggioranza dei posti.',
  blocs: 'Fondatori {f}, investitori {i}, indipendenti {n}',
  majority: 'Maggioranza: {who}',
  majorityWho: { founders: 'fondatori', investors: 'investitori', none: 'nessuno' },
  vacant: '{n} posti da assegnare',
  vacantOne: '1 posto da assegnare',
  chair: 'Presidente',
  noChair: 'Oggi il consiglio non ha un Presidente: lo eleggerà in una delle prossime riunioni.',
  noSeats: 'Oggi in consiglio non siede nessuno.',
  mySeat: 'Il tuo posto',
  delegate: 'per conto di {name}',
  mine: 'Hai {n} posti in questo consiglio.',
  mineOne: 'Hai 1 posto in questo consiglio.',
} as const;

/** A board before and after a deal on the shares of its company. */
const boardPreview = {
  title: 'Come cambia il consiglio',
  before: 'Il consiglio oggi',
  after: 'Il consiglio dopo',
  atOnce: 'Il consiglio subito',
  afterVoteHead: 'Il consiglio dopo la votazione in corso',
  conditional: 'Se la tua richiesta viene accolta per intero e nessuno sottoscrive più di te.',
  perSeat: 'Un posto ogni {part} di quote; con più della metà delle quote, la maggioranza dei posti.',
  /** Said to a director: their board is voting now. */
  afterVote: 'Il consiglio sta votando: cambia solo dopo la votazione in corso.',
  atOnceLost: 'Il posto che perdi vendendo se ne va subito, anche se il consiglio sta votando.',
  /** Said to who has no seat there: whether it is voting is not theirs to know. */
  ifVoting: 'Se il consiglio sta votando, il cambiamento arriva a votazione chiusa.',
  none: 'Nessun consiglio',
  /** What a seat would keep them from, said before they buy up to it. */
  limits: {
    window: 'Se entri in consiglio, potrai comprare e vendere queste azioni solo nei primi 30 giorni di ogni trimestre, e mai mentre il consiglio ha una decisione aperta. Può valere da subito.',
    atRisk: 'Questa azienda potrebbe essere superata da un’altra. Se entri in consiglio, non potrai comprarne le azioni né metterle in vendita finché non si sa se sarà superata.',
  },
  mine: 'Tuoi: {n}',
  seat: { founders: 'fondatori', investors: 'investitori', independent: 'indipendente', vacant: 'da assegnare', mine: 'tuo' },
} as const;

/** The card of a person. */
const person = {
  unknown: 'Di questa persona non resta traccia: non aveva più parte in nessuna azienda e nessuno ne ha tenuto memoria.',
  me: 'Tu',
  age: '{n} anni',
  dead: 'Non è più in vita',
  life: '{born} – {died}, {n} anni',
  fame: 'Fama',
  fameHelp:
    'La fama è pubblica e uguale per tutti. Nasce dai risultati: la alzano le aziende portate a crescere, vendute bene o quotate, per intero solo se ci lavori da almeno un anno; la abbassano fallimenti e rimozioni. La tua la muovono, di poco, anche gli eventi della tua vita.',
  fameCounts:
    'A un’azienda guidata o presieduta da una persona famosa la fama porta clienti, investitori meglio disposti e dirigenti migliori.',
  /** The owner's table: sales in a year against a leader of one star. */
  fameSales:
    'Quanto vende in più in un anno un’azienda giovane, rispetto a una guidata da chi ha 1 stella: con 2 stelle {two}, con 3 stelle {three}, con 4 stelle {four}, con 5 stelle {five}. Tra una stella e l’altra si sale poco alla volta. Conta soprattutto chi è amministratore, in parte chi presiede il consiglio. Nelle aziende mature pesa meno.',
  fameTop: 'Più si è famosi, più è difficile salire ancora: a 5 stelle arriva quasi nessuno.',
  skill: 'Capacità',
  skillHelp:
    'Da fuori si possono solo stimare. Le vedi meglio se hai una quota abbastanza grande di un’azienda che questa persona guida o dove è dirigente, e meglio ancora dopo tre anni; le vedi molto bene da subito se hai un incarico in quell’azienda.',
  skillMine: 'Quello che sai fare oggi lo conosci con esattezza, fin dove puoi arrivare è una stima. Gli altri ti vedono solo da fuori.',
  skillCounts: 'Le capacità di chi guida un’azienda o ne è dirigente spostano crescita, costi e qualità di quell’azienda.',
  attention: 'Attenzione',
  attentionUsed: 'Attenzione: {used} su {limit}',
  attentionHelp: 'Ogni incarico prende attenzione: guidare un’azienda ne prende molta, sedere in un consiglio poca.',
  since: 'dal {date}',
  overLimit: 'Oltre il limite: rende meno in ogni incarico operativo.',
  overLimitMine: 'Oltre il limite: rendi meno in ogni incarico operativo.',
  overLimitRule: 'Oltre il limite una persona rende meno in ogni incarico operativo.',
  wealth: 'Patrimonio alla morte',
  wealthHelp: 'Quello che diceva la classifica delle persone più ricche nel giorno della sua morte. Di chi non era tra le prime cento non è noto.',
  wealthUnknown: 'Non è noto',
  pastRoles: 'Incarichi passati',
  fromTo: 'dal {from} al {to}',
  /** Of who has the name of a real person, whose past is not told. */
  until: 'fino al {to}',
  diedAt: '{died}, a {n} anni',
  roles: 'Incarichi',
  noRoles: 'Oggi non ha incarichi in nessuna azienda.',
  noRolesMine: 'Oggi non hai incarichi in nessuna azienda. Con un posto in consiglio lo trovi qui.',
  /** An executive, by what they look after. */
  execOf: 'Dirigente, {area}',
  counts: 'Che cosa conta',
} as const;

const starts: Record<PlayerSetup['start'], { name: string }> = {
  modest: { name: 'Con lo stipendio' },
  medium: { name: 'Con un’eredità' },
  large: { name: 'Con un patrimonio' },
};

export const it = {
  app: {
    title: 'Venture',
    crashed:
      'Il gioco si è fermato per un errore interno e questa partita non può andare avanti. Puoi ancora guardarti intorno.',
    noAnswer: 'nessuna risposta',
    crashDetail: 'Errore: {error}',
    loadLast: 'Carica l’ultimo salvataggio',
    /** Of one page, while the game goes on. */
    brokenPage: 'Questa pagina non si apre: torna indietro',
    brokenPageHelp: 'La partita va avanti e non si è perso niente. È un errore del gioco, non tuo.',
    goBack: 'Torna indietro', goHome: 'Vai alla Panoramica',
  },
  format: {
    currency: '€',
    about: '~',
    shareOne: '1 azione',
    shareMany: '{n} azioni',
    units: { thousand: 'mila', million: 'mln', billion: 'mld' },
    months: ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'],
    bytes: ['byte', 'kB', 'MB', 'GB'],
    today: 'oggi alle {time}',
    yesterday: 'ieri alle {time}',
    underMinute: 'meno di un minuto',
    minutes: '{n} minuti',
    minutesOne: '1 minuto',
    hours: '{n} ore',
    hoursOne: '1 ora',
    days: '{n} giorni',
    daysOne: '1 giorno',
    monthsMany: '{n} mesi',
    monthsOne: '1 mese',
    yearsMany: '{n} anni',
    yearsOne: '1 anno',
    yearsAndMonths: '{years} e {months}',
    heldToday: 'oggi',
  },
  title: {
    lead: 'Duemila aziende italiane nascono, raccolgono capitali, si comprano e falliscono. Anche senza di te.',
    newGame: 'Nuova partita',
  },
  newGame: {
    title: 'Nuova partita',
    steps: { world: 'Prima il mondo, poi il personaggio' },
    world: 'Mondo:',
    changeWorld: 'Cambia mondo',
    name: 'Nome della partita',
    defaultName: 'La mia partita',
    seed: 'Numero del mondo',
    seedHelp: 'Lo stesso numero crea sempre lo stesso mondo.',
    seedError: 'Scrivi un numero intero, al massimo di 9 cifre.',
    reroll: 'Cambia numero',
    mode: 'Come vuoi giocare',
    play: 'Gioca',
    observe: 'Osserva soltanto',
    playHelp: 'Crei un personaggio e vivi la sua vita: lavori, investi, fondi aziende.',
    observeHelp: 'Guardi il mondo che va avanti da solo, senza un personaggio e senza investire.',
    firstName: 'Nome',
    lastName: 'Cognome',
    sex: 'Sesso',
    sexes: { f: 'Donna', m: 'Uomo' },
    age: 'Età',
    starts,
    perMonth: '{amount} al mese',
    noSalary: 'nessuno',
    start: 'Inizia',
    creating: 'Creo il mondo…',
    failed: 'Non è stato possibile creare il mondo. Riprova, oppure ricarica la pagina.',
  },
  /** What is real, on the pages of a game begun from a real world. */
  realNames: {
    truth: 'Nomi e loghi sono reali; conti, prezzi e storia sono inventati dal gioco.',
    /** On the page of a company. */
    company: {
      name: 'Il nome è reale; settore, dirigenti, soci, conti, prezzi e storia sono inventati dal gioco.',
      nameAndLogo: 'Nome e logo sono reali; settore, dirigenti, soci, conti, prezzi e storia sono inventati dal gioco.',
    },
    /** On every other screen with names. */
    notice: 'Nomi reali, fatti inventati: quello che leggi qui succede solo nel gioco.',
    person: {
      whole: 'Il nome è di una persona reale; età, capacità, ricchezza e tutto quello che fa nel gioco sono inventati.',
      surname: 'È una persona inventata: nel gioco fa parte della famiglia di una persona reale e ne porta il cognome.',
    },
    packMissing: 'I loghi non si vedono perché in questo browser manca il file «{title}»: puoi ricaricarlo dalla schermata «Partite».',
  },
  /** Where the world of a new game comes from: invented, or a file of the player's. */
  worlds: {
    choose: 'Scegli il mondo',
    invented: 'Mondo inventato',
    inventedHelp: 'Aziende e persone nascono dalla fantasia del gioco. Non serve nessun file.',
    next: 'Avanti',
    manage: 'Mondi reali',
    shelf: 'Mondi reali in questo browser',
    none: 'Non c’è ancora nessun mondo reale in questo browser.',
    load: 'Carica un mondo reale…',
    reading: 'Leggo e controllo il file…',
    readingLogos: 'Leggo e controllo il file… Loghi preparati finora: {n}',
    loadHelp: 'È un tuo file ZIP: resta in questo browser e non viene inviato a nessuno.',
    replace: 'Sostituisci…',
    replaceThis: 'Sostituisci {title}',
    remove: 'Rimuovi',
    removeThis: 'Rimuovi {title}',
    removeHelp: 'Se togli un mondo, le partite già iniziate tengono i nomi ma perdono i loghi, finché non ricarichi il file.',
    counts: 'Aziende: {companies} · persone: {people} · loghi: {logos} · file del {date}',
    countsWithoutOne: 'Aziende: {companies} · persone: {people} · loghi: {logos} (1 scartato) · file del {date}',
    countsWithoutSome: 'Aziende: {companies} · persone: {people} · loghi: {logos} ({out} scartati) · file del {date}',
    values: 'Valori reali nel file:',
    value: {
      marketCapUsd: 'valore di borsa', revenueUsd: 'ricavi', profitUsd: 'utili', employees: 'dipendenti',
      foundedYear: 'anno di fondazione', wealthUsd: 'patrimonio', birthYear: 'anno di nascita',
    },
    ofCompanies: { none: '{value} per nessuna azienda', one: '{value} per 1 azienda su {all}', many: '{value} per {n} aziende su {all}' },
    ofPeople: { none: '{value} per nessuna persona', one: '{value} per 1 persona su {all}', many: '{value} per {n} persone su {all}' },
    notYet: 'Per ora il gioco usa solo nomi, loghi e persone. I valori reali arriveranno più avanti.',
    howMany: 'In ogni settore i nomi vanno prima alle aziende in borsa, poi alle più grandi, finché c’è posto; tutte le altre e quelle che nascono dopo restano inventate.',
    gone: 'Il mondo scelto non è più in questo browser. Premi «Cambia mondo» per caricarlo di nuovo o sceglierne un altro.',
    problems: {
      notZip: 'Questo non è un file ZIP, o non è completo. Scegli il file dei nomi così come ti è stato dato, senza aprirlo.',
      damaged: 'Il file è rovinato e non si riesce a leggere. Prova con un’altra copia.',
      unsafe: 'Il file contiene nomi di cartelle non ammessi e per sicurezza non è stato aperto.',
      tooLarge: 'Il file è troppo grande, chiuso o una volta aperto, e per sicurezza non è stato caricato.',
      tooMany: 'Il file contiene troppe aziende, persone o immagini per il gioco.',
      missing: 'In questo ZIP mancano gli elenchi dei nomi. Se lo hai aperto e richiuso tu, usa l’originale.',
      wrongFormat: 'Il file è fatto per un’altra versione del gioco.',
      invalid: 'Il file ha un errore e non è stato caricato. Il punto da correggere: {where}.',
      storageFull: 'Nel browser non c’è abbastanza spazio per questo file.',
      unavailable: 'Il browser non permette di conservare il file: succede per esempio in una finestra anonima.',
    },
  },
  topBar: {
    speed: 'Velocità del tempo',
    pause: 'Pausa',
    speeds: { 1: '1 giorno/s', 7: '1 settimana/s', 30: '1 mese/s', max: 'Massima' },
    shortcut: 'Tasto {key}',
    space: 'Spazio',
    paused: 'In pausa',
    hint: 'Il tempo è fermo. Scegli una velocità o premi Spazio.',
    playerHint: 'Premi Spazio.',
    observer: 'Osservatore',
    observerHelp: 'Guardi il mondo senza farne parte. Per investire comincia una nuova partita con un personaggio.',
    cash: 'Cassa',
    netWorth: 'Patrimonio',
    inTheRed: 'In rosso',
    /** Out of the red, but months in the red still count until the next month end. */
    cashAlarm: 'Allarme cassa',
    notifications: '{n} decisioni in attesa',
    notificationsOne: '1 decisione in attesa',
  },
  nav: {
    label: 'Sezioni',
    overview: 'Panoramica',
    group: 'Gruppo',
    portfolio: 'Portafoglio',
    deals: 'Operazioni',
    /** What the number next to it counts. */
    bids: 'Offerte ricevute che aspettano risposta',
    decisions: 'Decisioni',
    character: 'Personaggio',
    career: 'Carriera',
    people: 'Persone',
    publicLife: 'Vita pubblica',
    family: 'Famiglia',
    market: 'Mercato',
    news: 'Notizie',
    sectors: 'Settori',
    rankings: 'Classifiche',
    games: 'Partite',
    keys: 'Tastiera',
    keySpace: 'pausa',
    keySpeed: 'velocità',
    keySave: 'salva',
  },
  common: {
    estimate: 'stima',
    estimateHelp: 'Non è una cifra esatta: il valore vero sta da qualche parte in questo intervallo.',
    none: '—',
    failed: 'Dati non disponibili.',
    cancel: 'Annulla',
    close: 'Chiudi',
    confirm: 'Conferma',
    confirming: 'Un momento…',
    withdraw: 'Ritira',
    sortBy: 'Ordina per {column}',
  },
  market: {
    title: 'Mercato',
    count: '{n} aziende',
    countOne: '1 azienda',
    column,
    status: 'Situazione',
    listed: 'In borsa',
    openRound: 'Aumento aperto',
    /** The title of the valuation next to the agreed value of a round. */
    myEstimate: 'Tua stima',
    /** How the agreed value of a round compares with the player's estimate. */
    verdict: { below: 'sotto la tua stima', within: 'nella tua stima', above: 'sopra la tua stima' },
    verdictHelp: 'Il valore concordato nell’aumento, rispetto alla tua stima di quanto costa oggi l’azienda. La stima conta già le stelle che vedono tutti.',
    search: 'Cerca un’azienda',
    sectors: 'Settori',
    sectorPhases: 'Momento',
    stages: 'Fasi',
    trends: 'Andamento',
    clearChoice: 'Mostra tutto',
    listing: 'Borsa',
    any: 'Tutte',
    onlyListed: 'In borsa',
    onlyPrivate: 'Non quotate',
    reset: 'Azzera filtri',
    empty: 'Nessuna azienda corrisponde ai filtri.',
  },
  company: {
    back: 'Indietro',
    founded: 'Fondata il {date}',
    founders: 'Fondatori: {names}',
    /** How grown it is, where nothing else says that it is about that. */
    stage: 'Fase: {stage}',
    employees: '{n} dipendenti',
    employeesOne: '1 dipendente',
    /** Seen from outside. */
    employeesAbout: 'circa {n} dipendenti',
    revenue: 'Fatturato annuo',
    profit: 'Utile annuo',
    loss: 'Perdita annua',
    cash: 'Cassa',
    valuation: 'Valutazione',
    marketCap: 'Valore di borsa',
    price: 'Prezzo per azione',
    published: 'Conti pubblicati all’inizio del trimestre.',
    chart: 'Andamento',
    chartKind: 'Dato da mostrare',
    series: { valuation: 'Valutazione', revenue: 'Fatturato mensile', profit: 'Utile mensile' },
    chartHelp: 'Usa le frecce per scorrere i mesi.',
    noHistory: 'Le aziende non quotate non pubblicano i conti: l’andamento è noto solo ai soci.',
    /** Of a company listed for less than two months, or whose past prices are not known. */
    newOnMarket: 'Non ci sono ancora abbastanza prezzi di borsa da mostrare. Il grafico comincia fra qualche mese.',
    emptyHistory: 'Non ci sono ancora abbastanza mesi da mostrare.',
    judgement: 'Giudizio',
    trend: 'Andamento del fatturato',
    /** Under the stars of a private company. */
    reputation:
      'Nel prezzo contano le stelle che vedono tutti: una giovane azienda ben vista costa di più, una malvista di meno. Il mercato cambia idea piano, e più l’azienda cresce meno la fama conta.',
    /** `{stake}` is the least that counts, with its article. */
    sharper: 'Con almeno {stake} dell’azienda vedi le stelle un po’ meglio, e molto meglio dopo tre anni. Se scendi sotto, si ricomincia. Quel primo sguardo costa un sovrapprezzo: i soci di solito vendono solo sopra la stima.',
    quality: 'Qualità',
    ceo: 'Amministratore',
    age: '{n} anni',
    noCeo: 'Nessuno in carica',
    holders: 'Soci',
    allHolders: 'Mostra tutti ({n})',
    fewHolders: 'Mostra solo i principali',
    publicHolder: 'Mercato (flottante)',
    round: 'Aumento di capitale aperto',
    roundLabel: 'Aumento numero',
    target: 'Obiettivo',
    minTicket: 'Ingresso minimo',
    closes: 'Chiude il',
    daysLeft: 'fra {n} giorni',
    daysLeftOne: 'fra 1 giorno',
    daysLeftNone: 'oggi',
    motions: 'Votazioni aperte',
    news: 'Notizie',
    noNews: 'Nessuna notizia recente.',
    fate,
    fateText,
    acquiredBy: 'Acquisita da {acquirer}',
    end: { bankrupt: 'Fallita il', acquired: 'Acquisita il', liquidated: 'Liquidata il' },
    foundedLabel: 'Fondata il',
    life: 'Durata',
    lifeYears: '{n} anni',
    lifeYearsOne: '1 anno',
    lifeShort: 'meno di un anno',
  },
  action: {
    title: 'Investi',
    seatAsk: 'Chiedi un posto in consiglio',
    seatHint:
      'Lo ottieni se sottoscrivi più di tutti e almeno il {part} delle nuove quote. Resta tuo finché tieni almeno metà delle quote comprate.',
    seatTooLittle: 'Con questo importo non arrivi al {part} delle nuove quote: il posto non lo ottieni.',
    seatAsked: 'Hai chiesto anche un posto in consiglio.',
    seatFact: 'Posto in consiglio',
    seatFactAsked: 'richiesto',
    seatNote:
      'Il posto in consiglio lo ottieni se, alla chiusura, sei chi ha ottenuto più quote nuove e ne hai almeno il {part}: anche se la tua richiesta è stata ridotta.',
    seatWithdraw: 'Con la sottoscrizione ritiri anche la richiesta del posto in consiglio.',
    roundKind: '{n} aumento di capitale',
    label: 'Cosa vuoi fare',
    kinds: {
      round: 'Aumento',
      buy: 'Compra azioni',
      sell: 'Vendi azioni',
      offer: 'Offri a un socio',
      list: 'Vendi azioni',
    },
    nothing: 'Per ora qui non puoi fare nulla: non c’è un aumento di capitale aperto e nessun socio può vendere.',
    holding: 'Possiedi {shares} ({stake}), pagate {cost}.',
    holdingOne: 'Possiedi {shares} ({stake}), pagata {cost}.',
    /** After one of the two above, for more than one share. */
    holdingAvg: 'In media {avg} l’una.',
    holdingSince: 'Le possiedi da {time}.',
    holdingSinceOne: 'La possiedi da {time}.',
    amount: 'Importo',
    shares: 'Numero di azioni',
    price: 'Prezzo per azione',
    all: 'Massimo',
    cashAfter: 'Cassa dopo',
    stakeAfter: 'La tua quota dopo',
    total: 'Totale',
    tax: 'Imposta stimata',
    noTax: 'nessuna',
    gain: 'Guadagno',
    loss: 'Perdita',

    agreedValue: 'Valore concordato',
    agreedValueHelp: 'Quanto vale tutta l’azienda, prima dell’aumento, al prezzo di questo aumento.',
    preemption: 'Tuo diritto da socio',
    preemptionHelp:
      'Come socio puoi mettere anche meno dell’ingresso minimo, fino a questa cifra, e in questa misura vieni servito per primo.',
    subscribe: 'Sottoscrivi',
    ifAll: '{shares}, {stake} se ricevi tutto.',
    half: 'metà',
    roundShortNote:
      'Se le richieste superano l’offerta, ricevi solo una parte; se l’aumento non raggiunge {part} dell’obiettivo, fallisce e riprendi i soldi.',
    roundNote:
      'I soldi vengono messi da parte subito. Se le richieste sono troppe ricevi meno azioni e il resto torna in cassa; se l’aumento fallisce torna tutto.',
    /** For who has, or has just left, a post there that keeps them from trading. */
    partOnly: 'Puoi però sottoscrivere la tua parte, fino a {amount}: così la tua quota non scende. Finché dura questo limite non potrai ridurla né ritirarla.',
    abovePart: 'Per il tuo incarico ora puoi sottoscrivere al massimo la tua parte: {amount}.',
    belowCommitted: 'Per il tuo incarico ora non puoi ridurre quello che hai già sottoscritto: {amount}.',
    partNote: 'Finché dura il limite del tuo incarico non potrai ritirare i soldi.',
    aboveTarget: 'L’azienda cerca soltanto {target}.',
    belowTicket: 'L’ingresso minimo è {min}.',
    belowTicketHolder: 'L’ingresso minimo è {min}, oppure fino a {preemption} come socio.',
    belowShare: 'Non basta per un’azione, che costa {price}.',
    subscribed: 'Hai messo da parte {amount}. Una nuova sottoscrizione prende il posto di questa.',
    roundClosed: 'L’aumento di capitale si è chiuso.',
    backToCash: 'Tornano in cassa',
    confirmRound: 'Confermi la sottoscrizione?',
    confirmRoundText:
      'Metti {amount} nell’aumento di capitale di {company}. I soldi restano bloccati fino alla chiusura, il {date}.',
    confirmRoundReplace: 'Prende il posto dei {amount} già messi da parte, che tornano in cassa.',
    sharesAtMost: 'Azioni, al massimo',
    stakeAtMost: 'La tua quota, circa',
    doneRound: 'Fatto: hai messo da parte {amount}. Saprai quante azioni ricevi il {date}.',
    withdrawRound: 'Ritiri la sottoscrizione?',
    withdrawRoundText: 'Rinunci all’aumento di capitale di {company}. I {amount} messi da parte tornano subito in cassa.',
    doneWithdraw: 'Fatto: {amount} sono tornati in cassa.',

    frozen:
      'Gli scambi privati su questa azienda sono sospesi: i soci stanno decidendo un’operazione straordinaria. Riprenderanno a decisione presa.',
    /** Refused before the page could say it: it has just begun, or the company has just been listed. */
    notNow:
      'Adesso gli scambi privati su questa azienda non sono possibili: è in corso, o si è appena conclusa, un’operazione straordinaria.',

    today: 'Prezzo di oggi',
    cap: 'Azioni scambiabili oggi',
    affordable: 'Non hai abbastanza soldi in cassa: puoi comprarne al massimo {n}.',
    dealingCost: 'Commissione',
    dealingCostNote: 'Ogni scambio in borsa costa lo {rate} dell’importo.',
    capHelp: 'Ogni giorno si può scambiare solo una piccola parte delle azioni. Da domani se ne possono scambiare altre.',
    noFloat: 'Sul mercato non ci sono azioni da comprare.',
    floatLeft: 'Sul mercato restano soltanto {shares}.',
    marketTotal: '{total} al prezzo di oggi.',
    buy: 'Compra',
    sell: 'Vendi',
    notHeld: 'Possiedi soltanto {shares}.',
    confirmBuy: 'Confermi l’acquisto?',
    confirmBuyText: 'Compri {shares} di {company} in borsa, a {price} per azione.',
    doneBuy: 'Fatto: hai comprato {shares} per {total}.',
    confirmSell: 'Confermi la vendita?',
    confirmSellText: 'Vendi {shares} di {company} in borsa, a {price} per azione.',
    proceeds: 'Incasso',
    taxNote: 'L’imposta è {rate} del guadagno, tolte le perdite passate non ancora usate.',
    doneSell: 'Fatto: hai venduto {shares} per {total}.',

    seller: 'A chi',
    noSeller: 'Scegli un socio',
    sellerLost: '{name} non è più disponibile: scegli un altro socio.',
    sellerOption: '{name}, {stake}',
    sellerBusy: '{name}, offerta in corso',
    perShareGuess: 'Quanto pensi che valga un’azione.',
    offerTotal: '{total} in tutto, per comprare una quota di {stake}.',
    /** Before the description of an operation that has just started. */
    justStarted: 'Fatto. {text}',
    otherOne: '+1 altra',
    otherMany: '+{n} altre',
    sellerHas: '{name} possiede soltanto {shares}.',
    offerNote:
      'I soldi restano da parte finché il socio risponde, dopo qualche giorno. Può rifiutare.',
    offerHint:
      'Di solito un socio vende solo a un prezzo più alto di quanto pensa che valgano le sue azioni. Un fondatore tiene sempre almeno il 10% dell’azienda: oltre non vende, a nessun prezzo.',
    /** Of a price far below what the player thinks the shares are worth: what the other thinks is not known. */
    lowOffer: 'Offri molto meno di quanto stimi tu: {name} potrebbe prendersela.',
    offer: 'Fai l’offerta',
    confirmOffer: 'Confermi l’offerta?',
    confirmOfferText:
      'Offri a {name} di comprare {shares} di {company}, a {price} per azione. Risponde dopo qualche giorno; se rifiuta, i soldi tornano in cassa.',
    setAside: 'Da mettere da parte',
    stakeIfYes: 'La tua quota, se accetta',
    doneOffer: 'Fatto: {name} risponderà fra qualche giorno.',
    openOffer: 'Offerta a {name}: {shares} a {price}, {total} da parte. Risponde entro il {date}.',
    withdrawOffer: 'Ritiri l’offerta?',
    withdrawOfferText: 'Ritiri l’offerta a {name} per {shares} di {company}. I {amount} messi da parte tornano subito in cassa.',

    askTotal: '{total} in tutto, per vendere una quota di {stake}.',
    alreadyForSale: 'Puoi mettere in vendita ancora {shares}.',
    /** Shares that came with a post. */
    locked: '{shares} ricevute con l’incarico: si possono vendere dal {date}. Se te ne vai prima, tornano all’azienda.',
    listNote:
      'Ogni settimana le guardano solo pochi investitori, che vogliono uno sconto. Può volerci molto tempo, e può darsi che nessuno compri mai.',
    list: 'Metti in vendita',
    confirmList: 'Confermi la messa in vendita?',
    confirmListText:
      'Metti in vendita {shares} di {company}, a {price} per azione.',
    confirmListWhole: 'Si vendono soltanto tutte insieme, a un solo compratore.',
    askedTotal: 'Totale richiesto',
    stakeIfSold: 'La tua quota, a vendita fatta',
    taxLaterNote: 'L’imposta è {rate} del guadagno. Le perdite passate, o altre vendite nel frattempo, possono cambiarla.',
    doneList: 'Fatto: hai messo in vendita {shares}.',
    openListing: 'In vendita dal {date}: {shares} a {price}, {total} in tutto.',
    withdrawListing: 'Togli queste azioni dalla vendita?',
    withdrawListingText: 'Togli dalla vendita {shares} di {company}. La tua quota non cambia.',
    doneWithdrawListing: 'Fatto: la messa in vendita è annullata.',
  },
  /** What a sale of the player's shares comes to, against what they paid: wherever they decide to sell. */
  sale: {
    avgCost: 'Prezzo medio pagato',
    avgCostHelp: 'Quanto ti è costata in media ognuna delle azioni che possiedi, commissioni di borsa comprese.',
    perShare: '{amount} per azione',
    noCost: 'non le hai pagate',
    costOfSold: 'Pagate in tutto',
    costOfSoldHelp: 'Quanto ti sono costate le azioni che venderesti.',
    gainPct: 'Sul prezzo pagato',
    gainWithPct: '{amount} ({pct})',
    yearly: 'Rendimento annuo',
    yearlyHelp:
      'Il guadagno o la perdita, prima delle imposte, come un tanto all’anno da quando hai speso i soldi. Se hai comprato in più volte, pesa di più la data in cui hai speso di più. I dividendi incassati non sono contati.',
    gainHelp: 'La differenza fra l’incasso e quanto avevi pagato queste azioni. I dividendi incassati nel frattempo non sono contati: si aggiungono.',
    dividends: 'Dividendi già incassati',
    dividendsHelp:
      'Quanto ti hanno reso in dividendi le azioni di questa azienda da quando le possiedi, tolte le imposte. Non fanno parte del guadagno né del rendimento annuo qui sopra: si aggiungono.',
    noDividends: 'nessuno',
    /** In place of the tax on a gain that past losses cover. */
    noTaxLosses: 'nessuna: la coprono le perdite passate',
    yearlyValue: '{pct} l’anno',
    yearlyTooSoon: 'troppo presto per dirlo',
    yearlyTooSoonHelp: 'Hai speso questi soldi da meno di tre mesi: un rendimento annuo direbbe poco.',
    yearlyUnknown: 'non disponibile',
    yearlyUnknownHelp:
      'Hai comprato queste azioni prima che il gioco tenesse nota della data di acquisto. Per le azioni che compri da ora in poi il rendimento annuo c’è.',
    held: 'Le possiedi da',
    heldValue: '{time}',
    heldSince: 'Dal {date}.',
    net: 'Incasso dopo le imposte',
  },
  overview: {
    title: 'Panoramica',
    cash: 'Cassa',
    setAside: 'Messi da parte',
    setAsideHelp: 'Soldi tuoi, bloccati in sottoscrizioni e offerte in corso.',
    holdings: 'Partecipazioni',
    netWorth: 'Patrimonio',
    netWorthHelp: 'Cassa, soldi messi da parte e valore stimato delle tue partecipazioni.',
    monthly: 'Bilancio del mese',
    monthlyHelp: 'Quanto ti arriva ogni mese da stipendio e incarichi, meno le spese personali. Dividendi e vendite non sono compresi.',
    runway: 'La cassa basta per circa {n} mesi di spese.',
    runwayOne: 'La cassa basta per circa un mese di spese.',
    runwayNone: 'La cassa non copre le spese del prossimo mese.',
    chart: 'Andamento del patrimonio',
    chartEmpty: 'Il grafico comincia dopo due mesi di gioco.',
    chartNote: 'Per le aziende non quotate conta il valore che ne stimavi in quel momento.',
    news: 'Notizie che ti riguardano',
    noNews: 'Ancora nulla. Qui trovi le notizie delle aziende in cui investi e l’esito delle tue operazioni.',
    ongoing: 'In corso',
    closesOn: 'si chiude il {date}',
    answersBy: 'risponde entro il {date}',
    noOngoing: 'Nessuna operazione in attesa.',
    subscriptions: 'Sottoscrizioni',
    offers: 'Offerte in attesa di risposta',
    listings: 'Azioni in vendita',
    toDeals: 'Vedi tutto',
    pending: 'Da decidere',
    toDecisions: 'Vedi e vota',
    votesBy: 'si vota entro il {date}',
    round: 'Aumento di capitale',
    toRound: 'Vedi e sottoscrivi',
    begin: 'Da dove cominciare',
    beginLinks: { deals: 'Vedi gli aumenti aperti', market: 'Cerca un’azienda', houses: 'Vedi le grandi famiglie', publicLife: 'Apri «Vita pubblica»' },
    beginSteps: {
      deals: 'Guarda gli aumenti di capitale aperti: entri in un’azienda mettendoci soldi nuovi.',
      market: 'Cerca nel mercato: le aziende in borsa si comprano e si rivendono subito, le altre no.',
      houses: 'Conosci le grandi famiglie: con un matrimonio, o dopo anni da soci, diventano tue alleate.',
      publicLife: 'Se vuoi, fatti conoscere da tutti: il profilo va avanti da sé. Se parti da zero, la prima offerta di un’azienda arriva di solito nel terzo o nel quarto anno.',
      time: 'Fai scorrere il tempo. Le spese personali escono dalla cassa ogni mese.',
    },
    warning: {
      now: 'Sei in rosso di {amount}. Se la cassa è ancora negativa a fine mese comincia il conto: dopo {limit} fine mese in rosso il gioco vende le tue partecipazioni al posto tuo.',
      counting: 'Sei in rosso di {amount}, per {n} fine mese su {limit}. Alla {limit}ª il gioco vende le tue partecipazioni al posto tuo; quelle non quotate a un prezzo molto basso.',
      next: 'Sei in rosso di {amount}. Alla prossima fine mese il gioco vende le tue partecipazioni al posto tuo; quelle non quotate a un prezzo molto basso. Se non basta e non ti resta nulla, è bancarotta.',
      selling: 'Sei in rosso di {amount} da {n} fine mese, e il gioco sta vendendo le tue partecipazioni. Se nessuno compra più nulla e arrivi a {last} fine mese in rosso, è bancarotta.',
      recovering: 'L’ultima fine mese era in rosso, ma ora la cassa è positiva. Se resta così fino a fine mese, l’allarme rientra.',
      advice: 'Puoi ritirare soldi messi da parte, vendere azioni o ridurre il tenore di vita.',
    },
    /** The same for who has no shares: there is nothing to sell. */
    warningNoHoldings: {
      now: 'Sei in rosso di {amount}. Se la cassa è ancora negativa a fine mese comincia il conto: dopo {limit} fine mese in rosso è bancarotta, perché non hai partecipazioni da vendere.',
      counting: 'Sei in rosso di {amount}, per {n} fine mese su {limit}. Se non torni in positivo entro la {limit}ª è bancarotta: non hai partecipazioni da vendere.',
      next: 'Sei in rosso di {amount}. Se non torni in positivo entro la prossima fine mese è bancarotta: non hai partecipazioni da vendere.',
      advice: 'Puoi ritirare soldi messi da parte o ridurre il tenore di vita.',
    },
  },
  portfolio: {
    title: 'Portafoglio',
    count: '{n} partecipazioni',
    countOne: '1 partecipazione',
    paid: 'Pagato',
    value: 'Valore di oggi',
    gain: 'Guadagno o perdita',
    column: {
      name: 'Azienda', stage: 'Fase', stake: 'Quota', shares: 'Azioni', cost: 'Pagato', value: 'Valore',
      gain: 'Rendimento', status: 'Situazione', each: 'Per azione',
    },
    eachHelp: 'Quanto hai pagato in media ogni azione, commissioni di borsa comprese.',
    empty: 'Adesso non hai partecipazioni.',
    emptyHelp: 'Quando un aumento di capitale si chiude, o compri azioni in borsa o da un socio, le trovi qui. Se fondi un’azienda, trovi qui anche quella.',
    toDeals: 'Guarda gli aumenti di capitale aperti',
    note: 'Il valore delle aziende non quotate è una stima. Per incassarlo devi trovare chi compra.',
    /** Of the companies the player has founded: why they do not count for an estimate. */
    byIdea: '{names}: i soldi in cassa e quello che gli altri pensano dell’idea, perché siamo ancora agli inizi.',
  },
  deals: {
    title: 'Operazioni',
    tabs: 'Tipo di operazione',
    rounds: 'Aumenti aperti ({n})',
    subscriptions: 'Tue sottoscrizioni ({n})',
    /** Said where one cannot be taken back. */
    held: 'Per un incarico che hai, o hai appena lasciato, alcune sottoscrizioni ora non si possono ritirare: la scheda dell’azienda dice perché.',
    offers: 'Tue offerte ({n})',
    received: 'Offerte ricevute ({n})',
    listings: 'Tue vendite ({n})',
    help: {
      rounds:
        'Aziende che cercano soldi nuovi. Premi una riga per studiarla e sottoscrivere. «Concordato» è quanto vale tutta l’azienda al prezzo dell’aumento.',
      subscriptions: 'Soldi messi da parte finché l’aumento si chiude. Le azioni arrivano quel giorno.',
      offers: 'Offerte ai soci di aziende non quotate, in attesa di risposta.',
      received:
        'Investitori che vogliono comprare tue azioni di aziende non quotate. Offrono meno di quanto pensano che valgano, e possono sbagliare la stima in più o in meno. Puoi vendere tutte le azioni chieste o meno, rifiutare, o lasciar scadere l’offerta.',
      listings: 'Azioni non quotate che hai messo in vendita. Può volerci molto tempo, e può darsi che nessuno compri.',
    },
    empty: {
      rounds: 'Nessun aumento di capitale aperto. Fai scorrere il tempo.',
      subscriptions: 'Nessuna sottoscrizione in corso.',
      offers: 'Nessuna offerta in corso. Si fanno dalla pagina di un’azienda non quotata.',
      received: 'Nessuna offerta ricevuta. Ogni tanto un investitore si fa avanti per le tue azioni di un’azienda non quotata, più spesso se ha buone stelle.',
      listings: 'Nessuna vendita in corso. Si mettono in vendita dalla pagina di un’azienda non quotata di cui sei socio.',
    },
    column: {
      company: 'Azienda', sector: 'Settore', stage: 'Fase', target: 'Obiettivo', agreed: 'Concordato',
      estimate: 'Tua stima', offer: 'Confronto', minTicket: 'Minimo', closes: 'Chiude', amount: 'Messi da parte', price: 'Per azione',
      stake: 'Quota, circa', seller: 'Socio', shares: 'Azioni', decides: 'Risponde entro', asked: 'Totale richiesto',
      since: 'Dal', notes: 'Da sapere', action: '',
    },
    /** A bid received for the player's shares. */
    bid: {
      /** The card of a bid: who asks for what, then the three sets of figures. */
      asks: '{name} vuole comprare {shares}: {part} delle tue.',
      asksAll: '{name} vuole comprare tutte le tue azioni: {shares}.',
      /** `{days}` as for a round: «fra 14 giorni», «oggi». */
      expires: 'Scade {days}',
      paid: 'Quanto le hai pagate',
      offered: 'Quanto ti offrono',
      outcome: 'Cosa ci guadagni',
      outcomeLoss: 'Cosa ci perdi',
      price: 'Prezzo offerto',
      estimate: 'Tua stima',
      after: 'Se vendi {shares} te ne restano {left} ({stake} dell’azienda).',
      afterNone: 'Se vendi {shares} non ti resta nessuna azione di {company}.',
      computedOn: 'I conti sono fatti su {shares}, quelle che puoi vendere adesso: le altre le hai messe in vendita.',
      accept: 'Accetta',
      refuse: 'Rifiuta',
      verdictHelp: 'Il prezzo offerto per azione, rispetto alla tua stima di quanto costa oggi un’azione. La stima conta già le stelle che vedono tutti.',
      acceptName: 'Accetta l’offerta di {name} per {company}',
      refuseName: 'Rifiuta l’offerta di {name} per {company}',
      acceptTitle: 'Vendi a {name}?',
      acceptText:
        '{name} offre {price} per azione per le tue azioni di {company}, fino a {shares}. Puoi venderne meno. Se accetti, l’offerta si chiude: il resto non lo compra più.',
      shares: 'Azioni da vendere',
      all: 'Tutte',
      tooMany: '{name} ne compra al massimo {shares}.',
      onlyFree: 'Puoi venderne {free}: le altre che hai sono in vendita. Per darle a {name}, ritira prima la messa in vendita.',
      /** Where some may not be sold yet: how many can, then why not the others. */
      canSell: 'Puoi venderne {free}.',
      canSellNone: 'Oggi non puoi venderne nessuna.',
      forSale: '{shares} in vendita: per darle a {name}, ritira prima la messa in vendita.',
      noneFree: 'Tutte le tue azioni di {company} sono in vendita: per darle a {name}, ritira prima la messa in vendita.',
      proceeds: 'Incasso',
      left: 'Azioni che ti restano',
      sell: 'Vendi',
      done: 'Hai venduto {shares} di {company} a {name}.',
      refuseTitle: 'Rifiuti l’offerta di {name}?',
      refuseText: '{name} offriva {total} per {shares} di {company}. Se rifiuti, l’offerta sparisce subito.',
      doneRefuse: 'Offerta rifiutata.',
      /** Why the game did not do it. */
      gone: 'L’offerta non c’è più: è scaduta o è stata ritirata.',
      notNow: 'Ora non si può: i soci stanno decidendo una vendita o una quotazione dell’azienda.',
      buyerShort: '{name} non ha più i soldi per tutte queste azioni. Prova con meno azioni.',
      notice: {
        one: 'Hai ricevuto un’offerta per le tue azioni di {company}.',
        oneVia: 'È arrivata un’offerta per le azioni di {company} che sono di {holding}.',
        many: 'Hai ricevuto {n} offerte per le tue azioni.', manyVia: 'Sono arrivate {n} offerte per azioni tue o delle tue holding.',
        open: 'Vedi l’offerta',
        openMany: 'Vedi le offerte',
      },
    },
    aboveEstimate: 'Prezzo sopra la tua stima: difficile che qualcuno compri.',
    old: 'In vendita da più di un anno.',
  },
  decisions: {
    title: 'Decisioni',
    lead: 'Gli eventi della tua vita, e imprevisti, votazioni e aumenti di capitale nelle aziende dove hai una quota o un incarico.',
    autoPause: 'Metti in pausa per decisioni, aumenti di capitale e imprevisti',
    pauseOnOffers: 'Metti in pausa per le offerte di lavoro',
    pauseOnLife: 'Metti in pausa per gli eventi della tua vita',
    pauseOnOffersHelp: 'Finché non scegli tu, è acceso solo quando non hai nessun incarico.',
    threshold: 'Fermati',
    /** By the least stake for which time stops. */
    thresholds: { '0': 'sempre', '0.01': 'con almeno l’1%', '0.1': 'con almeno il 10%' },
    thresholdHelp:
      'È la tua quota nell’azienda. Vendita, liquidazione, quotazione, offerte per le tue azioni, imprevisti e incarichi persi fermano sempre il gioco; quello che non lo ferma lo trovi comunque qui.',
    rounds: 'Aumenti di capitale nelle tue aziende',
    roundsLead: 'Se non sottoscrivi la tua parte, la tua quota diventa più piccola.',
    myPart: 'La tua parte: {amount}',
    /** Where a post keeps them from trading. */
    onlyMyPart: 'Per il tuo incarico ora non puoi sottoscrivere di più.',
    closesOn: 'si chiude il {date}, {left}',
    toRound: 'Vedi e sottoscrivi',
    newRules:
      'In questa partita entrano a poco a poco, in trent’anni di gioco, regole nuove per l’economia: i mercati non crescono più senza fine, le aziende più grandi possono essere superate, le tue comprese, e il denaro fermo torna a girare. I valori di tutti cambieranno piano.',
    roundNotice: {
      opened: {
        one: '{company} ha aperto un aumento di capitale: puoi sottoscrivere la tua parte entro il {date}.',
        many: '{n} tue aziende hanno aperto un aumento di capitale: puoi sottoscrivere la tua parte. Il primo si chiude il {date}.',
      },
      closing: {
        one: 'L’aumento di capitale di {company} si chiude il {date} e non hai ancora sottoscritto la tua parte.',
        many: '{n} aumenti di capitale in tue aziende stanno per chiudersi, il primo il {date}, e non hai ancora sottoscritto la tua parte.',
      },
      /** Too fast to react to, but not to be missed. */
      closed: {
        one: 'L’aumento di capitale di {company} si è chiuso il {date}: non avevi sottoscritto la tua parte.',
        many: '{n} aumenti di capitale in tue aziende si sono chiusi: non avevi sottoscritto la tua parte.',
      },
      toCompany: 'Vai all’azienda',
    },
    dividends: {
      button: 'Vota a favore di tutte le distribuzioni di dividendi in attesa ({n})',
      title: 'Voti a favore di {n} dividendi?',
      text: 'Voti «Favorevole» in tutte le {n} votazioni sui dividendi che ti aspettano. Le altre votazioni non cambiano.',
      count: 'Votazioni sui dividendi',
      gross: 'Riceveresti in tutto, prima delle imposte',
      confirm: 'Vota a favore',
      done: 'Hai votato a favore di {n} dividendi.',
      some: 'Voti registrati: {done} su {n}. Le altre votazioni si erano già chiuse.',
      failed: '{why} Voti registrati: {done} su {n}.',
    },
    paused: 'Il gioco è in pausa: c’è una decisione da prendere',
    /** Where several things have stopped it together. */
    pausedFor: 'Il gioco è in pausa: {reasons}.',
    reasons: {
      decision: 'una decisione da prendere',
      round: { one: 'un aumento di capitale in {company}', many: '{n} aumenti di capitale' },
      bid: { one: 'un’offerta per le tue azioni di {company}', many: '{n} offerte per le tue azioni' },
      /** The shares are of a holding of theirs. */
      bidVia: { one: 'un’offerta per azioni di {company}', many: '{n} offerte per azioni tue o delle tue holding' },
      offer: { one: 'un’offerta di lavoro da {company}', many: '{n} offerte di lavoro' },
      life: { one: 'qualcosa nella tua vita', many: '{n} cose nella tua vita' },
      family: { one: 'una scelta in famiglia', many: '{n} scelte in famiglia' },
      great: { one: 'una notizia in famiglia', many: '{n} notizie in famiglia' },
      setback: { one: 'un imprevisto in {company}', many: '{n} imprevisti' },
      lost: { one: 'un incarico perso in {company}', many: '{n} incarichi persi' },
      hired: { one: 'un sì da {company}', many: '{n} sì alle tue candidature' },
      failed: { one: '{company} è fallita', many: '{n} tue aziende fallite' },
      /** After either: what the player had put in them. */
      sumLost: ' (hai perso {amount})',
      red: { one: '{company} con la cassa sotto zero', many: '{n} aziende con la cassa sotto zero' },
      cash: { one: '{company} con pochi soldi', many: '{n} aziende con pochi soldi' },
    },
    /** To the companies they hold: where one short of cash is found. */
    toPortfolio: 'Apri Portafoglio',
    seatNotice: {
      gained: 'Hai ottenuto un posto nel consiglio di {company}.',
      more: 'Hai più posti nel consiglio di {company}: ora sono {seats}.',
      lost: 'Hai perso il posto nel consiglio di {company}.',
      fewer: 'Hai meno posti nel consiglio di {company}: ora ne hai {seats}.',
      toCompany: 'Vai all’azienda',
    },
    open: 'Apri Decisioni',
    close: 'Chiudi',
    toDecide: 'Da decidere',
    boardMeetings: 'Riunioni del consiglio',
    boardLead: 'Nei consigli dove hai un posto ogni consigliere ha un voto. Chi possiede più della metà delle quote ha la maggioranza dei posti, e chi siede per suo conto vota come lui.',
    tag: { board: 'Consiglio', assembly: 'Assemblea' },
    tagHelp: {
      board: 'Decide il consiglio di amministrazione: un voto per consigliere.',
      assembly: 'Decidono i soci: ogni voto pesa quanto le azioni.',
    },
    heads: 'Sì {yes}, no {no} su {seats} consiglieri',
    headsHelp: 'In consiglio ogni consigliere ha un voto.',
    myVotes: 'Voti con {n} posti: il tuo e quello di chi siede per tuo conto.',
    tie: 'In caso di parità decide il voto del Presidente.',
    tieNoChair: 'Oggi il consiglio non ha un Presidente: in caso di parità la proposta non passa.',
    deferredTo: 'Rinviato dal Presidente alla riunione del {date}. Può farlo una volta sola.',
    atMeeting: 'Se ne discute nella riunione del {date}.',
    cannotPutOff: 'Lo chiede la maggioranza dei consiglieri: il Presidente non può rinviarlo.',
    notYetMeeting: 'Potrai votare dal giorno della riunione.',
    directors: 'Come hanno votato i consiglieri',
    directorVote: { yes: 'sì', no: 'no', none: 'non ha votato' },
    chair: 'Presidente',
    mineSeat: 'tuo voto',
    decidedWithoutMeBoard: {
      passes: 'L’esito è già deciso dagli altri consiglieri: passerà. Puoi comunque votare: la votazione si chiude appena voti, o alla scadenza.',
      fails: 'L’esito è già deciso dagli altri consiglieri: non passerà. Puoi comunque votare: la votazione si chiude appena voti, o alla scadenza.',
    },
    /** Words of a decision that the view does not give. */
    somePerson: 'la persona proposta',
    someTarget: 'un’altra azienda',
    someCourse: 'un’altra',
    currentCourse: 'Rotta di oggi',
    currentPay: 'Compenso di oggi',
    payM: '{amount} al mese',
    /** What the boards have on the table in the matters of a post of the player, who has no vote on it. */
    agenda: 'Di che cosa discute il consiglio dove lavori',
    agendaTerms: 'In agenda: {terms}.',
    /** After an amount asked for. */
    agendaPrice: '{amount}, a {price} per azione',
    sharePrice: 'Prezzo per azione',
    /** Of new capital: what is sold, and what is left of theirs if they buy none. */
    newPart: 'Parte che va a chi investe',
    myPartAfter: 'La tua parte, se non compri',
    fromTo: 'da {now} a {after}',
    partBetween: 'tra {low} e {high}',
    loseMajority: 'Attenzione: se passa e non compri azioni nuove, non avrai più la maggioranza. Gli altri soci insieme potranno decidere senza di te, anche chi guida l’azienda.',
    onlyMyPartHere: 'Il prezzo lo hai chiesto tu, sotto la tua stima: di questo aumento potrai comprare solo la tua parte.',
    agendaOn: 'Il consiglio ne discute il {date}.',
    agendaVoting: 'Il consiglio lo sta votando.',
    /** What the player has asked boards where they do not sit. */
    asked: 'Chiesto da te al consiglio',
    askedCourse: 'rotta «{course}»',
    askedWaiting: 'già chiesto, in attesa della riunione del {date}',
    askedDiscussing: 'già chiesto: il consiglio ne sta discutendo',
    /** The same question asked again and again in the same company. */
    times: 'respinta {n} volte in 90 giorni',
    timesHelp: 'La stessa richiesta è stata respinta più volte nella stessa azienda: vedi l’ultima.',
    noneOpen: 'Nessuna votazione dei soci aperta. Quando i soci di una tua azienda sono chiamati a votare, la trovi qui.',
    recent: 'Recenti',
    noneRecent: 'Nessuna votazione conclusa negli ultimi 90 giorni.',

    motion: motionText,
    someAcquirer: 'Un compratore',
    /** In place of what follows a change of CEO that names who comes. */
    successor: 'Se passa, al suo posto arriva {successor}. Se nel frattempo non sarà più disponibile, sceglierà l’azienda.',
    someCeo: 'quello in carica',
    byCompany: 'Proposta dall’azienda',
    by: 'Proposta da {name}',
    /** Of a listed company, whoever proposed it. */
    dividendListed: 'Il giorno del pagamento il prezzo di ogni azione scende di quanto viene distribuito.',
    proceeds: 'Riceveresti, prima delle imposte',
    paid: 'Quanto le hai pagate',
    gain: 'Guadagno, prima delle imposte',
    loss: 'Perdita',
    holdingValue: 'Valore della tua quota',
    premium: 'Prezzo rispetto alla tua stima',
    perShare: 'Per azione, con la cassa di oggi',
    ceoSkill: 'Come guida',
    cashPerShare: 'Per azione, con la cassa di oggi',

    simple: 'Serve la maggioranza semplice: più voti a favore che contro.',
    twoThirds: 'Servono i due terzi dei voti espressi.',
    /** To close a company. */
    othersToo: 'Serve anche il sì di chi ha più della metà delle azioni degli altri soci, cioè di chi non ha fatto la proposta.',
    deadline: 'Si chiude il {date}, {left}, o prima se i voti bastano già a decidere.',
    waits: 'Puoi votare fino al {date}, {left}: la votazione ti aspetta.',
    /** With too small a stake to be waited for. */
    mayClose: 'Puoi votare fino al {date}, {left}, o finché gli altri non hanno già deciso.',
    weight: 'Il tuo voto pesa {stake} delle azioni.',
    votes: 'Voti finora',
    yes: 'A favore {share}',
    no: 'Contro {share}',
    /** For who has all the shares. */
    noVotesAlone: 'Non hai ancora votato: sei l’unico socio, decidi tu.',
    noVotes: 'Nessuno ha ancora votato. Gli altri soci votano il giorno dopo l’apertura.',
    abstentions: 'Chi non vota non viene contato.',
    vote: 'Il tuo voto',
    inFavour: 'Favorevole',
    against: 'Contrario',
    notYet: 'Non hai ancora votato.',
    canChange: 'Hai votato. Puoi cambiare idea finché la votazione è aperta.',
    decides: {
      yes: 'Con il tuo voto la proposta passa subito: se scegli «Favorevole» non puoi più cambiare.',
      no: 'Con il tuo voto la proposta è respinta subito: se scegli «Contrario» non puoi più cambiare.',
      both: 'Con il tuo voto la proposta passa subito, o è respinta subito: la tua scelta è definitiva.',
    },
    decidedWithoutMe: {
      passes: 'L’esito è già deciso dagli altri soci: passerà. Puoi comunque votare: la votazione si chiude appena voti, o alla scadenza.',
      fails: 'L’esito è già deciso dagli altri soci: non passerà. Puoi comunque votare: la votazione si chiude appena voti, o alla scadenza.',
    },
    voteClosed: 'Questa votazione si è già chiusa.',
    settled: {
      passed: '{company}, {motion}: la votazione si è chiusa e la proposta è approvata. Ha effetto il giorno dopo.',
      rejected: '{company}, {motion}: la votazione si è chiusa e la proposta è respinta.',
    },

    status: { passed: 'Approvata', rejected: 'Respinta', void: 'Annullata' },
    voidWhy: {
      companyEnded: 'La votazione non conta più: l’azienda è stata venduta o chiusa prima che la decisione avesse effetto.',
      ceoChanged: 'La votazione non conta più: l’amministratore delegato di cui si votava ha lasciato l’incarico prima della decisione.',
      candidateGone: 'La votazione non conta più: la persona proposta non può più prendere quel posto.',
      notNeeded: 'La votazione non conta più: l’azienda ha di nuovo abbastanza soldi.',
      raising: 'La votazione non conta più: l’azienda sta raccogliendo nuovo capitale, e finché non ha finito non si può chiudere.',
      cashChanged: 'La votazione non conta più: i soldi in cassa sono cambiati, e chi aveva detto sì oggi direbbe di no.',
      termsChanged: 'La votazione non conta più: prima dell’affare le condizioni sono cambiate, e chi aveva detto sì dovrebbe votare di nuovo.',
      priceChanged: 'La votazione non conta più: il giorno dell’affare il prezzo si era allontanato di oltre il 3% da quello votato.',
      partGone: 'La votazione non conta più: chi doveva guidare l’azienda aveva chiesto una parte delle quote, e quel giorno non si è potuta dare tutta.',
      notInTime: 'La votazione non conta più: per novanta giorni quelle azioni non si sono potute scambiare.',
      boardEmpty: 'La votazione non conta più: in consiglio non siede più nessuno.',
    },
    closedOn: 'Chiusa il {date}',
    boardDecided: 'Lo ha deciso il consiglio, dove non avevi un posto.',
    /** Of an item of such a board that came to nothing. */
    boardVoid: 'Era una decisione del consiglio, dove non avevi un posto.',
    heldForBoardVote: 'Approvata: si applica a votazione del consiglio chiusa.',
    headsClosed: 'Sì {yes}, no {no} su {seats} consiglieri',
    myVote: { yes: 'Hai votato a favore', no: 'Hai votato contro', none: 'Non hai votato' },
    offered: '{acquirer}, {price} per azione',

    propose: 'Proponi una votazione',
    proposeLead: 'La tua quota è {stake}: puoi chiedere ai soci di votare su queste proposte.',
    proposeLeadAlone: 'Hai tutte le quote: quello che proponi lo decidi tu, con il tuo voto.',
    belowThreshold: 'Per proporre una votazione serve almeno il 10% delle quote. La tua quota è {stake}.',
    proposal: proposalText,
    proposeButton: 'Proponi',
    proposeLabel: 'Proponi: {name}',
    block: proposalBlock,
    /** `{months}` is how long the reserve must last, as «2 mesi»; the first when the amount is known. */
    cashBelowReserve: {
      missing: 'L’utile c’è, ma in cassa devono restare {months} di spese: mancano {amount}.',
      plain: 'L’utile c’è, ma in cassa devono restare {months} di spese, e oggi non ci sono.',
    },
    cooldown: proposalCooldown,
    confirm: 'Metti ai voti questa proposta?',
    confirmRules: {
      simple: 'Passa con la maggioranza semplice: più voti a favore che contro.',
      twoThirds: 'Passa con i due terzi dei voti espressi.',
    },
    confirmNote:
      'Proporre non è votare: dopo dovrai votare anche tu. Gli altri soci votano entro 14 giorni, spesso già domani. La votazione aspetta il tuo voto fino alla scadenza.',
    proposed: 'Fatto: la votazione è aperta. Ora manca il tuo voto.',
    /** A matter of the board, asked for by a shareholder. */
    toBoard: 'Chiedi al consiglio di discuterne alla prossima riunione.',
    confirmToBoard: 'Chiedi al consiglio di discuterne?',
    confirmToBoardNote:
      'Decide il consiglio, alla prossima riunione, a inizio trimestre: ogni consigliere ha un voto. Se hai un posto in consiglio voti anche tu; altrimenti saprai solo com’è finita.',
    askedBoard: 'Fatto: il consiglio ne discute alla prossima riunione.',
    proposeLeadBoard: 'La tua quota è {stake}: puoi chiedere un voto ai soci, o al consiglio di discutere ciò che decide lui.',
    /** Why a proposal about an independent director cannot be made. */
    noFreeSeat: 'In consiglio non ci sono posti liberi.',
    alreadySeated: 'Hai già un posto in questo consiglio.',
    /** Where somebody else sits for them. */
    alreadyTheirs: 'Qui hai già un posto per le tue azioni: ci siede una persona di fiducia. Per tornare di persona usa «Torna nel consiglio».',
    noIndependent: 'In consiglio non siede nessun consigliere indipendente.',
    noBoard: 'Questa azienda non ha un consiglio.',
    whom: 'Consigliere da revocare',
    chooseWhom: 'Scegli chi',
    alreadyOpen: 'Una votazione di questo tipo è già in corso.',
  },
  character: {
    title: 'Personaggio',
    age: '{n} anni',
    money: 'I tuoi conti',
    cash: 'Cassa',
    netWorth: 'Patrimonio',
    salary: 'Stipendio al mese',
    living: 'Spese al mese',
    none: 'nessuno',
    lossCarry: 'Perdite da usare',
    lossCarryHelp: 'Perdite passate: riducono l’imposta sui prossimi guadagni.',
    taxPaid: 'Imposte pagate finora',
    taxNote: 'Paghi il {rate} sui guadagni, tolte le perdite passate, e sui dividendi.',
    lifestyle: 'Tenore di vita',
    lifestyleNote: 'Decide solo quanto spendi ogni mese. Puoi cambiarlo quando vuoi: vale dalla prossima fine mese.',
    levels: ['Sobrio', 'Agiato', 'Di lusso'],
    perMonth: 'al mese',
    current: 'Attuale',
    choose: 'Scegli',
    confirm: 'Cambi tenore di vita?',
    confirmText: 'Passi a un tenore di vita {level}: dalla prossima fine mese spendi {amount} al mese.',
    levelsInText: ['sobrio', 'agiato', 'di lusso'],
    livingBefore: 'Spese di adesso',
    livingAfter: 'Spese nuove',
    monthlyAfter: 'Bilancio del mese, dopo',
  },
  gameOver: {
    title: 'Bancarotta',
    text: 'Hai finito i soldi, e non ti resta nulla che qualcuno voglia comprare.',
    why: 'La cassa era negativa da mesi. Il gioco ha venduto quello che poteva delle tue partecipazioni, ma non è bastato a coprire i debiti.',
    newGame: 'Nuova partita',
    load: 'Carica un salvataggio',
    /** For who had no shares. */
    textNoHoldings: 'Hai finito i soldi, e non hai nulla da vendere.',
    whyNoHoldings: 'La cassa era negativa da mesi, e non avevi partecipazioni da vendere per coprire i debiti.',
    before: 'Hai ancora un salvataggio di prima della crisi, del {date}: puoi ripartire da lì.',
    loadBefore: 'Torna a prima della crisi',
  },
  errors,
  games: {
    title: 'Partite',
    yours: 'Le tue partite',
    count: '{n} di {max}',
    none: 'Non ci sono ancora partite salvate.',
    resume: 'Continua',
    newGame: 'Nuova partita',
    import: 'Importa da file',
    importing: 'Leggo il file…',
    exportRunning: 'Esporta la partita in corso',
    back: 'Indietro',
    space: 'Spazio usato: {used} di {all}',
    running: 'In corso',
    netWorth: 'Patrimonio',
    neverSaved: 'Nessun salvataggio',
    savedAt: 'Salvata {when}',
    saves: 'Salvataggi ({n})',
    open: 'Apri',
    loading: 'Apro…',
    auto: 'Automatico',
    slot: 'Posto {n}',
    empty: 'Vuoto',
    slotSavedAt: 'Salvato {when}',
    load: 'Carica',
    save: 'Salva qui',
    export: 'Esporta',
    delete: 'Elimina',
    deleteGame: 'Elimina la partita',
    /** For who cannot see which row a button is in. */
    of: '{action}: {what}',
    troubleIn: '«{name}», {slot}: {why}',
    tryAnother: 'Prova con un altro salvataggio di «{name}»: li trovi qui sotto.',
    imported: 'Ho aggiunto «{name}» alle tue partite.',
    exported: 'Ho preparato il file: lo trovi fra i download del browser.',
    /** After it, for a game with names from a file. */
    exportedPrivate: 'Contiene nomi reali: tienilo per te.',
    chooseSlot: 'I cinque posti sono tutti occupati: scegli quale sostituire.',
    saveDialog: {
      title: 'Salva nel posto {n}',
      text: 'Qui metti la partita com’è oggi, {date}.',
      replaceTitle: 'Sostituire il posto {n}?',
      replaceText: 'Il salvataggio del {old} (salvato {when}) viene cancellato. Al suo posto metti la partita com’è oggi, {date}.',
      replaceNamed:
        'Il salvataggio «{label}» del {old} (salvato {when}) viene cancellato. Al suo posto metti la partita com’è oggi, {date}.',
      label: 'Nota (facoltativa)',
      confirm: 'Salva',
      replace: 'Sostituisci',
    },
    deleteDialog: {
      title: 'Eliminare il salvataggio?',
      text: '{slot} di «{name}», del {date}. Non si può tornare indietro.',
      again: 'È quello della partita in corso: il gioco ne farà subito un altro.',
      confirm: 'Elimina',
    },
    deleteGameDialog: {
      title: 'Eliminare «{name}»?',
      withNone: 'La partita non ha salvataggi.',
      withOne: 'Con la partita sparisce anche il suo unico salvataggio. Non si può tornare indietro.',
      withMany: 'Con la partita spariscono anche i suoi {n} salvataggi. Non si può tornare indietro.',
      running: 'È la partita che stai giocando: tornerai alla schermata iniziale.',
      confirm: 'Elimina tutto',
    },
    loadDialog: {
      title: 'Caricare «{name}»?',
      text: 'Riparti dal {date} ({slot}).',
      confirm: 'Carica',
      overwritten:
        'Se vai avanti da qui, il salvataggio automatico del {date} verrà presto sostituito. Se vuoi tenerlo, prima esportalo.',
    },
    newDialog: {
      title: 'Cominciare una nuova partita?',
      text: 'Lasci «{name}». La ritrovi fra le tue partite.',
      textUnsaved: 'Lasci «{name}».',
      confirm: 'Nuova partita',
    },
    leaving: {
      saving: 'Sto salvando la partita in corso…',
      saved: 'La partita in corso è salvata.',
      unsaved:
        'Attenzione: la partita in corso ha progressi non salvati, e li perdi. Ultimo salvataggio automatico: {time} fa.',
      never: 'Attenzione: la partita in corso non è mai stata salvata, e la perdi.',
    },
    importDialog: {
      title: 'Importa una partita',
      text: 'Il file contiene una partita arrivata al {date}. La aggiungo alle tue partite.',
      playText: 'Il file contiene una partita arrivata al {date}. I salvataggi non sono disponibili, quindi la apro subito.',
      name: 'Nome della partita',
      confirm: 'Importa',
      play: 'Apri',
    },
  },
  save: {
    button: 'Salva',
    shortcut: 'Salva la partita (Ctrl+S)',
    saving: 'Salvataggio…',
    saved: 'Salvato',
    last: 'Ultimo salvataggio: {date}',
    failed: 'Non salvato',
    done: 'Partita salvata nel posto {n}',
    crisisLabel: 'Prima della crisi',
    noPlace: 'Nessun posto libero per conservare il salvataggio prima della crisi',
    crisisFailed: 'Il salvataggio prima della crisi non è stato conservato',
    noEarlier: 'Il gioco non ha conservato una copia automatica precedente alla crisi',
    toGames: 'Vai a Partite',
    export: 'Esporta la partita',
    /** Of a game that can no longer be saved, or that has stopped. */
    damaged: {
      lastGood: 'L’ultimo salvataggio buono è al sicuro: arriva al {date} di gioco (salvato {when}).',
      noneGood: 'Non c’è un salvataggio buono a cui tornare.',
      goBack: 'Torna all’ultimo salvataggio buono',
      elsewhere: 'La partita è aperta anche in un’altra scheda: per tornare all’ultimo salvataggio buono usa quella.',
      copy: 'Scarica la copia danneggiata',
      /** Of a game that is sound and only cannot be saved. */
      copySound: 'Scarica una copia',
      copying: 'Preparo la copia…',
      copyWhy: 'La copia danneggiata serve per far esaminare il problema: non si può giocare.',
      copySoundWhy: 'La copia serve per far esaminare il problema: non si può giocare.',
      copyPrivate: 'Contiene nomi reali: tienila per te, e dalla solo a chi deve esaminarla.',
      copied: 'Ho preparato la copia: la trovi fra i download del browser.',
      copyFailed: 'Non sono riuscito a preparare la copia. I salvataggi sono rimasti com’erano.',
      noAnswer: 'Il gioco non risponde più: questa partita non può andare avanti, e non è stato possibile farne una copia.',
    },
    alsoElsewhere:
      'Questa partita è stata aperta anche in un’altra scheda, e qui non viene più salvata. Per non perdere nulla esportala in un file, poi chiudi una delle due schede.',
  },
  news: {
    title: 'Notizie',
    count: '{n} notizie',
    countOne: '1 notizia',
    filter: 'Tipo di notizia',
    groups: {
      all: 'Tutte',
      births: 'Nascite',
      capital: 'Aumenti di capitale',
      deals: 'Acquisizioni',
      exchange: 'Quotazioni e dividendi',
      growth: 'Crescita',
      sectors: 'Settori',
      ends: 'Fallimenti e chiusure',
      houses: 'Grandi famiglie',
      public: 'Vita pubblica',
    },
    empty: 'Nessuna notizia, per ora. Fai scorrere il tempo.',
    tag: newsTag,
    text: newsText,
    bornOf: 'Nasce {company}, fondata da {founders}.',
    acquiredByUnknown: '{company} viene acquisita.',
    /** About the player's own operations, by what was pending and why it ended. */
    bought: 'Compri {shares} di {company} a {price} per azione.',
    sold: 'Vendi {shares} di {company} a {price} per azione.',
    forcedSale: 'Eri in rosso: il gioco vende al posto tuo {shares} di {company}, per {amount}.',
    /** What the sales of that day were enough for, all together. */
    forcedSaleCovers: {
      part: 'Non basta ancora: sei sempre in rosso.',
      hole: 'Così non sei più in rosso, ma ti resta poca liquidità.',
      months: 'Così non torni subito in rosso.',
    },
    allotted: 'Ricevi {shares} di {company} per {paid}.',
    allottedInPart: 'Ricevi {shares} di {company} per {paid}: ti tornano {refunded}.',
    notAllotted: 'Non ricevi azioni di {company}: ti tornano {refunded}.',
    /** Many entries of long ago in one: what each part says, if there was any of it. */
    year: {
      start: 'Il tuo {year} in {company}:',
      net: 'dividendi {net}, tolte le imposte ({tax})',
      bought: 'acquisti per {bought}',
      sold: 'vendite per {sold}',
      forced: 'vendite forzate per {forced}',
    },
    dividendReceived: 'Ricevi da {company} {net} di dividendi, tolte le imposte.',
    dividendForNeed: 'Eri senza soldi: {company}, che è tutta tua, ti paga {net}, tolte le imposte.',
    traitGained: {
      plain: 'Quello che hai vissuto ti ha cambiato il carattere.',
      told: 'Il tuo carattere è cambiato {why}: ora sei anche {name}. {good} {bad}',
      inNews: 'Il tuo carattere è cambiato {traitWhy}: ora sei anche {trait}.',
    },
    bidReceived: 'Un investitore offre {price} per azione per {shares} di {company} che possiedi.',
    /** The shares are of a holding of theirs. */
    bidReceivedVia: 'Un investitore offre {price} per azione per {shares} di {company} che sono di {holding}.',
    cancelled: {
      offer: {
        refused:
          'Il socio rifiuta la tua offerta per {company}: ti tornano {amount}. Di solito è perché il prezzo era troppo basso per lui, oppure perché è un fondatore e gli sarebbe rimasto meno del 10% dell’azienda.',
        company: 'La tua offerta per {company} non è più possibile: ti tornano {amount}.',
        outOfCash: 'Eri in rosso: la tua offerta per {company} è ritirata e ti tornano {amount}.',
        separation: 'Con la separazione i soldi in mano non bastavano: la tua offerta per {company} è ritirata e ti tornano {amount}.',
        tax: 'Per la tassa di successione i soldi in mano non bastavano: la tua offerta per {company} è ritirata e ti tornano {amount}.',
        living: 'Per le spese del mese i soldi in mano non bastavano: la tua offerta per {company} è ritirata e ti tornano {amount}.',
      },
      subscription: {
        company: 'La tua sottoscrizione all’aumento di capitale di {company} è annullata: ti tornano {amount}.',
        outOfCash: 'Eri in rosso: la tua sottoscrizione in {company} è ritirata e ti tornano {amount}.',
        separation: 'Con la separazione i soldi in mano non bastavano: la tua sottoscrizione in {company} è ritirata e ti tornano {amount}.',
        tax: 'Per la tassa di successione i soldi in mano non bastavano: la tua sottoscrizione in {company} è ritirata e ti tornano {amount}.',
        living: 'Per le spese del mese i soldi in mano non bastavano: la tua sottoscrizione in {company} è ritirata e ti tornano {amount}.',
      },
      listing: {
        company: 'La messa in vendita di {shares} di {company} non è più possibile ed è annullata.',
        outOfCash: 'Eri in rosso: la messa in vendita di {shares} di {company} è annullata.',
      },
      bid: {
        expired: 'L’offerta che avevi ricevuto per {shares} di {company} è scaduta.',
        company: 'L’offerta che avevi ricevuto per {shares} di {company} non è più possibile ed è ritirata.',
        withdrawn: 'Chi offriva per {shares} di {company} ha ritirato l’offerta.',
        outOfCash: 'La partita è finita: l’offerta per {shares} di {company} è ritirata.',
      },
    },
    motionPassed: 'Votazione conclusa: approvata. {company}, {motion}.',
    motionWaits: 'Votazione conclusa: approvata, ma si applica il primo giorno in cui quelle azioni si possono scambiare. {company}, {motion}.',
    motionRejected: 'Votazione conclusa: respinta. {company}, {motion}.',
    /** What the others in a holding have said of a deal, where it is known of which company the shares are. */
    holdingDeal: {
      newShares: {
        passed: '{company}: gli altri soci hanno detto di sì, e la holding mette i soldi nell’aumento di capitale di {deal}.',
        rejected: '{company}: gli altri soci hanno detto di no. La holding non mette soldi nell’aumento di capitale di {deal}.',
      },
      shares: {
        passed: '{company}: gli altri soci hanno detto di sì all’affare con le quote di {deal}.',
        rejected: '{company}: gli altri soci hanno detto di no all’affare con le quote di {deal}. Non se ne fa niente.',
      },
    },
    motionVoid: 'Decade il voto dei soci di {company}: {motion}.',
    motionVoidBoard: 'Decade la decisione del consiglio di {company}: {motion}.',
    /** Somebody new at the head of a company, by why whoever was there has gone, where that is known. */
    ceoChanged: {
      dismissed: '{company} cambia amministratore delegato: chi c’era è stato rimosso con un voto. Arriva {person}.',
      resigned: '{company} cambia amministratore delegato: chi c’era ha dato le dimissioni. Arriva {person}.',
      poached: '{company} cambia amministratore delegato: chi c’era passa a un’altra azienda. Arriva {person}.',
      retired: '{company} cambia amministratore delegato: chi c’era va in pensione. Arriva {person}.',
      died: '{company} cambia amministratore delegato: chi c’era è morto. Arriva {person}.',
    },
    /** Whoever led it goes to a company of the player's, for which they have been asked: only the post left and where they go. */
    ceoGoesTo: '{left} lascia la guida di {company} e passa a {to}. Arriva {person}.',
    /** The board had voted for somebody by name, who could no longer come. */
    ceoInstead: '{company} cambia amministratore delegato: chi c’era è stato rimosso con un voto. Era stato scelto il nome di {proposed}, che non è più disponibile: arriva {person}.',
    /** An executive who leaves, by why; `{area}` is what they looked after. */
    execLeft: {
      unknown: '{person} lascia {company}, dove seguiva {area}.',
      dismissed: '{company} toglie l’incarico a {person}, che seguiva {area}: per chi guida l’azienda non era la persona giusta.',
      laidOff: '{company} rinuncia a {person}, che seguiva {area}: in cassa restano pochi soldi.',
      resigned: '{person} dà le dimissioni da {company}, dove seguiva {area}.',
      poached: '{person} lascia {company}, dove seguiva {area}, per un’altra azienda.',
      /** Where they go: a company of the player's, for which they have been asked. */
      poachedBy: '{person} lascia {company}, dove seguiva {area}, e passa a {to}.',
      retired: '{person} va in pensione e lascia {company}, dove seguiva {area}.',
      died: 'Muore {person}, che in {company} seguiva {area}.',
    },
    execHired: '{company} assume {person}, che seguirà {area}.',
    /** In a sentence: what an executive looks after. */
    area: { finance: 'la finanza', operations: 'le operazioni', commercial: 'le vendite', product: 'il prodotto' },
    courseChanged: '{company} cambia rotta: ora punta {course}.',
    /** About the work of the player; `{role}` is a post. */
    jobOffered: '{company} ti offre un incarico: {role}.',
    /** Of a company that was all theirs. */
    closedByYou: 'Hai chiuso {company}: quello che restava in cassa è tornato a te.',
    /** After a round that found too little, of what the player had asked for. */
    roundOver: {
      amount: 'Può aver pesato la cifra: era più di quanto un’azienda così chiede di solito.',
      price: 'Può aver pesato il prezzo: era sopra la tua stima.',
      both: 'Possono aver pesato sia la cifra, più di quanto un’azienda così chiede di solito, sia il prezzo, sopra la tua stima.',
    } satisfies Record<RoundOver, string>,
    /** New capital that was decided on and never opened, by why. */
    notOpened: {
      nobody: '{company} voleva raccogliere nuovo capitale, ma oggi nessun investitore ne metterebbe: potrà riprovare fra tre mesi.',
      less: '{company} non apre l’aumento di capitale: oggi gli investitori metterebbero meno di quanto era stato deciso. Puoi chiederne subito uno più piccolo.',
      closing: '{company} non apre l’aumento di capitale: i soci stanno votando se chiudere l’azienda.',
      price: '{company} non apre l’aumento di capitale: oggi gli investitori non pagherebbero più il prezzo deciso. Puoi chiederlo subito a un altro prezzo.',
      shares: '{company} non apre l’aumento di capitale: nel frattempo il numero delle azioni è cambiato, e chi investe avrebbe avuto una parte diversa. Puoi chiederlo di nuovo.',
    } satisfies Record<NotOpened, string>,
    shortOfCashAlone: '{company} ha soldi per meno di sei mesi: cercherà capitale da sola.',
    /** How a purchase ended that the player had asked for or knew of, by who and why. */
    purchase: {
      bought: '{company} ha comprato {target}: ora è sua.',
      refused: '{company} non compra {target}: i suoi soci hanno detto di no all’offerta.',
      nothing: '{company} non compra {target}: {why}.',
      why: {
        targetBusy: 'sta già raccogliendo capitale, o decidendo il suo futuro',
        noCash: 'i soldi in cassa non bastano',
        conflict: 'ne hai delle azioni, o ci lavori',
        targetGone: 'non esiste più',
        notForSale: 'non si può comprare',
      },
      unknown: 'non è più possibile',
    },
    applicationAnswered: {
      accepted: '{company} dice sì alla tua candidatura: {role}.',
      refused: '{company} dice no alla tua candidatura: {role}.',
      companyEnded: '{company} non esiste più: decade la tua candidatura ({role}).',
    },
    setbackOpened: 'Un imprevisto in {company}: «{setback}».',
    setbackEnded: { good: 'Si chiude bene l’imprevisto in {company}: «{setback}».', bad: 'Si chiude male l’imprevisto in {company}: «{setback}».' },
    /** In a sentence, after «ora punta». */
    course: { growth: 'a crescere in fretta', balance: 'a crescere senza forzare la cassa', profit: 'a fare utile' },
    chairElected: 'Il consiglio di {company} elegge Presidente {person}.',
    /** The player's seats on a board, by where the day has brought them. */
    seat: {
      joined: 'Entri nel consiglio di {company}.',
      gained: 'Hai più posti nel consiglio di {company}: ora sono {seats}.',
      lost: 'Hai meno posti nel consiglio di {company}: ora sono {seats}.',
      left: 'Non hai più un posto nel consiglio di {company}.',
    },
  },
  sectors: {
    title: 'Settori',
    note: 'Ogni settore attraversa anni buoni e anni cattivi. Quando finiranno non lo sa nessuno.',
    name: 'Settore',
    phase: 'Momento',
    since: 'Da',
    index: 'Andamento del settore, ultimi 10 anni',
    year: 'Ultimo anno',
    companies: 'Aziende',
    /** `{phase}` is in lower case. */
    labelled: 'Settore: {phase}',
    none: 'Questa partita è cominciata prima che i settori avessero i loro cicli.',
    help: 'L’andamento riassume affari e fiducia degli investitori: non è il valore delle aziende. Le aziende piccole crescono molto di più quando il settore va bene e rischiano di più quando va male. Le grandi reggono meglio. Gli investitori cambiano umore in ritardo.',
  },
  rankings: {
    title: 'Classifiche',
    note: 'Le prime 100 posizioni, secondo quello che si sa pubblicamente.',
    kind: 'Classifica da mostrare',
    wealth: 'Ricchezza',
    fame: 'Fama',
    fameTitle: 'Persone più famose',
    fameNote: 'La fama è pubblica e uguale per tutti. A pari stelle, l’ordine non dice chi è più famoso.',
    noPost: 'Nessun incarico',
    /** `{role}` is a post, `{company}` where. */
    postAt: '{role}, {company}',
    myFameRank: 'La tua posizione: {rank}ª su {total}',
    persons: 'Persone più ricche',
    companies: 'Aziende di maggior valore',
    groups: 'Gruppi più grandi',
    kindOfCompany: 'Che cosa mettere in classifica', companyKind: 'Aziende', groupKind: 'Gruppi',
    group: 'Capogruppo', inside: 'Quello che possiede', mine: 'Tuo',
    rank: 'N.',
    person: 'Persona',
    company: 'Azienda',
    netWorth: 'Patrimonio',
    value: 'Valore',
    me: 'Tu',
    myRank: 'La tua posizione: {rank}ª su {total}',
  },
  /** The number by which the same world can be made again. */
  world: {
    number: 'Mondo n. {n}',
    copy: 'Copia',
    copyLabel: 'Copia il numero del mondo',
    copied: 'Copiato',
  },
  career,
  chair,
  profile,
  governance,
  boardPreview,
  person,
  course,
  courseHelp,
  execArea,
  seatKind,
  roleKind,
  stage,
  trend,
  /** What the trend is read from, for whoever asks. */
  trendHelp: {
    accounts: 'Fatturato degli ultimi 12 mesi rispetto ai 12 precedenti, letto nei conti dell’azienda.',
    impression:
      'Fatturato degli ultimi 12 mesi rispetto ai 12 precedenti. Di un’azienda non quotata di cui non sei socio è solo un’impressione da fuori: può essere sbagliata, e si aggiorna all’inizio di ogni trimestre.',
  },
  sector,
  sectorPhase,
  sectorNews,
  motion,
  roundNumber,
  roundInText,
  /** Where the label is missing. */
  someRound: 'un aumento di capitale',
} as const;

/** «a» becomes «ad» before a word that begins with it, as names may: the template, still to be filled in. */
export const withAd = (template: string, words: Record<string, string>): string =>
  template.replace(/(^| )a \{(\w+)\}/g, (whole, before: string, key: string) => (/^a/i.test(words[key] ?? '') ? `${before}ad {${key}}` : whole));

/** Fills in the words in {braces}. */
export function fill(template: string, words: Record<string, string>): string {
  return withElision(withAd(template, words)
    .replace(/\{(\w+)\}/g, (whole, key: string) => words[key] ?? whole));
}

/** Before the eighth and the eleventh of a month the article loses its vowel: «dall’8 gennaio», «l’11 mar». */
const BEFORE_EIGHT: Record<string, string> = { il: 'l’', al: 'all’', dal: 'dall’', del: 'dell’', nel: 'nell’', sul: 'sull’' };
const DAY_OF_MONTH = /(^|[^\p{L}])([dDaAnNsS]?[iIaAeEuU]l) (?=(?:8|11)[ \u00a0](?:gen|feb|mar|apr|mag|giu|lug|ago|set|ott|nov|dic))/gu;
const withElision = (text: string): string => (/[ ](?:8|11)[ \u00a0]/.test(text) ? text.replace(DAY_OF_MONTH, (whole, before: string, article: string) => {
  const other = BEFORE_EIGHT[article.toLowerCase()];
  return other === undefined ? whole : `${before}${article[0] === article[0]!.toLowerCase() ? other : other[0]!.toUpperCase() + other.slice(1)}`;
}) : text);
