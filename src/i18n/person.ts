/** What the player reads on the card of a person: family, what they own, their life. */
import type { LifeKind } from '../engine/viewTypes';

/** {name} is a company; {n} an age or, for fame, «3,5 stelle». */
const life: Record<LifeKind, string> = {
  born: 'Nasce',
  ceo: 'Diventa amministratore delegato di {name}',
  led: 'Guida un’azienda per la prima volta',
  chair: 'Assume la presidenza di {name}',
  director: 'Entra nel consiglio di {name}',
  exec: 'Entra fra i dirigenti di {name}',
  founded: 'Fonda {name}',
  foundedLed: 'Fonda {name}, e la guida',
  event: '«{name}»',
  studied: 'Finisce un corso: {name}',
  trait: 'Il suo carattere cambia: {name}',
  left: 'Lascia l’incarico in {name}',
  leftSeat: 'Lascia il consiglio di {name}',
  listed: 'Porta in borsa {name}',
  soldOut: 'Vende le ultime quote di {name}',
  sold: 'Vende le prime quote di {name}',
  bought: 'Compra le prime quote di {name}',
  takenOver: '{name} viene venduta',
  closed: '{name} chiude',
  bankrupt: 'Vede fallire {name}',
  fame: 'La sua fama arriva a {n}',
  friend: 'Nasce l’amicizia con {name}',
  rival: 'Comincia la rivalità con {name}',
  peace: 'Finisce la rivalità con {name}',
  mentor: 'Impara il mestiere da {name}',
  pupil: 'Insegna il mestiere a {name}',
  wed: 'Si sposa con {name}',
  parted: 'Si separa da {name}',
  child: 'Ha un figlio o una figlia: {name}',
  ill: 'Affronta una malattia grave',
  died: 'Muore a {n} anni',
};

const myLife: Record<LifeKind, string> = {
  born: 'Nasci',
  ceo: 'Diventi amministratore delegato di {name}',
  led: 'Guidi un’azienda per la prima volta',
  chair: 'Assumi la presidenza di {name}',
  director: 'Entri nel consiglio di {name}',
  exec: 'Entri fra i dirigenti di {name}',
  founded: 'Fondi {name}',
  foundedLed: 'Fondi {name}, e la guidi tu',
  event: '«{name}»',
  studied: 'Finisci un corso: {name}',
  trait: 'Il tuo carattere cambia: ora sei anche {name}',
  left: 'Lasci l’incarico in {name}',
  leftSeat: 'Lasci il consiglio di {name}',
  listed: '{name} entra in borsa',
  soldOut: 'Vendi le ultime quote di {name}',
  sold: 'Vendi le prime quote di {name}',
  bought: 'Compri le prime quote di {name}',
  takenOver: '{name} viene venduta',
  closed: '{name} chiude',
  bankrupt: 'Vedi fallire {name}',
  fame: 'La tua fama arriva a {n}',
  friend: 'Nasce l’amicizia con {name}',
  rival: 'Comincia la rivalità con {name}',
  peace: 'Finisce la rivalità con {name}',
  mentor: 'Impari il mestiere da {name}',
  pupil: 'Insegni il mestiere a {name}',
  wed: 'Sposi {name}',
  parted: 'Ti separi da {name}',
  child: 'Diventi genitore di {name}',
  ill: 'Affronti una malattia grave',
  died: 'Muori a {n} anni',
};

/** Of a post they have left, where it is known which. */
const leftPost = { ceo: 'Lascia la guida di {name}', cLevel: 'Lascia il posto di dirigente in {name}' };
const myLeftPost = { ceo: 'Lasci la guida di {name}', cLevel: 'Lasci il posto di dirigente in {name}' };

