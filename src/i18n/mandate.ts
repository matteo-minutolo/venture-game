/** What whoever leads a company, or heads one of its areas, reads about what they may do there and about what happens to it. */
import type { ExecArea, Power, PowerBlock } from '../engine/types';
import type { CompanyView, RiskWord } from '../engine/viewTypes';

/** Why something may not be done now: one text for each reason... */
const block: Record<PowerBlock, string> = {
  noPost: 'Per farlo ti serve un incarico in questa azienda.',
  otherArea: 'Lo decide chi guida l’azienda.',
  boardDecides: 'Lo decide il consiglio, che adesso è vuoto: servono prima dei consiglieri.',
  pending: 'Lo hai già chiesto, o se ne sta già discutendo: aspetta la risposta.',
  cooldown: 'È passato troppo poco tempo dall’ultima volta: riprova più avanti.',
  noCash: 'L’azienda non ha abbastanza soldi in cassa.',
  hireMonths: 'Per assumere servono in cassa più mesi di spese di quanti ce ne sono ora.',
  idea: 'È ancora un’idea: nessuno compra un’azienda intera così presto.',
  closing: 'I soci stanno votando se chiudere l’azienda: prima si aspetta la loro risposta.',
  noProfit: 'Non c’è un utile da distribuire: nell’ultimo anno l’azienda non ha guadagnato.',
  conflict: 'Riguarda i tuoi interessi, quindi non puoi deciderlo tu.',
  notReady: 'L’azienda non ha ancora quello che serve.',
  outOfRange: 'Questa cifra è troppo lontana da quella che ci si aspetta.',
  inDecline: 'L’azienda è in calo: finché è così non compra altre aziende.',
};

/** ...and a clearer one where what is missing depends on what they want to do. */
const blockOf: Partial<Record<Power, Partial<Record<PowerBlock, string>>>> = {
  hire: {
    pending: 'L’azienda aspetta già la risposta di una persona per il posto libero.',
    noCash: 'L’azienda non ha abbastanza soldi per pagare un altro dirigente.',
  },
  course: { cooldown: 'La rotta è stata scelta da poco, o ti hanno detto di no da poco: riprova più avanti.' },
  round: {
    pending: 'C’è già un aumento di capitale in corso o su cui si deve votare, oppure i soci stanno decidendo una vendita o la borsa.',
    cooldown: 'L’ultimo aumento di capitale è stato respinto o non ha trovato abbastanza soldi: si può riprovare dopo tre mesi.',
    notReady: 'Questa azienda non ha ancora azioni da vendere.',
  },
  dividend: {
    pending: 'C’è già un dividendo da votare, un aumento di capitale in corso, o i soci stanno decidendo una vendita o la borsa.',
    cooldown: 'Se ne decide uno per anno solare: dopo un sì si può di nuovo dal 1° gennaio, dopo un no fra qualche mese. Una holding che ha appena ricevuto un dividendo aspetta il trimestre seguente.',
  },
  purchase: {
    noCash: 'In cassa ci sono solo i soldi che servono per le spese dei prossimi mesi.',
    notReady: 'L’azienda è ancora troppo piccola o fragile: adesso non può comprarne un’altra.',
  },
  seekSale: { notReady: 'Le sue azioni sono già in borsa: chi vuole le compra lì.' },
  listing: {
    notReady: 'È troppo presto per la borsa: l’azienda deve prima vendere di più.',
    pending: 'C’è un aumento di capitale in corso, oppure i soci stanno già decidendo.',
  },
  ownPay: { conflict: 'Nel consiglio vota solo chi sta dalla tua parte: nessun altro può dire di sì al tuo compenso.' },
};

const risk: Record<RiskWord, string> = { likely: 'Buon esito probabile', open: 'Esito incerto', risky: 'Rischioso' };

const outlook: Record<NonNullable<CompanyView['challengeAnswer']>['outlook'], string> = {
  poor: 'scarsa', good: 'buona', nearSure: 'quasi certa',
};

