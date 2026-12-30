/** The words of the page of the family: the home, with who lives in it, and the tree. Sober about illness and death, and without a word on how anybody should live. */
import type { SchoolId, Care, ConditionId, CourtGesture, MeetingPlace } from '../engine/types';
import type { FamilyAskKind } from '../engine/household';
import type { ChildWord, Closeness, WeddingAnswer } from '../engine/viewTypes';

type BySex = { m: string; f: string };

/** Of the two together, `{of whoever they are||of two women}`: see `coupleText` (family.ts). */
export const familyPage = {
  title: 'Famiglia',
  /** What the number beside the entry of the menu counts. */
  badge: 'Scelte che aspettano in famiglia',
  /** To the page, from a notice and from the page of the decisions. */
  toFamily: 'Vai alla famiglia',
  noticeOne: 'In famiglia c’è una scelta da fare.',
  notices: 'In famiglia ci sono {n} scelte da fare.',
  hisTree: 'Il suo albero di famiglia',
  myTree: 'Il tuo albero di famiglia',
  /** `{name}` is the surname. */
  of: 'Famiglia {name}',
  tabs: { label: 'Che cosa guardare', home: 'Casa', tree: 'Albero', estate: 'Eredità', story: 'Storia', houses: 'Grandi famiglie' },
  you: 'Tu',
  age: '{n} anni',
  ageOne: 'un anno',
  ageNone: 'meno di un anno',
  atHome: 'Chi c’è in casa',
  choose: 'Per avere una famiglia in questa partita, scegli prima il tuo personaggio: bastano un volto e qualche tratto.',
  waits: 'Da decidere',
  /** What the button beside each thing that waits says. */
  see: { proposal: 'Rispondi', cold: 'Vai da {name}', name: 'Scegli il nome', school: 'Scegli la scuola', studies: 'Scegli gli studi', care: 'Scegli le cure', heirs: 'Cerca chi discende da te' } satisfies Record<FamilyAskKind, string>,
  until: 'Entro il {date}.',
  untilCold: 'Se niente cambia, se ne va il {date}.',

  // Together
  spouse: { m: 'Tuo marito', f: 'Tua moglie' } satisfies BySex,
  courted: 'Vi frequentate',
  /** Of who the player is married to. */
  spouseWorth: 'Ha circa {worth}, fra soldi e quote: è tutto suo.',
  since: { wed: 'Spos{ati||ate} dal {date}.', courted: 'Vi frequentate dal {date}.' },
  closeness: {
    cold: 'Tra voi c’è freddo.', distant: 'Siete un po’ lontan{i||e}.', close: 'State bene insieme.', inLove: 'Siete molto innamorat{i||e}.',
  } satisfies Record<Closeness, string>,
  /** In the first weeks, whatever they feel. */
  begun: 'Vi state conoscendo.',
  together: 'Passate del tempo insieme',
  togetherHelp: { courted: 'Vi avvicina. Se lasci passare troppi mesi senza vedervi, vi allontanate.', wed: 'Vi avvicina. Serve soprattutto se da tempo hai troppo da fare.' },
  gestures: { evening: 'Una serata insieme', trip: 'Un viaggio', present: 'Un regalo', relatives: 'Una visita ai parenti' } satisfies Record<CourtGesture, string>,
  gesturePrice: '{cost} e {attention} di attenzione',
  gestureCheap: '{cost}',
  gestureSay: {
    evening: 'Passi una serata con {name}.', trip: 'Parti con {name} per qualche giorno.', present: 'Fai un regalo a {name}.', relatives: 'Vai con {name} a trovare i parenti.',
  } satisfies Record<CourtGesture, string>,
  gestureNote: 'L’attenzione che dedichi a voi, per un mese, non la dedichi al lavoro.',
  gestureDone: {
    evening: 'Avete passato una serata insieme.', trip: 'Siete partit{i||e} insieme.', present: 'Il regalo è stato consegnato.', relatives: 'Siete andat{i||e} a trovare i parenti.',
  } satisfies Record<CourtGesture, string>,
  gestureBlock: { enoughThisMonth: 'Per questo mese basta così.', insufficientCash: 'Non hai abbastanza denaro.' },
  cost: 'Costo',
  attention: 'Attenzione',

  wedding: {
    title: 'Il matrimonio',
    answer: { yes: 'Se glielo chiedi, direbbe di sì.', soon: 'È ancora presto: prima passate altro tempo insieme.', no: 'Oggi direbbe di no.' } satisfies Record<WeddingAnswer, string>,
    proposed: '{name} ti ha chiesto di sposarvi.',
    ask: 'Chiedi a {name} di sposarvi',
    accept: 'Di’ di sì',
    text: 'Tu e {name} vi sposate.',
    note: 'Ognuno resta proprietario di quello che ha. Se un giorno vi separate, a {name} andrà una parte di quello che avrai in più rispetto a oggi.',
    cost: 'Costo della festa',
    done: 'Tu e {name} vi siete spos{ati||ate}.',
    /** On the first weeks: nobody would ask yet. */
    tooSoon: 'È presto per parlarne.',
    refused: 'La risposta è cambiata: per ora non è un sì.',
  },
  part: {
    /** Of who is only courted. */
    stop: 'Smetti di frequentare {name}', stopText: 'Tu e {name} non vi frequentate più.', stopNote: 'Potrai incontrare altre persone.', stopDone: 'Tu e {name} non vi frequentate più.',
    open: 'Separarsi',
    title: 'Separarti da {name}',
    text: 'Tu e {name} vi separate. Per qualche anno non potrete tornare insieme.',
    note: 'A {name} va una parte di quello che hai in più rispetto al giorno delle nozze, secondo le stime, e mai più della metà di quello che hai: prima denaro, poi quote.', noteChildren: 'I figli restano figli di tutti e due.',
    grown: 'In più dal giorno delle nozze', settlement: 'Va a {name}', cash: 'In denaro', released: 'Ripresi prima da offerte e aumenti di capitale', shares: 'In quote',
    order: 'Quali quote dare per prime', orderHelp: 'Si parte dalla prima, fino a coprire la cifra.', worth: '{name}: {value}', first: 'Dai per prime le quote di {name}',
    esteem: 'Quello che {name} pensa di te', esteemBy: 'scende di {n} punti',
    done: 'Tu e {name} vi siete separat{i||e}.',
  },

  /** Of who is of a great family: which, what a wedding makes between the two, what a separation does. */
  ofHouse: {
    who: 'Dei {family}, una grande famiglia',
    /** What a wedding with one of theirs does not bring (R298): said where one invites them, where one marries, and on the page of a great family. */
    leaves: 'Le famiglie lasciano le aziende a chi porta avanti il loro nome: a chi si sposa in un’altra famiglia va la sua parte dei soldi.',
    makes: {
      none: 'Con il matrimonio le vostre famiglie diventano alleate: per almeno {years} anni, e finché dura il matrimonio.',
      feud: 'Con il matrimonio la lite fra le vostre famiglie finisce, e diventano alleate: per almeno {years} anni, e finché dura il matrimonio.',
      alliance: 'Le vostre famiglie sono già alleate. Con il matrimonio lo restano per almeno {years} anni, e finché dura il matrimonio.',
      full: 'Le vostre famiglie non diventeranno alleate: la tua ha già tutte le alleanze che può tenere vive.', fullFeud: 'La lite fra le vostre famiglie però finisce.',
    },
    ifParted: 'Se poi vi separate, l’alleanza finisce e comincia una lite che può durare {feud} anni. Fare pace, oggi, costerebbe {cost}.',
    ifPartedFull: 'Se poi vi separate, comincia una lite che può durare {feud} anni. Fare pace, oggi, costerebbe {cost}.',
    parting: {
      alliance: 'L’alleanza fra la tua famiglia e i {family} finisce, e comincia una lite che può durare {feud} anni.',
      none: 'Fra la tua famiglia e i {family} comincia una lite che può durare {feud} anni.',
      feud: 'La lite fra la tua famiglia e i {family} ricomincia da capo, e può durare {feud} anni.',
    },
    peace: 'Per {months} mesi non vorranno sentir parlare di pace; poi costerebbe circa {cost}, e meno con gli anni. E il nome della tua famiglia perde un po’ di prestigio.',
    invited: 'Se un giorno vi sposate, le vostre famiglie diventano alleate. Se poi vi separate, entrano in lite.', invitedFull: 'Le vostre famiglie non possono allearsi: la tua ha già tutte le alleanze che può tenere vive. Se vi sposate e poi vi separate, entrano in lite.',
  },

  // Meeting somebody
  meet: {
    tab: 'Conoscere qualcuno',
    title: 'Conoscere qualcuno',
    lead: 'In ogni posto si incontra gente diversa, che cambia ogni trimestre.',
    who: 'Chi vuoi incontrare', whom: { f: 'Donne', m: 'Uomini', any: 'Chiunque' },
    where: 'Dove',
    places: { friends: 'Tra amici', work: 'Sul lavoro', town: 'In città', charity: 'A una serata di beneficenza' } satisfies Record<MeetingPlace, string>,
    until: 'Queste persone fino al {date}.',
    free: 'Non costa niente',
    choose: 'Invita {name}', short: 'Invita',
    text: 'Tu e {name} cominciate a frequentarvi.',
    note: 'Si frequenta una persona alla volta.',
    done: 'Tu e {name} avete cominciato a frequentarvi.',
    gone: 'Il trimestre è cambiato e questa persona non c’è più: guarda chi c’è adesso.',
    none: 'In questo momento qui non c’è nessuno da incontrare.',
    traits: 'A prima vista',
  },

  // Children
  child: { m: 'Tuo figlio', f: 'Tua figlia' } satisfies BySex,
  /** Of a brother, a sister, a cousin: {relation} in a word. */
  ofYours: { m: 'Tuo {relation}', f: 'Tua {relation}' } satisfies BySex,
  /** On the wall, apart: who has grown and left. */
  away: 'Per conto loro', wedTo: 'Con {name}',
  thinks: 'Che cosa pensa di te', reasons: 'Leggi perché',
  withParent: 'Con {name}',
  wish: {
    tab: 'Avere un figlio',
    title: 'Avere un figlio',
    /** Of who is not married: a child comes by adoption alone. */
    alone: { tab: 'Adottare un bambino', title: 'Adottare un bambino', lead: 'Chi arriva con un’adozione porta talenti tutti suoi. Nel gioco un figlio nasce solo da chi è sposato.' },
    lead: 'Un figlio può nascere, o arrivare con un’adozione. Somiglierà a chi lo mette al mondo; chi arriva con l’adozione porta talenti tutti suoi.',
    born: 'Aspettare un figlio',
    /** Why none may be born to the two: of two women or two men, and of a mother who is too old. */
    never: 'Insieme non potete averne: potete adottare.', noMore: 'Un figlio non può più nascere: potete adottare.',
    /** On the wall, as long as they hope for one. */
    waiting: 'Dal {date} sperate in un figlio.',
    on: 'Tu e {name} vorreste un figlio. Può nascere non prima di nove mesi da quando lo avete deciso, e può volerci di più.',
    off: 'Se lo volete, tu e {name} potete provare ad avere un figlio.',
    start: 'Provate ad avere un figlio', stop: 'Non provate più',
    startText: 'Da oggi tu e {name} provate ad avere un figlio.', stopText: 'Tu e {name} non provate più ad avere un figlio.',
    startNote: 'Un figlio costa ogni mese, secondo il tuo tenore di vita, più la scuola.',
    startDone: 'Avete deciso: vorreste un figlio.', stopDone: 'Avete deciso di non provare più.',
    adopt: 'Adottare', adoptLead: 'Quest’anno questi bambini cercano una famiglia. Le spese per adottare sono {sum}, una volta sola.',
    adoptOne: { m: 'Adotta {name}', f: 'Adotta {name}' } satisfies BySex,
    adoptText: { m: '{name} entra nella tua famiglia: sarà tuo figlio.', f: '{name} entra nella tua famiglia: sarà tua figlia.' } satisfies BySex,
    adoptNote: 'Le spese dell’adozione si pagano una volta sola. Nessuno conosce ancora i suoi talenti.',
    adoptDone: '{name} è a casa.',
    adoptCost: 'Spese dell’adozione',
    gone: 'L’anno è cambiato: guarda chi cerca una famiglia adesso.',
    none: 'Quest’anno non ci sono altri bambini che cercano una famiglia.',
  },
  naming: {
    title: 'Il nome', label: 'Oppure un altro', action: 'Dai questo nome', keepIt: 'Va bene {name}',
    text: 'Puoi dargli un altro nome fino al {date}.', textF: 'Puoi darle un altro nome fino al {date}.',
    proposal: 'Si chiamerà {name}.', done: 'Si chiama {name}.', keep: 'Se non scegli, resta {name}.',
  },
  like: {
    title: 'Com’è',
    none: 'È ancora presto per dire com’è.',
    words: {
      careful: { m: 'Gli piace contare e mettere in ordine', f: 'Le piace contare e mettere in ordine' }, sociable: { m: 'Cerca sempre compagnia', f: 'Cerca sempre compagnia' },
      curious: { m: 'Vuole sapere come funzionano le cose', f: 'Vuole sapere come funzionano le cose' }, handy: { m: 'Gli piace fare le cose con le mani', f: 'Le piace fare le cose con le mani' }, leader: { m: 'Gli piace guidare i giochi', f: 'Le piace guidare i giochi' },
    } satisfies Record<ChildWord, BySex>,
    stars: 'Crescendo si capirà meglio che cosa sa fare.',
  },
  school: {
    title: 'Scuola',
    names: { state: 'Scuola pubblica', private: 'Scuola privata', abroad: 'Scuola all’estero' } satisfies Record<SchoolId, string>,
    help: {
      state: 'Impara al suo passo.', private: 'Una parte del suo talento si vede prima.', abroad: 'Il suo talento si vede prima che altrove.',
    } satisfies Record<SchoolId, string>,
    free: 'Gratuita', year: '{sum} l’anno', now: 'Oggi: {name}, dal {date}.',
    tooYoung: 'È ancora presto per la scuola.', from: 'Dal {date}: {name}.', begins: 'Comincia il {date}.', keepsFirst: 'Se non scegli, andrà alla scuola pubblica.',
    /** At any other time only to one that costs less. */
    change: 'Cambia scuola', changeHelp: 'Può passare solo a una scuola che costa meno. Per tornare a una più cara bisogna aspettare la prossima scelta.',
    choose: 'Scegli: {name}',
    pays: { them: 'La paga {name}, con la sua parte di eredità. Se non basta e scegli una scuola che costa, la paghi tu.', you: 'La paghi tu.' },
    text: '{name}: {school}.', note: 'La scuola cambia quanto del suo talento si vede da giovane, non quanto ne ha.', done: '{name}: {school}.',
    cost: 'Costo', keeps: 'Se non scegli, resta alla scuola di oggi.',
  },
  studies: {
    title: 'Dopo la scuola', lead: 'Finita la scuola può studiare ancora, oppure cominciare subito a lavorare.',
    now: '{studies}, fino al {date}.', years: '{n} anni', yearsNone: 'Subito al lavoro', free: 'Gratis',
    text: '{name}: {studies}.', note: 'Si paga tutto subito. L’ambito dice che cosa imparerà di più.', done: '{name}: {studies}.', cost: 'Costo di tutti gli anni',
    choose: 'Scegli: {studies}',
    wished: { m: 'È quello che vorrebbe lui.', f: 'È quello che vorrebbe lei.' } satisfies BySex, notWished: { m: 'Lui preferirebbe altro, e se lo ricorderà.', f: 'Lei preferirebbe altro, e se lo ricorderà.' } satisfies BySex,
    field: 'Ambito', keeps: 'Se non scegli, va avanti come decide da sé.',
  },
  mentor: {
    title: 'Chi gli fa da maestro', titleF: 'Chi le fa da maestro',
    now: '{name} segue i suoi progressi.',
    lead: 'Può imparare da qualcuno che conosci e che ha stima di te.',
    noneToAsk: 'Per ora nessuno di quelli che conosci può farlo. Serve qualcuno che abbia stima di te e che sappia molto in un campo.',
    choose: 'Chiedi a {name}', ability: 'Insegna: {ability}', text: '{name} seguirà {child}.', note: 'Imparerà un po’ di più in quel campo. Si può cambiare.', done: '{name} segue {child}.',
    stop: 'Basta lezioni con {name}', stopText: '{name} non seguirà più {child}.', stopDone: '{child} non ha più un maestro.',
  },
  work: {
    title: 'Un posto in una tua azienda',
    lead: 'Puoi dare un incarico dove hai la maggioranza o guidi tu. Lo stipendio è quello di chiunque altro, e si può trattare.',
    none: 'Oggi non c’è un posto che tu possa dare. Serve un’azienda che guidi, o di cui hai più di metà, con un posto libero.',
    early: 'È presto per questo posto: imparerà in fretta, ma l’azienda ne risentirà. Se ci sono altri dirigenti, ci resteranno male.',
    voted: 'Non decidi da solo: serve un voto.',
    tooGood: '{name} è troppo in gamba per questi posti, e non accetterebbe nemmeno da te: {posts}.', tooGoodPost: '{role} ({company})',
    unwanted: 'Avrebbe voluto un’altra vita: accetterà, ma se lo ricorderà.',
    pay: '{sum} al mese', choose: 'Dai questo incarico', chooseName: 'Dai questo incarico: {role}, {company}',
    text: '{name}: {role} di {company}.', done: 'Hai dato l’incarico a {name}.', doneVoted: 'Hai proposto {name}: ora serve un voto.', cost: 'Stipendio',
  },
  /** On the card of a relative. */
  toYou: 'Per te: {relation}',
  /** What the family is up to, when there is nothing to decide. */
  days: {
    title: 'I giorni della famiglia', doing: 'Che cosa fa ognuno', birthdays: 'Compleanni', happened: 'Che cosa è successo',
    school: { state: 'Va alla scuola pubblica.', private: 'Va alla scuola privata.', abroad: 'Va a scuola all’estero.' } satisfies Record<SchoolId, string>,
    studies: 'Studia {field}: finisce il {date}.', mentor: 'Impara anche da {name}.',
    post: '{role}, {company}.', noPost: 'Lavora per conto suo.',
    turns: 'compie {n} anni', turnsOne: 'compie un anno', turnMine: 'compi {n} anni', today: 'oggi', tomorrow: 'domani', inDays: 'fra {n} giorni',
  },
  card: 'Apri la scheda',
  pick: 'Scegli',

  // Health
  health: {
    title: 'Salute', well: 'Stai bene.',
    names: { tired: 'Stanchezza', ailment: 'Un acciacco', mild: 'Una malattia non grave', serious: 'Una malattia grave', lastStretch: 'Condizioni molto gravi' } satisfies Record<ConditionId, string>,
    since: 'dal {date}', attention: 'Ti toglie {points} di attenzione.',
    advice: { tired: 'Fai più di quanto si può: rallentare aiuta.', ailment: null, mild: null, serious: null, lastStretch: null } satisfies Record<ConditionId, string | null>,
    care: 'Cure', cares: { 0: 'Cure ordinarie', 1: 'Specialisti', 2: 'I migliori centri' } satisfies Record<Care, string>, free: 'Senza costi', month: '{sum} al mese',
    careText: '{name}: {care}.', careTextMine: 'Per te: {care}.', /** What it buys: more chances; and of the player to heal sooner too. */
    buys: {
      both: 'Con cure migliori hai più probabilità di guarire, ma nessuna certezza; e se guarisci, guarisci prima. Conta ogni mese di cure, non solo l’ultimo.',
      odds: 'Con cure migliori ha più probabilità di guarire, ma nessuna certezza. Conta ogni mese di cure, non solo l’ultimo.',
    },
    takes: 'Ti toglie {points}', takesNone: 'Non ti toglie attenzione',
    rest: { on: 'Stai lavorando meno, e questo ti aiuta a guarire prima.', off: 'Guarisci prima anche se lavori meno: con non più di {points} di attenzione impegnati. Non costa niente.' },
    /** Of the last stretch, at home and of the player. */
    last: 'Non c’è più niente da comprare. Si può passare il tempo insieme.', lastMine: 'Non c’è più niente da comprare. È il momento di stare con chi ami.', careDone: 'Le cure sono cambiate.', now: 'Oggi',
    choose: 'Scegli: {care}', keeps: 'Se non scegli, restano le cure ordinarie.',
    /** Of who lives elsewhere. */
    apartNote: 'Si cura da sé. Dalla sua scheda puoi chiedere di passare del tempo insieme.',
    goTo: 'Vai alla scheda',
  },

  // What it costs
  costs: {
    title: 'Le spese di casa', lead: 'ogni mese', own: 'Il tuo tenore di vita', spouse: 'La vita in due', children: 'I figli', schools: 'Le scuole', care: 'Le cure', house: 'La casa di famiglia', profile: 'Chi cura il tuo profilo', total: 'In tutto', month: '{sum} al mese',
    change: 'Cambia tenore di vita', comesIn: 'Entrano', goesOut: 'Escono',
  },

  // The tree
  tree: {
    label: 'Albero di famiglia', help: 'Muoviti con le frecce: su verso i genitori, giù verso i figli.',
    ownOf: 'L’albero di {name}', back: 'Torna al tuo albero', own: 'Il suo albero', open: 'Apri il ramo', close: 'Chiudi il ramo', more: 'Ha altri parenti',
    born: 'nel {year}', bornIn: { m: 'Nato nel {year}', f: 'Nata nel {year}' } satisfies BySex, lived: '{born}–{died}', only: 'Qui la famiglia comincia da te.', failed: 'Di questa persona non si conoscono parenti.',
    dead: { m: 'Morto nel {year}', f: 'Morta nel {year}' } satisfies BySex, unknown: 'Un parente',
  },
};
