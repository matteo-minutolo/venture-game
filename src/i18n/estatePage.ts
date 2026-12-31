/**
 * The words of the pages of what one leaves: the will, gifts, pacts, retiring; the day somebody who is played dies; the story of the family. For who is not a notary: what happens, in short sentences.
 * Sober about a death: said once, plainly, with no hurry and nothing of a game that is over. `{him|her}` goes by the sex of whom it is about.
 */
import type { ErrorCode } from '../engine/types';

export const estatePage = {
  tabs: { label: 'Che cosa vuoi decidere', will: 'Testamento', gifts: 'Donazioni', pacts: 'Patti', retire: 'Ritirarsi' },
  failed: 'Non riesco a fare i conti. Riprova tra poco.',

  nobody: 'Non c’è nessun parente a cui lasciare qualcosa.',
  tooYoung: 'Prima dei 18 anni non si può fondare niente. Fino ad allora possiedi, vendi e voti: per fondare un’azienda o una holding aspetta di essere maggiorenne.',
  tooYoungToWork: 'Prima dei 18 anni nessuno può darti un incarico, e non puoi candidarti né seguire corsi. Dei tuoi studi si decide in Famiglia.',
  /** With nobody to go on as, in any game. */
  last: { title: 'La storia finirebbe con te', text: 'Se succedesse oggi, dopo di te non continuerebbe nessuno: la partita finirebbe. Puoi sposarti, o avere o adottare un figlio.', textMinor: 'Se succedesse oggi, dopo di te non continuerebbe nessuno: la partita finirebbe. Dai 18 anni potrai sposarti, e avere o adottare un figlio.', go: 'Vai a Casa' },

  /** What is still due of the tax on what others have left. */
  due: {
    label: 'Tassa di successione da pagare', help: 'Per {names}. Si paga in parti uguali, una volta l’anno. La prossima rata è il {date}. Puoi pagarla tutta in Famiglia, alla voce Eredità.',
    /** Beside the wealth, wherever it stands: that figure has not been made smaller by it. */
    owed: 'Da pagare', owedHelp: 'Tassa di successione per {names}: non è tolta dal patrimonio. La prossima rata è il {date}.', owedLine: 'per {names}, prossima rata il {date}',
    /** For how long the cash lasts. */
    lasts: 'La cassa basta per circa {n} mesi di spese, rate della tassa comprese.', lastsOne: 'La cassa basta per circa un mese di spese, rate della tassa comprese.',
    lastsTo: 'La cassa basta fino al {date}: quel giorno la rata della tassa è di {part}, e non ci sono abbastanza soldi.', lastsMinor: 'Prima si venderebbero quote; quello che ancora manca aspetta i tuoi 18 anni.',
    one: 'Tassa di successione per {name}: resta l’ultima rata, {left}, il {date}.', many: 'Tassa di successione per {name}: restano {left}, in {n} rate. La prossima è il {date}.', somebody: 'un parente', pay: 'Paga tutto adesso',
    title: 'Vuoi pagare tutto adesso?', text: 'Paghi {left} e non ci pensi più. Non ci sono interessi: puoi anche aspettare.', done: 'La tassa di successione è pagata tutta.',
  },

  /** A tax to pay, against what there is to pay it with: for who leaves shares and little cash, and for who has had them. */
  need: {
    title: 'Da pagare',
    /** One line for each tax: alone, by whose; of two, that of this day and that of before. */
    of: 'Tassa per {name}', now: 'Tassa per {name}, di oggi', before: 'Resta per {name}, da prima',
    yearly: 'La prossima rata, {date}', earned: 'Resa delle quote, ultimo anno',
    will: 'Se succedesse oggi, per la tassa a {name} servirebbero circa {left}: in cassa ne avrebbe {cash}. Dal {year} dovrebbe vendere quote{lose}.', willBefore: 'Sono {now} per questa e {old} che restano per {from}.', willLose: ', e potrebbe perdere il comando',
    willMore: 'Anche a {names} mancherebbero i soldi per la tassa.',
    short: 'Se non fai niente, dal {year} i soldi non bastano: dovresti vendere quote in fretta{lose}.', lose: ', e potresti perdere il comando', shortNow: 'Se non fai niente, già la prima rata non si paga: dovresti vendere quote in fretta{lose}.',
    /** Of somebody who is not reading, before it is theirs. */
    shortOf: 'Se non fa niente, dal {year} i soldi non bastano: dovrebbe vendere quote in fretta{lose}.', shortNowOf: 'Se non fa niente, già la prima rata non si paga: dovrebbe vendere quote in fretta{lose}.', earnsOf: 'La cassa da sola non basta, ma se le quote rendono come nell’ultimo anno ce la fa.',
    earns: 'La cassa da sola non basta, ma se le quote rendono come nell’ultimo anno ce la fai.', enough: 'In cassa c’è quello che serve.',
    whatNow: 'Che cosa si può fare', hide: 'Nascondi',
    /** One line for each road; `{years}`: how long there is. */
    dividend: 'Farsi pagare un dividendo: {ways}.', way: 'da {company} circa {most}', sell: 'Vendere una parte delle quote con calma: per comandare basta tenerne più di metà.', sellFew: 'Vendere una parte delle quote con calma, prima che manchino i soldi.',
    pact: 'Fare un patto: con {people} avresti più di metà di {company}.', pactOf: 'Fare un patto: {heir} con {people} avrebbe più di metà di {company}.',
    time: 'Usare il tempo: si paga in {years} anni, senza interessi.', timeOne: 'È l’ultima rata, senza interessi.', leaveCash: 'Nel testamento, lasciare più soldi a {name} e meno agli altri.', holding: 'Mettere le aziende in una holding: raccoglie i loro dividendi, e può passarli ai soci.',
    minor: 'Prima si vendono quote. Quello che ancora manca aspetta i tuoi 18 anni.',
  },

  will: {
    /** What would happen today: with what is written, or while it is being written. */
    today: 'Se succedesse oggi', sum: 'lasci {total}{debt}. La tassa è di {tax}{years}.', years: ', in {n} anni', noTax: 'lasci {total}{debt}, senza tasse.', debt: ', con {debt} ancora da pagare', sumHelp: 'Le aziende contano per quanto valgono agli occhi di tutti: è così che le guarda la tassa.',
    taxRule: 'Ogni erede non paga niente fino a {exempt}. Su quello che riceve in più paga {rate}.',
    none: 'Non hai ancora scritto un testamento.',
    written: 'Il tuo testamento è del {date}.', changed: 'Hai cambiato qualcosa: vale solo quando lo firmi.',
    rule: 'Senza testamento chi hai sposato e i figli hanno parti uguali. Se non ci sono, tocca ai parenti più vicini.',
    help: 'Premi una casella per dare o togliere: chi è scelto riceve parti uguali. Scrivi un numero per una parte precisa.',
    all: 'Tutto a…', equal: 'Parti uguali', law: 'Come senza testamento',
    /** Where nobody has it by the rule: whom it wants to go on, or who is left most. */
    omittedHeir: 'Quello che non hai deciso va a {name}, che continua dopo di te.', omittedMost: 'Quello che non hai deciso va a {name}: è a chi lasci di più.',
    table: 'Chi riceve che cosa', what: 'Che cosa', cash: 'Soldi', rest: 'Tutto il resto', restHelp: 'Anche quello che comprerai dopo aver firmato.',
    holding: 'Holding', inside: '{n} aziende dentro', insideOne: 'Un’azienda dentro', partOf: 'il {part}',
    byRuleHelp: 'Di questo non hai deciso: segue «Tutto il resto», o la regola.', undo: 'Lascia decidere alla regola: {name}',
    cell: '{person}, {what}: {part}', cellNone: '{person}, {what}: niente', edit: 'Parte di {person}, in percentuale',
    ruler: 'Chi comanda dopo', rulerNow: 'oggi {name}', you: 'tu', nobody: 'Nessuno', nobodyHolding: 'Nessuno: si blocca',
    /** What each comes to. */
    foot: 'Riceve', footTax: 'di cui tassa', footDebt: 'di cui debiti', taxOf: 'tassa {tax}', debtOf: 'debiti {debt}', nothing: 'niente',
    goesOn: 'Con chi continui la partita', pick: 'scegli', heir: 'Continui con', heirHelp: 'Quando non ci sarai più, il gioco continua con questa persona. Riceve anche quello che non si può dividere in parti intere.',
    heirSet: 'Scegli {name} per continuare', minor: 'Ha {age} anni', add: 'Aggiungi un parente',
    takes: { well: '{Contento|Contenta}', less: 'Meno degli altri', badly: 'La prenderebbe molto male' },
    takesHelp: {
      well: 'Per quello che sai di questa persona, sarebbe d’accordo.', less: 'Riceve meno degli altri, ma non te ne vorrebbe.',
      badly: 'Riceve molto meno degli altri: se la prenderebbe con chi ha avuto di più, e per anni.',
    },
    alerts: {
      more: 'Altri {n} avvisi', fewer: 'Mostra solo i primi',
      blocked: '{company} resterebbe divisa, e nessuno deciderebbe: si blocca, con le {n} aziende che ha dentro.', divided: '{company} resterebbe divisa: comanderebbe {name}, ma nessuno avrebbe più di metà. Se gli eredi litigano si blocca.',
      nobody: 'In {companies} nessuno avrebbe più di metà dei voti.',
      holding: 'Quello che c’è dentro {company} non si divide: chi ne ha più di metà decide per tutto.',
      fix: 'Lascia più di metà a {name}',
      empty: 'A {name} non lasci niente: così non potresti continuare con {lui|lei}.',
      minor: '{name} non ha 18 anni: fino ad allora possiede, ma in consiglio siede qualcun altro.',
      slighted: 'Così {names} se la prenderebbe molto male.', slightedMany: 'Così {names} se la prenderebbero molto male.',
    },
    sign: 'Firma il testamento', signed: 'Il testamento è firmato. Puoi cambiarlo quando vuoi.', undoAll: 'Annulla le modifiche',
    tear: 'Strappa il testamento', tearTitle: 'Vuoi strappare il testamento?', tearText: 'Tutto si dividerebbe come se non lo avessi mai scritto.', torn: 'Non c’è più un testamento.',
  },

  gifts: {
    give: 'Dona a un parente', changed: 'Nel frattempo la tassa è cambiata: guarda quanto è adesso, poi scegli.',
    lead: 'Quello che doni passa subito di mano. È per sempre: non lo puoi più riprendere.',
    whom: 'A chi', what: 'Che cosa', cash: 'Soldi', howMuch: 'Quanto', howMany: 'Quante azioni', all: 'Tutte',
    value: 'Vale', tax: 'Tassa, la paghi tu', noTax: 'Niente', youKeep: 'Te ne resta', leaves: 'Ti restano in cassa',
    loses: 'Con questa donazione non avrai più la maggioranza di {company}.',
    taxRule: 'Fino a {exempt} a testa non paghi tasse. Su quello che doni in più paghi {rate}, e anche la tassa conta come donata.',
    counts: 'Per {years} anni quello che doni a una persona si somma a quello che le lascerai: donare in fretta non fa risparmiare.',
    answers: 'Se nei prossimi {years} anni finisci in rosso, chi ha ricevuto risponde dei tuoi debiti.',
    go: 'Dona', title: 'Vuoi fare questa donazione?', text: 'Dai a {name} {what}.', back: 'Non si torna indietro.', done: 'Hai donato a {name} {what}.',
    left: 'Quest’anno puoi farne ancora {n}.', leftOne: 'Quest’anno puoi farne ancora una.', leftNone: 'Quest’anno hai già fatto tutte le donazioni possibili.',
    made: 'Quelle che hai già fatto', none: 'Non hai ancora donato niente.', gone: 'Una persona che non c’è più', shares: 'Quote di {company}', taxPaid: 'tassa {tax}',
  },

  pacts: {
    propose: 'Proponi un patto',
    /** Of one person, beside their face. */
    whyNot: { wontAgree: 'Non vuole votare come dici tu.', hasPact: 'È già in un altro patto.', pactLately: 'Un vostro patto è finito da poco: potete farne un altro dal {date}.', notMet: 'Non ti conosce ancora, e non si fida. Dalla sua pagina puoi chiedere a qualcuno di presentarvi.' } as Partial<Record<ErrorCode, string>>,
    lead: 'Con un patto i parenti votano tutti insieme, come decide chi lo guida. Così le quote sparse contano come se fossero di una persona sola.',
    where: 'In quale azienda', choose: 'Scegli…', with: 'Con chi', own: 'Tu hai {part}', together: 'Insieme avreste {part}', majority: 'più di metà: decidete voi.', short: 'non basta per decidere.',
    go: 'Proponi il patto', title: 'Vuoi proporre questo patto?', text: 'Su {company} tu e {names} votate insieme, e decidi tu.', note: 'Dura {years} anni e poi continua da solo. Chi non si fida più di te può uscirne.', done: 'Il patto su {company} è fatto.',
    /** On the page of a company. */
    led: 'Per il patto tu e {names} votate insieme: {part} dei voti. Decidi tu.', bound: 'Per il patto tu e {names} votate insieme: {part} dei voti. Decide {lead}.',
    now: 'I patti di oggi', none: 'Non hai nessun patto.', since: 'dal {date}', leads: 'guida {name}', leadsYou: 'guidi tu', leave: 'Esci', end: 'Sciogli',
    leaveTitle: 'Vuoi uscire dal patto?', leaveText: 'Su {company} ognuno vota per sé.', left: 'Il patto su {company} non ti lega più.', nobody: 'Nessun parente ha quote di questa azienda.', noCompany: 'Non hai aziende su cui fare un patto.',
  },

  retire: {
    title: 'Lasciare il posto', lead: 'Ti ritiri, e il gioco continua con chi scegli. Il tuo personaggio di oggi non muore: resta in famiglia, fra i parenti.',
    /** Before it is done: what the other would find, and the cure. */
    finds: 'Che cosa trova {name}', cure: 'Con un testamento puoi decidere chi comanda dopo di te.', toWill: 'Vai al testamento',
    leftOut: 'A {name} non arriva niente di tuo: per legge non è fra i tuoi eredi. Continuerebbe solo con quello che ha già. Con un testamento puoi lasciar{gli|le} tutto, o una parte.',
    whom: 'Chi continua', divides: 'Tutto si divide come nel tuo testamento, e si paga la stessa tassa: {tax}.', dividesLaw: 'Non hai un testamento: tutto si divide in parti uguali, e si paga la stessa tassa: {tax}.',
    keeps: 'Ti restano {sum} per vivere.', answers: 'Se muori con dei debiti nei prossimi {years} anni, ne risponde chi ha ricevuto da te, ognuno per la sua parte.', keepsAll: 'Nessuno è tuo erede, né per legge né per testamento: quello che hai resta a te.', loses: 'I tuoi incarichi finiscono, e le tue capacità restano a te: chi continua ha le sue.', back: 'Non si torna indietro.',
    go: 'Ritirati, e continua come {name}', ask: 'Vuoi ritirarti?', askText: 'Da oggi giochi come {name}.', done: 'Continui come {name}.', minors: 'Chi continua deve avere almeno 18 anni.',
  },

  arrivals: {
    title: 'La tua famiglia è più grande', lead: 'Da te discendono persone che non hai mai conosciuto. Puoi ritrovarne fino a {n}, fra i {from} e i {to} anni.', go: 'Cerca chi discende da te', end: 'Oggi, dopo di te, non continuerebbe nessuno: la partita finirebbe.', name: 'Nome', sex: { m: 'Uomo', f: 'Donna' }, add: 'Un’altra persona', remove: 'Togli',
    note: 'Si fa una volta sola. Non hanno né soldi né incarichi: sono la tua famiglia.', act: 'Ritrovali', done: 'La famiglia si è allargata.',
  },

  /** The day somebody who is played dies: first who has gone, then who goes on. */
  passage: {
    label: 'Il passaggio',
    lived: '{born} – {died}', aged: '{n} anni', withYou: '{L’hai accompagnato|L’hai accompagnata} per {n} anni.', withYouOne: '{L’hai accompagnato|L’hai accompagnata} per un anno.', withYouLess: '{L’hai accompagnato|L’hai accompagnata} per meno di un anno.',
    died: 'È {morto|morta} il {date}.', remembered: 'Quello che resta della sua vita', wholeLife: 'Tutta la sua vita', wholeSoFar: 'Tutti i giorni fin qui', lessLife: 'I giorni più importanti', quiet: 'Una vita tranquilla, senza giorni da segnare.',
    retired: '{Si è ritirato|Si è ritirata} il {date}.', born: 'dal {born}', soFar: 'La sua vita fin qui', stays: 'Resta in famiglia, fra i parenti.', last: 'Con {lui|lei} finisce la famiglia {family}.', readBook: 'Apri il loro libro',
    leaves: 'Lascia {names}.', childBorn: 'Nasce {name}', next: 'Continua', back: 'Torna a {name}',
    youGoOn: 'Continui tu', choose: 'Con chi continui', who: '{relation} di {name}, {age}', chosen: 'Adesso continui con {name}',
    leftOut: 'Quello che aveva {name} non viene a te: non eri tra i suoi eredi.', yours: 'È tuo da oggi', cash: 'In cassa', worth: 'di patrimonio', worthOwed: 'e {left} da pagare', rules: 'comandi tu', rulesOther: 'comanda {name}', rulesNobody: 'nessuno ha la maggioranza', ledBy: 'la guida {name}', ledByYou: 'la guidi tu', noMost: 'Nessuno ha più di metà dei voti', restShares: 'e altre {n} aziende',
    houseTies: { alliance: 'La tua famiglia resta alleata con {names}.', feud: 'La tua famiglia resta in lite con {names}.' }, waits: 'Ti aspetta', noTax: 'Non c’è nessuna tassa di successione da pagare.', taxPaid: 'La tassa di successione è già pagata.',
    minor: 'Hai {age} anni. Fino ai 18 possiedi e voti, ma non puoi avere incarichi né fondare aziende.', seatMinor: 'In consiglio, al posto tuo, siede qualcun altro fino ai tuoi 18 anni: {companies}.', house: 'La casa di famiglia costa circa {sum} al mese, oltre a quello che spendi per vivere.', seat: 'Il suo posto in consiglio passa a te: {companies}.', seats: 'I suoi posti in consiglio passano a te: {companies}.', /** Of who was known by everybody: how many go on, and with whom they were in the advertising. */
    known: 'Ti segue circa un terzo di chi seguiva {lui|lei}: {n} persone. Calano piano: se vuoi tenerle, scegli una presenza in «Vita pubblica».', knownMinor: 'Chi seguiva {lui|lei} per ora non segue te: hai meno di 18 anni.',
    faceOver: 'Il contratto di pubblicità con {companies} finisce.', facesOver: 'I contratti di pubblicità con {companies} finiscono.', faceStays: 'Il contratto di pubblicità con {companies} resta suo.', facesStay: 'I contratti di pubblicità con {companies} restano suoi.', yoursToDo: 'Chi sei e che cosa sai fare lo decide la tua vita, non la sua.', friends: 'Una parte di chi {gli|le} voleva bene ti darà fiducia.',
    ended: 'È finito con {lui|lei}', posts: 'I suoi incarichi: {posts}.', noPosts: 'Non guidava nessuna azienda.', skills: 'Le sue capacità e i suoi amori: erano una cosa sua.', endedRetired: 'Ha lasciato', skillsRetired: 'Le sue capacità e i suoi amori restano una cosa sua.', offers: 'Offerte e richieste rimaste in sospeso: i soldi messi da parte sono tornati nell’eredità.',
    /** Where the cash does not cover the first month: said of whoever it is. */
    firstMonth: 'Il primo mese entrano {comesIn} ed escono {goesOut}: servono subito altri soldi.',
    byTax: 'Per la tassa la tua parte conta {value}: la stima in alto dice quanto vale per te.', byTaxOf: 'Per la tassa la parte di {name} conta {value}: la stima in alto dice quanto vale per chi la riceve.',
    others: 'Agli altri', othersGet: '{name} riceve {value}', othersOwe: '{name} riceve {value}, con {tax} di tassa', finding: 'Faccio i conti…', go: 'Continua come {name}', going: 'Un momento…', note: 'Il tempo resta fermo finché vuoi.',
  },

  story: {
    title: 'La storia dei {family}', cover: 'La storia della famiglia', family: '{family}', from: 'dal {year}', fromTo: '{from} – {to}', read: 'Leggila dall’inizio',
    chapter: 'Capitolo {n}', ordinals: ['primo', 'secondo', 'terzo', 'quarto', 'quinto', 'sesto', 'settimo', 'ottavo', 'nono', 'decimo'], index: 'I capitoli', prev: 'Pagina precedente', next: 'Pagina successiva', page: '{n} di {of}',
    keep: 'Conserva il libro', keepHelp: 'Scarica la storia in un file che si apre con qualunque browser, anche senza il gioco.', kept: 'Il libro è fra i tuoi file scaricati.',
    founded: 'Fondate', led: 'Guidate', lost: 'Perse', days: 'I giorni', lived: 'Momenti insieme', children: 'I figli',
    end: 'Qui finisce la storia dei {family}.', endText: 'Dopo {name} non c’è più nessuno della famiglia. Il mondo va avanti, e quello che avete fatto resta.', sumOne: 'Una generazione, {years} anni.', sum: '{n} generazioni, {years} anni.', sumCompanies: '{n} aziende fondate.', sumCompaniesOne: 'Un’azienda fondata.',
    games: 'Le tue partite', other: 'Comincia un’altra storia',
    /** The text of a chapter, a sentence for each thing that is known. */
    says: {
      first: '{name} comincia nel {year}, a {age}, con {worth}.', firstPlain: '{name} comincia nel {year}, a {age}.',
      inherited: '{name}, {relation} di {before}, continua nel {year}, a {age}. Riceve {worth}.', inheritedPlain: '{name}, {relation} di {before}, continua nel {year}, a {age}.',
      retired: '{before} si ritira nel {year} e lascia il posto a {name}, {relation}, che ha {age}.', chosen: 'Senza eredi vicini, nel {year} continua {name}, che ha {age}.',
      character: 'Chi {lo|la} conosceva {lo|la} ricorda {traits}.', characterNow: 'Chi {lo|la} conosce dice che è {traits}.', founded: 'Fonda {companies}.', led: 'Guida {companies}.', ledToo: 'Guida anche {companies}.', lost: 'Perde {companies}.',
      children: 'Ha {n} figli: {names}.', numbers: ['due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove', 'dieci'], childM: 'Ha un figlio: {names}.', childF: 'Ha una figlia: {names}.', noChildren: 'Non ha figli.',
      died: 'Muore nel {year}, a {age}, e lascia {worth}.', diedPlain: 'Muore nel {year}, a {age}.', stepped: 'Si ritira nel {year}, a {age}, e lascia {worth}.', steppedPlain: 'Si ritira nel {year}, a {age}.', now: 'Oggi ha {age}, e la storia continua.',
    },
  },
} as const;
