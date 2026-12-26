/**
 * What a trait means to the player: of their own, said to them, and only what it does to somebody who decides for themself; and of
 * another, what to expect from them. The words for everybody are in traits.ts: here are those that speak to who plays.
 */
import type { TraitId } from '../engine/types';
import { traitText } from './traits';

/** `old`: in a game begun before traits, where abilities do not come from them. */
interface Mine { good: string; bad: string; old?: { good?: string; bad?: string } }

/** What being easy to like or not does (it moves what others think of the player, and that the rest), and what keeping people or not does to whoever leads: said in the same words of every trait that does it. */
const STAY = 'Nelle aziende che guidi la squadra resta a lungo.', GO = 'Nelle aziende che guidi la squadra si scioglie più in fretta.';
const LIKED = 'Chi ti conosce pensa di te un po’ meglio: per questo resta di più, e ti dice sì più volentieri.';
const DISLIKED = 'Chi ti conosce pensa di te un po’ peggio: per questo resta di meno, e ti dice sì meno volentieri.';

const mine: Record<TraitId, Mine> = {
  visionario: { good: 'Le aziende giovani che guidi crescono più in fretta.', bad: 'Le aziende che guidi spendono di più.' },
  metodico: { good: 'Le aziende che guidi spendono meno.', bad: 'Le aziende giovani che guidi crescono più piano.' },
  prudente: {
    good: 'Quando un imprevisto va male perdi meno, e sei più forte in Finanza.', bad: 'Quando un imprevisto va bene guadagni meno, e sei più debole in Commerciale.',
    old: { good: 'Quando un imprevisto va male perdi meno.', bad: 'Quando un imprevisto va bene guadagni meno.' },
  },
  temerario: {
    good: 'Quando un imprevisto va bene guadagni di più, e sei più forte in Commerciale.', bad: 'Quando un imprevisto va male perdi di più, e sei più debole in Finanza.',
    old: { good: 'Quando un imprevisto va bene guadagni di più.', bad: 'Quando un imprevisto va male perdi di più.' },
  },
  carismatico: { good: 'La tua fama cresce più in fretta.', bad: 'I tuoi insuccessi fanno rumore, e la fama ne risente di più.' },
  schivo: { good: 'I tuoi insuccessi pesano poco sulla fama.', bad: 'La tua fama cresce più piano.' },
  studioso: { good: 'Impari più in fretta.', bad: 'Quando tratti un prezzo, ottieni di meno.' },
  istintivo: { good: 'Quando tratti un prezzo, ottieni di più.', bad: 'Impari più piano.' },
  // What they do is kept in mind for longer, or for less, whether it was good or bad: one half on each side.
  leale: {
    good: 'Nelle aziende che guidi la squadra resta a lungo, e il bene che fai si ricorda più a lungo.', bad: 'Sei più debole in Commerciale, e anche i torti che fai si ricordano più a lungo.',
    old: { bad: 'Anche i torti che fai si ricordano più a lungo.' },
  },
  spregiudicato: {
    good: 'Sei più forte in Commerciale, e i torti che fai si dimenticano prima.', bad: 'Nelle aziende che guidi la squadra si scioglie più in fretta, e anche il bene che fai si dimentica prima.',
    old: { good: 'I torti che fai si dimenticano prima.' },
  },
  paziente: {
    good: 'Quando tratti un prezzo ottieni un po’ di più, e sei più forte in Operazioni.', bad: 'Aspetti di più le risposte e ricevi meno offerte per le tue azioni, e sei più debole in Prodotto.',
    old: { good: 'Quando tratti un prezzo ottieni un po’ di più.', bad: 'Aspetti di più le risposte e ricevi meno offerte per le tue azioni.' },
  },
  impaziente: {
    good: 'Hai risposte più in fretta e ricevi più offerte per le tue azioni, e sei più forte in Prodotto.', bad: 'Quando tratti un prezzo ottieni un po’ di meno, e sei più debole in Operazioni.',
    old: { good: 'Hai risposte più in fretta e ricevi più offerte per le tue azioni.', bad: 'Quando tratti un prezzo ottieni un po’ di meno.' },
  },
  generoso: { good: LIKED, bad: 'Le aziende che guidi spendono di più.' },
  avido: { good: 'Le aziende che guidi spendono meno.', bad: DISLIKED },
  diplomatico: {
    good: 'Sei più forte in Commerciale, e chi ti conosce pensa di te un po’ meglio.', bad: 'Sei più debole in Operazioni.',
    old: { good: LIKED, bad: 'Fatichi a farti rispettare.' },
  },
  schietto: {
    good: 'Sei più forte in Operazioni.', bad: 'Sei più debole in Commerciale, e chi ti conosce pensa di te un po’ peggio.',
    old: { good: 'Dici sempre quello che pensi.', bad: DISLIKED },
  },
  ambizioso: { good: 'Sei più forte in Commerciale.', bad: GO, old: { good: 'Punti sempre più in alto.' } },
  appagato: { good: STAY, bad: 'Sei più debole in Commerciale.', old: { bad: 'Ti accontenti di quello che hai.' } },
  instancabile: { good: 'Reggi meglio tanti incarichi insieme.', bad: DISLIKED },
  conviviale: { good: LIKED, bad: 'Reggi peggio tanti incarichi insieme.' },
  perfezionista: { good: 'Nelle aziende che guidi il prodotto migliora di più.', bad: 'Le aziende che guidi spendono di più.' },
  pragmatico: { good: 'Le aziende che guidi spendono meno.', bad: 'Nelle aziende che guidi il prodotto migliora di meno.' },
  negoziatore: { good: 'Quando tratti un prezzo, ottieni di più.', bad: DISLIKED },
  accomodante: { good: LIKED, bad: 'Quando tratti un prezzo, ottieni di meno.' },
  accentratore: {
    good: 'Te la cavi anche dove manca qualcuno, e sei più forte in Operazioni.', bad: 'Da una buona squadra ottieni di meno.', old: { good: 'Te la cavi anche dove manca qualcuno.' },
  },
  delegante: {
    good: 'Da una buona squadra ottieni di più.', bad: 'Soffri gli incarichi rimasti vuoti, e sei più debole in Operazioni.', old: { bad: 'Soffri gli incarichi rimasti vuoti.' },
  },
  creativo: { good: 'Sei molto più forte in Prodotto, e più forte in Commerciale.', bad: 'Sei molto più debole in Finanza.' },
  analitico: { good: 'Sei molto più forte in Finanza, e più forte in Operazioni.', bad: 'Sei molto più debole in Commerciale.' },
  temprato: {
    good: 'Sei più forte in Guida, e gli insuccessi pesano meno sulla tua fama.', bad: 'Sei più debole in Commerciale, e anche i successi ti danno meno fama.',
    old: { good: 'Gli insuccessi pesano meno sulla tua fama.', bad: 'Anche i successi ti danno meno fama.' },
  },
  disilluso: {
    good: 'Quando tratti un prezzo ottieni di più, e sei più forte in Finanza.', bad: 'Dalla squadra ottieni di meno, e sei più debole in Guida.',
    old: { good: 'Quando tratti un prezzo, ottieni di più.', bad: 'Dalla squadra ottieni di meno.' },
  },
  ispirato: {
    good: 'Impari più in fretta, le aziende giovani che guidi crescono di più, e sei più forte in Prodotto.', bad: 'Reggi peggio tanti incarichi insieme, e sei più debole in Operazioni.',
    old: { good: 'Le aziende giovani che guidi crescono più in fretta.', bad: 'Reggi peggio tanti incarichi insieme.' },
  },
};