export const mandate = {
  block,
  blockOf,
  /** The two halves of the page of a company the player leads. */
  alreadyListed: 'È già in borsa.',
  halves: { label: 'Che cosa vuoi vedere', lead: 'La tua guida', company: 'L’azienda' },
  title: 'Guidi questa azienda',
  leadWithBoard: 'Persone e imprevisti li decidi tu. Per rotta, capitale, dividendo, acquisti e compenso chiedi al consiglio.',
  leadAlone: 'Non c’è un consiglio: quasi tutto lo decidi tu, e vale da subito.',
  leadEmptyBoard: 'Il consiglio è vuoto: persone, rotta e imprevisti li decidi tu, il resto aspetta i soci o nuovi consiglieri.',
  execTitle: 'Il tuo incarico: {area}',
  execTitlePlain: 'Il tuo incarico di dirigente',
  execLead: 'Quando nella tua area c’è un imprevisto, scegli tu che cosa fare. Lo trovi qui e in Decisioni.',
  financeLead: 'Scegli tu che cosa fare negli imprevisti di finanza, e puoi chiedere capitale o un dividendo.',
  execRest: 'Il resto lo decide chi guida l’azienda: persone, rotta, acquisti, vendita e borsa.',
  /** Who has the last word, and when. */
  who: {
    leader: 'Decidi tu: vale da subito.',
    board: 'Decide il consiglio, alla prossima riunione.',
    shareholders: 'Decidono i soci, con un voto.',
  },
  /** With cash for less than six months the board does not wait for its meeting. */
  roundNow: 'Decide il consiglio, e vota subito: i soldi bastano per meno di sei mesi.',
  /** In place of why a power is off, when the board is already dealing with the matter. */
  onTable: 'Il consiglio ha già una richiesta di questo tipo.',
  /** After something has been asked for. */
  asked: {
    leader: 'Fatto: vale da subito.',
    board: 'Richiesta inviata: il consiglio ne discuterà alla prossima riunione.',
    boardNow: 'Richiesta inviata: il consiglio vota da subito, senza aspettare la riunione.',
    shareholders: 'Richiesta inviata: adesso votano i soci.',
  },
  close: 'Chiudi',
  team: {
    title: 'La tua squadra',
    pay: '{amount} al mese',
    lead: 'Assumi e mandi via tu i dirigenti. Un posto vuoto lo copri tu: toglie attenzione e rende meno.',
    empty: 'Posto vuoto',
    hire: 'Scegli chi assumere',
    hireName: 'Scegli chi assumere: {area}',
    dismiss: 'Manda via',
    dismissName: 'Manda via: {name}',
    dismissConfirm: 'Mandi via {name}?',
    dismissText: '{name} lascia oggi il posto ({area}). Finché resta vuoto lo copri tu.',
    dismissAlone: 'Se lasci le assunzioni all’azienda, cercherà lei qualcun altro.',
    dismissDone: '{name} non lavora più qui.',
    alone: 'Lascia che l’azienda assuma e mandi via da sola',
    needsMonths: 'Per assumere servono in cassa soldi per {time} di spese, e ora bastano per meno.',
    aloneHelp: 'Utile se non vuoi pensarci: puoi comunque decidere tu quando vuoi.',
  },
  candidates: {
    label: 'Chi verrebbe: {area}',
    lead: 'Chi verrebbe questo mese. Le stelle piene dicono quanto è capace oggi, quelle trasparenti fin dove può arrivare.',
    none: 'Questo mese nessuno è disposto a venire. Riprova il mese prossimo.',
    person: 'Persona',
    age: 'Età',
    ability: 'Capacità',
    pay: 'Compenso al mese',
    action: 'Scelta',
    hire: 'Assumi',
    hireName: 'Assumi: {name}',
    confirm: 'Assumi {name}?',
    text: '{name} comincia oggi a {company}, area {area}. Il compenso lo paga l’azienda ogni mese.',
    /** In a private company that is not yet mature. */
    mayGiveShares: 'Un’azienda ancora giovane a volte dà anche qualche azione nuova a chi arriva: in quel caso la quota di tutti scende un po’.',
    /** In one they founded, with shares kept for this. */
    fromYours: 'Riceve anche una parte delle quote che hai messo da parte. Sono tue: scende solo la tua quota, non quella degli altri.',
    startsBoard: 'Non sarai più l’unico socio, e nasce un consiglio: da quel giorno rotta e capitale li decide lui, non più tu da solo. Si riunisce ogni tre mesi: una richiesta di capitale può aspettare fino ad allora, se i soldi bastano ancora per almeno sei mesi.',
    mayStartBoard: 'Se riceve azioni non sarai più l’unico socio, e nasce un consiglio: da quel giorno rotta e capitale li decide lui, non più tu da solo. Si riunisce ogni tre mesi: una richiesta di capitale può aspettare fino ad allora, se i soldi bastano ancora per almeno sei mesi.',
    gone: 'Adesso non si può: forse quella persona non è più disponibile, o il posto è stato preso.',
    done: '{name} lavora ora per l’azienda.',
  },
  course: {
    title: 'Rotta',
    now: 'Oggi: {course}.',
    choose: 'Cambia rotta',
    to: 'Passa a «{course}»',
    confirm: 'Passi alla rotta «{course}»?',
    askConfirm: 'Chiedi la rotta «{course}»?',
  },
  round: {
    /** In place of the reason, where the shareholders are voting on it already. */
    toVote: 'Si sta già votando un aumento di capitale, e manca il tuo voto: lo trovi in questa pagina e in Decisioni.',
    title: 'Nuovo capitale',
    open: 'Chiedi capitale',
    lead: 'L’azienda crea nuove azioni e le vende a chi vuole investire. I soldi vanno in cassa, e la parte di chi non compra diventa più piccola.',
    /** What the fields hold at first, by the rules of the game. */
    usual: 'Le aziende chiedono di solito quanto basta per circa {months} mesi, a un prezzo vicino alla stima. Più chiedi e più alto è il prezzo, più è facile che nessuno risponda: dopo un no passano {days} giorni.',
    /** Where investors would not hear of it: before the reason, by how likely it is that somebody comes. */
    bold: {
      word: { open: 'Esito incerto.', risky: 'Rischioso.' },
      nobody: 'Oggi gli investitori non credono abbastanza in questa azienda.',
      anyway: 'Puoi chiedere lo stesso, e qualcuno potrebbe metterli: aiutano un prezzo più basso, la tua fama e gli amici che investono. Ma chi aspetta di solito cede una parte più piccola. Se non viene nessuno, per tre mesi si può richiedere solo se intanto cominciano a crederci.',
    },
    target: 'Quanto raccogliere',
    price: 'Prezzo per azione',
    /** `{price}` compared with the player's own estimate. */
    verdict: {
      below: '{price}: sotto la tua stima',
      lower: '{price}: nella tua stima, ma sotto la metà',
      within: '{price}: in linea con la tua stima',
      above: '{price}: sopra la tua stima',
    },
    effect: {
      below: 'Più facile trovare i soldi, ma l’azienda cede una parte più grande. Potrai comprare solo la tua parte: nessuno può vendersi azioni a poco.',
      lower: 'È un po’ meno di quanto pensi che valga: potrai comprare solo la tua parte.',
      within: 'Un prezzo che per te è giusto.',
      above: 'L’azienda cede meno, ma è più difficile trovare i soldi: se ne arrivano troppo pochi non se ne fa niente.',
    },
    /** In the confirmation. */
    cheap: 'A questo prezzo potrai comprare solo la tua parte.',
    from: 'Per comprare più della tua parte chiedi almeno {price}.',
    /** ...where nobody would pay that much. */
    fromTooDear: 'A questo prezzo potrai comprare solo la tua parte. Per comprarne di più dovresti chiedere almeno {least}, ma oggi chi investe non paga più di {most}.',
    /** What is asked for must stay between two figures. */
    between: 'Deve stare tra {min} e {max}.',
    fromTo: 'da {min} a {max}',
    guess: 'La tua stima di oggi: {range}.',
    /** Of a company valued for its idea, the limits of the price depend on how much is asked. */
    amountFirst: 'Scrivi prima quanto raccogliere: il prezzo possibile dipende da quello.',
    lessForLess: 'Chi investe paga fino a {price} per azione, qualunque cifra chiedi: se chiedi meno soldi, cedi una parte più piccola.',
    onePrice: 'Il prezzo è {price} per azione.',
    whyOnePrice: 'Per questa cifra è l’unico possibile: a meno, chi investe avrebbe più del {part} dell’azienda, e di più non pagherebbe.',
    whyAbove: 'È più della tua stima di oggi ({range}) perché chi investe paga anche quello che l’idea può diventare.',
    tooSmall: 'Deve bastare per almeno un’azione.',
    submit: 'Continua',
    confirm: 'Chiedi questo capitale?',
    text: '{company} chiede {amount}, a {price} per azione.',
    newShares: 'Nuove azioni',
    newPart: 'Parte che va a chi investe',
    range: 'La cifra o il prezzo sono troppo lontani da quanto vale l’azienda secondo te: avvicinali alla tua stima.',
    alone: 'Lascia che l’azienda chieda capitale da sola quando serve',
    aloneHelp: 'Altrimenti, quando i soldi stanno per finire, devi pensarci tu.',
  },
  dividend: {
    title: 'Dividendo',
    open: 'Proponi un dividendo',
    lead: 'Una parte dell’utile dell’ultimo anno va ai soci. Quei soldi escono dalla cassa.',
    part: 'Parte dell’utile da distribuire',
    parts: { '0.25': 'un quarto', '0.5': 'metà', '0.75': 'tre quarti', '1': 'tutto' },
    total: 'Ai soci, al massimo',
    mine: 'Di cui a te, prima delle tasse',
    note: 'L’azienda tiene comunque in cassa una riserva per le spese: la cifra può essere più bassa.',
    submit: 'Continua',
    confirm: 'Proponi questo dividendo?',
    text: '{company} distribuisce ai soci {part} dell’utile dell’ultimo anno.',
    partInText: { '0.25': 'un quarto', '0.5': 'metà', '0.75': 'tre quarti', '1': 'tutto' },
    /** «tutto» takes no «dell’utile». */
    textAll: '{company} distribuisce ai soci tutto l’utile dell’ultimo anno.',
    range: 'La cifra sarebbe troppo piccola per essere divisa tra tutte le azioni.',
  },
  purchase: {
    title: 'Comprare un’altra azienda',
    open: 'Cerca un’azienda',
    lead: 'Solo aziende dello stesso settore e non in borsa. Pagate dalla cassa, entrano nella tua. Prima quelle che la cassa può pagare.',
    beyond: 'costa più di quanto c’è in cassa',
    search: 'Cerca per nome',
    which: 'Quale azienda',
    none: 'Nessuna azienda con questo nome.',
    mine: 'Ne hai azioni: non puoi farla comprare.',
    more: 'Quanto offrire in più della tua stima',
    premium: { '0': 'niente', '100': '10%', '200': '20%', '300': '30%', '500': '50%' },
    premiumNote: 'Più offri, più è facile che i suoi soci accettino.',
    cost: 'Costerebbe',
    cash: 'In cassa',
    submit: 'Continua',
    confirm: 'Proponi di comprare {target}?',
    text: '{company} offre ai soci di {target} di comprare le loro azioni, tutte. Decidono loro se accettare.',
    refused: 'Adesso questa azienda non si può comprare.',
    noCash: 'I soldi in cassa non bastano per questa offerta e per le spese dei prossimi mesi.',
    conflict: 'Hai un interesse in quell’azienda: non puoi farla comprare.',
    cooldown: 'I suoi soci hanno già detto di no da poco.',
    range: 'Questa offerta è fuori da quello che si può proporre.',
  },
  seekSale: {
    title: 'Vendere l’azienda',
    open: 'Cerca un compratore',
    confirm: 'Chiedi di cercare un compratore?',
    text: 'I soci di {company} votano se cercare qualcuno che la compri tutta. Se poi arriva un’offerta, la votano ancora.',
    note: 'Se l’azienda viene venduta perdi il tuo incarico.',
  },
  listing: {
    title: 'Portarla in borsa',
    open: 'Proponi la borsa',
    confirm: 'Proponi di portarla in borsa?',
    text: 'I soci di {company} votano se vendere una parte delle azioni in borsa, a chiunque.',
    note: 'Da quel giorno i conti sono pubblici, e finché hai un incarico qui puoi comprare e vendere le azioni solo nei primi 30 giorni di ogni trimestre.',
  },
  ownPay: {
    title: 'Il tuo compenso',
    now: 'Oggi {amount} al mese, prima delle tasse.',
    open: 'Chiedi di cambiarlo',
    field: 'Nuovo compenso al mese',
    lead: 'Lo paga l’azienda. Di solito questo posto vale {usual} al mese: puoi chiedere da {min} a {max}.',
    between: 'Deve stare tra {min} e {max}.',
    submit: 'Continua',
    confirm: 'Chiedi questo compenso?',
    text: 'Il tuo compenso a {company} diventa {amount} al mese, prima delle tasse. Resta questo finché guidi l’azienda, o finché non ne chiedi un altro.',
    note: 'Su questo punto tu non voti.',
    range: 'È troppo lontano da quanto si paga di solito per questo posto: prova una cifra più vicina a quella di oggi.',
  },
} as const;

