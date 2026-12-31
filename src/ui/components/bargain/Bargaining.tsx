/** The table itself, beside what is to be confirmed: what they say, what the player names, how it looks as it is written, and what they have answered. For whoever is hired today, and for whatever else has a price to agree on. */
import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import type { AskTerms, Id, SoughtPost } from '../../../engine/types';
import type { BargainView, BargainWhy } from '../../../engine/viewTypes';
import { bargain as t } from '../../../i18n/bargain';
import type { Payer } from '../../../i18n/bargain';
import { fmtDate, fmtNumber } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import { useFace } from '../../faces';
import { useRelationsCount } from '../../reach';
import { useStore } from '../../store';
import { useSimQuery } from '../../useSimQuery';
import { beginning, figure, linesOf, orTheirs, read, termsText, written } from './terms';
import type { Line, What } from './terms';
import type { Said, Table } from './useTable';
import './bargain.css';

const LABEL: Record<What, string> = { payM: t.pay, sharesPermille: t.part };
const UNIT: Record<What, string> = { payM: '€', sharesPermille: '%' };

/** What is told of the mind of somebody: of a real name it would be made up. */
const OF_THE_MIND: readonly BargainWhy[] = ['opinion', 'character'];
/** Whether it is a company with a real name that would pay: nothing at all is told of why it says what it says. */
const useIsRealCompany = (post: SoughtPost, payer: Payer): boolean => useStore((s) => payer === 'them' && 'companyId' in post && s.identities !== null && Object.hasOwn(s.identities.logos, post.companyId));
/** Whether whoever answers has a real name: the person who is asked, or the company that would pay for the face of who is played. */
function useIsReal(post: SoughtPost, personId: Id, payer: Payer): boolean {
  const face = useFace(personId), isCompany = useIsRealCompany(post, payer);
  return payer === 'us' ? face?.look === null : isCompany;
}

/** What they have said, with who they are and what may have moved them. */
function Answer({ said, name, payer, post, personId, box }: { said: Said; name: string; payer: Payer; post: SoughtPost; personId: Id; box: RefObject<HTMLDivElement> }) {
  const remembers = useRelationsCount(), isReal = useIsReal(post, personId, payer), isCompany = useIsRealCompany(post, payer);
  const { how, terms, why, untilIso, isPushed } = said, words = { name, terms: termsText(terms), date: untilIso === null ? '' : fmtDate(untilIso) };
  const reasons = isCompany ? [] : why.filter(({ what }) => !isReal || !OF_THE_MIND.includes(what)).map(({ side, what }) => (post.kind === 'face' ? t.whyFace[payer] : t.why)[side][what]);
  return (
    <div ref={box} className={`bargain-said said-${how}`} role="status" tabIndex={-1}>
      <strong>{fill(isCompany ? t.real.said[how] : how === 'stays' ? t.said.stays[payer] : t.said[how], words)}</strong>
      {reasons.length > 0 && <span className="quiet">{fill(t.why.says, { why: reasons.join(', e ') })}</span>}
      {how === 'left' && remembers && !isReal && <span className="quiet">{t.said.leftRemembers}</span>}
      {how !== 'left' && isPushed && remembers && !isReal && <span className="quiet">{t.said.pushed}</span>}
    </div>
  );
}

/** One of the figures: written, or moved. */
function Field({ line: { what, min, max, step }, text, value, onText, inputRef }: { line: Line; text: string; value: number | null; onText(text: string): void; inputRef?: RefObject<HTMLInputElement> }) {
  const id = useId(), isWrong = value === null;
  return (
    <div className="bargain-field">
      <label htmlFor={id}>{LABEL[what]}</label>
      <span className="bargain-figure">
        <input ref={inputRef} id={id} className="num" inputMode="decimal" autoComplete="off" value={text} aria-invalid={isWrong} aria-describedby={isWrong ? `${id}-range` : undefined} onChange={(e) => onText(e.target.value)} />
        <span aria-hidden="true">{UNIT[what]}</span>
      </span>
      <input type="range" aria-label={LABEL[what]} min={min} max={max} step={step} value={value ?? min} aria-valuetext={value === null ? undefined : figure(what, value)} onChange={(e) => onText(written(what, Number(e.target.value)))} />
      {isWrong && <p id={`${id}-range`} className="error">{fill(t.range, { least: figure(what, min), most: figure(what, max) })}</p>}
    </div>
  );
}

interface NamingProps { post: SoughtPost; personId: Id; view: BargainView; payer: Payer; again: string; onPropose(terms: AskTerms): Promise<void>; onEnter: { current: (() => void) | null }; isFirst: boolean; isWaiting: boolean }

