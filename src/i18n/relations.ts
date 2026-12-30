/** The words of relations: ties, reasons of an opinion, what the player may ask of somebody. */
import type { Friendship } from '../engine/gestures';
import type { Ability, GestureKind, NoteKind, SchoolId, Tie, Relation } from '../engine/types';
import type { DayMomentView, LifePerson, NewsView, OpinionView, PeopleGroup, PeopleSort } from '../engine/viewTypes';
import { bySex, capital } from './family';
import { fmtMoney } from './format';
import { fill, it } from './it';

/** What somebody is to the player; `{o|a}` by their sex. */
const ties: Record<Tie | 'relative' | 'partnerInBusiness', { m: string; f: string }> = {
  friend: { m: 'amico', f: 'amica' }, rival: { m: 'rivale', f: 'rivale' }, mentor: { m: 'mentore', f: 'mentore' }, pupil: { m: 'allievo', f: 'allieva' },
  relative: { m: 'parente', f: 'parente' }, partnerInBusiness: { m: 'socio in affari', f: 'socia in affari' },
};
export const tieWord = (tie: Tie | 'relative' | 'partnerInBusiness', sex: 'm' | 'f'): string => ties[tie][sex];

/** Why they think what they think. */
const reasons: Record<NoteKind | 'fame' | 'kin', string> = {
  kin: 'Siete una famiglia',
  familyFriend: 'Conosce la tua famiglia da anni', votedWith: 'Hai votato quello che voleva', votedAgainst: 'Hai votato contro quello che voleva',
  savedCompany: 'Hai messo soldi nella sua azienda quando servivano', hired: 'Da te ha avuto un incarico', dismissed: 'Per causa tua ha perso un incarico',
  gaveShares: 'Da te ha avuto quote di un’azienda', fairDeal: 'Negli affari sei stato generoso sul prezzo', hardDeal: 'Negli affari hai tirato troppo sul prezzo', pushedOut: 'Per causa tua ha perso la sua azienda',
  madeRich: 'Con te ha guadagnato molto', lostMoney: 'Con te ha perso soldi', keptWord: 'Hai mantenuto la parola', brokeWord: 'Non hai mantenuto la parola', timeTogether: 'Avete passato del tempo insieme',
  madePeace: 'Avete fatto pace', event: 'Più cose che vi sono successe', marriedIn: 'Con un matrimonio siete diventati parenti', left: 'Vi siete separati',
  wishDenied: 'Hai deciso contro quello che voleva per sé', wishHelped: 'Hai favorito quello che voleva per sé', passedOver: 'Hai messo un tuo parente al posto che poteva essere suo',
  ownDeal: 'Ha perso soldi per un affare fra te e la vostra holding', slighted: 'Dell’eredità ha avuto molto meno di te', heirOf: 'Era in buoni rapporti con chi c’era prima di te', fame: 'La tua fama',
};
/** Of an `event` the title of its card says it, where there is one: where there is none, the memory of more than one has become a single one (`folded`, bonds.ts); of character no more than this is told. */
export const reasonText = ({ kind, value, cardId }: OpinionView['reasons'][number], titleOf: (cardId: string) => string | null): string =>
  (kind === 'character' ? (value < 0 ? 'Per carattere non vi prendete' : 'Per carattere vi prendete') : (cardId === null ? null : titleOf(cardId)) ?? reasons[kind]);

/** What is said of who has always been near the player, or has married them, from so many points on: other words than of an acquaintance, and love is what one starts from. */
const near: readonly (readonly [from: number, words: string])[] = [
  [40, 'Ti vuole un gran bene'], [0, 'Ti vuole bene'], [-20, 'Ti vuole bene, ma fra voi c’è un po’ di distanza'], [-50, 'Ce l’ha con te'], [-Infinity, 'Con te non vuole più parlare'],
];
/** Of who one is only courting: nobody loves on the first day. */
const courting: typeof near = [[40, 'Ti vuole bene'], [0, 'Sta bene con te'], [-20, 'Ha ancora qualche dubbio su di te'], [-Infinity, 'Fra voi qualcosa non va']];
const NEAR: readonly (Relation | undefined)[] = ['parent', 'child', 'spouse', 'sibling', 'grandparent', 'grandchild', 'stepChild', 'stepParent'];
export const moodText = (value: number, mood: keyof typeof opinion.words, relation: Relation | 'courted' | undefined): string =>
  (relation === 'courted' ? courting.find(([from]) => value >= from)![1] : NEAR.includes(relation) ? near.find(([from]) => value >= from)![1] : opinion.words[mood]);

