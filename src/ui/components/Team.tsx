/** The first-level posts of a company the player leads: who holds them, who would come, who goes. */
import { Fragment, useId, useState } from 'react';
import type { ReactNode } from 'react';
import type { Cents, ExecArea } from '../../engine/types';
import type { CandidateView, CompanyRow, CompanyView, ExecView, FoundedView } from '../../engine/viewTypes';
import { fmtNumber, fmtPay } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { areaInText, mandate } from '../../i18n/mandate';
import { willMind, willNotForgive } from '../../i18n/relations';
import { search } from '../../i18n/search';
import { useRelationsCount } from '../reach';
import { useStore } from '../store';
import { useSimQuery } from '../useSimQuery';
import { BargainConfirm } from './bargain/BargainConfirm';
import type { Figure } from './bargain/BargainConfirm';
import { AgreedTag, TalksShut } from './bargain/TalksLines';
import { PostNow } from './Candidates';
import { ProposalButton } from './ConfirmDialog';
import type { Proposal } from './ConfirmDialog';
import { FacedLink } from './PersonLink';
import { TraitBadges } from './person/Traits';
import { SearchButton, searchLeft } from './search/SearchButton';
import { ExecConfirm } from './search/SoughtConfirm';
import { Stars } from './Stars';

const t = mandate.team;
const tc = mandate.candidates;

/** In the order of the page of the company. */
const AREAS: ExecArea[] = ['finance', 'operations', 'commercial', 'product'];
/** As many as can be compared at a glance. */
const MOST = 5;

/** How it is with the shares of the company: what an executive has of them (`FoundedView.hire`), and whether, sought by name, they would ask for a part to lead it (`leadAsksPart`). */
type Terms = Pick<CompanyView, 'leadAsksPart'> & { hire: FoundedView['hire'] | undefined };

/** Whose shares whoever comes may have, and that a board is born with the first other shareholder: of a company they founded it is known. */
function sharesNote({ listed, stage }: CompanyRow, hire: FoundedView['hire'] | undefined): string | null {
  if (hire === undefined) return !listed && stage !== 'mature' && stage !== 'decline' ? tc.mayGiveShares : null;
  const shares = { pool: tc.fromYours, maybe: tc.mayGiveShares, nothing: null }[hire.gives];
  return [shares, hire.startsBoard && (hire.gives === 'pool' ? tc.startsBoard : tc.mayStartBoard)].filter(Boolean).join(' ') || null;
}

const notesOf = (company: CompanyRow, { hire, leadAsksPart }: Terms): string | null => [sharesNote(company, hire), leadAsksPart === true && search.wouldAsk].filter(Boolean).join(' ') || null;

function hiring(company: CompanyRow, area: ExecArea, person: CandidateView['person'], payM: Cents, figureOf: Figure, terms: Terms): Proposal {
  const note = sharesNote(company, terms.hire);
  const words = { name: person.name, company: company.name, area: areaInText[area] };
  return {
    title: fill(tc.confirm, words),
    text: fill(tc.text, words),
    facts: payM > 0 ? [{ label: tc.pay, value: figureOf('payM') }] : [],
    ...(note !== null && { note }),
    command: { c: 'hireExec', companyId: company.id, area, personId: person.id },
    quiet: true,
    refusals: { ...mandate.block, noCash: mandate.blockOf.hire!.noCash, notAllowed: tc.gone, notFound: tc.gone, postTaken: tc.gone },
    done: fill(tc.done, words),
  };
}

function dismissal(company: CompanyRow, area: ExecArea, { person, noCause }: ExecView, isAlone: boolean, willBeMinded: boolean): Proposal {
  const words = { name: person.name, area: areaInText[area] };
  return {
    title: fill(t.dismissConfirm, words),
    text: fill(t.dismissText, words),
    facts: [],
    note: [willBeMinded && fill(noCause === true ? willNotForgive : willMind, words), isAlone && t.dismissAlone].filter(Boolean).join(' ') || undefined,
    command: { c: 'dismissExec', companyId: company.id, area },
    quiet: true,
    refusals: mandate.block,
    done: fill(t.dismissDone, words),
  };
}

function MonthsFew({ company, area, terms, onDone }: { company: CompanyRow; area: ExecArea; terms: Terms; onDone(done: string): void }) {
  const { answer, failed } = useSimQuery<CandidateView[]>('candidates', company.id, area);
  // Whoever leaves while they bargain is in the list no more: what is asked of them is not in their row.
  const [asking, setAsking] = useState<CandidateView | null>(null);
  if (answer === null) return failed ? <p className="quiet">{it.common.failed}</p> : null;
  return (
    <>
      <p className="quiet">{answer.value.length === 0 ? tc.none : tc.lead}</p>
      {answer.value.length > 0 && <table className="hiring" aria-label={fill(tc.label, { area: it.execArea[area] })}>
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
                <td className="num">{payM > 0 ? fmtPay(payM) : it.common.none} <AgreedTag isAgreed={candidate.isAgreed} /></td>
                <td>
                  <button type="button" className="control" aria-label={fill(tc.hireName, { name: person.name })} onClick={() => setAsking(candidate)}>{tc.hire}</button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>}
      <TalksShut companyId={company.id} />
      {asking !== null && (
        <BargainConfirm
          post={{ kind: 'cLevel', companyId: company.id, area }} person={asking.person} asked={{ payM: asking.payM, sharesPermille: 0 }}
          about={({ payM }, figureOf) => hiring(company, area, asking.person, payM, figureOf, terms)} onDone={(done) => { setAsking(null); onDone(done); }} onCancel={() => setAsking(null)}
        />
      )}
    </>
  );
}

/** The month's few first, for who is in a hurry; and under them the way to everybody else. */
function Candidates(props: { company: CompanyRow; area: ExecArea; terms: Terms; onDone(done: string): void }) {
  const { company, area, terms, onDone } = props;
  return (
    <>
      <MonthsFew {...props} />
      <p className="search-more">
        <SearchButton
          post={{ kind: 'cLevel', companyId: company.id, area }} title={fill(search.title.join, { area: areaInText[area] })}
          confirm={({ row, close, cancel }) => <ExecConfirm row={row} company={company} area={area} note={row.tie === 'relative' ? sharesNote(company, terms.hire) : notesOf(company, terms)} onCancel={cancel} onDone={(done) => { close(); onDone(done); }} />}
        />
      </p>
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
  // Whoever comes back to a search that was open finds it where it was.
  const [open, setOpen] = useState<ExecArea | null>(() => {
    const left = searchLeft(useStore.getState().params.search, (post) => post.kind === 'cLevel' && post.companyId === row.id);
    return left?.post.kind === 'cLevel' ? left.post.area : null;
  });
  const relationsCount = useRelationsCount();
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
                  <Candidates terms={{ hire: view.founded?.hire, leadAsksPart: view.leadAsksPart }} company={row} area={area} onDone={say} />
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
