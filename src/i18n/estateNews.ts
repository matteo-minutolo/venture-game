/**
 * What the news says of what one leaves to who comes after them: wills, gifts, the tax, pacts among relatives, and the day the game goes on as somebody else. Not in the game yet: 4C
 * writes these entries, and may call them otherwise. Death in one sober line, never its cause; and never when anybody will die.
 *
 * In a line `{name}` is whom it is about, and `{him|her}` goes by their sex; the player is spoken to, and what is said of them holds for anybody.
 */
import { fmtMoney } from './format';
import { fill } from './it';

export type EstateNewsKind =
  /** Of the player's own will; and of one that was carried out though something in it was no more. */
  | 'willWritten' | 'willMended'
  /** From the player to a relative; or asked back by who the giver owes. */
  | 'giftMade' | 'giftAnswers'
  /** Who was played has died, or has retired; what the player has had from them, or from another relative; who among the relatives holds it against the player, or no more. */
  | 'headDied' | 'headRetired' | 'inherited' | 'slighted' | 'reconciled'
  /** What goes with it: seats, a company left without who led it, what waited for an answer, shares promised, contacts. */
  | 'seatsPassed' | 'leaderless' | 'affairsClosed' | 'promiseCut' | 'contactsPassed'
  /** The tax on it: paid, or in parts; one of them; the last; shares sold for it. */
  | 'estateTax' | 'taxPart' | 'taxOver' | 'taxSale'
  /** A pact, `{company}`: begun, gone on for as long again, joined or left by somebody, led by another, ended. */
  | 'pactMade' | 'pactRenewed' | 'pactLeft' | 'pactLed' | 'pactOver'
  /** Of an old game: the years that are certain, and who has come; and that there is nobody left. */
  | 'yearsAhead' | 'descendantsCame' | 'dynastyEnded';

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
  giftAnswers: 'Una donazione di {name} torna indietro: serve a pagare i suoi debiti. Restituisci {what}.',
  headDied: '{name} è {morto|morta}, a {age} anni. Continui tu.',
  headRetired: '{name} si ritira, a {age} anni, e lascia il comando. Continui tu.',
  /** `nothing`: they owed more than they had. */
  inherited: { some: '{name} ti ha lasciato {what}.', nothing: '{name} aveva più debiti che beni. Non ricevi niente, e non devi niente.' },
  slighted: '{name} ha avuto molto meno di te, e ci è {rimasto|rimasta} molto male.',
  reconciled: 'Fra te e {name} l’eredità non è più un problema.',
  seatsPassed: { one: 'Il posto in consiglio che aveva {name} passa a te: {company}.', many: 'I posti in consiglio che aveva {name} passano a te, in {n} aziende.' },
  leaderless: '{company} è senza amministratore delegato: a guidarla era {name}.',
  affairsClosed: { said: 'Quello che {name} aveva lasciato in sospeso si chiude qui.', back: 'Ti tornano {sum}.' },
  promiseCut: '{name} aspettava delle quote di {company}. Quelle rimaste non bastano: ne riceverà di meno.',
  contactsPassed: { one: 'Ora una persona che conosceva {name} conosce anche te.', many: 'Ora {n} persone che conoscevano {name} conoscono anche te.' },
  estateTax: { paid: 'La tassa di successione è di {tax}, ed è pagata.', parts: 'La tassa di successione è di {tax}. La paghi in {n} anni: la prima parte è di {part}.' },
  taxPart: 'Hai pagato {part} della tassa di successione. Restano {left}.',
  taxOver: 'La tassa di successione è pagata tutta.',
  taxSale: 'Per pagare la tassa di successione hai venduto quote di {company}, per {sum}.',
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
    ...Object.fromEntries(['tax', 'part', 'left', 'sum'].flatMap((key) => (data[key] === undefined ? [] : [[key, fmtMoney(Number(data[key]))]]))),
    ...Object.fromEntries(['age', 'n', 'date', 'names'].flatMap((key) => (data[key] === undefined ? [] : [[key, String(data[key])]]))),
  };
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
    case 'inherited':
      return say(what === null ? estateNews.inherited.nothing : estateNews.inherited.some);
    case 'affairsClosed': {
      const said = say(estateNews.affairsClosed.said);
      return said === null || !(Number(data.sum ?? 0) > 0) ? said : `${said} ${say(estateNews.affairsClosed.back)!}`;
    }
    case 'seatsPassed':
    case 'contactsPassed':
    case 'descendantsCame':
      return byCount(estateNews[kind]);
    case 'estateTax':
      return say(Number(data.n ?? 1) > 1 ? estateNews.estateTax.parts : estateNews.estateTax.paid);
    case 'pactLeft':
      return say(Object.hasOwn(estateNews.pactLeft, String(data.why)) ? estateNews.pactLeft[data.why as keyof typeof estateNews.pactLeft] : undefined);
    case 'pactLed':
      return say(about === null ? estateNews.pactLed.player : estateNews.pactLed.other);
    default:
      return say(estateNews[kind]);
  }
}