export const personCard = {
  mine: 'La tua scheda',
  /** The character: of others only what has been discovered. */
  traits: {
    title: 'Carattere',
    titleMine: 'Il tuo carattere',
    /** What to expect from them. */
    forYou: 'Per te',
    unknown: 'Non lo conosci ancora abbastanza: il carattere di una persona si scopre frequentandola.',
    more: 'C’è altro da scoprire: il carattere di una persona si conosce frequentandola.',
    how: 'Di chi lavora con te o siede nel tuo stesso consiglio scopri subito un tratto, e poi uno in più ogni anno. Di chi è famoso il primo lo conoscono tutti.',
    /** In a game begun before traits. */
    oldGame: 'In questa partita il carattere conta solo in ciò che riguarda te e le aziende che guidi. Non cambia quello che le persone sanno fare.',
    none: 'Non hai ancora scelto il tuo carattere.',
  },
  origin: 'Vieni da: {place}. Famiglia: {family}.',
  originTrade: 'Vieni da: {place}. Famiglia: {family}. Mestiere imparato in casa: {trade}.',
  familyFriend: 'Conoscente di famiglia',
  familyFriendHelp: 'Conosce la tua famiglia da anni.',
  contacts: {
    title: 'I conoscenti di famiglia',
    lead: 'Conoscono la tua famiglia da anni e lavorano ai vertici di qualche azienda. Di ognuno conosci già un tratto del carattere.',
  },
  /** For who began a game before characters. */
  choose: {
    title: 'Dai un volto e un carattere al tuo personaggio',
    lead: 'Questa partita è cominciata prima che le persone avessero un carattere. Puoi scegliere il tuo adesso, o quando vuoi, o mai: la partita va avanti lo stesso.',
    still: 'Quello che sai fare e il mondo restano come sono: il carattere conta solo in ciò che fai tu, da oggi in poi.',
    /** What else the choice begins. */
    begins: 'Da quel giorno chi conosci si fa un’idea di te, e se la ricorda. E ti succederanno cose che non riguardano gli affari: il gioco si ferma per dirtelo, ma puoi chiedergli di non farlo.',
    open: 'Scegli volto e carattere',
    close: 'Non adesso',
    face: 'Il tuo volto',
    traits: 'Il tuo carattere',
    confirm: 'Vuoi essere così?',
    text: 'Si sceglie una volta sola: poi volto e carattere non si cambiano più. Da oggi chi conosci si fa un’idea di te, e ti succederanno cose che non riguardano gli affari.',
    missing: 'Scegli almeno {least} tratti.',
    act: 'Conferma volto e carattere',
    done: 'Ora il tuo personaggio ha un volto e un carattere.',
    short: 'Il tuo personaggio può avere un volto e un carattere.',
    toCharacter: 'Vai al personaggio',
    hide: 'Non mostrarlo più',
  },
  family: 'Famiglia {name}',
  relatives: 'Parenti',
  noRelatives: 'Non si conoscono suoi parenti.',
  noRelativesMine: 'Non hai parenti conosciuti.',
  /** By who the relative is. */
  tie: {
    m: { parent: 'padre', partner: 'marito', child: 'figlio', relative: 'stessa famiglia' },
    f: { parent: 'madre', partner: 'moglie', child: 'figlia', relative: 'stessa famiglia' },
  },
  dead: 'non è più in vita',
  moreRelatives: 'Mostra gli altri {n}',
  star: '1 stella',
  stars: '{n} stelle',
  /** The first post, in the line under the name. */
  post: '{role}, {company}',
  morePosts: 'e altri {n} incarichi',
  morePostsOne: 'e un altro incarico',
  wealth: 'Patrimonio stimato',
  wealthMine: 'Il tuo patrimonio',
  wealthHelp: 'Quello che si può capire da fuori: soldi e quote, al valore di oggi. È una stima. Si conosce solo per le prime cento persone della classifica.',
  /** Of who is not in the league table. */
  wealthShares: 'Valore delle sue quote',
  wealthSharesHelp: 'Quanto valgono oggi le quote che tutti possono conoscere: è una stima. Quanti soldi abbia non è noto: il patrimonio si conosce solo per le prime cento persone della classifica.',
  wealthUnknown: 'Non è noto',
  owns: 'Che cosa possiede',
  ownsMine: 'Che cosa possiedi',
  ownsHelp: 'Solo le quote che tutti possono conoscere',
  ownsNothing: 'Non risultano sue quote in nessuna azienda.',
  ownsNothingMine: 'Non hai quote in nessuna azienda.',
  /** A stake that is only estimated. */
  between: 'tra {low} e {high}',
  /** Of one that may be next to nothing. */
  upTo: (high: string) => `fino ${/^0/.test(high) ? 'allo ' : /^(1|8|11|8\d)\D/.test(high) ? 'all’' : 'al '}${high}`,
  lifeTitle: 'La sua vita, anno per anno',
  lifeTitleMine: 'La tua vita, anno per anno',
  life,
  myLife,
  leftPost,
  myLeftPost,
  /** A company of which not even the name is left. */
  forgotten: 'un’azienda di cui non resta il nome',
  /** What is told of the others, and what is not. */
  lifeHelp: 'Qui si leggono le aziende fondate, quelle portate in borsa e gli incarichi da amministratore delegato, da presidente e da dirigente: solo nelle aziende importanti o in quelle dove hai avuto quote.',
  lifeUnknown: 'Non c’è altro da raccontare: qui si leggono le aziende fondate, quelle portate in borsa e gli incarichi più alti, solo nelle aziende importanti o in quelle dove hai avuto quote.',
  /** Of who has the name of a real person. */
  toldFrom: 'Prima del {year} il gioco non racconta niente.',
  earlier: 'Mostra i {n} fatti di prima',
  lifeUnknownMine: 'La tua storia comincia adesso: i fatti importanti si leggeranno qui.',
} as const;
