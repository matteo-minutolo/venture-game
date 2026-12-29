/** A feud between great families, said before something is done that would begin it: with whom, whether it is certain, and what of today it would put an end to. */
import type { FeudAheadView } from '../engine/viewTypes';
import { fmtNames, fmtNumber } from './format';
import { fill } from './it';
import { fillFamily } from './surnames';

/** `{them}`: «i Capobianco». A feud there is already begins again; an alliance ends. */
const words = {
  /** Who leads the company goes. */
  dismissal: {
    new: { sure: 'la tua famiglia e {them} entrano in lite, fino a {n} anni', maybe: 'la tua famiglia e {them} potrebbero entrare in lite, fino a {n} anni' },
    again: { sure: 'la lite fra la tua famiglia e {them} ricomincia da capo, fino a {n} anni', maybe: 'la lite fra la tua famiglia e {them} potrebbe ricominciare da capo, fino a {n} anni' },
    before: 'Chi la guida è a capo di una grande famiglia. Se passa con il tuo sì, ',
  },
  /** A company is taken: nobody knows how they will vote. */
  takeover: {
    new: { sure: 'le vostre famiglie entrano in lite, fino a {n} anni', maybe: 'le vostre famiglie entrano in lite, fino a {n} anni' },
    again: { sure: 'la vostra lite ricomincia da capo, fino a {n} anni', maybe: 'la vostra lite ricomincia da capo, fino a {n} anni' },
    before: 'Ne hanno una parte {them}. Se votano contro e la vendita passa lo stesso, ',
  },
  /** The player votes against, and it is sold all the same. */
  against: {
    new: { sure: 'le vostre famiglie entrano in lite, fino a {n} anni', maybe: 'le vostre famiglie potrebbero entrare in lite, fino a {n} anni' },
    again: { sure: 'la vostra lite ricomincia da capo, fino a {n} anni', maybe: 'la vostra lite potrebbe ricominciare da capo, fino a {n} anni' },
    before: 'A comprare sono {them}, una grande famiglia. Se voti contro e la vendita passa lo stesso, ',
  },
  /** After any of these. */
  allies: ', e la vostra alleanza finisce',
} as const;

export function feudText(what: 'dismissal' | 'takeover' | 'against', { names, isSure, tie, years }: FeudAheadView): string {
  const them = fmtNames(names.map((name) => fillFamily('i {name}', { name }))), { before, new: fresh, again } = words[what];
  return `${fill(`${before}${(tie === 'feud' ? again : fresh)[isSure ? 'sure' : 'maybe']}`, { them, n: fmtNumber(years) })}${tie === 'alliance' ? words.allies : ''}.`;
}
