/**
 * The confirmation of anything whose price may be agreed on: what will happen and on what terms, the button that does it, and beside it the one to bargain, in this very window. Whoever takes the first word presses once. `about` says all of
 * it for the terms of the moment, those first asked or those they have come to.
 */
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { AskTerms, Command, Id, SoughtPost } from '../../../engine/types';
import { bargain as t, bargainBlocks } from '../../../i18n/bargain';
import type { Payer } from '../../../i18n/bargain';
import { fmtDate } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import { useStore } from '../../store';
import { Dialog } from '../ConfirmDialog';
import type { Proposal } from '../ConfirmDialog';
import { PersonFace } from '../person/Portrait';
import { Bargaining } from './Bargaining';
import { figure } from './terms';
import type { What } from './terms';
import { useTable } from './useTable';

/** `command`: absent where to confirm is only to choose; `action`: what its button says, if not the usual; `isVoted`: it is others who decide, later. */
export type About = Omit<Proposal, 'command' | 'board'> & { command?: Command; action?: string; isVoted?: boolean };
/** A figure of the terms as it is now, and beside it what it was. */
export type Figure = (what: What) => ReactNode;

interface Props {
  post: SoughtPost;
  person: { id: Id; name: string };
  /** What they ask, or offer, as the page showed it: `hasTalked` tells `about` that what it is given was agreed on. */
  asked: AskTerms;
  about(terms: AskTerms, figureOf: Figure, hasTalked: boolean): About;
  /** Who pays: the player's side, unless said. */
  payer?: Payer;
  face?: ReactNode;
  again?: string;
  /** The player has asked to bargain, and not to confirm. */
  startsOpen?: boolean;
  onDone(done: string, terms: AskTerms): void;
  onCancel(): void;
}

/** Where who has left is told of (TalksLines.tsx): it has the keyboard once the window is closed. What opened it is gone with them, or is of somebody else by now. */
const TOLD = '[data-told]';

export function BargainConfirm({ post, person, asked, about, payer = 'us', face, again, startsOpen = false, onDone, onCancel }: Props) {
  const run = useStore((s) => s.run), table = useTable(post, person.id), { view, said } = table;
  const [isOpen, setOpen] = useState(startsOpen), onEnter = useRef<(() => void) | null>(null);
  const hasLeft = said?.how === 'left' || view?.block === 'talksShut', hasTalked = view !== null && view.mine !== null && !hasLeft;
  const isShown = isOpen && view !== null && view.block !== 'noTalks';
  // Where the same person asks for less on another page, it is from there that one bargains, and that may be taken too.
  const terms = hasTalked || (isShown && !hasLeft) ? view.theirs : asked;
  const left = useRef(false);
  left.current = hasLeft;
  useEffect(() => () => {
    if (left.current) requestAnimationFrame(() => [...document.querySelectorAll<HTMLElement>(TOLD)].at(-1)?.focus());
  }, []);

  const figureOf: Figure = (what) => {
    const was = view?.first[what] ?? terms[what], is = figure(what, terms[what]), before = figure(what, was);
    return !hasTalked || is === before ? is : <>{is} <span className="quiet bargain-before">{fill(t.before[payer], { was: before })}</span></>;
  };
  const { title, text, facts, note, warning, command, refusals, quiet, done, action = it.common.confirm, isVoted = false } = about(terms, figureOf, hasTalked);
  const act = async () => {
    if (command === undefined) return null;
    const refusal = await run(command, { quiet });
    return refusal && (refusals?.[refusal] ?? it.errors[refusal]);
  };
  /** They may still name something: to take what is said now is the other way. */
  const isNaming = isShown && view.block === null && said?.how !== 'yes';
  const until = hasTalked && view.untilIso !== null ? fill(isVoted ? t.untilVoted : t.until, { date: fmtDate(view.untilIso) }) : null;
  return (
    <Dialog
      title={title} text={!hasLeft ? text : said === null ? bargainBlocks.talksShut : ''} facts={hasLeft ? [] : facts} note={hasLeft ? undefined : [until, note].filter(Boolean).join(' ') || undefined} warning={hasLeft ? undefined : warning}
      action={isNaming ? t.take[payer] : action} act={act} onDone={() => onDone(done, terms)} onCancel={onCancel} isOver={hasLeft} isSecond={isNaming}
      {...(isNaming && { onEnter: () => onEnter.current?.() })}
      {...(!isShown && view !== null && view.block === null && { other: <button type="button" className="control" aria-label={fill(t.openName, { name: person.name })} onClick={() => setOpen(true)}>{t.open}</button> })}
      {...(isShown && {
        beside: <Bargaining post={post} person={person} face={face ?? <PersonFace id={person.id} name={person.name} size="card" />} payer={payer} table={table} onEnter={onEnter} {...(again !== undefined && { again })} />,
      })}
    />
  );
}