/** What the two have lived together. */
export const moments = { title: 'Momenti insieme', unanswered: 'Quella volta non hai risposto.' };

/** Of a child, the days that came without a card: a title, and what is said beside it. */
const schoolSaid: Record<SchoolId, string> = { state: 'Nella scuola di tutti', private: 'In una scuola privata', abroad: 'All’estero, lontano da casa' };
const field = (detail: string): string => it.career.schoolField[detail.split(' ')[1] as Ability];
export function dayText({ day, detail, result, mine, other, companyName }: DayMomentView, child: Pick<LifePerson, 'sex'>): { title: string; said: string } {
  const say = (line: string, more: Record<string, string> = {}, sex = child.sex) => fill(bySex(line, sex), more);
  const name = other === null ? null : `${other.firstName} ${other.lastName}`;
  switch (day) {
    case 'school': {
      const [when, school] = detail.split(' ');
      return { title: when === 'first' ? 'Il primo giorno di scuola' : 'Una scuola nuova', said: schoolSaid[school as SchoolId] };
    }
    case 'teacher':
      return { title: 'Qualcuno da cui imparare', said: name === null ? 'Una persona che conoscevi' : name };
    case 'studies': {
      if (detail.startsWith('diploma')) return { title: 'Finita la scuola', said: 'Subito al lavoro, senza altri studi' };
      const why = !mine ? 'Ha scelto da {solo|sola}: {what}' : result === 'good' ? 'Quello che voleva {lui|lei}: {what}' : 'Hai scelto tu: {what}';
      return { title: 'La scelta degli studi', said: say(why, { what: field(detail) }) };
    }
    case 'studiesOver':
      return { title: 'La fine degli studi', said: capital(field(detail)) };
    case 'firstJob':
      if (companyName === null) return { title: 'Il primo lavoro', said: mine ? 'In una tua azienda' : 'In un’azienda che non c’è più' };
      return { title: 'Il primo lavoro', said: mine ? `Con te, in ${companyName}` : `In ${companyName}` };
    case 'ownHome':
      return { title: 'Una casa tutta sua', said: say('È andat{o|a} a vivere per conto suo') };
    case 'wedding':
      return { title: 'Il giorno del suo matrimonio', said: name === null ? say('Si è spos{ato|ata}') : `Con ${name}` };
    case 'firstChild':
      return { title: say('È diventat{o papà|a mamma}'), said: other === null ? 'La sua famiglia cresce' : say('È nat{o|a} {name}', { name: other.firstName }, other.sex) };
  }
}

export const gestures: Record<GestureKind, string> = {
  time: 'Passate del tempo insieme', peace: 'Proponi di fare pace', mentor: 'Chiedi di insegnarti', introduction: 'Fatti presentare',
};

/** Beside time together, how near it is to make a friend of them, as far as the player can tell: nothing is promised. */
export const friendshipText: Record<Friendship, string> = {
  unlike: 'Per carattere non vi prendete: passare del tempo insieme basterà di rado per un’amicizia.',
  rare: 'Passare del tempo insieme basterà di rado per un’amicizia.',
  distant: 'L’amicizia è ancora lontana: prima deve farsi un’opinione migliore di te.',
  recent: 'Per l’amicizia è presto: serve conoscersi da almeno due anni.',
  possible: 'L’amicizia è possibile: ogni volta che vi vedete può nascere, ma ci vuole costanza.',
  spread: 'L’amicizia è possibile, ma quest’anno hai visto molte persone: nasce più facilmente se ne vedi poche.',
  near: 'Siete a un passo dall’amicizia: può nascere la prossima volta che vi vedete.',
};

/** Money lent, on the card of who has it and in Carriera; `{date}` is when it is due. */
export const owes = {
  title: 'Soldi che hai prestato', by: 'Ti deve {sum} entro il {date}.', sum: '{sum} entro il {date}', somebody: 'Un prestito',
  help: 'Non è contato nel tuo patrimonio: potrebbe non tornare.',
};

