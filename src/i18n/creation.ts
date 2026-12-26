/** What the player reads while creating their character, in five steps. The words of the traits are in traits.ts. */
import type { CreationProblem, Difficulty } from '../engine/creation';
import type { GeneId } from '../engine/looks';
import type { Ability, FamilyKind, SchoolLevel } from '../engine/types';

const families: Record<FamilyKind, string> = { unknown: 'Sconosciuta', comfortable: 'Benestante', business: 'Imprenditori locali', famous: 'Famosa' };
/** Under a name, where the word alone would seem to be said of the person. */
const ofFamily: Record<FamilyKind, string> = { unknown: 'Famiglia sconosciuta', comfortable: 'Famiglia benestante', business: 'Famiglia di imprenditori', famous: 'Famiglia famosa' };
const aboutFamilies: Record<FamilyKind, { what: string; story: string }> = {
  unknown: {
    what: 'Nessuno vi conosce, e i soldi sono pochi. Tutto quello che avrai sarà merito tuo.',
    story: 'Nasci in una famiglia che nessuno conosce, dove i soldi si contano a fine mese.',
  },
  comfortable: {
    what: 'Una casa con il giardino, qualche risparmio e un paio di amici al posto giusto.',
    story: 'Nasci in una famiglia benestante, che ha messo da parte qualcosa per farti cominciare.',
  },
  business: {
    what: 'In zona l’azienda di famiglia la conoscono tutti. Lì hai imparato un mestiere.',
    story: 'Nasci in una famiglia di imprenditori locali. In azienda impari presto a {trade}.',
  },
  famous: {
    what: 'Il tuo cognome apre le porte. E tutti stanno a guardare che cosa ne farai.',
    story: 'Nasci in una famiglia famosa: tutti conoscono il tuo cognome prima ancora di conoscere te.',
  },
};

/** What is learned in the company of the family: «impari presto a …». */
const trades: Record<Ability, string> = {
  lead: 'comandare', finance: 'far quadrare i conti', operations: 'far funzionare le cose', commercial: 'vendere', product: 'fare le cose per bene',
};

const levels: Record<SchoolLevel, { name: string; what: string }> = {
  basic: { name: 'Scuola dell’obbligo', what: 'Il resto l’hai imparato lavorando.' },
  diploma: { name: 'Diploma', what: 'Le superiori, e poi subito al lavoro.' },
  degree: { name: 'Laurea', what: 'Gli anni dell’università.' },
  top: { name: 'Scuola d’eccellenza', what: 'Una delle migliori al mondo. Si paga cara.' },
};

/** A gene that is a scale: what it is, and what there is at its two ends. */
type Scale = [name: string, least: string, most: string];
const genes: Record<GeneId, Scale> = {
  skin: ['Pelle', 'chiara', 'scura'],
  shape: ['Forma del viso', 'tondo', 'lungo'],
  jaw: ['Mascella', 'fine', 'squadrata'],
  cheekbones: ['Zigomi', 'morbidi', 'alti'],
  eyeSize: ['Grandezza degli occhi', 'piccoli', 'grandi'],
  eyeSlant: ['Taglio degli occhi', 'all’ingiù', 'all’insù'],
  eyeColour: ['Colore degli occhi', 'scuri', 'chiari'],
  brows: ['Sopracciglia', 'sottili', 'folte'],
  noseLength: ['Lunghezza del naso', 'corto', 'lungo'],
  noseWidth: ['Larghezza del naso', 'stretto', 'largo'],
  mouth: ['Labbra', 'sottili', 'piene'],
  hairColour: ['Colore dei capelli', 'neri', 'rossi'],
  hairKind: ['Tipo di capelli', 'lisci', 'ricci'],
  style: ['Taglio', '', ''],
  beard: ['Barba', '', ''],
  greying: ['I capelli bianchi arrivano', 'tardi', 'presto'],
  build: ['Corporatura', 'esile', 'robusta'],
  dress: ['Colori degli abiti', 'sobri', 'vivaci'],
  mood: ['Espressione', 'seria', 'cordiale'],
  gaze: ['Sguardo', 'aperto', 'scaltro'],
};

