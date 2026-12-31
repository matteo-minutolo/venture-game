/** The words of the life cards, with the names of who and what they are about. */
import estateTexts from '../datapacks/fittizio-it/estateEventTexts.json';
import familyTexts from '../datapacks/fittizio-it/familyEventTexts.json';
import holdingTexts from '../datapacks/fittizio-it/holdingEventTexts.json';
import houseTexts from '../datapacks/fittizio-it/houseEventTexts.json';
import texts from '../datapacks/fittizio-it/lifeEventTexts.json';
import publicCards from '../datapacks/fittizio-it/publicEvents.json';
import publicTexts from '../datapacks/fittizio-it/publicEventTexts.json';
import type { LifeCardTexts, LifeTheme } from '../engine/lifeCatalogue';
import type { LifeEnd } from '../engine/lifeEvents';
import type { LifeChange, LifeStake, NewsView } from '../engine/viewTypes';
import { fmtMoney, fmtNumber } from './format';
import { fill, it } from './it';
import { followersText } from './publicPage';

/** Checked with the cards they belong to (see `loadLifeCardTexts`). */
const words: LifeCardTexts = { ...texts, ...familyTexts, ...holdingTexts, ...estateTexts, ...houseTexts, ...publicTexts };

/** «e» becomes «ed» before a name that begins with it, as `withAd` does for «a». */
const withEd = (text: string, names: Record<string, string>): string =>
  text.replace(/(^|[^\p{L}])(e) \{(\w+)\}/giu, (whole, before: string, and: string, key: string) =>
    (/^e/i.test(names[key] ?? '') ? `${before}${and}d {${key}}` : whole));

export interface LifeNames {
  person: { firstName: string; lastName: string; sex: 'm' | 'f' } | null;
  company: string | null;
  /** The company has a real name. */
  isReal?: boolean | undefined;
}

/** The cards on which a company makes an offer. */
const OFFERS: ReadonlySet<string> = new Set(publicCards.filter(({ needs }) => needs.includes('offerWaits')).map(({ id }) => id));
/** Of a company with a real name the same for all of them: that there is an offer. No motive, scene or thought of its is made up (R324). */
const REAL_OFFER: LifeCardTexts[string] = {
  title: 'Un contratto per la pubblicità', situation: '{azienda} ti offre un contratto per la pubblicità.',
  options: [
    { label: 'Rifiuta', good: 'Il contratto con {azienda} non si fa.' }, { label: 'Tratta sul compenso', good: 'L’offerta di {azienda} è nella pagina «Vita pubblica», fra le offerte: lì puoi trattare.' },
    { label: 'Firma, a queste condizioni', good: 'Hai firmato con {azienda}. Il contratto dura un anno.' },
  ],
};

/** What a card says; null for one without words. */
export const lifeCardText = (def: string, names: LifeNames): LifeCardTexts[string] | null => (!Object.hasOwn(words, def) ? null : withNames(names.isReal === true && OFFERS.has(def) ? REAL_OFFER : words[def]!, names));

/** The words of a card, with those names in them. */
export function withNames({ title, situation, options }: LifeCardTexts[string], { person, company }: LifeNames): LifeCardTexts[string] {
  const known: Record<string, string> = {
    ...(person !== null && { nome: `${person.firstName} ${person.lastName}`, battesimo: person.firstName }),
    ...(company !== null && { azienda: company }),
  };
  // By sex first: `fill` knows only single words.
  const named = (text: string) =>
    fill(withEd(text.replace(/\{([^{}|]+)\|([^{}|]+)\}/g, (_, him: string, her: string) => (person?.sex === 'f' ? her : him)), known), known);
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
  const words = lifeCardText(String(def), { person: news.about ?? null, company: news.companyName, isReal: news.isReal });
  if (words === null) return null;
  if (news.kind === 'lifeClosed') return Object.hasOwn(closed, String(why)) ? said(closed[why as LifeEnd], news, { title: words.title }) : null;
  const one = words.options[Number(option)];
  return (result === 'lent' ? one?.now : result === 'bad' ? one?.bad : one?.good) ?? null;
}