/** What takes the attention of the player in their life. */
export const busy = {
  card: '{points} fino al {date}: «{title}».', person: '{points} fino al {date}: {name}.', plain: '{points} fino al {date}: la tua vita.',
};

export const groups: Record<PeopleGroup, string> = {
  all: 'Tutti', friends: 'Amici', rivals: 'Rivali', mentors: 'Mentore e allievi', colleagues: 'Colleghi', contacts: 'Conoscenti', family: 'Famiglia',
};

/** `learnt`: there was nothing left to teach. */
const tieNews: Record<Tie, { made: string; ended: string; died: string; learnt?: string }> = {
  friend: { made: 'Tu e {name} ora siete amici.', ended: 'Tu e {name} non siete più amici.', died: 'Hai perso {name}, che ti era {amico|amica}.' },
  rival: { made: 'Fra te e {name} ora c’è rivalità.', ended: 'La rivalità con {name} è finita.', died: '{name} non c’è più, e con {lui|lei} finisce una vecchia rivalità.' },
  mentor: { made: '{name} ora ti fa da mentore.', ended: '{name} non ti fa più da mentore.', learnt: '{name} ti ha insegnato tutto quello che poteva: non ti fa più da mentore.', died: 'Hai perso {name}, che ti faceva da mentore.' },
  pupil: { made: '{name} ora impara da te.', ended: '{name} non impara più da te.', learnt: '{name} ha imparato da te tutto quello che poteva.', died: 'Hai perso {name}, che imparava da te.' },
};

/** A tie made or ended, for the news and for the story of a life; null for what has no words, or for somebody not even remembered. */
export function tieText({ kind, about, data }: NewsView): string | null {
  if (kind !== 'tieChanged' || about == null || !Object.hasOwn(tieNews, String(data.tie))) return null;
  const words = tieNews[data.tie as Tie];
  const line = data.how === 'made' ? words.made : data.why === 'died' ? words.died : (data.why === 'learnt' ? words.learnt : undefined) ?? words.ended;
  const bySex = line.replace(/\{([^{}|]+)\|([^{}|]+)\}/g, (_, him: string, her: string) => (about.sex === 'f' ? her : him));
  return fill(bySex, { name: `${about.firstName} ${about.lastName}` });
}

/** What somebody has answered to what the player asked of them; `{via}` is who was to introduce them. */
const answers: Record<GestureKind, { yes: string; no: string }> = {
  time: { yes: 'Hai passato del tempo con {name}.', no: '{name} non ha voluto passare del tempo con te.' },
  peace: { yes: 'Tu e {name} avete fatto pace.', no: '{name} non vuole fare pace.' },
  mentor: { yes: '{name} accetta di insegnarti. Materia: {ability}.', no: '{name} non accetta di insegnarti. Materia: {ability}.' },
  introduction: { yes: 'Grazie a {via} hai conosciuto {name}.', no: '{via} non ha voluto presentarti {name}.' },
};
const spent = ' Hai speso {sum}.';

/** The same for the news and for the card where it was asked; null for what has no words. */
export function approachText({ kind, about, data }: NewsView): string | null {
  if (kind !== 'approached' || about == null || !Object.hasOwn(answers, String(data.ask))) return null;
  const line = answers[data.ask as GestureKind][data.result === 'yes' ? 'yes' : 'no'];
  const ability = (it.career.ability as Record<string, string>)[String(data.ability)] ?? it.common.none;
  const said = fill(line, { name: `${about.firstName} ${about.lastName}`, via: String(data.via ?? it.common.none), ability });
  return Number(data.spent ?? 0) > 0 ? said + fill(spent, { sum: fmtMoney(Number(data.spent)) }) : said;
}