const colours: Partial<Record<GeneId, readonly string[]>> = {
  skin: ['Chiarissima', 'Molto chiara', 'Chiara', 'Dorata', 'Ambrata', 'Olivastra', 'Bruna', 'Marrone', 'Scura', 'Molto scura'],
  eyeColour: ['Marrone scuro', 'Marrone', 'Castano', 'Nocciola', 'Verde', 'Azzurro', 'Grigio chiaro'],
  hairColour: ['Neri', 'Quasi neri', 'Castano scuro', 'Castani', 'Castano chiaro', 'Biondo scuro', 'Biondi', 'Rossi'],
};

const difficulty: Record<Difficulty, string> = { hard: 'Difficile', normal: 'Normale', easy: 'Facile' };
const aboutDifficulty: Record<Difficulty, string> = {
  hard: 'Parti con poco: ogni errore pesa, e ogni successo sarà tutto tuo.',
  normal: 'Hai qualcosa da cui partire, ma non puoi sbagliare all’infinito.',
  easy: 'Soldi e nome ti danno il tempo di provare, sbagliare e riprovare.',
};

/** Why the game may not begin like that. In braces: an age, studies, money. */
const problems: Record<CreationProblem['why'], string> = {
  name: 'Scrivi un nome e un cognome.',
  sex: 'Scegli il sesso.',
  place: 'Scegli da dove vieni.',
  look: 'Questo volto non si può disegnare: scegline un altro.',
  age: 'L’età va da {least} a {most} anni.',
  tooYoung: '{level}: a {age} anni è presto, serve avere almeno {minAge} anni.',
  cannotPay: '{level}: costa {cost}, più di quello che ha la famiglia ({cash}).',
  trade: 'Scegli il mestiere imparato in famiglia.',
  howManyTraits: 'Scegli da {least} a {most} tratti del carattere.',
  opposites: 'Nessuno può essere insieme {one} e {other}.',
  trait: 'Uno dei tratti scelti non si può avere all’inizio.',
};

