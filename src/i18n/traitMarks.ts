/**
 * What is said to the player when a trait of theirs has really counted (`TraitMark`): one short line where it happens, and what their
 * character has done in a year. {name} is what they are called for that trait. Said only where there is a mark, so each says for sure
 * what happened, and no more than that. More than one way of saying the same thing, for what happens often.
 */
import type { TraitLine, TraitMark, TraitWhat } from '../engine/marks';
import type { TraitId } from '../engine/types';
import { fmtNumber, fmtMoney } from './format';
import { fill } from './it';
import { traitText } from './traits';

type Way = TraitMark['way'];
type Lines = Partial<Record<Way, readonly string[]>>;

/** Which way fame goes comes from the trait: who makes a noise gains and loses more, who keeps to themself less. */
const said: Partial<Record<TraitWhat, Record<TraitId, Lines>>> = {
  setback: {
    temerario: {
      helped: ['Hai rischiato, da {name}, e ti è andata ancora meglio.', 'Da {name} hai puntato forte: ha reso di più.'],
      hurt: ['Hai rischiato, da {name}: il colpo è stato più duro.', 'Da {name} non ti copri mai le spalle: è costato di più.'],
    },
    prudente: {
      helped: ['Da {name} avevi un piano di riserva: il danno è stato minore.', 'Ti eri coperto le spalle, da {name}: poteva andare peggio.'],
      hurt: ['Da {name} non ti sei fidato fino in fondo: è andata bene, ma poteva rendere di più.', 'Hai tenuto il freno tirato, da {name}: hai guadagnato di meno.'],
    },
  },
  price: {
    negoziatore: { helped: ['Hai tirato sul prezzo, da {name}, e ha funzionato.', 'Da {name} non hai mollato fino all’ultimo euro.'], hurt: ['Stavolta, da {name}, hai tirato troppo la corda.'] },
    istintivo: { helped: ['Hai capito al volo quanto potevi chiedere: da {name}.', 'Hai trattato a naso, da {name}, e ci hai preso.'] },
    disilluso: { helped: ['Non ti incanta più nessuno: da {name} hai trattato meglio.'] },
    paziente: { helped: ['Da {name} hai aspettato il prezzo giusto.', 'Non avevi fretta, da {name}, e si è visto nel prezzo.'] },
    accomodante: {
      hurt: ['Da {name} hai lasciato qualcosa sul tavolo.', 'Non ti piace tirare sul prezzo: da {name} hai ottenuto di meno.'],
      helped: ['Trattare con chi è {name} è un piacere, e stavolta ti è convenuto.'],
    },
    studioso: { hurt: ['Sui libri non si impara a trattare: da {name} hai ottenuto di meno.', 'Avevi tutti i numeri, da {name}, ma non la battuta pronta: il prezzo ne ha risentito.'] },
    impaziente: { hurt: ['Volevi chiudere in fretta, da {name}: il prezzo ne ha risentito.', 'La fretta si paga: da {name} hai ottenuto di meno.'] },
    generoso: { helped: ['Da {name} ti fai voler bene, e nel prezzo si è visto.'] },
    conviviale: { helped: ['Da {name} l’accordo lo hai trovato a tavola: il prezzo ne ha guadagnato.'] },
    diplomatico: { helped: ['Hai trovato le parole giuste, da {name}: il prezzo ne ha guadagnato.'] },
    avido: { hurt: ['Si vedeva che pensavi solo ai soldi, da {name}: non ti sono venuti incontro.'] },
    instancabile: { hurt: ['Da {name} non hai perso tempo in chiacchiere, e non ti sono venuti incontro.'] },
    schietto: { hurt: ['Da {name} hai detto una parola di troppo: il prezzo ne ha risentito.'] },
    leale: { helped: ['Il bene fatto da chi è {name} non si dimentica: il prezzo ne ha guadagnato.'], hurt: ['Da {name} lasci il segno, anche quando fai un torto: il prezzo ne ha risentito.'] },
    spregiudicato: {
      helped: ['Di chi è {name} si dimenticano presto anche i torti: il prezzo ne ha guadagnato.'],
      hurt: ['Di chi è {name} si dimentica presto anche il bene: il prezzo ne ha risentito.'],
    },
  },
  wait: {
    impaziente: { helped: ['Hai messo fretta a tutti, da {name}: la risposta arriva prima.'] },
    paziente: { hurt: ['Sanno che sai aspettare, da {name}: la risposta arriva più tardi.'] },
  },
  offers: {
    impaziente: { helped: ['Si sa che ti piace chiudere in fretta, da {name}: per questo sono venuti da te.'] },
    paziente: { hurt: ['Si sa che non hai fretta, da {name}: qualcuno non si è nemmeno fatto avanti.'] },
  },
  team: {
    leale: { helped: ['Da {name} non lasci indietro nessuno, e chi lavora con te resta.'], hurt: ['Da {name} lasci il segno, anche quando fai un torto: c’è chi non lo ha dimenticato.'] },
    appagato: { helped: ['Con te si lavora in pace, da {name}, e chi c’è resta.'] },
    generoso: { helped: ['Da {name} ti fai voler bene, e chi lavora con te resta.'] },
    conviviale: { helped: ['Con te si sta bene, da {name}, e chi c’è resta.'] },
    accomodante: { helped: ['Metti tutti a loro agio, da {name}, e chi c’è resta.'] },
    diplomatico: { helped: ['Hai trovato le parole giuste, da {name}, e chi c’è resta.'] },
    ambizioso: { hurt: ['Corri sempre verso qualcosa di più grande, da {name}: non tutti ti stanno dietro.'] },
    spregiudicato: { hurt: ['Con chi è {name} nessuno si sente al sicuro: con un altro capo forse restava.'], helped: ['Di chi è {name} si dimenticano presto anche i torti, e chi c’è resta.'] },
    avido: { hurt: ['Da {name} hai pensato prima ai conti che alle persone.'] },
    instancabile: { hurt: ['Il tuo ritmo da {name} non è per tutti.'] },
    negoziatore: { hurt: ['Da {name} tratti anche con chi lavora per te: alla lunga stanca.'] },
    schietto: { hurt: ['Da {name} hai detto una parola di troppo.'] },
  },
  vote: {
    diplomatico: { helped: ['Hai trovato le parole giuste, da {name}: qualcuno ha votato con te per questo.'] },
    generoso: { helped: ['Da {name} ti sei fatto degli amici: qualcuno ha votato con te per questo.'] },
    conviviale: { helped: ['Una cena vale più di una riunione: da {name} hai convinto qualcuno.'] },
    accomodante: { helped: ['Con te si ragiona volentieri, da {name}: qualcuno ha votato con te per questo.'] },
    schietto: { hurt: ['Non l’hai mandata a dire, da {name}: qualcuno ti ha votato contro.'] },
    avido: { hurt: ['Hanno pensato che lo facessi per te: da {name} hai perso dei voti.'] },
    instancabile: { hurt: ['Da {name} non hai trovato il tempo di parlare con tutti: qualcuno ti ha votato contro.'] },
    negoziatore: { hurt: ['Da {name} hai tirato troppo la corda: qualcuno ti ha votato contro.'] },
    leale: {
      helped: ['Il bene fatto da chi è {name} non si dimentica: qualcuno ha votato con te per questo.'],
      hurt: ['Da {name} lasci il segno, anche quando fai un torto: qualcuno ti ha votato contro.'],
    },
    spregiudicato: {
      helped: ['Di chi è {name} si dimenticano presto anche i torti: qualcuno ha votato con te.'],
      hurt: ['Di chi è {name} si dimentica presto anche il bene: qualcuno ti ha votato contro.'],
    },
  },
  fame: {
    carismatico: {
      helped: ['Da {name} sai farti notare: se ne parla di più.', 'La gente ti ascolta: da {name} la tua fama ci guadagna di più.'],
      hurt: ['Da {name} fai notizia anche quando cadi: la fama ne soffre di più.', 'Tutti ti guardavano: da {name} l’insuccesso pesa di più sulla fama.'],
    },
    schivo: {
      helped: ['Da {name} non fai notizia, e stavolta è un bene: la fama ne soffre meno.', 'Se ne parla poco: da {name} te la cavi.'],
      hurt: ['Da {name} hai lasciato la scena agli altri: la fama cresce di meno.', 'Un successo di cui parlano in pochi: sei {name}, e la fama cresce di meno.'],
    },
    temprato: { helped: ['Ne hai viste di peggio: da {name} la fama ne soffre meno.'], hurt: ['Da {name} non festeggi più come una volta: la fama cresce di meno.'] },
  },
  course: {
    studioso: { helped: ['Da {name} hai imparato più di quanto il corso prometteva.'] },
    ispirato: { helped: ['Avevi un maestro in testa, da {name}: hai imparato di più.'] },
    istintivo: { hurt: ['Sui banchi ti annoi, da {name}: hai imparato di meno.'] },
  },
};