/** What they think of the player, on their card and in the list. */
export const opinion = {
  title: 'Che cosa pensa di te',
  /** From the best to the worst. */
  words: { fond: 'Ti vuole bene', well: 'Pensa bene di te', neutral: 'Non pensa né bene né male di te', badly: 'Pensa male di te', hostile: 'Non ti sopporta' },
  scale: 'Da −100 a 100: più è alto, più ti vuole bene.',
  why: 'I motivi',
  noReason: 'Vi conoscete, ma fra voi non è ancora successo niente.',
  fades: 'Quello che è successo pesa sempre meno con il tempo.',
  since: 'dal {date}',
  teaches: 'Ti insegna {ability}.',
  learns: 'Impara da te {ability}.',
  never: 'Non vi conoscete ancora.',
  can: 'Che cosa puoi fare',
  /** After what the answer may be. */
  likely: { likely: 'Probabile sì', open: 'Può dire di no', risky: 'Probabile no' },
  likelyHelp: 'È una stima: conta che cosa pensa di te.',
  /** A no costs nothing. */
  cost: 'Se dice sì spendi {sum} e ti prende {points} di attenzione, {months}.',
  attention: 'Se dice sì ti prende {points} di attenzione, {months}.',
  oneMonth: 'per un mese', months: 'per {n} mesi',
  /** Nobody can introduce the player: who could, and of somebody of a great family the way in there is. */
  noWay: 'Nessuno di quelli che conosci può presentarti. Può farlo chi lavora con questa persona, o siede con lei in un consiglio.',
  noWayHouse: 'Oppure compra almeno {part} di un’azienda dove i {family} hanno una parte anche loro: da quel giorno ti presentano la loro gente.', noWaySee: 'Vedi quali aziende',
  nothingToTeach: 'Non ha niente da insegnarti.',
  /** Under what may be asked, once for all of it. */
  askedLately: 'Hai già chiesto qualcosa a {name}. Potrai chiedere di nuovo dal {date}.',
  /** `{n}` with its sign, as the number at the top. */
  needs: 'Di solito dice sì solo chi pensa di te almeno {n}.',
  gives: 'Con un mentore impari di più in quella materia.',
  mentor: 'Chiedi di insegnarti {ability}',
  via: 'Fatti presentare da {via}',
  confirm: '{what}?',
  confirmText: '{name} può dire di sì o di no.',
  gone: 'Adesso non si può più chiedere.',
  ask: 'Chiedi',
  askName: 'Chiedi: {what}',
};

/** The page of whom the player knows. */
export const people = {
  title: 'Persone',
  lead: 'Le persone che conosci, che cosa pensano di te e perché.',
  group: 'Quali persone', sort: 'In ordine',
  sorts: { opinion: 'Chi pensa meglio di te', name: 'Nome', known: 'Da quanto vi conoscete' } satisfies Record<PeopleSort, string>,
  columns: { person: 'Persona', tie: 'Rapporto', opinion: 'Pensa di te', reason: 'Perché', met: 'Vi conoscete' },
  metFrom: 'dal {date}', metBefore: 'da anni',
  noPost: 'Senza incarico', postAt: '{role} di {company}',
  noReason: 'Non è ancora successo niente fra voi',
  empty: {
    all: 'Non conosci ancora nessuno. Le persone si conoscono lavorando insieme, sedendo nello stesso consiglio e facendo affari.',
    friends: 'Non hai ancora amici. Un’amicizia nasce passando del tempo insieme con chi pensa bene di te, o da quello che ti succede.',
    rivals: 'Non hai rivali.',
    mentors: 'Nessuno ti insegna il mestiere, e nessuno lo impara da te. Puoi chiederlo dalla scheda di una persona che conosci.',
    colleagues: 'Oggi non lavori con nessuno.',
    contacts: 'Non hai conoscenti di famiglia.',
    family: 'Non hai parenti conosciuti.',
  } satisfies Record<PeopleGroup, string>,
  /** In a game begun before characters. */
  choose: 'In questa partita nessuno si fa un’idea di te finché non scegli il volto e il carattere del tuo personaggio.',
};

/** Before a choice that somebody will hold against the player. */
export const willMind = '{name} se la prenderà con te.';
/** The same of who is sent away though they did nothing wrong: that alone may make a rival of them. */
export const willNotForgive = '{name} non ha fatto male il suo lavoro: non te lo perdonerà.';
/** The same of something still to be voted. */
export const willMindIfPassed = 'Se passa, {name} se la prenderà con te.';
