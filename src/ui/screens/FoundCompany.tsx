/** Founding a company in four steps, with the company taking shape beside them. */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { FoundingView, LeaderView } from '../../engine/viewTypes';
import { fmtMoney } from '../../i18n/format';
import { founding } from '../../i18n/founding';
import { fill, it } from '../../i18n/it';
import { CompanyCard } from '../components/founding/CompanyCard';
import { isAccepted, isForAnother, poolOf, PROPOSALS, useDraft, useMoneyMonths, useSoughtLead } from '../components/founding/draft';
import type { Step } from '../components/founding/draft';
import '../components/founding/founding.css';
import { LeaderStep } from '../components/founding/LeaderStep';
import { LogoStep } from '../components/founding/LogoStep';
import { MoneyStep } from '../components/founding/MoneyStep';
import { SectorStep } from '../components/founding/SectorStep';
import { StepBar } from '../components/founding/StepBar';
import { WhatToFound } from '../components/founding/WhatToFound';
import { useLogoKit } from '../components/founding/useLogoKit';
import { useStore } from '../store';
import type { FoundCommand, Founded, Refusal } from '../store';
import { useSettled } from '../useSettled';
import { useSimQuery } from '../useSimQuery';
import { Whole } from '../whole';

const t = founding.steps;

/** Why a step is not done, in words; `waiting`: it is not known yet; null if it is done. */
type Lack = string | 'waiting' | null;

/** Where what the game refuses can be put right; the last step for all the rest. */
const WHERE: Partial<Record<Refusal, Step>> = { invalidName: 0, nameTaken: 0, notFound: 0, invalidLogo: 1, candidateGone: 2, termsChanged: 2 };

/** While a name is being written, the logo waits for it. */
const WRITING_MS = 400;

/** Time stands still, so that who would lead the company, and the cash, do not change under the choice. The player may start it again. */
function useStillTime(): void {
  useEffect(() => {
    const release = useStore.getState().holdTime();
    let isOurs = true;
    const stopWatching = useStore.subscribe(({ speed }) => {
      if (speed !== 0) isOurs = false;
    });
    return () => {
      stopWatching();
      if (isOurs) release();
    };
  }, []);
}

interface Props {
  /** Founds it: gives back the new company, or why it was refused. Either way everything on show is asked for again, as the store's `run` does. */
  found(command: FoundCommand): Promise<Founded>;
}

