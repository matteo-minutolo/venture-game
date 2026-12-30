/** The words of the search for somebody to lead a company, or to join its executives: among whom, whether they would come, what they ask, and what changes the day they come. */
import type { SoughtAmong, SoughtSort } from '../engine/viewTypes';
import type { WhyNot } from '../engine/types';

export const search = {
  open: 'Cerca qualcun altro', openHand: 'Cerca chi la guidi',
  title: { lead: 'Chi vuoi alla guida?', join: 'Chi vuoi assumere per l’area {area}?' },
  /** The window leaves time as it was: it is said there, for what says it elsewhere is under it. */
  time: { still: '{date}, il tempo è fermo', runs: '{date}, il tempo corre' },
  /** The answers are the same all month. */
  lead: 'Per ognuno leggi se verrebbe e che cosa chiede. Le risposte valgono per tutto il mese.',
  close: 'Chiudi la ricerca',
  among: { label: 'Dove cercare', known: 'Persone che conosci', market: 'Tutto il mercato' } satisfies Record<SoughtAmong | 'label', string>,
  name: 'Cerca una persona o un’azienda', sort: 'Ordina per',
  sorts: { ability: 'Quanto è capace', pay: 'Quanto chiede', opinion: 'Quanto ti stima' } satisfies Record<SoughtSort, string>,
  onlyComing: 'Solo chi verrebbe',
  count: { coming: '{n} persone verrebbero', one: 'Una persona verrebbe', all: '{total} persone, {n} verrebbero', allOne: '{total} persone, una verrebbe', allNone: '{total} persone, nessuna verrebbe', single: { yes: 'Una persona, e verrebbe', no: 'Una persona, e non verrebbe' } },
  list: 'Chi hai trovato',
  empty: {
    name: 'Fra {where} non c’è nessuno che si chiami così, o che lavori in un’azienda con questo nome.', nameComing: 'Nessuno con questo nome, o di un’azienda che si chiama così, verrebbe. Togli «Solo chi verrebbe» per leggere perché.',
    known: 'Fra le persone che conosci oggi nessuna verrebbe. Togli «Solo chi verrebbe» per leggere perché, o guarda in tutto il mercato.',
    market: 'Oggi nel mercato nessuno verrebbe. Togli «Solo chi verrebbe» per leggere perché.', nobody: 'Non conosci ancora nessuno a cui chiederlo.',
  },
  where: { known: 'le persone che conosci', market: 'chi è nel mercato' } satisfies Record<SoughtAmong, string>,
  notNow: 'Adesso questo posto non lo puoi dare tu.',
  columns: { person: 'Persona', ability: 'Capacità', opinion: 'Ti stima', asks: 'Chiede', answer: 'Verrebbe?', act: 'Scelta' },
  noPost: 'Senza incarichi', unknown: 'Non vi conoscete', notTold: 'Di una persona vera non lo diciamo',
  part: '{part} dell’azienda', nothing: 'Non chiede niente',
  choose: 'Scegli', chooseName: 'Scegli {name}',

  yes: 'Verrebbe.', leaves: 'Lascerebbe {company}.', leavesSeats: 'Lascerebbe {company} e {n} posti in consiglio.', leavesSeat: 'Lascerebbe {company} e un posto in consiglio.', seats: 'Verrebbe, ma lascerebbe {n} posti in consiglio.', seat: 'Verrebbe, ma lascerebbe un posto in consiglio.',
  /** They work in that very company, in another post. */
  fromHere: 'Verrebbe: lavora già qui, e il suo posto resterebbe vuoto.',
  /** A relative, for whom the post is too high; a child who wished for another life. */
  early: 'È presto per questo posto: imparerebbe in fretta, ma l’azienda ne risentirebbe.', unwanted: 'Avrebbe voluto un’altra vita: accetterebbe, ma se lo ricorderebbe.',
  no: 'Direbbe di no: {why}',
  why: {
    tooOld: 'alla sua età non cerca più un posto.', stillStudies: 'sta ancora studiando.', alreadyThere: 'ha già un incarico in questa azienda.', rival: 'fra voi c’è una rivalità.',
    ownCompany: 'lavora in un’azienda che è sua, e non la lascia.', noTime: 'ha già troppi impegni.', tooGood: 'cerca un’azienda più importante.', betterPlace: 'sta meglio dov’è adesso.',
    feud: 'i {family}, la sua famiglia, sono in lite con la tua.', worksForRival: 'lavora per un’azienda dello stesso settore.', faceElsewhere: 'fa già pubblicità a un’azienda dello stesso settore.', facesEnough: 'fa già pubblicità ad abbastanza aziende.', dislikes: 'non ha una buona opinione di te.', unavailable: 'in questo momento non è disponibile.', wantsPart: 'vuole una parte dell’azienda, e tu non hai abbastanza quote da dare.',
    noDeal: 'ne avete già parlato, e non vi siete accordati. Se ne può riparlare il mese prossimo.',
  } satisfies Record<WhyNot, string>,
  unless: { rare: 'Ma per carattere non vi prendete, e succede di rado.', both: 'Verrebbe se ci fosse amicizia fra voi, o se tu avessi {stars} stelle di fama.', friend: 'Verrebbe se ci fosse amicizia fra voi.', fame: 'Verrebbe se tu avessi {stars} stelle di fama.', together: 'Ci vorrebbero tutte e due le cose: amicizia fra voi, e {stars} stelle di fama per te.', peace: 'Prima dovreste fare pace.', housePeace: 'Prima devono fare pace le vostre famiglie.', none: 'Né l’amicizia né la fama basterebbero, per ora.' },
  /** Said once, over the list, where one of the two would do for somebody on show. Nothing is promised: half of those who insist for five years do not become a friend. */
  how: { friend: 'L’amicizia nasce passando del tempo insieme, con costanza e con poche persone: quando riesce, di solito servono da due a cinque anni.', fame: 'La fama cresce con i risultati delle tue aziende.' },
  /** The way there is on their card. */
  way: 'Come si fa', wayWith: 'Come si fa con {name}',

  // ---- Before it is done
  confirm: { founding: '{name} alla guida?', ceo: '{name} alla guida di {company}?', cLevel: 'Assumi {name}?' },
  text: {
    founding: '{name} guiderà l’azienda dal giorno in cui la fondi.', ceo: '{name} guida {company} da oggi.', cLevel: '{name} comincia oggi in {company}, area {area}.',
    board: 'Proponi {name} per guidare {company}. Decide il consiglio, alla prossima riunione. Se passa, comincia quel giorno. Se intanto cambia idea, l’azienda sceglie qualcun altro.', shareholders: 'Proponi {name} per guidare {company}. Decidono i soci, con un voto. Se passa, comincia quel giorno. Se intanto cambia idea, l’azienda sceglie qualcun altro.',
  },
  /** That day: today, the day the company is founded, or that of the vote. */
  leavesThen: { today: 'Oggi stesso lascia {company}, che cercherà qualcun altro.', founding: 'Quel giorno lascia {company}, che cercherà qualcun altro.', vote: 'Quel giorno lascia {company}, che cercherà qualcun altro.' },
  fromHereThen: 'Lavora già in questa azienda: il suo posto di oggi resta vuoto.',
  seatsThen: 'Non avrà più tempo per {n} posti in consiglio, e li lascia.', seatThen: 'Non avrà più tempo per un posto in consiglio, e lo lascia.',
  pay: 'Compenso al mese', aMonth: '{pay} al mese', paidBy: 'Lo paga l’azienda.',
  asksPart: 'Quote che chiede', left: 'Quote che ti restano', pool: 'Messe da parte per i dirigenti', fromTo: 'da {now} a {after}',
  mine: 'Le tue quote', givesPart: 'Le quote che chiede escono dalle tue.', givesThrough: 'Le quote che chiede escono dalle tue, e da quelle della tua holding.',
  losesHalf: 'Non avrai più della metà delle quote: gli altri soci insieme potranno mettere qualcun altro alla guida.',
  losesHalfWithPool: 'Quando avrai dato via anche le quote messe da parte per i dirigenti, non avrai più della metà: gli altri soci insieme potranno mettere qualcun altro alla guida.',
  startsBoard: 'Non sarai più l’unico socio, e nasce un consiglio: rotta e capitale li decide lui, non più tu da solo.',
  /** Of an executive hired by a small company of the player's; and of the company, when it chooses by itself. */
  wouldAsk: 'Per guidarla, un giorno, chiederebbe una parte delle tue quote.', noneRises: 'Non sceglierà i dirigenti che avevi cercato per nome: per guidarla chiederebbero una parte delle tue quote, e quella la puoi dare solo tu.',
  /** The player leads it today. */
  youLeave: { today: 'Tu lasci la guida oggi.', vote: 'Se passa, tu lasci la guida.' },
  propose: 'Proponi',
  done: { ceo: '{name} guida ora {company}.', cLevel: '{name} lavora ora per l’azienda.', board: 'Hai proposto {name}: il consiglio ne discuterà alla prossima riunione.', shareholders: 'Hai proposto {name}: adesso votano i soci.' },
  refused: {
    termsChanged: 'Nel frattempo ha cambiato quello che chiede. Chiudi, guarda le nuove condizioni nell’elenco e scegli di nuovo.', candidateGone: 'Nel frattempo ha cambiato idea, o ha preso un altro posto: scegli un’altra persona.',
    notAllowed: 'Adesso questo posto non lo puoi dare tu.',
  },

  /** On the desk of who leads the company. */
  hand: { title: 'Chi la guida', lead: 'Oggi la guidi tu. Puoi affidarla a un’altra persona e restarne socio.' },
  /** Beside the month's few, when a company is founded. */
  chosen: 'Hai cercato tu questa persona', changed: '{name} ha cambiato quello che chiede: guarda le nuove condizioni, poi scegli.',
  /** In a vote, what who is to come has asked. */
  motion: { pay: 'Chiede {pay} al mese.', payPart: 'Chiede {pay} al mese e una parte dell’azienda: {part}, dalle quote di chi propone.' },
};