/** Of a choice that only who has that trait may take, by how it ended. */
const ownWay: Record<Way, readonly string[]> = {
  helped: ['Hai fatto a modo tuo, da {name}, e ha funzionato.', 'Una scelta da {name}: ti ha dato ragione.', 'Solo chi è {name} ci avrebbe provato, e hai fatto bene.'],
  hurt: ['Hai fatto a modo tuo, da {name}: stavolta non è bastato.', 'Una scelta da {name}, e stavolta è andata storta.', 'Solo chi è {name} ci avrebbe provato: non è andata bene.'],
};

/** What the line has to know of the event beside the mark: that it is an offer turned down; how a setback ended. */
export interface Around { isRefusal?: boolean; ended?: 'good' | 'bad' }

/** The careful lose less when it goes badly and gain less when it goes well: the other way round, it was the choice that was theirs alone. */
const isOwnWay = ({ trait, way, what }: TraitMark, ended: Around['ended']) =>
  what === 'setback' && (trait === 'prudente' ? ended !== undefined && (way === 'helped') === (ended === 'good') : trait !== 'temerario');

/** For what a trait of a later game has moved, or in a way that has no words here. */
const any: Record<Way, string> = { helped: 'Il tuo carattere ti ha aiutato: {name}.', hurt: 'Il tuo carattere ti è costato qualcosa: {name}.' };

