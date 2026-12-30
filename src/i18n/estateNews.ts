/**
 * What the news says of what one leaves to who comes after them: wills, gifts, the tax, pacts among relatives, and the day the game goes on as somebody else. What each entry has is
 * `EstateTold` (legacy.ts). Death in one sober line, never its cause; and never when anybody will die.
 *
 * In a line `{name}` is whom it is about, and `{him|her}` goes by their sex; the player is spoken to, and what is said of them holds for anybody.
 */
import { ESTATE_NEWS } from '../engine/types';
import type { EstateNews as EstateNewsOfTypes, Relation } from '../engine/types';
import type { NewsView } from '../engine/viewTypes';
import { relationWords } from './family';
import { fmtDate, fmtMoney } from './format';
import { fill } from './it';

export type EstateNewsKind = EstateNewsOfTypes;

export interface EstateNews {
  kind: EstateNewsKind;
  about: { firstName: string; lastName: string; sex: 'm' | 'f' } | null;
  companyName: string | null;
  data: Record<string, string | number>;
}

export const estateNews = {
  willWritten: { first: 'Hai scritto il tuo testamento. Puoi cambiarlo quando vuoi.', changed: 'Hai cambiato il tuo testamento. Vale quello nuovo.' },
  willMended: 'Nel testamento di {name} c’era qualcosa che non esiste più. Quella parte si divide come se non ci fosse un testamento.',
  giftMade: { gift: 'Hai donato a {name} {what}.', tax: 'La tassa è di {tax}.' },
  /** `owe`: to who had something of somebody who has died with debts. */
  giftAnswers: { back: '{name} ti restituisce {what} di quello che avevi donato: serve a pagare i tuoi debiti.', owe: '{name} è {morto|morta} con dei debiti. Per quello che ti aveva dato ne paghi una parte: {owed}, in {n} anni.' },
  /** `on`: unless nobody is left to go on as. */
  headDied: { said: '{name} è {morto|morta}, a {age} anni.', on: 'Continui tu.' },
  headRetired: '{name} si ritira, a {age} anni, e lascia il comando. Continui tu.',
  /** `nothing`: they owed more than they had. */
  inherited: { some: '{name} ti ha lasciato {what}.', debt: 'Restano da pagare i suoi debiti, {debt}: di più non devi.', nothing: '{name} aveva più debiti che beni. Non ricevi niente, e non devi niente.', none: 'Quello che aveva {name} non viene a te: non eri tra i suoi eredi. Continui con quello che è già tuo.' },
  /** Of who the player is married to. `{who}`: «suo padre, Rinaldo Sanna», or the name alone. */
  spouseInherited: { money: '{Tuo marito|Tua moglie} {name} ha ereditato {sum} da {who}. È tutto suo.', companies: '{Tuo marito|Tua moglie} {name} ha ereditato {sum} da {who}, contando {what}. È tutto suo.' },
  slighted: '{name} ha avuto molto meno di te, e ci è {rimasto|rimasta} molto male.',
  reconciled: 'Fra te e {name} l’eredità non è più un problema.',
  seatsPassed: { one: 'Il posto in consiglio che aveva {name} passa a te: {company}.', many: 'I posti in consiglio che aveva {name} passano a te, in {n} aziende.' },
  seatsLeft: { one: '{name} lascia un posto in consiglio: da oggi ne può seguire solo quanti ne segue chiunque.', many: '{name} lascia {n} posti in consiglio: da oggi ne può seguire solo quanti ne segue chiunque.',
    votingOne: '{name} lascia il posto in un consiglio che sta votando: finito il voto può riaverlo, se non ha già troppo da seguire.', votingMany: '{name} lascia {n} posti in consigli che stanno votando: finito il voto può riaverne, se non ha già troppo da seguire.' },
  leaderless: '{name} guidava {company}: adesso la guida un’altra persona.',
  affairsClosed: { said: 'Quello che {name} aveva lasciato in sospeso si chiude qui.', back: 'Ti tornano {sum}.' },
  promiseCut: '{name} aspettava delle quote di {company}. Quelle rimaste non bastano: ne riceverà di meno.',
  contactsPassed: { one: 'Ora una persona che conosceva {name} conosce anche te.', many: 'Ora {n} persone che conoscevano {name} conoscono anche te.' },
  estateTax: { paid: 'La tassa di successione è di {tax}, ed è pagata.', parts: 'La tassa di successione è di {tax}. La paghi in {n} anni: la prima parte è di {part}.' },
  taxShort: {
    sell: 'Rata della tassa di successione il {date}: servono {part}, in cassa ce ne sono {cash}. Se non trovi il resto, dovrai vendere quote.',
    owe: 'Rata della tassa di successione il {date}: servono {part}, in cassa ce ne sono {cash}. Se non trovi il resto, la cassa va sotto zero.',
  },
  taxPart: 'Hai pagato {part} della tassa di successione. Restano {left}.',
  taxOver: 'La tassa di successione è pagata tutta.',
  /** Under age. */
  taxWaits: 'Per la tassa di successione ora non hai abbastanza soldi. Restano {left}: possono aspettare fino ai tuoi 18 anni.',
  taxSale: 'Per pagare la tassa di successione hai venduto quote di {company}, per {sum}.',
  estateSold: '{name} non ha lasciato nessuno che possa ereditare: {what} vanno in vendita, e le comprano altri.',
  pactMade: 'Tu e {name} avete fatto un patto: su {company} votate insieme.',
  pactRenewed: 'Il patto su {company} continua per altri {n} anni.',
  /** By why. */
  pactLeft: {
    chose: '{name} esce dal patto su {company}.', esteem: '{name} non si fida più di chi guida il patto su {company}, e ne esce.',
    sold: '{name} non ha più quote di {company}, ed esce dal patto.', parted: 'Con la separazione, {name} esce dal patto su {company}.', died: '{name} non c’è più, e il patto su {company} perde una voce.',
  },
  pactLed: { player: 'Ora guidi tu il patto su {company}.', other: 'Ora il patto su {company} lo guida {name}.' },
  pactOver: 'Il patto su {company} è finito: ognuno vota per sé.',
  yearsAhead: 'Hai un’età a cui arrivano in pochi. Fino al {date} la salute ti reggerà: c’è tempo per decidere che cosa lasci, e a chi.',
  lineEnds: { grown: 'Dopo di te non continuerebbe nessuno: la storia della famiglia {family} finirebbe con te. Puoi sposarti, o far crescere la famiglia.', minor: 'Dopo di te non continuerebbe nessuno: la storia della famiglia {family} finirebbe con te. Dai 18 anni potrai sposarti, e farla crescere.' },
  descendantsCame: { one: 'Hai ritrovato una persona della tua famiglia che discende da te: {names}.', many: 'Hai ritrovato delle persone della tua famiglia che discendono da te: {names}.' },
  dynastyEnded: 'Dopo {name} non c’è più nessuno della famiglia {family}. La sua storia finisce qui, e resta da leggere.',
} satisfies Record<EstateNewsKind, string | Record<string, string>>;