function Steps({ view, found }: Props & { view: FoundingView }) {
  const go = useStore((s) => s.go);
  const tellDone = useStore((s) => s.tellDone);
  const isStill = useStore((s) => s.speed === 0);
  const seed = useStore((s) => s.marks?.seed);
  const { draft, change, forget } = useDraft();
  const { kit, failed: kitFailed } = useLogoKit();
  const { step, sectorId, chosen, lead, capital } = draft;
  const name = draft.name.trim();
  const sector = view.sectors.find(({ id }) => id === sectorId) ?? null;

  const checked = useSimQuery<'invalidName' | 'nameTaken' | null>('nameProblem', name);
  const isChecked = checked.answer?.args[0] === name;
  // Those of another sector are not looked at.
  const asked = useSimQuery<LeaderView[]>('leaders', sectorId ?? view.sectors[0]!.id);
  /** What the game has said to be no longer so. */
  const [outdated, setOutdated] = useState<typeof asked.answer>(null);
  const leaders = asked.answer !== null && asked.answer !== outdated && asked.answer.args[0] === sectorId ? asked.answer.value : null;
  // Only on the terms the player has said yes to.
  const sought = useSoughtLead(sectorId ?? view.sectors[0]!.id, lead);
  const comes = sought.row !== null && sought.row.answer.comes && isAccepted(lead, sought.row) ? sought.row : null;
  const leader = leaders?.find((one) => isAccepted(lead, one)) ?? comes;

  // Of the least, until there is an amount to ask about.
  const least = sector ?? view.sectors[0]!;
  const monthsOf = useMoneyMonths(least.id, capital ?? least.minCapital, leader?.payM ?? null);
  const months = sector === null || capital === null ? null : monthsOf;

  const settled = useSettled(name, WRITING_MS);
  const logoName = step === 0 ? settled : name;
  const logo = useMemo(() => {
    if (chosen !== null) return chosen.logo;
    if (kit === null || seed === undefined || sectorId === null || logoName === '') return null;
    return kit.generateLogo(seed, draft.page * PROPOSALS, logoName, sectorId);
  }, [chosen, kit, seed, draft.page, logoName, sectorId]);

  const affordable = Math.min(...view.sectors.map(({ minCapital }) => minCapital));
  const tooPoor = fill(founding.tooPoor, { amount: fmtMoney(affordable) });
  const lackOf: Record<Step, () => Lack> = {
    0: () => {
      if (affordable > view.cash) return tooPoor;
      const missing: string[] = [];
      if (name === '') missing.push(founding.sector.missingName);
      if (sector === null) missing.push(founding.sector.missingSector);
      else if (sector.minCapital > view.cash) missing.push(founding.sector.cannotPay);
      if (missing.length > 0) return missing.join(' ');
      // If it cannot be asked, the game will say.
      if (!isChecked) return checked.failed ? null : 'waiting';
      const problem = checked.answer!.value;
      return problem === null ? null : it.errors[problem];
    },
    1: () => {
      if (kit === null || seed === undefined) return kitFailed ? founding.logo.failed : founding.logo.loading;
      return chosen !== null && isForAnother(chosen, name, sectorId) ? founding.logo.answer : null;
    },
    2: () => {
      if (lead === null) return founding.leader.missing;
      if (lead === 'me' || leader !== null) return null;
      if (lead.among !== undefined) {
        if (sought.isWaiting) return 'waiting';
        if (sought.failed) return founding.leader.failed;
        return fill(sought.row?.answer.comes === true ? founding.leader.changed : founding.leader.gone, { name: lead.name });
      }
      if (leaders === null) return asked.failed ? founding.leader.failed : 'waiting';
      const isThere = leaders.some(({ person }) => person.id === lead.id);
      return fill(isThere ? founding.leader.changed : founding.leader.gone, { name: lead.name });
    },
    3: () => {
      if (capital !== null) return null;
      return draft.amountText.trim() === '' ? founding.money.missing : founding.money.wrong;
    },
  };
  const lacks = ([0, 1, 2, 3] as const).map((i) => lackOf[i]());
  const firstLacking = lacks.findIndex((lack) => lack !== null && lack !== 'waiting');
  /** The furthest that may be opened: seen already, with all before it in order. */
  const upTo = Math.min(draft.reached, firstLacking === -1 ? 3 : firstLacking) as Step;

  /** The player has asked to go on, and it is not known yet whether they may. */
  const [isGoing, setGoing] = useState(false);
  /** They have asked, and could not: what is missing is said until it is there. */
  const [isTold, setTold] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [isSending, setSending] = useState(false);
  const sending = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const place = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const isFirst = useRef(true);
  // Whoever goes by keyboard, or has the page read, begins again from the title of the step.
  useEffect(() => {
    if (!isFirst.current) heading.current?.focus();
    isFirst.current = false;
    if (place.current !== null) place.current.scrollTop = 0;
  }, [step]);
  // A button that cannot be pressed for a moment loses the focus.
  const wasSending = useRef(false);
  useEffect(() => {
    if (wasSending.current && !isSending && document.activeElement === document.body) next.current?.focus();
    wasSending.current = isSending;
  }, [isSending]);

  const open = (to: Step) => {
    setGoing(false);
    setTold(false);
    setRefusal(null);
    change({ step: to, reached: Math.max(draft.reached, to) as Step });
  };
  const edit = (part: Partial<typeof draft>) => {
    setRefusal(null);
    change(part);
  };
  // Something about an earlier step may have come up meanwhile: it is put right there.
  const lacking = lacks.findIndex((lack, i) => i <= step && lack !== null) as Step | -1;
  const lack = lacking === -1 ? null : lacks[lacking]!;

  const send = async () => {
    if (sending.current || kit === null || logo === null || sector === null || capital === null) return;
    sending.current = true;
    setSending(true);
    setRefusal(null);
    const answer = await found({
      c: 'foundCompany', sectorId: sector.id, name, capital,
      lead: leader && { personId: leader.person.id, payM: leader.payM, sharesPermille: leader.sharesPermille },
      poolPermille: poolOf(draft, view), logo: kit.saveLogo(logo),
    });
    if ('companyId' in answer) {
      forget();
      tellDone({ kind: 'done', text: fill(founding.done, { name }) });
      // Going back opens what was there before, not four empty steps.
      go('company', { companyId: answer.companyId }, { instead: true });
      return;
    }
    sending.current = false;
    setSending(false);
    open(WHERE[answer.refusal] ?? 3);
    if (leader !== null && (answer.refusal === 'termsChanged' || answer.refusal === 'candidateGone')) {
      setOutdated(asked.answer);
      setRefusal(fill(answer.refusal === 'termsChanged' ? founding.leader.changed : founding.leader.gone, { name: leader.person.name }));
    } else {
      setRefusal(it.errors[answer.refusal]);
    }
  };
  // As soon as what is being asked is known, it goes on by itself.
  useEffect(() => {
    if (!isGoing || lack === 'waiting') return;
    setGoing(false);
    if (lack === null) {
      if (step === 3) void send();
      else open((step + 1) as Step);
    } else if (lacking === step) {
      setTold(true);
    } else {
      open(lacking as Step);
      setTold(true);
    }
    // Only what decides whether to go on.
  }, [isGoing, step, lack, lacking]);

  const onNext = () => {
    setRefusal(null);
    setGoing(true);
  };
  /** At the last step, who was to lead it comes no more, or asks for something else: said at once, for nothing can be founded before somebody else is chosen. */
  const leaderGone = step === 3 && lack !== 'waiting' && lacking === 2 && lead !== null ? lack : null;
  const said = refusal ?? leaderGone ?? (isTold && lack !== null && lack !== 'waiting' ? lack : '');
  return (
    <>
      <header className="found-head">
        <div>
          <h1>{founding.title}</h1>
          <p className="quiet">{founding.lead}{isStill && ` ${founding.still}`}</p>
        </div>
        <WhatToFound now="found" />
        <StepBar step={step} upTo={upTo} onGo={open} />
      </header>
      <div className="found-body">
        <section className="found-step" aria-labelledby="found-title">
          <div className="found-scroll" ref={place}>
            <h2 id="found-title" ref={heading} tabIndex={-1}>{t.titles[step]}</h2>
            <Whole of={String(step)}>
              {step === 0 && affordable > view.cash && (
                <p className="found-poor">{tooPoor}</p>
              )}
              {step === 0 && (
                <SectorStep
                  view={view} draft={draft} nameState={isChecked && name !== '' ? checked.answer!.value ?? 'free' : null} onChange={edit} onNext={onNext}
                />
              )}
              {step === 1 && (kit !== null && logo !== null && sectorId !== null && seed !== undefined
                ? <LogoStep draft={draft} name={name} sectorId={sectorId} seed={seed} shown={logo} kit={kit} onChange={edit} />
                : <p className="quiet" role="status">{kitFailed ? founding.logo.failed : founding.logo.loading}</p>)}
              {step === 2 && <LeaderStep view={view} draft={draft} leaders={leaders} sought={sought.row} failed={asked.failed} onChange={edit} />}
              {/* Kept while the others are seen, so that an amount refused for now stays written. */}
              {draft.reached === 3 && sector !== null && (
                <div hidden={step !== 3}>
                  <MoneyStep view={view} sector={sector} leader={leader} draft={draft} months={months} onChange={edit} />
                </div>
              )}
            </Whole>
          </div>
          <footer className="found-foot">
            {step > 0 && (
              <button type="button" className="control" disabled={isSending} onClick={() => { open((step - 1) as Step); setTold(leaderGone !== null); }}>{leaderGone === null ? t.back : t.backToLeader}</button>
            )}
            <p className="loss" role="alert" data-testid="found-problem">{said}</p>
            <button ref={next} type="button" className="primary" disabled={isSending || leaderGone !== null} onClick={onNext}>
              {isSending ? t.founding : step === 3 ? fill(t.found, { name }) : t.next[step]}
            </button>
          </footer>
        </section>
        <CompanyCard view={view} draft={draft} sector={sector} leader={leader} months={months} logo={logo} kit={kit} />
      </div>
    </>
  );
}

export function FoundCompany({ found }: Props) {
  const { answer, failed } = useSimQuery<FoundingView | null>('founding');
  useStillTime();
  const view = answer?.value ?? null;
  return (
    <div className="screen found" data-testid="found-company">
      {view !== null && view.sectors.length > 0 ? <Steps view={view} found={found} /> : (
        <>
          <header className="found-head"><h1>{founding.title}</h1></header>
          {(answer !== null || failed) && <p className="empty">{answer === null ? it.common.failed : founding.notHere}</p>}
        </>
      )}
    </div>
  );
}
