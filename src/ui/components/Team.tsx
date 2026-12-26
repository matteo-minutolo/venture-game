/** The first-level posts of a company the player leads: who holds them, who would come, who goes. */
import { Fragment, useId, useState } from 'react';
import type { ReactNode } from 'react';
import type { ExecArea } from '../../engine/types';
import type { CandidateView, CharacterView, CompanyRow, CompanyView, ExecView, FoundedView } from '../../engine/viewTypes';
import { fmtNumber, fmtPay } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { areaInText, mandate } from '../../i18n/mandate';
import { willMind } from '../../i18n/relations';
import { useSimQuery } from '../useSimQuery';
import { PostNow } from './Candidates';
import { ProposalButton } from './ConfirmDialog';
import type { Proposal } from './ConfirmDialog';
import { FacedLink } from './PersonLink';
import { TraitBadges } from './person/Traits';
import { Stars } from './Stars';

const t = mandate.team;
const tc = mandate.candidates;

/** In the order of the page of the company. */
const AREAS: ExecArea[] = ['finance', 'operations', 'commercial', 'product'];
/** As many as can be compared at a glance. */
const MOST = 5;

/** Whose shares whoever comes may have, and that a board is born with the first other shareholder: of a company they founded it is known. */
function sharesNote({ listed, stage }: CompanyRow, hire: FoundedView['hire'] | undefined): string | null {
  if (hire === undefined) return !listed && stage !== 'mature' && stage !== 'decline' ? tc.mayGiveShares : null;
  const shares = { pool: tc.fromYours, maybe: tc.mayGiveShares, nothing: null }[hire.gives];
  return [shares, hire.startsBoard && (hire.gives === 'pool' ? tc.startsBoard : tc.mayStartBoard)].filter(Boolean).join(' ') || null;
}

function hiring(company: CompanyRow, area: ExecArea, { person, payM }: CandidateView, hire: FoundedView['hire'] | undefined): Proposal {
  const note = sharesNote(company, hire);
  const words = { name: person.name, company: company.name, area: areaInText[area] };
  return {
    title: fill(tc.confirm, words),
    text: fill(tc.text, words),
    facts: payM > 0 ? [{ label: tc.pay, value: fmtPay(payM) }] : [],
    ...(note !== null && { note }),
    command: { c: 'hireExec', companyId: company.id, area, personId: person.id },
    quiet: true,
    refusals: { ...mandate.block, noCash: mandate.blockOf.hire!.noCash, notAllowed: tc.gone, notFound: tc.gone, postTaken: tc.gone },
    done: fill(tc.done, words),
  };
}

function dismissal(company: CompanyRow, area: ExecArea, { person }: ExecView, isAlone: boolean, willBeMinded: boolean): Proposal {
  const words = { name: person.name, area: areaInText[area] };
  return {
    title: fill(t.dismissConfirm, words),
    text: fill(t.dismissText, words),
    facts: [],
    note: [willBeMinded && fill(willMind, words), isAlone && t.dismissAlone].filter(Boolean).join(' ') || undefined,
    command: { c: 'dismissExec', companyId: company.id, area },
    quiet: true,
    refusals: mandate.block,
    done: fill(t.dismissDone, words),
  };
}

