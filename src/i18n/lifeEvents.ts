/** The words of the life cards, with the names of who and what they are about. */
import texts from '../datapacks/fittizio-it/lifeEventTexts.json';
import type { LifeCardTexts, LifeTheme } from '../engine/lifeCatalogue';
import type { LifeEnd } from '../engine/lifeEvents';
import type { NewsView } from '../engine/viewTypes';
import { fmtMoney } from './format';
import { fill } from './it';

/** Checked with the cards they belong to (see `loadLifeCardTexts`). */
const words: LifeCardTexts = texts;

/** «e» becomes «ed» before a name that begins with it, as `withAd` does for «a». */
const withEd = (text: string, names: Record<string, string>): string =>
  text.replace(/(^|[^\p{L}])(e) \{(\w+)\}/giu, (whole, before: string, and: string, key: string) =>
    (/^e/i.test(names[key] ?? '') ? `${before}${and}d {${key}}` : whole));

export interface LifeNames {
  person: { firstName: string; lastName: string; sex: 'm' | 'f' } | null;
  company: string | null;
}

/** What a card says; null for one without words. */
export function lifeCardText(def: string, { person, company }: LifeNames): LifeCardTexts[string] | null {
  if (!Object.hasOwn(words, def)) return null;
  const known: Record<string, string> = {
    ...(person !== null && { nome: `${person.firstName} ${person.lastName}`, battesimo: person.firstName }),
    ...(company !== null && { azienda: company }),
  };
  // By sex first: `fill` knows only single words.
  const named = (text: string) =>
    fill(withEd(text.replace(/\{([^{}|]+)\|([^{}|]+)\}/g, (_, him: string, her: string) => (person?.sex === 'f' ? her : him)), known), known);
  const { title, situation, options } = words[def]!;
  return {
    title: named(title),
    situation: named(situation),
    options: options.map(({ label, now, good, bad }) => ({
      label: named(label), good: named(good), ...(now !== undefined && { now: named(now) }), ...(bad !== undefined && { bad: named(bad) }),
    })),
  };
}

/** They would have given back more, and do not have it. */
const loanShort = {
  part: 'I mesi del prestito sono finiti. {nome} ti restituisce {back} dei {sum} che ti doveva: di più non ha.',
  none: 'I mesi del prestito sono finiti, e {nome} non ha più niente: i {sum} che ti doveva sono perduti.',
};
/** `{morto|morta}` as in the cards. Sober on purpose: somebody has died. */
const loanEnd = {
  all: '{nome} è {morto|morta}: dalla sua eredità ti hanno restituito tutti i {sum} che ti doveva.',
  part: '{nome} è {morto|morta}: dalla sua eredità ti hanno restituito {back} dei {sum} che ti doveva. Il resto è perduto.',
  none: '{nome} è {morto|morta} e non ha lasciato niente: i {sum} che ti doveva sono perduti.',
};
const closed: Record<LifeEnd, string> = {
  died: '{title}: non c’è più niente da decidere, perché {nome} è {morto|morta}.',
  companyEnded: '{title}: non c’è più niente da decidere, perché {azienda} non esiste più.',
  changed: '{title}: nel frattempo le cose sono cambiate, e non c’è più niente da decidere.',
};

/** The words filled in with whom and what it is about; null where one of them is not known any more. */
function said(line: string, { about, companyName }: Pick<NewsView, 'about' | 'companyName'>, more: Record<string, string>): string | null {
  if (about == null && line.includes('{nome}')) return null;
  if (companyName === null && line.includes('{azienda}')) return null;
  const bySex = line.replace(/\{([^{}|]+)\|([^{}|]+)\}/g, (_, him: string, her: string) => (about?.sex === 'f' ? her : him));
  return fill(bySex, { ...(about != null && { nome: `${about.firstName} ${about.lastName}` }), ...(companyName !== null && { azienda: companyName }), ...more });
}

/** How money lent came to its end; null without words for it. */
export function loanEndText(news: NewsView): string | null {
  const { def, option, sum, back, why } = news.data;
  const money = { sum: fmtMoney(Number(sum)), back: fmtMoney(Number(back)) };
  if (why === 'died') return said(back === 0 ? loanEnd.none : back === sum ? loanEnd.all : loanEnd.part, news, money);
  if (news.data.result === 'short') return said(back === 0 ? loanShort.none : loanShort.part, news, money);
  const words = lifeCardText(String(def), { person: news.about ?? null, company: news.companyName })?.options[Number(option)];
  return (news.data.result === 'bad' ? words?.bad : words?.good) ?? null;
}

/** What a line of the news about the life of the player says; null for what has no words here, or none left. A tie is for `tieText` (relations.ts). */
export function lifeNewsText(news: NewsView): string | null {
  const { def, option, result, why } = news.data;
  if (news.kind === 'loanEnded') return loanEndText(news);
  if (news.kind !== 'lifeSettled' && news.kind !== 'lifeClosed') return null;
  const words = lifeCardText(String(def), { person: news.about ?? null, company: news.companyName });
  if (words === null) return null;
  if (news.kind === 'lifeClosed') return Object.hasOwn(closed, String(why)) ? said(closed[why as LifeEnd], news, { title: words.title }) : null;
  const one = words.options[Number(option)];
  return (result === 'lent' ? one?.now : result === 'bad' ? one?.bad : one?.good) ?? null;
}

/** The card itself: what is around its words. */
export const lifeCard = {
  title: 'La tua vita',
  themes: { friends: 'Amici', work: 'Lavoro', rivals: 'Rivali', teachers: 'Chi insegna e chi impara', home: 'Casa', money: 'Soldi', leisure: 'Tempo libero' } satisfies Record<LifeTheme, string>,
  /** Under the name of who it is about. */
  parent: { m: 'tuo padre', f: 'tua madre' },
  about: 'Riguarda te',
  options: 'Che cosa puoi fare',
  /** For a card without words of its own. */
  unknown: { title: 'Una scelta da fare', situation: 'Ti è successo qualcosa, e aspetta una tua risposta.', option: 'Scelta {n}' },
  risk: { sure: 'Esito sicuro', likely: 'Buon esito probabile', open: 'Esito incerto', risky: 'Rischioso' },
  riskHelp: 'È una stima: può andare diversamente.',
  price: {
    none: 'Non costa niente.',
    spend: 'Spendi {sum}.',
    lendOne: 'Presti {sum} per un mese.',
    lend: 'Presti {sum} per {n} mesi.',
    attentionOne: 'Ti prende {points} punti di attenzione per un mese.',
    attention: 'Ti prende {points} punti di attenzione per {n} mesi.',
  },
  lendHelp: 'I soldi prestati potrebbero non tornare, o tornare solo in parte.',
  noCash: 'Non hai abbastanza soldi.',
  byTrait: 'Puoi farlo per il tuo carattere: {trait}.',
  deadline: 'Rispondi entro il {date}, {left}.',
  silence: 'Se non rispondi: «{option}».',
  confirm: 'Fai così?',
  confirmNote: 'Non si può tornare indietro.',
  gone: 'Questa scelta non aspetta più una risposta.',
  done: 'Hai scelto.',
  after: 'Come è andata',
  chosen: { player: 'Hai scelto: «{option}».', silence: 'Non hai risposto: «{option}».' },
};