/** `{area}` is a word of `areaInText`. */
export const setback = {
  title: 'Imprevisti',
  lead: 'Li decidi solo tu: non si vota.',
  tag: 'Imprevisto',
  tagHelp: 'È successo qualcosa nell’azienda e tocca a te scegliere che cosa fare.',
  /** For a card without words of its own. */
  unknown: { title: 'Un imprevisto', situation: 'È successo qualcosa a {company}, e serve una tua decisione.', option: 'Scelta {n}' },
  options: 'Che cosa puoi fare',
  /** Beside a choice that only who has a certain trait may take. */
  byTrait: 'Puoi farlo perché sei {trait}',
  risk,
  riskHelp: 'È una stima: conta la tua capacità in {area}, chi lavora con te in quell’area e quanti incarichi segui. L’esito non è mai sicuro.',
  /** What an option takes however it ends. */
  cost: {
    none: 'Nessuna spesa certa.',
    sure: 'Spesa certa:',
    atOnce: '{amount} subito',
    forMonths: '{amount} in più al mese per {n} mesi',
    forOneMonth: '{amount} in più per un mese',
    whileThere: '{amount} in più al mese finché resta {executive}',
    somebody: 'il dirigente',
    and: ', e ',
  },
  choose: 'Scegli',
  chooseName: 'Scegli: {option}',
  prudent: 'Se non rispondi',
  deadline: 'Rispondi entro il {date} ({left}).',
  silence: 'Se non rispondi, si fa la scelta più prudente: «{option}». Ma l’attesa fa perdere qualche vendita nei mesi dopo.',
  confirm: 'Fai questa scelta?',
  confirmNote: 'Non si può tornare indietro. Saprai subito com’è andata.',
  gone: 'Questo imprevisto è già chiuso: il tempo è scaduto o non decidi più tu.',
  done: 'Scelta fatta.',
  outcomes: 'Com’è andata',
  result: { good: 'È andata bene', bad: 'È andata male' },
  by: { player: 'Hai scelto: «{option}».', silence: 'Non hai risposto, e si è fatta la scelta prudente: «{option}». L’attesa farà perdere qualche vendita nei prossimi mesi.', ceo: 'Ha scelto chi guida l’azienda: «{option}».' },
  toAnswer: 'Rispondi',
  answerBy: 'entro il {date}',
} as const;

