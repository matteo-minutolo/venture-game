/** What the log says of the great families, in full. `{house}` and `{with}` are their names; `{name}` whom it is about; `{him|her}` by their sex. */
import { HOUSE_NEWS } from '../engine/types';
import type { HouseNews as Kind } from '../engine/types';
import type { LifePerson, NewsView } from '../engine/viewTypes';
import { it } from './it';
import { fillFamily } from './surnames';

const why = {
  alliance: { wedding: 'dopo un matrimonio', partners: 'dopo anni da soci', asked: 'dopo un accordo', card: 'dopo un gesto' },
  feud: {
    takeover: 'per un’azienda presa contro il voto dell’altra', dismissal: 'per chi è stato mandato via da un’azienda', separation: 'dopo una separazione', slight: 'per come è stata divisa un’eredità', card: 'per un’offesa',
  },
} as const;

export const houseNews = {
  houseRose: { rich: 'I {house} sono ormai fra le grandi famiglie, per quello che possiedono.', name: 'I {house} sono ormai fra le grandi famiglie, per il nome che si sono fatti.' },
  houseFell: { faded: 'I {house} non sono più una grande famiglia: resta il ricordo.', died: 'Con l’ultimo di loro finisce la famiglia {house}.' },
  /** Of that of who is played. */
  ours: { rose: { rich: 'La tua famiglia è ormai fra le grandi, per quello che possiedi.', name: 'La tua famiglia è ormai fra le grandi, per la tua fama.' }, fell: 'La tua famiglia non è più fra le grandi. Può tornare a esserlo.' },
  houseWedding: 'Nozze fra i {house} e i {with}: {name} ha sposato {other}.',
  houseHead: '{name} guida ora la famiglia {house}.',
  houseDivided: { one: 'Quello che aveva la famiglia {house} va a una sola persona.', many: 'Quello che aveva la famiglia {house} è stato diviso fra {n} eredi.' },
  allianceMade: 'I {house} e i {with} sono alleati {why}.',
  feudBegun: 'I {house} e i {with} sono in lite {why}.', feudAgain: 'La lite fra i {house} e i {with} si è riaccesa {why}.',
  allianceWorn: { worn: 'L’alleanza fra i {house} e i {with} si è incrinata {why}.', over: 'L’alleanza fra i {house} e i {with} è finita {why}.' },
  houseTieOver: {
    alliance: 'L’alleanza fra i {house} e i {with} è finita.',
    feud: { time: 'La lite fra i {house} e i {with} si è spenta con gli anni.', peace: 'I {house} e i {with} hanno fatto pace.', gone: 'La lite fra i {house} e i {with} non ha più ragione d’essere.' },
  },
  mayAlly: 'Sei socio dei {house} da abbastanza tempo in {company}: ora puoi proporre un’alleanza.',
  prestigeChanged: { up: 'Il nome della tua famiglia vale di più: {stars} di prestigio.', down: 'Il nome della tua famiglia vale di meno: {stars} di prestigio.' },
} as const;

/** Over which market two of them have fought, and what happened there: only the market, once nobody remembers one of the companies. */
export function marketText({ sectorId, taker, loser, isFirst }: { sectorId: string; taker: string | null; loser: string | null; isFirst: boolean }): string {
  const where = `per il mercato «${it.sector[sectorId] ?? it.common.none}»`;
  if (taker === null || loser === null) return where;
  return isFirst ? `${where}: ${taker} ha tolto il primo posto a ${loser}` : `${where}: ${taker} ha preso buona parte delle vendite di ${loser}`;
}

export interface HouseEntry { kind: Kind; about: LifePerson | null; data: Record<string, string | number> }

/** What an entry says; null where something that its line names is not known. */
export function houseNewsText({ kind, about, data }: HouseEntry): string | null {
  const known: Record<string, string> = {
    ...(about !== null && { name: `${about.firstName} ${about.lastName}` }),
    ...Object.fromEntries(['house', 'with', 'other', 'n', 'company'].flatMap((key) => (data[key] === undefined || data[key] === '' ? [] : [[key, String(data[key])]]))),
    ...(data.stars !== undefined && { stars: Number(data.stars) === 1 ? 'una stella' : `${String(data.stars).replace('.', ',')} stelle` }),
  };
  const say = (line: string | undefined, more: Record<string, string> = {}): string | null => {
    const all = { ...known, ...more };
    return line !== undefined && [...line.matchAll(/\{(\w+)\}/g)].every(([, key]) => Object.hasOwn(all, key!)) ? fillFamily(line, all) : null;
  };
  /** The line of that name, if there is one. */
  const of = (lines: Record<string, unknown>, key: unknown): string | undefined => (Object.hasOwn(lines, String(key)) ? lines[String(key)] as string : undefined);
  const market = data.sectorId === undefined ? undefined : marketText({ sectorId: String(data.sectorId), taker: String(data.taker), loser: String(data.loser), isFirst: data.first === 1 });
  switch (kind) {
    case 'houseRose':
    case 'houseFell':
      if (data.ours === 1) return kind === 'houseFell' ? houseNews.ours.fell : say(of(houseNews.ours.rose, data.why));
      return say(of(houseNews[kind], data.why));
    case 'houseDivided':
      return say(Number(data.n) === 1 ? houseNews.houseDivided.one : houseNews.houseDivided.many);
    case 'allianceMade':
    case 'feudBegun': {
      const reason = data.why === 'market' ? market : of(kind === 'allianceMade' ? why.alliance : why.feud, data.why);
      return reason === undefined ? null : say(data.again === 1 && kind === 'feudBegun' ? houseNews.feudAgain : houseNews[kind], { why: reason });
    }
    case 'allianceWorn':
      return market === undefined ? null : say(houseNews.allianceWorn[data.over === 1 ? 'over' : 'worn'], { why: market });
    case 'houseTieOver':
      return say(data.tie === 'alliance' ? houseNews.houseTieOver.alliance : of(houseNews.houseTieOver.feud, data.how));
    case 'prestigeChanged':
      return say(of(houseNews.prestigeChanged, data.way));
    default:
      return say(houseNews[kind]);
  }
}

/** The same of an entry of the log; null for one of anything else. */
export const houseLineOf = ({ kind, about, data }: NewsView): string | null =>
  ((HOUSE_NEWS as readonly string[]).includes(kind) ? houseNewsText({ kind: kind as Kind, about: about ?? null, data: data as HouseEntry['data'] }) : null);
