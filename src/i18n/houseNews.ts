/** What the log says of the great families, in full. `{house}` and `{with}` are their names; `{name}` whom it is about; `{him|her}` by their sex. */
import type { LifePerson } from '../engine/viewTypes';
import type { HouseNews as Kind } from '../engine/types';
import { fill } from './it';

const why = {
  alliance: { wedding: 'dopo un matrimonio', partners: 'dopo anni da soci', asked: 'dopo un accordo', card: 'dopo un gesto' },
  feud: {
    takeover: 'per un’azienda presa contro il voto dell’altra', dismissal: 'per chi è stato mandato via da un’azienda', separation: 'dopo una separazione', slight: 'per come è stata divisa un’eredità', card: 'per un’offesa',
  },
} as const;

export const houseNews = {
  houseRose: { rich: 'I {house} sono ormai fra le grandi famiglie, per quello che possiedono.', name: 'I {house} sono ormai fra le grandi famiglie, per il nome che si sono fatti.' },
  houseFell: { faded: 'I {house} non sono più una grande famiglia: resta il ricordo.', died: 'Con l’ultimo di loro finisce la famiglia {house}.' },
  houseWedding: 'Nozze fra due grandi famiglie, {house} e {with}: {name} ha sposato {other}.',
  houseHead: '{name} guida ora la famiglia {house}.',
  houseDivided: { one: 'Quello che aveva la famiglia {house} va a una sola persona.', many: 'Quello che aveva la famiglia {house} è stato diviso fra {n} eredi.' },
  allianceMade: 'I {house} e i {with} sono alleati {why}.',
  feudBegun: 'I {house} e i {with} sono in lite {why}.',
  houseTieOver: {
    alliance: 'L’alleanza fra i {house} e i {with} è finita.',
    feud: { time: 'La lite fra i {house} e i {with} si è spenta con gli anni.', peace: 'I {house} e i {with} hanno fatto pace.', gone: 'La lite fra i {house} e i {with} non ha più ragione d’essere.' },
  },
  prestigeChanged: { up: 'Il nome della tua famiglia vale di più: {stars} stelle di prestigio.', down: 'Il nome della tua famiglia vale di meno: {stars} stelle di prestigio.' },
} as const;

export interface HouseEntry { kind: Kind; about: LifePerson | null; data: Record<string, string | number> }

/** What an entry says; null where something that its line names is not known. */
export function houseNewsText({ kind, about, data }: HouseEntry): string | null {
  const known: Record<string, string> = {
    ...(about !== null && { name: `${about.firstName} ${about.lastName}` }),
    ...Object.fromEntries(['house', 'with', 'other', 'n'].flatMap((key) => (data[key] === undefined || data[key] === '' ? [] : [[key, String(data[key])]]))),
    ...(data.stars !== undefined && { stars: String(data.stars).replace('.', ',') }),
  };
  const say = (line: string | undefined, more: Record<string, string> = {}): string | null => {
    const all = { ...known, ...more };
    return line !== undefined && [...line.matchAll(/\{(\w+)\}/g)].every(([, key]) => Object.hasOwn(all, key!)) ? fill(line, all) : null;
  };
  /** The line of that name, if there is one. */
  const of = (lines: Record<string, unknown>, key: unknown): string | undefined => (Object.hasOwn(lines, String(key)) ? lines[String(key)] as string : undefined);
  switch (kind) {
    case 'houseRose':
    case 'houseFell':
      return say(of(houseNews[kind], data.why));
    case 'houseDivided':
      return say(Number(data.n) === 1 ? houseNews.houseDivided.one : houseNews.houseDivided.many);
    case 'allianceMade':
    case 'feudBegun': {
      const reason = of(kind === 'allianceMade' ? why.alliance : why.feud, data.why);
      return reason === undefined ? null : say(houseNews[kind], { why: reason });
    }
    case 'houseTieOver':
      return say(data.tie === 'alliance' ? houseNews.houseTieOver.alliance : of(houseNews.houseTieOver.feud, data.how));
    case 'prestigeChanged':
      return say(of(houseNews.prestigeChanged, data.way));
    default:
      return say(houseNews[kind]);
  }
}
