/** What the player reads when they found a company, and of one they have founded. */
export const founding = {
  born: 'Un’idea nasce tutta tua. Quanto è buona lo capirai lavorandoci.',
  /** Only where `lockMonths` is not 0. */
  noSelling: 'Chi fonda non vende le sue quote finché l’azienda è un’idea o muove i primi passi, al massimo per {time}.',
  /** In its place where `lockMonths` is 0. */
  selling: 'Puoi vendere le tue quote quando vuoi, ma all’inizio chi compra guarda soprattutto all’idea: se non convince, può non farsi avanti nessuno.',
  worth: 'All’inizio l’azienda vale i soldi che ha in cassa e quello che gli altri pensano dell’idea.',
  /** What investors make of a young company of the player's, how many are likely to ask for its shares, and why nobody does now. */
  idea: {
    strong: 'L’idea piace.',
    ordinary: 'L’idea è una come tante.',
    weak: 'L’idea non convince.',
    grown: 'Ormai contano soprattutto le vendite.',
  },
  price: 'Il prezzo cresce quando i soldi diventano lavoro, se l’idea piace.',
  expected: {
    nobody: 'Per ora è difficile che qualcuno voglia comprare le tue quote.',
    few: 'Ogni tanto qualcuno potrebbe voler comprare le tue quote.',
    many: 'Più di un investitore guarda con interesse alle tue quote.',
  },
  whyNobody: {
    idea: 'Chi compra così presto cerca un’idea più forte.',
    left: 'Hai già lasciato piccole altre aziende: gli investitori ci pensano due volte.',
    founder: 'Gli investitori non si fidano ancora di te.',
    sector: 'In questo settore nessuno cerca aziende così giovani.',
    moment: 'Adesso il settore non aiuta.',
    taken: 'Chi compra vuole che chi ha fondato resti dentro: dalle tue quote hai già ripreso abbastanza.',
    notYet: 'Finora non si è fatto avanti nessuno.',
  },
  closing: 'Per chiudere serve anche il sì della maggioranza degli altri soci.',
  /** The same of a company the player founded. */
  /** Of an investor in a company the player would close. */
  payerBack: 'ha pagato {paid}, riavrebbe {back}',
  /** In a vote on new capital: they founded it and have more than half. */
  loseMajority: 'Attenzione: se passa e non compri azioni nuove, non avrai più la maggioranza. Gli altri soci insieme potranno mettere un altro alla guida, e tu non potrai più mettere soldi tuoi quando vuoi.',
  closingAsks: {
    nobody: 'Gli altri soci hanno ricevuto le azioni senza pagarle: votano, ma non possono impedirti di chiudere.',
    payers: 'Serve anche il sì di chi ha comprato azioni. Lo dà se riprende almeno quanto ha pagato, o se i soldi in cassa bastano per meno di tre mesi, purché tu non riprenda più di quanto ci hai messo.',
    bought: 'Serve anche il sì di chi ha più di metà delle azioni comprate dagli altri soci.',
  },
  /** On the shares of a company the player has founded, where they would sell them. */
  locked: '{shares} non si possono ancora vendere: l’azienda l’hai fondata tu ed è appena nata. Potrai farlo quando sarà cresciuta, al più tardi dal {date}.',
  title: 'Fonda un’azienda',
  lead: 'Quattro scelte e l’azienda è tua.',
  still: 'Intanto il tempo sta fermo.',
  notHere: 'In questa partita non si possono fondare aziende.',
  tooPoor: 'Con i soldi che hai non puoi ancora fondare un’azienda: servono almeno {amount}.',
  /** Said once it is there. */
  done: 'Hai fondato {name}: in bocca al lupo!',

  /** On its page: only its founder reads it. */
  desk: {
    title: 'La tua azienda',
    logo: 'Cambia logo',
    logoDone: 'Il logo nuovo è al suo posto.',
    logoRefused: 'Il logo non è cambiato: riprova.',
    pool: 'Hai messo da parte {shares} ({part}) per i dirigenti. Quando ne assumi uno, una parte va a chi arriva.',
    close: 'Chiudi l’azienda',
    closeNow: 'È tutta tua: puoi chiuderla quando vuoi.',
    closeVote: 'Per chiuderla devi chiederlo ai soci: proponi la liquidazione.',
    closeTitle: 'Vuoi chiudere {company}?',
    closeText: '{company} smette di esistere e non si torna indietro.',
    closeBack: 'Tornano a te, prima delle tasse',
    closeNothing: 'In cassa non resta niente: non ti torna nulla.',
    closeNote: 'Chi ci lavora perde il posto.',
    closeDone: '{company} ha chiuso.',
  },

  addMoney: {
    open: 'Metti altri soldi tuoi',
    instead: 'Intanto puoi mettere altri soldi tuoi: il pulsante è in «La tua azienda».',
    sellerPaid: '{name} ha pagato {amount} ad azione: finché l’azienda è piccola non te le vende a meno.',
    lead: 'Se i soldi stanno per finire puoi metterne altri di tasca tua, in cambio di azioni nuove.',
    amount: 'Quanto ci metti ancora',
    echo: '{amount}: senza vendite, {time} in più.',
    tooLittle: 'Servono almeno {amount}, il prezzo di un’azione.',
    submit: 'Mettili',
    confirm: 'Vuoi mettere altri soldi?',
    text: '{amount} passano dalle tue tasche alla cassa di {company}, e tu ricevi azioni nuove.',
    newShares: 'Azioni nuove',
    part: 'La tua parte',
    partChange: 'da {now} a {after}',
    lasts: 'Tempo in più, senza vendite',
    cashAfter: 'Ti restano',
    risk: 'Se l’azienda chiude senza soldi, li perdi.',
    /** Of new capital that would leave them half of it, or less. */
    losesHalf: 'Dopo questo aumento non avresti più la metà delle azioni: gli altri soci potrebbero mettere un altro alla guida, e non potresti più mettere soldi tuoi quando vuoi.',
    /** While its money lasts too long for investors to listen; the last word is a number. */
    lastsStill: 'I soldi bastano ancora per circa {time}: gli investitori ti ascolteranno quando basteranno per meno di {below}.',
    lastsAlways: 'L’azienda per ora non perde soldi: gli investitori ti ascolteranno se la cassa basterà per meno di {below}.',
    /** While it has not closed its first month. */
    firstMonth: 'L’azienda è appena nata: per chiedere soldi agli investitori aspetta che passi il primo mese.',
    done: 'Fatto: {amount} sono nella cassa di {company}.',
    withdrawn: 'I soldi ora bastano: la richiesta di nuovo capitale su cui si votava è ritirata.',
    block: {
      notMajority: 'Puoi mettere altri soldi tuoi solo quando hai più di metà dell’azienda.',
      hasGrown: 'L’azienda è cresciuta: ora i soldi si raccolgono con un aumento di capitale.',
      voteOpen: 'I soci stanno votando: potrai mettere altri soldi quando hanno finito.',
    },
  },

  /** While its cash is below zero. */
  red: {
    now: 'La cassa è sotto zero.',
    /** It is above, after a month closed below, and would be below again when this one closes. */
    soon: 'La cassa è sopra zero, ma non basta per le spese del mese.',
    needs: 'Servono almeno {amount} prima del {date}: {owed} di debito e circa {costs} di spese del mese.',
    needsBack: 'Servono almeno {amount} prima del {date}, per tornare sopra zero.',
    needsMore: 'Servono almeno altri {amount} prima del {date}.',
    needsUnknown: 'Servono soldi prima del {date}, per tornare sopra zero e pagare le spese del mese.',
    fails: 'Se nessuno li mette, il {date} fallisce.',
    /** What may put that day off, and for how long. */
    grace: 'Un voto su un aumento di capitale può rimandare quel giorno, ma una volta sola: dopo sei mesi sotto zero fallisce comunque.',
    notEnough: '{amount}: non bastano, e senza altri soldi il {fails} l’azienda fallisce lo stesso. Servono almeno {missing} prima del {date}.',
    justBack: '{amount}: la cassa torna sopra zero, ma basta per {time}.',
    stillFails: 'Con questi soldi la cassa a fine mese è ancora sotto zero: se non ne arrivano altri, l’azienda fallisce lo stesso il {date}.',
  },
  /** The day it fails, and in the news. */
  failed: {
    founded: '{company}, che hai fondato tu, ha finito i soldi ed è fallita.',
    most: '{company}, che era in gran parte tua, ha finito i soldi ed è fallita.',
    lost: 'Hai perso {amount}, quello che ci avevi messo.',
  },
  /** On the page of one that is no more. */
  ended: {
    byYou: 'L’avevi fondata tu.',
    lost: 'Ci hai perso',
    paid: 'Quello che ci avevi messo',
    back: 'Quello che ti è tornato, prima delle tasse',
    /** Of a holding: what its companies were worth went along with them, and is not in those figures. */
    holdingPaid: 'Quanto ti erano costate le sue quote', holdingBack: 'Soldi che ti sono tornati, prima delle tasse',
    holding: 'Le aziende che possedeva sono passate ai suoi soci: il loro valore non è contato qui.',
    liquidatedAlone: 'Hai deciso di chiuderla, e quello che restava in cassa è tornato a te.',
  },

  /** Said to who founded a company with money for less than six months, whoever leads it. */
  shortOfCash: {
    red: 'La cassa di {company} è sotto zero.',
    alone: '{company} ha soldi per meno di sei mesi: cercherà capitale da sola.',
    notAlone: '{company} ha soldi per meno di sei mesi, e nessuno sta cercando capitale.',
    yourVote: '{company} ha soldi per meno di sei mesi: chiederà soldi agli investitori, e il tuo voto decide.',
    nobody: '{company} ha soldi per meno di sei mesi, e oggi nessun investitore ne metterebbe altri.',
    /** After any of them. */
    ownMoney: 'Finché è piccola, e hai più di metà delle azioni, puoi metterne altri tu dalla sua pagina.',
  },

  /** To who takes most of a round of the company they founded: where more is asked for than there is, what they take is not for the others. */
  mostlyYours: 'Così l’aumento lo compri in gran parte tu. Se anche altri vogliono investire, i tuoi soldi prendono il posto dei loro. Per avere nell’azienda soldi di altri, metti meno.',

  /** As `cheapRound` (mandate.ts), where the price is not theirs. */
  cheapRound: {
    only: 'Queste azioni costano meno di quanto valgono secondo la tua stima, e l’azienda l’hai fondata e la guidi tu: puoi sottoscrivere solo la tua parte, fino a {amount}. Così la tua quota non scende.',
    above: 'L’azienda l’hai fondata e la guidi tu, e il prezzo è sotto la tua stima: puoi sottoscrivere al massimo {amount}, cioè la tua parte.',
    none: 'L’azienda l’hai fondata e la guidi tu, e il prezzo è sotto la tua stima: puoi sottoscrivere solo la tua parte, e adesso non ti spetta nemmeno un’azione.',
    done: 'L’azienda l’hai fondata e la guidi tu, e il prezzo è sotto la tua stima: hai già sottoscritto tutta la tua parte, e di più non puoi.',
    short: 'L’hai fondata e la guidi tu, e il prezzo è sotto la tua stima: puoi sottoscrivere solo la tua parte.',
  },

  steps: {
    label: 'I quattro passi',
    /** For who cannot see the number. */
    of: 'Passo {n} di 4: {step}',
    names: ['Settore e nome', 'Logo', 'Chi la guida', 'Soldi e quote'],
    titles: ['Che azienda vuoi creare?', 'Dalle una faccia', 'Chi la guida ogni giorno?', 'Quanti soldi le dai?'],
    back: 'Indietro', backToLeader: 'Torna a scegliere chi la guida',
    next: ['Avanti: il logo', 'Avanti: chi la guida', 'Avanti: i soldi'],
    found: 'Fonda {name}',
    founding: 'Un momento…',
  },

  sector: {
    name: 'Come si chiama?',
    free: 'Il nome è libero.',
    tooLong: 'È troppo lungo: al massimo {most} caratteri, ora sono {now}.',
    legend: 'Di che cosa si occupa?',
    help: 'La cifra è il minimo per partire. Dove hai già lavorato parti in vantaggio.',
    from: 'da {amount}',
    short: 'Ti mancano {amount}',
    experience: 'Ci hai lavorato {time}',
    lessThanMonth: 'meno di un mese',
    missingName: 'Scrivi il nome dell’azienda.',
    missingSector: 'Scegli il settore.',
    cannotPay: 'Per questo settore non hai più abbastanza soldi: scegline un altro.',
  },

  logo: {
    lead: 'Fatti per {name}: scegline uno, o fallo come vuoi tu. Potrai cambiarlo anche dopo.',
    legend: 'Proposte di logo',
    option: 'Proposta {n}',
    /** The last one the player has made, by hand or in words. */
    mine: 'Il tuo',
    /** One chosen among proposals no longer on show. */
    earlier: 'Scelto prima',
    others: 'Altre proposte',
    draw: 'Disegnalo tu',
    drawHelp: 'Cambia figure, scritte e colori del logo scelto.',
    describe: 'Descrivilo a parole',
    describeHelp: 'Scrivi che cosa immagini: ti proponiamo otto loghi.',
    renamed: 'Ora l’azienda si chiama {name}, ma questo logo l’hai scelto per {old}: può avere ancora il nome di prima.',
    otherSector: 'Ora il settore è {sector}, ma questo logo l’hai scelto per {old}.',
    keep: 'Tieni questo logo',
    redo: 'Fanne uno nuovo',
    answer: 'Decidi se tenere il logo o farne uno nuovo.',
    loading: 'Sto preparando i loghi…',
    failed: 'I loghi non arrivano: controlla la connessione. Riprovo da solo.',
  },

  dialog: {
    title: 'Il logo di {name}',
    loading: 'Sto aprendo gli strumenti per disegnare…',
    failed: 'Gli strumenti per disegnare non si sono caricati. Controlla la connessione e riprova.',
    retry: 'Riprova',
    close: 'Chiudi',
    leave: 'Vuoi uscire senza salvare il logo?',
    stay: 'Resta qui',
    leaveNow: 'Esci senza salvare',
  },

  leader: {
    legend: 'Chi guida l’azienda',
    me: 'Tu',
    meHelp: 'Decidi tutto tu. Finché è solo un’idea, l’azienda non ti paga.',
    others: 'Oppure affidala a un’altra persona',
    othersHelp: 'Vuole uno stipendio, che paga l’azienda, e una parte delle tue quote. Tu resti il socio principale.',
    lead: 'Quanto sa guidare',
    pay: '{amount} al mese',
    shares: '{part} delle quote',
    age: '{n} anni',
    card: 'La sua scheda',
    cardOf: 'La scheda di {name}',
    none: 'Questo mese nessuno è disposto a guidarla. Puoi farlo tu, o riprovare il mese prossimo.',
    missing: 'Scegli chi guida l’azienda.',
    changed: '{name} ha cambiato quello che chiede: guarda le nuove condizioni, poi scegli.',
    gone: '{name} non è più disponibile: scegli di nuovo.',
    failed: 'Non riesco a sapere chi verrebbe. Riprova tra poco.',
  },

  money: {
    amount: 'Quanto ci metti di tasca tua',
    have: 'Hai {amount}',
    atLeast: 'Per questo settore servono almeno {amount}.',
    picks: 'Importi pronti',
    arrives: 'In cassa arrivano {net}, tolti {cost} di spese.',
    lasts: 'All’inizio spende circa {costs} al mese, poi di più: senza vendite i soldi bastano per {time}.',
    lastsLittle: 'All’inizio spende circa {costs} al mese, poi di più: senza vendite i soldi bastano per {time}. Sono pochi: presto ne serviranno altri, e non è detto che qualcuno voglia investire. Finché hai più di metà dell’azienda puoi metterne altri tu.',
    lastsUnknown: 'All’inizio spende circa {costs} al mese. Per quanto bastano i soldi, ora non riesco a dirlo.',
    /** Only where the player leads it. */
    lean: 'All’inizio, finché la guidi tu, spende meno: le spese salgono quando altri ci mettono soldi, quando l’azienda comincia a vendere o se passi la guida.',
    working: 'Sto calcolando per quanto bastano…',
    about: 'circa {time}',
    orMore: 'almeno {time}',
    underMonth: 'meno di un mese',
    missing: 'Scrivi quanti soldi ci metti.',
    wrong: 'Correggi l’importo.',
    pool: 'Quote da tenere per i dirigenti',
    poolHelp: 'Restano tue finché non assumi un dirigente: allora una parte va a chi arriva. Con le quote è più facile convincere i bravi.',
    owns: 'Che cosa avrai',
    /** Counted as on the card. */
    ownsPart: 'Quote tue: {part}.',
    ownsPool: 'Quote per i dirigenti: {part}. Finché non le dai, contano come tue.',
    ownsLeader: 'Quote di {leader}: {part}, dal giorno dopo.',
    quality: 'Quanto è buona l’idea lo capirai solo dopo la fondazione.',
    left: '{amount} ancora in tasca.',
    leftNone: 'Niente più in tasca: ci hai messo tutto.',
    risks: 'Che cosa rischi',
    loseAll: 'Se l’azienda resta senza soldi, perdi tutti i {amount} che ci metti.',
    fees: '{amount} di spese non tornano comunque.',
    pays: 'L’azienda paga {amount} al mese a {leader}.',
    tired: 'Avrai troppo da fare: renderai solo {part} di quanto rendi oggi.',
    salary: 'Perdi il tuo stipendio base di {amount} al mese.',
    control: 'Se cedi metà delle quote o più, gli altri soci possono mettere qualcun altro a guidarla.',
  },

  card: {
    label: 'La tua azienda, come sta venendo',
    noName: 'Senza nome',
    noSector: 'Settore da scegliere',
    leader: 'Chi la guida',
    me: 'Tu',
    cash: 'Soldi in cassa',
    lasts: 'Bastano per',
    waiting: '…',
    unknown: 'non si sa',
    toChoose: 'da scegliere',
    whose: 'Di chi è',
    mine: 'Tua',
    pool: 'Per i dirigenti',
  },
} as const;