function Candidates({ company, area, hire, onDone }: { company: CompanyRow; area: ExecArea; hire: FoundedView['hire'] | undefined; onDone(done: string): void }) {
  const { answer, failed } = useSimQuery<CandidateView[]>('candidates', company.id, area);
  if (answer === null) return failed ? <p className="quiet">{it.common.failed}</p> : null;
  if (answer.value.length === 0) return <p className="quiet">{tc.none}</p>;
  return (
    <>
      <p className="quiet">{tc.lead}</p>
      <table className="hiring" aria-label={fill(tc.label, { area: it.execArea[area] })}>
        <thead>
          <tr>
            {[tc.person, tc.age, tc.ability, tc.pay, tc.action].map((name) => (
              <th key={name} scope="col">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {answer.value.slice(0, MOST).map((candidate) => {
            const { person, age, ability, payM, post } = candidate;
            return (
              <tr key={person.id}>
                <th scope="row">
                  <FacedLink id={person.id} name={person.name} />
                  <span className="quiet"><PostNow post={post} /></span>
                  <TraitBadges id={person.id} traits={candidate.traits} />
                </th>
                <td className="num">{fmtNumber(age)}</td>
                <td>
                  <Stars {...ability} />
                </td>
                <td className="num">{payM > 0 ? fmtPay(payM) : it.common.none}</td>
                <td>
                  <ProposalButton label={tc.hire} name={fill(tc.hireName, { name: person.name })} proposal={hiring(company, area, candidate, hire)} onDone={onDone} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}

interface Props {
  view: CompanyView;
  row: CompanyRow;
  /** Why nobody can be hired, or sent away, now, in words. */
  hireBlock: string | null;
  dismissBlock: string | null;
  onDone(done: string): void;
  /** Under the posts. */
  children?: ReactNode;
}

export function Team({ view, row, hireBlock, dismissBlock, onDone, children }: Props) {
  const id = useId();
  const [open, setOpen] = useState<ExecArea | null>(null);
  // Until the player has chosen a character, in a game begun before them, nobody keeps anything in mind.
  const relationsCount = useSimQuery<CharacterView | null>('character').answer?.value?.choose === null;
  const execs = view.governance?.execs;
  if (execs === undefined) return null;
  const say = (text: string) => {
    setOpen(null);
    onDone(text);
  };
  const hasEmpty = AREAS.some((area) => execs[area] === null);
  return (
    <section className="mandate-team">
      <h3>{t.title}</h3>
      <p className="quiet">{t.lead}</p>
      <ul>
        {AREAS.map((area) => {
          const exec = execs[area];
          const name = it.execArea[area];
          const shown = open === area && exec === null && hireBlock === null;
          return (
            <Fragment key={area}>
              <li id={`team-${area}`} className={exec === null ? 'vacant' : undefined}>
                <span className="mandate-area">{name}</span>
                {exec === null ? (
                  <>
                    <span className="quiet mandate-holder">{t.empty}</span>
                    <button
                      id={`hire-${area}`}
                      type="button"
                      className="control small"
                      aria-label={shown ? undefined : fill(t.hireName, { area: name })}
                      aria-expanded={shown}
                      aria-describedby={hireBlock === null ? undefined : id}
                      disabled={hireBlock !== null}
                      onClick={() => setOpen(shown ? null : area)}
                    >
                      {shown ? mandate.close : t.hire}
                    </button>
                  </>
                ) : (
                  <>
                    <span className="mandate-holder">
                      <FacedLink id={exec.person.id} name={exec.person.name} />
                      <TraitBadges id={exec.person.id} traits={exec.traits} />
                      <Stars {...exec.ability} />
                      {exec.salaryM !== null && <span className="quiet num mandate-pay">{fill(t.pay, { amount: fmtPay(exec.salaryM) })}</span>}
                    </span>
                    <ProposalButton
                      label={t.dismiss}
                      name={fill(t.dismissName, { name: exec.person.name })}
                      className="control small"
                      disabled={dismissBlock !== null}
                      proposal={dismissal(row, area, exec, view.delegation?.hiring === true, relationsCount)}
                      onDone={say}
                    />
                  </>
                )}
              </li>
              {shown && (
                <li className="mandate-candidates">
                  <Candidates hire={view.founded?.hire} company={row} area={area} onDone={say} />
                </li>
              )}
            </Fragment>
          );
        })}
      </ul>
      {hasEmpty && hireBlock !== null && (
        <p className="quiet" id={id}>
          {hireBlock}
        </p>
      )}
      {children}
    </section>
  );
}