/** The card itself: what is around its words. */
export const lifeCard = {
  title: 'La tua vita',
  themes: { friends: 'Amici', work: 'Lavoro', rivals: 'Rivali', teachers: 'Chi insegna e chi impara', home: 'Casa', money: 'Soldi', leisure: 'Tempo libero', family: 'Famiglia', public: 'Vita pubblica' } satisfies Record<LifeTheme, string>,
  /** Under the name of who it is about. */
  parent: { m: 'tuo padre', f: 'tua madre' },
  courted: { m: 'vi frequentate', f: 'vi frequentate' }, spouse: { m: 'tuo marito', f: 'tua moglie' }, child: { m: 'tuo figlio', f: 'tua figlia' }, relative: { m: 'tuo parente', f: 'tua parente' },
  about: 'Riguarda te',
  options: 'Che cosa puoi fare',
  /** For a card without words of its own. */
  unknown: { title: 'Una scelta da fare', situation: 'Ti è successo qualcosa, e aspetta una tua risposta.', option: 'Scelta {n}' },
  risk: { sure: 'Esito sicuro', likely: 'Buon esito probabile', open: 'Esito incerto', risky: 'Rischioso' },
  riskHelp: 'È una stima: può andare diversamente.',
  price: {
    /** It may still cost something else: that is said beside it. */
    none: 'Né soldi né tempo.',
    /** Of an offer to be in the advertising of a company, taken as it is. */
    brings: 'Ti dà {sum} in un anno, prima delle tasse.',
    spend: 'Spendi {sum}.',
    lendOne: 'Presti {sum} per un mese.',
    lend: 'Presti {sum} per {n} mesi.',
    attentionOne: 'Ti prende {points} di attenzione per un mese.',
    attention: 'Ti prende {points} di attenzione per {n} mesi.',
  },
  /** What it surely does besides, however it ends: that it does, never how much. */
  stakes: {
    esteem: 'Ci resterà male.', ends: 'Fra voi finirà qui.', rival: 'Diventerete rivali.', mayRival: 'Se va male, diventerete rivali.', mayFeud: 'Se va male, le vostre famiglie saranno in lite.', mayAlly: 'Se va bene, le vostre famiglie saranno alleate.', mayPeace: 'Se va bene, la lite fra le vostre famiglie durerà la metà, e la pace costerà meno.', fame: 'La tua fama ne risentirà un po’.', talk: 'Se ne parlerà in giro.', trait: 'Ti cambierà il carattere, per sempre.',
  } satisfies Record<LifeStake, string>,
  /** Whom it has brought. */
  met: 'Hai conosciuto {name}.',
  changed: 'Che cosa è cambiato',
  lendHelp: 'I soldi prestati potrebbero non tornare, o tornare solo in parte.',
  noCash: 'Non hai abbastanza soldi.',
  byTrait: 'Puoi farlo per il tuo carattere: {trait}.',
  deadline: 'Rispondi entro il {date}, {left}.',
  silence: 'Se non rispondi: «{option}».',
  confirm: 'Fai così?',
  confirmNote: 'Non si può tornare indietro.',
  gone: 'Questa scelta non aspetta più una risposta.',
  done: 'Hai scelto.',
  after: 'Com’è andata',
  /** Before how it ended, in a notice: they had not answered. */
  noAnswer: 'Non hai risposto in tempo.',
  chosen: { player: 'Hai scelto: «{option}».', silence: 'Non hai risposto: «{option}».' },
};

/** «un punto», «4 punti»: of attention. */
export const pointsText = (n: number): string => (n === 1 ? 'un punto' : `${fmtNumber(n)} punti`);

/** From how much on it is more than a little, and a lot: points of opinion; hundredths of a star, which may be too few to be seen in the stars. */
const HOW_MUCH = { esteem: [6, 15], close: [6, 13], fame: [5, 20], learn: [5, 20], known: [5, 20], belief: [5, 12] } as const;
/** What has changed, in a sentence: `name` is that of whom it is about, or what the trait is called. */
export function changeText(change: LifeChange, name: string): string {
  if (change.what === 'trait') return `Il tuo carattere è cambiato: ora sei anche ${name}.`;
  if (change.what === 'full') return `${name} ti vuole già un gran bene.`;
  if (change.what === 'followers') return `${followersText(Math.abs(change.by))} in ${change.by > 0 ? 'più' : 'meno'}.`;
  const { what, by } = change, [some, much] = HOW_MUCH[what], size = Math.abs(by);
  const how = size < some ? 'un po’ ' : size >= much ? 'molto ' : '';
  if (what === 'esteem') return `${name} pensa ${how}${by > 0 ? 'meglio' : 'peggio'} di te.`;
  // Not «vicini»: what they are, men or women, is not to be said of the player.
  if (what === 'close') return `Fra te e ${name} c’è ${size < some ? 'un po’ più di' : `${how}più`} ${by > 0 ? 'calore' : 'freddo'}.`;
  if (what === 'known') return `Ti conosce ${how === '' ? '' : how === 'molto ' ? 'molta ' : how}${by > 0 ? 'più' : 'meno'} gente.`;
  if (what === 'belief') return `Ti credono ${how}${by > 0 ? 'di più' : 'di meno'}.`;
  if (what === 'learn') return `${by > 0 ? 'Migliori' : 'Peggiori'} ${how}in ${it.career.ability[change.ability]}.`;
  return `La tua fama ${by > 0 ? 'sale' : 'scende'} ${how}`.trimEnd() + '.';
}