/** Of an offer that was turned down, where the price is what it would have taken. */
const refused = 'Con un altro modo di trattare forse diceva di sì: sei {name}.';

/** After the line, where it is money. */
const worth: Record<Way, string> = { helped: 'Vale circa {amount}.', hurt: 'È costato circa {amount}.' };

/** To two figures: it is an estimate. */
const about = (cents: number) => fmtMoney(Number(cents.toPrecision(2)));

/** `which`: a number of what it is about, always the same for it, so that two of them side by side are seldom told in the same words. */
export function markText(mark: TraitMark, sex: 'm' | 'f', which = 0, { isRefusal = false, ended }: Around = {}): string {
  const { trait, way, what, cents } = mark;
  const name = traitText(trait, sex)?.name ?? trait;
  const lines = isOwnWay(mark, ended) ? ownWay[way] : said[what]?.[trait]?.[way];
  const line = isRefusal && what === 'price' ? refused : lines === undefined ? any[way] : lines[Math.abs(which) % lines.length]!;
  return [fill(forSex(line, sex), { name }), cents !== undefined && fill(worth[way], { amount: about(cents) })].filter(Boolean).join(' ');
}

/** The few words that change with who plays, beside the name of the trait. */
const FEMININE: readonly (readonly [string, string])[] = [['eri coperto', 'eri coperta'], ['sei fidato', 'sei fidata'], ['sei fatto', 'sei fatta']];
const forSex = (line: string, sex: 'm' | 'f') => (sex === 'm' ? line : FEMININE.reduce((text, [m, f]) => text.replace(m, f), line));

export const traitYear = {
  title: 'Il tuo carattere quest’anno',
  titleOver: 'Il tuo carattere nel {year}',
  lead: 'Le cose in cui ha contato di più.',
};