export const creation = {
  title: 'Crea il tuo personaggio',
  loading: 'Preparo i volti…',
  steps: {
    label: 'I cinque passi',
    of: 'Passo {n} di 5: {step}',
    names: ['Chi sei', 'Famiglia', 'Studi', 'Carattere', 'Riepilogo'],
    titles: ['Chi sei?', 'Da che famiglia vieni?', 'Che cosa hai studiato?', 'Che carattere hai?', 'Ecco chi sei'],
    leads: [
      'Prendi una partenza pronta, o costruisci tutto a mano. Puoi cambiare idea in ogni momento.',
      'La famiglia decide con quanti soldi cominci, quanto sei già famoso e chi conosci.',
      'Gli studi contano su quello che sai fare il primo giorno, e su fin dove potrai arrivare.',
      'Scegli da due a quattro tratti. Ognuno ha un vantaggio e un prezzo.',
      'Se ti ci riconosci, il mondo ti aspetta.',
    ],
    next: ['Avanti: la famiglia', 'Avanti: gli studi', 'Avanti: il carattere', 'Avanti: il riepilogo'],
    back: 'Indietro',
    now: 'Inizia subito',
    begin: 'Inizia la partita',
    undo: 'Annulla',
    undoHelp: 'Torna a com’era prima dell’ultima scelta',
  },
  ready: {
    label: 'Hai fretta? Parti così',
    help: 'Cambiano famiglia, studi e carattere. Nome e volto restano i tuoi.',
  },
  who: {
    randomName: 'Un altro nome',
    years: '{n} anni',
    place: 'Da dove vieni',
  },
  face: {
    title: 'Il tuo volto',
    others: 'Altri volti',
    before: 'Volti di prima',
    proposal: 'Volto {n}',
    parts: 'Che cosa vuoi cambiare',
    groups: { shape: 'Viso', eyes: 'Occhi', nose: 'Naso e bocca', hair: 'Capelli', cut: 'Taglio', beard: 'Barba', manner: 'Aria' },
    cut: 'Taglio {n}',
    fewCuts: 'A questa età, con questi capelli, i tagli possibili sono pochi.',
    beard: 'Barba {n}',
    genes,
    colours,
    ofScale: '{n} su {total}, da {least} a {most}',
  },
  family: {
    label: 'La tua famiglia',
    about: aboutFamilies,
    cash: 'Soldi',
    fame: 'Fama',
    contacts: 'Conoscenze',
    contactsNone: 'nessuna',
    contactsSome: '{n} persone',
    salary: 'Stipendio',
    trades,
    trade: 'Il mestiere imparato in famiglia',
    tradeHelp: 'Ti rende un po’ più forte in una capacità.',
  },
  school: {
    level: 'Fino a dove hai studiato',
    levels,
    studies: '{level}, {field}',
    free: 'gratis',
    cost: 'costa {cost}',
    from: 'da {n} anni',
    field: 'La tua materia',
    fieldBasic: 'Che cosa ti riesce meglio',
    leads: 'Dove ti porta',
    /** What each subject prepares for. */
    prepares: {
      lead: 'Chi è forte in Guida può diventare amministratore delegato, o guidare un’azienda sua: più è bravo, più l’azienda cresce.',
      finance: 'Chi è forte in Finanza può seguire la finanza di un’azienda: tiene bassi i costi fissi e ottiene un prezzo migliore quando si raccolgono soldi.',
      operations: 'Chi è forte in Operazioni può seguire le operazioni di un’azienda: tiene bassi i costi.',
      commercial: 'Chi è forte in Commerciale può seguire le vendite di un’azienda: le fa crescere.',
      product: 'Chi è forte in Prodotto può seguire il prodotto di un’azienda: ne migliora la qualità, mese dopo mese.',
    },
    later: 'Non è una scelta per sempre: anche da adulto puoi seguire dei corsi, e lavorando si impara.',
  },
  traits: {
    label: 'I tratti',
    chosen: 'I tuoi tratti',
    slot: 'libero',
    count: '{n} scelti, al massimo {most}',
    remove: 'Togli {name}',
    or: 'oppure',
    full: 'Ne hai già {most}: per sceglierne un altro, togline uno.',
    more: 'Più forte in {ability}',
    less: 'Più debole in {ability}',
  },
  summary: {
    age: 'Oggi hai {n} anni e {cash} per cominciare.',
    friends: 'Conosci già {n} persone nelle aziende.',
    noFriends: 'Nel mondo delle aziende non conosci ancora nessuno.',
    people: 'Chi conosci già',
    parents: 'I tuoi genitori',
    parentsHelp: 'Hanno qualcosa del tuo volto: li trovi nella tua scheda.',
    /** Of who is old enough: at an age where they are gone for sure, or may be. */
    parentsGone: 'Non ci sono più. Hanno qualcosa del tuo volto: li trovi nella tua scheda.',
    parentsMaybe: 'Alla tua età potrebbero non esserci più. Hanno qualcosa del tuo volto: li trovi nella tua scheda.',
    contacts: '{n} conoscenti di famiglia',
    contactsHelp: 'Lavorano ai vertici di qualche azienda. Di ognuno conosci già un tratto del carattere.',
    noContacts: 'Nessun altro, per ora: le persone le incontrerai strada facendo.',
    abilities: 'In che cosa riesci',
    best: 'Il tuo punto forte',
    worst: 'Il tuo punto debole',
    even: 'Te la cavi allo stesso modo in tutto.',
    change: 'Cambia',
    changeOf: 'Cambia: {step}',
    difficulty: 'Partenza: {word}',
  },
  card: {
    label: 'Il tuo personaggio',
    noName: 'Senza nome',
    fame: 'Fama',
    cash: 'Soldi',
    salary: 'Stipendio',
    living: 'Spese',
    contacts: 'Conoscenze',
    difficulty: 'Partenza',
    /** What has changed since the step was opened: what they can do; how far they may go; and less than half a star, which no star shows. */
    more: '{n} stelle in più di quando hai aperto questo passo',
    less: '{n} stelle in meno di quando hai aperto questo passo',
    farther: 'Puoi arrivare più in alto di quando hai aperto questo passo: {n} stelle in più',
    nearer: 'Puoi arrivare meno in alto di quando hai aperto questo passo: {n} stelle in meno',
    upTo: 'potrai arrivare',
    little: 'poco',
    littleHelp: 'Cambia di meno di mezza stella: conta, ma le stelle non lo mostrano',
    starsHelp: 'Le stelle piene dicono che cosa sai fare il primo giorno, quelle trasparenti fin dove puoi arrivare.',
  },
  families,
  ofFamily,
  difficulty,
  aboutDifficulty,
  problems,
  fixes: {
    age: 'Porta l’età a {n}',
    school: 'Passa a: {level}',
    go: 'Vai a: {step}',
  },
};
