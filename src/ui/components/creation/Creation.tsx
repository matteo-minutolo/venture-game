/** Creating the character of the player in five steps, with the character taking shape beside them. */
import { useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import type { CreationProblem } from '../../../engine/creation';
import type { PlayerSetup } from '../../../engine/types';
import { creation } from '../../../i18n/creation';
import { fill, it } from '../../../i18n/it';
import { previewOf } from '../../../worker/starts';
import { CreationCard } from './CreationCard';
import './creation.css';
import { LAST, problemsIn, setupOf, useDraft, WHERE } from './draft';
import type { Kept, Step } from './draft';
import { FamilyStep } from './FamilyStep';
import { fixesOf, problemText } from './problems';
import { SchoolStep } from './SchoolStep';
import { StepBar } from './StepBar';
import { SummaryStep } from './SummaryStep';
import { TraitStep } from './TraitStep';
import { WhoStep } from './WhoStep';

const t = creation.steps;

/** Not said until the player goes on or begins: it is only something they are still doing. */
const isUnderWay = ({ why }: CreationProblem) => why === 'name' || why === 'howManyTraits';

interface Props {
  kept: Kept;
  /** The world they will live in, with the way to change it. */
  world: ReactNode;
  isStarting: boolean;
  /** Why the game could not begin. */
  failure: string | null;
  onStart(setup: PlayerSetup): void;
}

export function Creation({ kept, world, isStarting, failure, onStart }: Props) {
  const { draft, set, choose, undo } = useDraft(kept);
  const { now: choice, step } = draft;
  const preview = previewOf(setupOf(choice));
  /** As they were when the step was opened: what has changed since is marked. */
  const [before, setBefore] = useState(choice);
  const problems = problemsIn(choice);
  const [isTold, setTold] = useState(false);
  const said = problems.find((problem) => isTold || !isUnderWay(problem)) ?? null;

  const heading = useRef<HTMLHeadingElement>(null);
  const place = useRef<HTMLDivElement>(null);
  // Whoever goes by keyboard, or has the page read, begins again from the title of the step.
  useEffect(() => {
    heading.current?.focus();
    if (place.current !== null) place.current.scrollTop = 0;
  }, [step]);

  // What is missing is where they can write it at once.
  useEffect(() => {
    if (isTold) place.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [isTold, step]);

  const open = (to: Step) => {
    setTold(false);
    setBefore(choice);
    set({ step: to });
  };
  const begin = () => {
    if (isStarting) return;
    const first = problems[0];
    if (first === undefined) onStart(setupOf(choice));
    else {
      if (WHERE[first.why] !== step) open(WHERE[first.why]);
      setTold(true);
    }
  };
  /** Enter goes on, as the button does. What is wrong in this step is put right before leaving it. */
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (step === LAST) begin();
    else if (problems.some(({ why }) => WHERE[why] === step)) setTold(true);
    else open((step + 1) as Step);
  };
  const wrong = problems.filter((problem) => isTold || !isUnderWay(problem)).map(({ why }) => WHERE[why]);
  return (
    <main className="creation" data-testid="creation">
      <header className="creation-head">
        <div>
          <h1>{creation.title}</h1>
          {world}
        </div>
        <StepBar step={step} wrong={wrong} disabled={isStarting} onGo={open} />
      </header>
      <form className="creation-step" onSubmit={onSubmit}>
        <div className="creation-title">
          <div>
            <h2 ref={heading} tabIndex={-1}>{t.titles[step]}</h2>
            <p className="quiet">{t.leads[step]}</p>
          </div>
        </div>
        <div className="creation-scroll" ref={place}>
          {step === 0 && <WhoStep draft={draft} choose={choose} onPage={(page) => set({ page })} />}
          {step === 1 && <FamilyStep choice={choice} choose={choose} />}
          {step === 2 && <SchoolStep choice={choice} choose={choose} />}
          {step === 3 && <TraitStep traits={choice.traits} sex={choice.sex} choose={choose} />}
          {step === 4 && <SummaryStep choice={choice} preview={preview} onGo={open} />}
        </div>
        {(said !== null || failure !== null) && (
          <div className="creation-problem">
            <p role="alert">{failure ?? problemText(said!, choice)}</p>
            {failure === null && fixesOf(said!, choice).map(({ text, part }) => (
              <button key={text} type="button" className="control small" onClick={() => choose(part)}>{text}</button>
            ))}
            {failure === null && WHERE[said!.why] !== step && (
              <button type="button" className="control small" onClick={() => open(WHERE[said!.why])}>{fill(creation.fixes.go, { step: t.names[WHERE[said!.why]]! })}</button>
            )}
          </div>
        )}
        {/* Seen beside the title, but after the choices for who goes by keyboard: a hurried Enter must not take one back. */}
        <button type="button" className="control small creation-undo" disabled={draft.past.length === 0 || isStarting} title={t.undoHelp} onClick={undo}>{t.undo}</button>
        <footer className="creation-foot">
          {step > 0 && <button type="button" className="control" disabled={isStarting} onClick={() => open((step - 1) as Step)}>{t.back}</button>}
          <span />
          {step < LAST && <button type="button" className="control now" disabled={isStarting} onClick={begin}>{isStarting ? it.newGame.creating : t.now}</button>}
          <button type="submit" className="primary" disabled={isStarting}>{step < LAST ? t.next[step] : isStarting ? it.newGame.creating : t.begin}</button>
        </footer>
      </form>
      <CreationCard choice={choice} preview={preview} before={before} />
    </main>
  );
}
