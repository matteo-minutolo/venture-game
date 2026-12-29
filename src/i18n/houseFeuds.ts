/** A feud between great families, said before something is done that would begin it: with whom, whether it is certain, and what of today it would put an end to. */
import type { FeudAheadView } from '../engine/viewTypes';
import { fmtNames, fmtNumber } from './format';
import { fill } from './it';
import { fillFamily } from './surnames';

const words = {
  /** Who leads the company goes; `{them}`: «i Capobianco». */
  dismissal: { sure: 'Chi la guida è a capo di una grande famiglia. Se passa con il tuo sì, la tua famiglia e {them} entrano in lite', maybe: 'Chi la guida è a capo di una grande famiglia. Se passa con il tuo sì, la tua famiglia e {them} potrebbero entrare in lite' },
  /** A company is taken: nobody knows how they will vote. */
  takeover: { sure: 'Se votano contro e la compri lo stesso, la tua famiglia e {them} entrano in lite', maybe: 'Ne hanno una parte {them}: se votano contro e la compri lo stesso, entrano in lite con la tua famiglia' },
  /** The player votes against, and it is sold all the same. */
  against: { sure: 'A comprare sono {them}, una grande famiglia. Se voti contro e la vendita passa lo stesso, le vostre famiglie entrano in lite', maybe: '' },
  /** After any of these: for how long, unless there is something between them already. */
  years: ', fino a {n} anni.', again: ': quella che c’è già ricomincia da capo, fino a {n} anni.', allies: ', fino a {n} anni, e la vostra alleanza finisce.',
} as const;

export function feudText(what: 'dismissal' | 'takeover' | 'against', { names, isSure, tie, years }: FeudAheadView): string {
  const them = fmtNames(names.map((name) => fillFamily('i {name}', { name })));
  return `${fill(words[what][isSure ? 'sure' : 'maybe'], { them })}${fill(tie === 'feud' ? words.again : tie === 'alliance' ? words.allies : words.years, { n: fmtNumber(years) })}`;
}
