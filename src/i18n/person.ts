/** What the player reads on the card of a person: family, what they own, their life. */
import type { LifeKind } from '../engine/viewTypes';

/** {name} is a company; {n} an age or, for fame, «3,5 stelle». */
const life: Record<LifeKind, string> = {
  born: 'Nasce',
  ceo: 'Diventa amministratore delegato di {name}',
  chair: 'Assume la presidenza di {name}',
  director: 'Entra nel consiglio di {name}',
  exec: 'Entra fra i dirigenti di {name}',
  founded: 'Fonda {name}',
  left: 'Lascia l’incarico in {name}',
  leftSeat: 'Lascia il consiglio di {name}',
  listed: '{name} entra in borsa',
  sold: 'Vende le prime quote di {name}',
  bought: 'Compra le prime quote di {name}',
  takenOver: '{name} viene venduta',
  closed: '{name} chiude',
  bankrupt: 'Vede fallire {name}',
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
  left: 'Lasci l’incarico in {name}',
  leftSeat: 'Lasci il consiglio di {name}',
  listed: '{name} entra in borsa',
  sold: 'Vendi le prime quote di {name}',
  bought: 'Compri le prime quote di {name}',
  takenOver: '{name} viene venduta',
  closed: '{name} chiude',
  bankrupt: 'Vedi fallire {name}',
  fame: 'La tua fama arriva a {n}',
  died: 'Muori a {n} anni',
};

export const personCard = {
  mine: 'La tua scheda',
  family: 'Famiglia {name}',
  relatives: 'Parenti',
  noRelatives: 'Non si conoscono suoi parenti.',
  noRelativesMine: 'Non hai parenti conosciuti.',
  tie: { parent: 'genitore', partner: 'coniuge', child: 'figlio o figlia', relative: 'stessa famiglia' },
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
  /** A company of which not even the name is left. */
  forgotten: 'un’azienda di cui non resta il nome',
  /** What is told of the others, and what is not. */
  lifeHelp: 'Qui si leggono solo gli incarichi da amministratore delegato e da dirigente, nelle aziende importanti o in quelle dove hai avuto quote.',
  lifeUnknown: 'Non c’è altro da raccontare: qui si leggono solo gli incarichi da amministratore delegato e da dirigente, nelle aziende importanti o in quelle dove hai avuto quote.',
  /** Of who has the name of a real person. */
  toldFrom: 'Prima del {year} il gioco non racconta niente.',
  earlier: 'Mostra i {n} fatti di prima',
  lifeUnknownMine: 'La tua storia comincia adesso: i fatti importanti si leggeranno qui.',
} as const;