export const challenge = {
  title: 'Un concorrente può superarvi',
  tag: 'Concorrenza',
  situation: 'Qualcosa di nuovo attira i clienti di {company}. Entro un paio d’anni potrebbe perderne molti. Puoi spendere per migliorare il prodotto prima che succeda.',
  effort: 'Quanto vuoi spendere',
  efforts: ['Niente', 'Qualcosa', 'Tutto il possibile'],
  /** What each costs, in words. */
  costs: [
    'Le spese restano quelle di oggi, ma niente vi difende.',
    'Tutte le spese salgono un po’, ogni mese, finché il rischio c’è.',
    'Tutte le spese salgono molto, ogni mese, finché il rischio c’è.',
  ],
  outlook: 'Possibilità di resistere',
  outlooks: outlook,
  outlookHelp: 'È una tua stima: dipende da quanto spendete, da quanto tempo e da chi si occupa del prodotto.',
  noProduct: 'Il posto di chi si occupa del prodotto è vuoto: con una persona capace ogni euro renderebbe di più.',
  change: 'Puoi cambiare idea quando vuoi.',
} as const;

/** In a round whose price the player has asked for, below what they think a share is worth. */
export const cheapRound = {
  only: 'Il prezzo lo hai chiesto tu, sotto la tua stima: puoi sottoscrivere solo la tua parte, fino a {amount}. Così la tua quota non scende.',
  above: 'Il prezzo di questo aumento lo hai chiesto tu, sotto la tua stima: puoi sottoscrivere al massimo {amount}, cioè la tua parte.',
  /** With no shares there is no part to take. */
  none: 'Il prezzo lo hai chiesto tu, sotto la tua stima: qui puoi sottoscrivere solo la tua parte, e adesso non ti spetta nemmeno un’azione.',
  done: 'Il prezzo lo hai chiesto tu, sotto la tua stima: hai già sottoscritto tutta la tua parte, e di più non puoi.',
} as const;

/** In a sentence. */
export const areaInText: Record<ExecArea | 'lead', string> = {
  lead: 'guida', finance: 'finanza', operations: 'operazioni', commercial: 'vendite', product: 'prodotto',
};