const sharesOf = (n: number) => (n === 1 ? 'le quote di un’azienda' : `le quote di ${n} aziende`);
/** «€ 20.000», «le quote di 3 aziende», or both; null for nothing. */
function whatOf({ cash, companies }: EstateNews['data']): string | null {
  const parts = [...(Number(cash ?? 0) > 0 ? [fmtMoney(Number(cash))] : []), ...(Number(companies ?? 0) > 0 ? [sharesOf(Number(companies))] : [])];
  return parts.length === 0 ? null : parts.join(' e ');
}

/** What an entry says; null where something that its line names is not known any more. */
export function estateNewsText({ kind, about, companyName, data }: EstateNews): string | null {
  const what = whatOf(data);
  const known: Record<string, string> = {
    ...(about !== null && { name: `${about.firstName} ${about.lastName}`, family: about.lastName }), ...(companyName !== null && { company: companyName }), ...(what !== null && { what }),
    ...Object.fromEntries(['tax', 'part', 'left', 'sum', 'debt', 'cash', 'owed'].flatMap((key) => (data[key] === undefined ? [] : [[key, fmtMoney(Number(data[key]))]]))),
    ...Object.fromEntries(['age', 'n', 'names'].flatMap((key) => (data[key] === undefined ? [] : [[key, String(data[key])]]))),
  };
  if (typeof data.from === 'string') known.who = Object.hasOwn(relationWords, String(data.relation)) ? `${data.fromSex === 'f' ? 'sua' : 'suo'} ${relationWords[data.relation as Relation][data.fromSex === 'f' ? 'f' : 'm']}, ${data.from}` : data.from;
  if (data.date !== undefined) known.date = fmtDate(String(data.date));
  const say = (line: string | undefined): string | null => {
    if (line === undefined) return null;
    const bySex = line.replace(/\{([^{}|]*)\|([^{}|]*)\}/g, (_, him: string, her: string) => (about?.sex === 'f' ? her : him));
    return [...bySex.matchAll(/\{(\w+)\}/g)].every(([, key]) => Object.hasOwn(known, key!)) ? fill(bySex, known) : null;
  };
  const byCount = <T extends { one: string; many: string }>(lines: T) => say(Number(data.n) === 1 ? lines.one : lines.many);
  switch (kind) {
    case 'willWritten':
      return say(data.how === 'changed' ? estateNews.willWritten.changed : estateNews.willWritten.first);
    case 'giftMade': {
      const said = say(estateNews.giftMade.gift);
      return said === null || !(Number(data.tax ?? 0) > 0) ? said : `${said} ${say(estateNews.giftMade.tax)!}`;
    }
    case 'giftAnswers':
      return say(data.owed === undefined ? estateNews.giftAnswers.back : estateNews.giftAnswers.owe);
    case 'inherited': {
      const said = say(what !== null ? estateNews.inherited.some : data.none === 1 ? estateNews.inherited.none : estateNews.inherited.nothing);
      return said === null || !(Number(data.debt ?? 0) > 0) ? said : `${said} ${say(estateNews.inherited.debt)!}`;
    }
    case 'spouseInherited':
      return say(what === null ? estateNews.spouseInherited.money : estateNews.spouseInherited.companies);
    case 'affairsClosed': {
      const said = say(estateNews.affairsClosed.said);
      return said === null || !(Number(data.sum ?? 0) > 0) ? said : `${said} ${say(estateNews.affairsClosed.back)!}`;
    }
    case 'headDied': {
      const said = say(estateNews.headDied.said);
      return said === null || data.last !== undefined ? said : `${said} ${estateNews.headDied.on}`;
    }
    case 'seatsLeft':
      return data.voting === 1 ? say(Number(data.n) === 1 ? estateNews.seatsLeft.votingOne : estateNews.seatsLeft.votingMany) : byCount(estateNews.seatsLeft);
    case 'seatsPassed':
    case 'contactsPassed':
    case 'descendantsCame':
      return byCount(estateNews[kind]);
    case 'estateTax':
      return say(Number(data.n ?? 1) > 1 ? estateNews.estateTax.parts : estateNews.estateTax.paid);
    case 'taxShort':
      return say(Number(data.none ?? 0) === 1 ? estateNews.taxShort.owe : estateNews.taxShort.sell);
    case 'lineEnds':
      return say(Number(data.minor ?? 0) === 1 ? estateNews.lineEnds.minor : estateNews.lineEnds.grown);
    case 'pactLeft':
      return say(Object.hasOwn(estateNews.pactLeft, String(data.why)) ? estateNews.pactLeft[data.why as keyof typeof estateNews.pactLeft] : undefined);
    case 'pactLed':
      return say(about === null ? estateNews.pactLed.player : estateNews.pactLed.other);
    default:
      return say(estateNews[kind]);
  }
}

/** The same of an entry of the log; null for one of anything else. */
export const estateLineOf = ({ kind, about, companyName, data }: NewsView): string | null =>
  (ESTATE_NEWS as readonly string[]).includes(kind) ? estateNewsText({ kind: kind as EstateNewsKind, about: about ?? null, companyName, data }) : null;
