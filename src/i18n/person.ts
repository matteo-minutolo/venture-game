/** What the player reads on the card of a person: family, what they own, their life. */

/** Something that happened in a life and that everybody could see. */
export type LifeKind =
  | 'born' | 'ceo' | 'chair' | 'director' | 'exec' | 'founded' | 'left' | 'listed' | 'sold' | 'bought' | 'bankrupt' | 'richest' | 'fame' | 'died';

/** {name} is a company; {n} an age, a place in the ranking or, for fame, «3,5 stelle». */
const life: Record<LifeKind, string> = {
  born: 'Nasce',
  ceo: 'Diventa amministratore delegato di {name}',
  chair: 'Assume la presidenza di {name}',
  director: 'Entra nel consiglio di {name}',
  exec: 'Entra fra i dirigenti di {name}',
  founded: 'Fonda {name}',
  left: 'Lascia {name}',
  listed: 'Porta in borsa {name}',
  sold: 'Vende {name}',
  bought: 'Compra {name}',
  bankrupt: 'Vede fallire {name}',
  richest: 'Sale al numero {n} fra le persone più ricche',
  fame: 'La sua fama arriva a {n}',
  died: 'Muore a {n} anni',
};

const myLife: Record<LifeKind, string> = {
  born: 'Nasci',
  ceo: 'Diventi amministratore delegato di {name}',
  chair: 'Assumi la presidenza di {name}',
  director: 'Entri nel consiglio di {name}',
  exec: 'Entri fra i dirigenti di {name}',
  founded: 'Fondi {name}',
  left: 'Lasci {name}',
  listed: 'Porti in borsa {name}',
  sold: 'Vendi {name}',
  bought: 'Compri {name}',
  bankrupt: 'Vedi fallire {name}',
  richest: 'Sali al numero {n} fra le persone più ricche',
  fame: 'La tua fama arriva a {n}',
  died: 'Muori a {n} anni',
};

export const personCard = {
  family: 'Famiglia {name}',
  relatives: 'Parenti',
  noRelatives: 'Non si conoscono suoi parenti.',
  noRelativesMine: 'Non hai parenti conosciuti.',
  tie: { relative: 'stessa famiglia' },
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
  wealthHelp: 'Quello che si può capire da fuori: soldi e quote, al valore di oggi. È una stima.',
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
  /** A company of which not even the name is left. */
  forgotten: 'un’azienda di cui non resta il nome',
  lifeUnknown: 'Della sua vita non si conosce ancora nessun fatto importante.',
  lifeUnknownDead: 'Della sua vita non è rimasto nessun fatto importante.',
  lifeUnknownMine: 'La tua storia comincia adesso: i fatti importanti si leggeranno qui.',
} as const;
