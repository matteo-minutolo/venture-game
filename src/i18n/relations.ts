/** The words of relations: ties, reasons of an opinion, what the player may ask of somebody. */
import type { GestureKind, NoteKind, Tie } from '../engine/types';
import type { NewsView, OpinionView, PeopleGroup } from '../engine/viewTypes';
import { fill } from './it';

/** What somebody is to the player; `{o|a}` by their sex. */
const ties: Record<Tie | 'relative' | 'partnerInBusiness', { m: string; f: string }> = {
  friend: { m: 'amico', f: 'amica' }, rival: { m: 'rivale', f: 'rivale' }, mentor: { m: 'mentore', f: 'mentore' }, pupil: { m: 'allievo', f: 'allieva' },
  relative: { m: 'parente', f: 'parente' }, partnerInBusiness: { m: 'socio in affari', f: 'socia in affari' },
};
export const tieWord = (tie: Tie | 'relative' | 'partnerInBusiness', sex: 'm' | 'f'): string => ties[tie][sex];

/** Why they think what they think. */
const reasons: Record<NoteKind | 'fame', string> = {
  familyFriend: 'Conosce la tua famiglia da anni', votedWith: 'Hai votato quello che voleva', votedAgainst: 'Hai votato contro quello che voleva',
  savedCompany: 'Hai messo soldi nella sua azienda quando servivano', hired: 'Da te ha avuto un incarico', dismissed: 'Per causa tua ha perso un incarico',
  gaveShares: 'Da te ha avuto quote di un’azienda', fairDeal: 'Negli affari hai offerto un prezzo giusto', hardDeal: 'Negli affari hai tirato troppo sul prezzo', pushedOut: 'Per causa tua ha perso la sua azienda',
  madeRich: 'Con te ha guadagnato molto', lostMoney: 'Con te ha perso soldi', keptWord: 'Hai mantenuto la parola', brokeWord: 'Non hai mantenuto la parola', timeTogether: 'Avete passato del tempo insieme',
  madePeace: 'Avete fatto pace', event: 'Qualcosa che vi è successo', fame: 'La tua fama',
};
/** Of an `event` the title of its card says it, where there is one; of character no more than this is told. */
export const reasonText = ({ kind, value, cardId }: OpinionView['reasons'][number], titleOf: (cardId: string) => string | null): string =>
  (kind === 'character' ? (value < 0 ? 'Per carattere non vi prendete' : 'Per carattere vi prendete') : (cardId === null ? null : titleOf(cardId)) ?? reasons[kind]);

export const gestures: Record<GestureKind, string> = {
  time: 'Passate del tempo insieme', peace: 'Proponi di fare pace', mentor: 'Chiedi di insegnarti', introduction: 'Fatti presentare',
};

/** Money lent, on the card of who has it and in Carriera; `{date}` is when it is due. */
export const owes = {
  by: 'Ti deve {sum} entro il {date}.', named: '{name} ti deve {sum} entro il {date}.', nobody: 'Ti devono {sum} entro il {date}.',
  help: 'Non è contato nel tuo patrimonio: potrebbe non tornare.',
};

export const groups: Record<PeopleGroup, string> = {
  all: 'Tutti', friends: 'Amici', rivals: 'Rivali', mentors: 'Mentore e allievi', colleagues: 'Colleghi', contacts: 'Conoscenti', family: 'Famiglia',
};

const tieNews: Record<Tie, { made: string; ended: string; died: string }> = {
  friend: { made: 'Tu e {name} ora siete amici.', ended: 'Tu e {name} non siete più amici.', died: 'Hai perso {name}, che ti era {amico|amica}.' },
  rival: { made: 'Fra te e {name} ora c’è rivalità.', ended: 'La rivalità con {name} è finita.', died: '{name} non c’è più, e con {lui|lei} finisce una vecchia rivalità.' },
  mentor: { made: '{name} ora ti fa da mentore.', ended: '{name} non ti fa più da mentore.', died: 'Hai perso {name}, che ti faceva da mentore.' },
  pupil: { made: '{name} ora impara da te.', ended: '{name} non impara più da te.', died: 'Hai perso {name}, che imparava da te.' },
};

/** A tie made or ended, for the news and for the story of a life; null for what has no words, or for somebody not even remembered. */
export function tieText({ kind, about, data }: NewsView): string | null {
  if (kind !== 'tieChanged' || about == null || !Object.hasOwn(tieNews, String(data.tie))) return null;
  const words = tieNews[data.tie as Tie];
  const line = data.how === 'made' ? words.made : data.why === 'died' ? words.died : words.ended;
  const bySex = line.replace(/\{([^{}|]+)\|([^{}|]+)\}/g, (_, him: string, her: string) => (about.sex === 'f' ? her : him));
  return fill(bySex, { name: `${about.firstName} ${about.lastName}` });
}