/** Null for a trait of a later game. */
export function myTraitText(id: TraitId, sex: 'm' | 'f', reach: 'world' | 'player' = 'world'): { name: string; good: string; bad: string } | null {
  const words = traitText(id, sex, reach);
  if (words === null || !Object.hasOwn(mine, id)) return words;
  const { good, bad, old } = mine[id]!;
  return { name: words.name, good, bad, ...(reach === 'player' && old) };
}

/** What to expect from somebody with that trait. Only of games where traits count for everybody. */
const forYou: Record<TraitId, string> = {
  visionario: 'Se guida una tua azienda ancora giovane, aspettati una crescita più veloce e conti più tirati.',
  metodico: 'Se guida una tua azienda, i conti reggono meglio; ma finché è giovane cresce più piano.',
  prudente: 'Quando vota, dice sì meno facilmente alle scelte rischiose: per esempio a comprare un’altra azienda.',
  temerario: 'Quando vota, dice sì più facilmente alle scelte rischiose: per esempio a comprare un’altra azienda.',
  carismatico: 'Alla guida di una tua azienda la sua fama può crescere in fretta. E può calare altrettanto in fretta.',
  schivo: 'Se qualcosa va storto la sua fama ne esce quasi intera. Ma per diventare un nome noto ci mette molto.',
  studioso: 'Se tratti un prezzo con chi è così, parti un po’ avvantaggiato.',
  istintivo: 'Se tratti un prezzo con chi è così, parti un po’ svantaggiato.',
  leale: 'Se lavora per una tua azienda, è più difficile che se ne vada. Se la guida, anche la squadra resta. E ricorda a lungo quello che fai, nel bene e nel male.',
  spregiudicato: 'Se lavora per una tua azienda, se ne va più facilmente di altri. Se la guida, la squadra dura meno. E dimentica presto quello che fai, nel bene e nel male.',
  paziente: 'Quando vota su un prezzo, preferisce aspettare che sia buono.',
  impaziente: 'Quando vota su un prezzo, dice sì prima di altri. Ma a te non vende per meno di quanto crede giusto.',
  generoso: 'Alla guida di una tua azienda spende di più, ma la squadra resta un po’ più a lungo.',
  avido: 'Alla guida di una tua azienda spende meno, ma la squadra resta un po’ meno.',
  diplomatico: 'Rende di più dove c’è da vendere che dove c’è da far funzionare le cose.',
  schietto: 'Rende di più dove c’è da far funzionare le cose che dove c’è da vendere.',
  ambizioso: 'Se lavora per una tua azienda, se ne va più facilmente di altri. Se la guida, la squadra dura meno.',
  appagato: 'Se lavora per una tua azienda, è più difficile che se ne vada. Se la guida, anche la squadra resta.',
  instancabile: 'Se ha già altri incarichi, ne risente un po’ meno di altri.',
  conviviale: 'Se ha già altri incarichi, ne risente un po’ più di altri.',
  perfezionista: 'Alla guida di una tua azienda migliora il prodotto, ma fa salire le spese.',
  pragmatico: 'Alla guida di una tua azienda fa scendere le spese, ma il prodotto migliora meno.',
  negoziatore: 'Se tratti un prezzo con chi è così, parti un po’ svantaggiato.',
  accomodante: 'Se tratti un prezzo con chi è così, parti un po’ avvantaggiato.',
  accentratore: 'Va bene per un’azienda dove mancano dirigenti; una squadra completa la sfrutta meno di altri.',
  delegante: 'Rende al meglio con una squadra completa: se mancano dirigenti, va peggio di altri.',
  creativo: 'Meglio a capo del prodotto o delle vendite che della finanza.',
  analitico: 'Meglio a capo della finanza o delle operazioni che delle vendite.',
  temprato: 'Un insuccesso non rovina la sua fama, e un successo non la fa volare.',
  disilluso: 'Se tratti un prezzo con chi è così, parti un po’ svantaggiato. E da una squadra ottiene meno di altri.',
  ispirato: 'Alla guida di una tua azienda giovane può farla correre. Ma con troppi incarichi insieme rende meno.',
};
export const traitForYou = (id: TraitId): string | null => (Object.hasOwn(forYou, id) ? forYou[id]! : null);