/** What the player names, and how a yes to it looks. A new one for each round. */
function Naming({ post, personId, view, payer, again, onPropose, onEnter, isFirst, isWaiting }: NamingProps) {
  const lines = linesOf(view, payer), riskId = useId(), words = useIsRealCompany(post, payer) ? t.real : t;
  const [texts, setTexts] = useState(() => { const from = beginning(view, payer); return { payM: written('payM', from.payM), sharesPermille: written('sharesPermille', from.sharesPermille) }; });
  const field = useRef<HTMLInputElement>(null);
  // Whoever opens it writes at once; after an answer it is the answer that is read first.
  useEffect(() => {
    if (!isFirst) return;
    field.current?.focus();
    field.current?.select();
  }, []);
  const valueOf = ({ what, min, max }: Line): number | null => {
    const found = read(what, texts[what]), value = found === null ? null : orTheirs(what, found, view.theirs[what]);
    return value === null || (value !== view.theirs[what] && (value < min || value > max)) ? null : value;
  };
  const values = Object.fromEntries(lines.map((line) => [line.what, valueOf(line)])) as Partial<Record<What, number | null>>;
  const isWhole = lines.every(({ what }) => values[what] !== null), terms: AskTerms | null = isWhole ? { payM: values.payM ?? 0, sharesPermille: values.sharesPermille ?? 0 } : null;
  const { answer } = useSimQuery<BargainView | null>('bargain', post, personId, terms);
  const isOfThis = JSON.stringify(answer?.args[2]) === JSON.stringify(terms), likely = terms === null ? null : answer?.value?.likely ?? null;
  const gains = lines.some(({ what }) => { const value = values[what] ?? null; return value !== null && (payer === 'us' ? value < view.theirs[what] : value > view.theirs[what]); });
  // How it looks may take a moment to be known, while the game is being saved: that stops nobody.
  const isReady = !isWaiting && terms !== null && gains && !(isOfThis && likely === null);
  const propose = () => { if (isReady) void onPropose(terms); };
  onEnter.current = propose;
  return (
    <div className="bargain-naming">
      <h3>{t.yours}</h3>
      {lines.map((line, i) => (
        <Field key={line.what} line={line} text={texts[line.what]} value={values[line.what] ?? null} onText={(text) => setTexts((before) => ({ ...before, [line.what]: text }))} {...(i === 0 && { inputRef: field })} />
      ))}
      <div className="bargain-go">
        <span className={`bargain-likely ${!isWaiting && gains && likely !== null ? likely : 'none'}`} role="note" data-testid="likely">{terms === null || isWaiting ? '' : !gains || (isOfThis && likely === null) ? t.noGain[payer] : likely === null ? it.common.confirming : words.likely[likely]}</span>
        <button type="button" className="primary" aria-disabled={!isReady} aria-describedby={riskId} onClick={propose}>{isWaiting ? words.waiting : t.propose}</button>
      </div>
      <p id={riskId} className="quiet">{fill(words.risk, { again })} {view.roundsLeft === 1 ? t.lastRound : fill(t.rounds, { n: fmtNumber(view.roundsLeft) })}</p>
    </div>
  );
}

export interface BargainingProps {
  post: SoughtPost;
  person: { id: Id; name: string };
  /** Who is seen to answer: a face, or the mark of a company. */
  face?: ReactNode;
  payer: Payer;
  /** When they would hear of it again, once they have left. */
  again?: string;
  table: Table;
  /** What Enter does while a figure is being written: told here to the window that holds it. */
  onEnter: { current: (() => void) | null };
}

export function Bargaining({ post, person: { id, name }, face, payer, again = t.again, table: { view, said, refusal, isWaiting, propose }, onEnter }: BargainingProps) {
  const answer = useRef<HTMLDivElement>(null);
  // Each answer has the keyboard: it is read, and what comes next is one Tab away.
  useEffect(() => { if (said !== null) answer.current?.focus(); }, [said]);
  if (view === null) return null;
  const mayName = view.block === null && said?.how !== 'yes';
  if (!mayName) onEnter.current = null;
  return (
    <section className="bargain" data-testid="bargain">
      <div className="bargain-who">
        {face}
        {said === null ? <p className="bargain-says">{fill(t.says[payer], { terms: termsText(view.theirs) })}</p> : <Answer said={said} name={name} payer={payer} post={post} personId={id} box={answer} />}
      </div>
      {mayName && <Naming key={view.roundsLeft} post={post} personId={id} view={view} payer={payer} again={again} onPropose={propose} onEnter={onEnter} isFirst={said === null} isWaiting={isWaiting} />}
      {view.block === 'talksSpent' && said?.how !== 'yes' && <p className="quiet">{t.noRounds}</p>}
      {refusal !== null && <p className="refusal" role="alert">{refusal}</p>}
    </section>
  );
}