/** What it has come to in a year: one thing and more than one. {n} is a number, {amount} money. Of setbacks: that a choice was theirs alone. */
const inAYear: Record<TraitWhat, Record<Way, { one: string; many?: string; little?: string }>> = {
  setback: {
    helped: { one: 'In un imprevisto hai fatto a modo tuo, ed è andata bene.', many: 'In {n} imprevisti hai fatto a modo tuo, ed è andata bene.' },
    hurt: { one: 'In un imprevisto hai fatto a modo tuo, ed è andata male.', many: 'In {n} imprevisti hai fatto a modo tuo, ed è andata male.' },
  },
  price: { helped: { one: 'Trattando hai ottenuto circa {amount} in più.' }, hurt: { one: 'Trattando hai ottenuto circa {amount} in meno.' } },
  wait: {
    helped: { one: 'Le risposte che aspettavi sono arrivate un giorno prima.', many: 'Le risposte che aspettavi sono arrivate in tutto {n} giorni prima.' },
    hurt: { one: 'Le risposte che aspettavi sono arrivate un giorno dopo.', many: 'Le risposte che aspettavi sono arrivate in tutto {n} giorni dopo.' },
  },
  offers: {
    helped: { one: 'Un investitore in più ti ha cercato per comprare.', many: '{n} investitori in più ti hanno cercato per comprare.' },
    hurt: { one: 'Un investitore che voleva comprare non si è fatto avanti.', many: '{n} investitori che volevano comprare non si sono fatti avanti.' },
  },
  team: {
    helped: { one: 'Una persona è rimasta in una tua squadra invece di andarsene.', many: '{n} persone sono rimaste nelle tue squadre invece di andarsene.' },
    hurt: { one: 'Una persona ha lasciato una tua squadra: con un altro capo restava.', many: '{n} persone hanno lasciato le tue squadre: con un altro capo restavano.' },
  },
  vote: {
    helped: { one: 'Hai ottenuto un voto in più su quello che chiedevi.', many: 'Hai ottenuto {n} voti in più su quello che chiedevi.' },
    hurt: { one: 'Hai perso un voto su quello che chiedevi.', many: 'Hai perso {n} voti su quello che chiedevi.' },
  },
  fame: {
    helped: { one: 'La tua fama è più alta di circa {n} stelle.', little: 'La tua fama è un po’ più alta.' },
    hurt: { one: 'La tua fama è più bassa di circa {n} stelle.', little: 'La tua fama è un po’ più bassa.' },
  },
  course: {
    helped: { one: 'Hai imparato di più: circa {n} stelle.', little: 'Hai imparato un po’ di più.' },
    hurt: { one: 'Hai imparato di meno: circa {n} stelle.', little: 'Hai imparato un po’ di meno.' },
  },
  costs: { helped: { one: 'Le aziende che guidi hanno speso circa {amount} in meno.' }, hurt: { one: 'Le aziende che guidi hanno speso circa {amount} in più.' } },
  sales: { helped: { one: 'Le aziende che guidi vendono circa {amount} al mese in più.' }, hurt: { one: 'Le aziende che guidi vendono circa {amount} al mese in meno.' } },
  product: {
    helped: { one: 'Nelle aziende che guidi il prodotto è migliorato di più: circa {n} stelle.', little: 'Nelle aziende che guidi il prodotto è migliorato un po’ di più.' },
    hurt: { one: 'Nelle aziende che guidi il prodotto è migliorato di meno: circa {n} stelle.', little: 'Nelle aziende che guidi il prodotto è migliorato un po’ di meno.' },
  },
};

/** Who is bold has more of what goes well and of what does not, who is careful less of both: which of the two it was comes from the trait. */
const setbacksOf: Partial<Record<TraitId, Record<Way, { one: string; many: string }>>> = {
  temerario: {
    helped: { one: 'Un imprevisto andato bene ha reso di più.', many: '{n} imprevisti andati bene hanno reso di più.' },
    hurt: { one: 'Un imprevisto andato male è costato di più.', many: '{n} imprevisti andati male sono costati di più.' },
  },
  prudente: {
    helped: { one: 'Un imprevisto andato male è costato di meno.', many: '{n} imprevisti andati male sono costati di meno.' },
    hurt: { one: 'Un imprevisto andato bene ha reso di meno.', many: '{n} imprevisti andati bene hanno reso di meno.' },
  },
};

/** Hundredths of a star, from which a figure says more than «un po’». */
const ENOUGH_STARS = 15;

export function yearText({ trait, what, way, amount, cents }: TraitLine): string {
  const { one, many, little }: { one: string; many?: string; little?: string } = (what === 'setback' ? setbacksOf[trait] : undefined)?.[way] ?? inAYear[what][way];
  if (what === 'costs' || what === 'price' || what === 'sales') return fill(one, { amount: about(amount) });
  if (little !== undefined) return amount < ENOUGH_STARS ? little : fill(one, { n: (Math.round(amount / 10) / 10).toFixed(1).replace('.', ',') });
  const text = amount === 1 || many === undefined ? one : fill(many, { n: fmtNumber(amount) });
  // What it comes to belongs to «di più» and «di meno», which end the sentence.
  return cents === undefined ? text : setbacksOf[trait] !== undefined ? `${text.slice(0, -1)}, circa ${about(cents)}.` : `${text} ${fill(worth[way], { amount: about(cents) })}`;
}
