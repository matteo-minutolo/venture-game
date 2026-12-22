/**
 * Every string the player sees, in Italian. Components hold no literals.
 * Words in {braces} are filled in by the interface, some of them with links.
 */
import type { CompanySort } from '../engine/viewTypes';
import type { MotionKind, NewsKind, Round, Stage, Tombstone } from '../engine/types';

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
};

const motion: Record<MotionKind, string> = {
  acquisition: 'vendita dell’azienda',
  capitalIncrease: 'aumento di capitale',
  ipo: 'quotazione in borsa',
  liquidation: 'liquidazione',
  seekSale: 'ricerca di un compratore',
  dividend: 'dividendo',
  replaceCeo: 'nuovo amministratore delegato',
};

const round: Record<Round['label'], string> = {
  'pre-seed': 'pre-seed',
  seed: 'seed',
  A: 'serie A',
  B: 'serie B',
  C: 'serie C',
  'D+': 'serie D o successiva',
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
};

/** `withAmount` is used only when the amount is known. */
const newsText: Record<NewsKind, { plain: string; withAmount?: string }> = {
  founded: { plain: 'Nasce {company}.' },
  roundOpened: {
    plain: '{company} apre un aumento di capitale ({round}).',
    withAmount: '{company} apre un aumento di capitale ({round}) da {amount}.',
  },
  roundClosed: {
    plain: '{company} completa un aumento di capitale ({round}).',
    withAmount: '{company} raccoglie {amount} con un aumento di capitale ({round}).',
  },
  roundFailed: {
    plain: '{company} non trova abbastanza investitori per il suo aumento di capitale ({round}).',
    withAmount: '{company} cercava {amount} ({round}) ma non trova abbastanza investitori.',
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
};

const column: Record<Exclude<CompanySort['by'], 'myStake'>, string> = {
  name: 'Azienda',
  sector: 'Settore',
  stage: 'Fase',
  founded: 'Fondata',
  revenueY: 'Fatturato annuo',
  valuation: 'Valutazione',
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

export const it = {
  app: {
    title: 'Venture',
    crashed:
      'Il gioco si è fermato per un errore interno e questa partita non può andare avanti. Puoi ancora guardarti intorno.',
    crashDetail: 'Errore: {error}',
  },
  format: {
    currency: '€',
    about: '~',
    units: { thousand: 'mila', million: 'mln', billion: 'mld' },
    months: ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'],
  },
  title: {
    lead: 'Duemila aziende italiane nascono, raccolgono capitali, si comprano e falliscono. Anche senza di te.',
    newGame: 'Nuova partita',
  },
  newGame: {
    title: 'Nuova partita',
    name: 'Nome della partita',
    defaultName: 'La mia partita',
    seed: 'Numero del mondo',
    seedHelp: 'Lo stesso numero crea sempre lo stesso mondo.',
    seedError: 'Scrivi un numero intero, al massimo di 9 cifre.',
    reroll: 'Cambia numero',
    start: 'Inizia',
    creating: 'Creo il mondo…',
    failed: 'Non è stato possibile creare il mondo. Riprova, oppure ricarica la pagina.',
    noSaves:
      'In questa versione si osserva soltanto, e non si può ancora salvare: se ricarichi la pagina si ricomincia da capo.',
  },
  topBar: {
    speed: 'Velocità del tempo',
    pause: 'Pausa',
    speeds: { 1: '1 giorno/s', 7: '1 settimana/s', 30: '1 mese/s', max: 'Massima' },
    shortcut: 'Tasto {key}',
    space: 'Spazio',
    paused: 'In pausa',
    hint: 'Il tempo è fermo. Scegli una velocità o premi Spazio.',
    observer: 'Osservatore',
    observerHelp: 'Guardi il mondo senza farne parte: in questa versione non puoi ancora investire.',
  },
  nav: {
    label: 'Sezioni',
    market: 'Mercato',
    news: 'Notizie',
    rankings: 'Classifiche',
    keys: 'Tastiera',
    keySpace: 'pausa',
    keySpeed: 'velocità',
  },
  common: {
    estimate: 'stima',
    estimateHelp: 'Non sei socio: vedi un intervallo che contiene il valore vero, non la cifra esatta.',
    none: '—',
    starsRange: '{low}–{high} su 5',
    failed: 'Dati non disponibili.',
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
    search: 'Cerca un’azienda',
    sectors: 'Settori',
    stages: 'Fasi',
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
    employees: '{n} dipendenti',
    employeesOne: '1 dipendente',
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
    emptyHistory: 'Non ci sono ancora abbastanza mesi da mostrare.',
    judgement: 'Giudizio',
    quality: 'Qualità',
    ceo: 'Amministratore',
    ceoSkill: 'Sue capacità',
    age: '{n} anni',
    noCeo: 'Nessuno in carica',
    holders: 'Soci',
    publicHolder: 'Mercato (flottante)',
    round: 'Aumento di capitale aperto',
    roundLabel: 'Tipo',
    target: 'Obiettivo',
    minTicket: 'Ingresso minimo',
    closes: 'Chiude il',
    daysLeft: 'fra {n} giorni',
    daysLeftOne: 'fra 1 giorno',
    daysLeftNone: 'oggi',
    motions: 'Votazioni aperte',
    yes: 'Sì',
    no: 'No',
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
      ends: 'Fallimenti e chiusure',
    },
    empty: 'Nessuna notizia, per ora. Fai scorrere il tempo.',
    tag: newsTag,
    text: newsText,
    acquiredByUnknown: '{company} viene acquisita.',
    motionPassed: 'I soci di {company} hanno votato sì: {motion}.',
    motionRejected: 'I soci di {company} hanno votato no: {motion}.',
    motionVoid: 'Decade il voto dei soci di {company}: {motion}.',
  },
  rankings: {
    title: 'Classifiche',
    note: 'Le prime 100 posizioni, secondo quello che si sa pubblicamente.',
    persons: 'Persone più ricche',
    companies: 'Aziende di maggior valore',
    rank: 'N.',
    person: 'Persona',
    company: 'Azienda',
    netWorth: 'Patrimonio',
    value: 'Valore',
  },
  stage,
  sector,
  motion,
  round,
} as const;

/** Fills in the words in {braces}. */
export function fill(template: string, words: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => words[key] ?? whole);
}
