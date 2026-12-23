/** Lets a shareholder with enough of a company ask the others to vote on something. */
import { useId, useState } from 'react';
import type { Id, ProposableKind } from '../../engine/types';
import type { CompanyRow, CompanyView, MotionView, ProposalOption } from '../../engine/viewTypes';
import { fmtMoney, fmtMonths, fmtStake } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { ProposalButton } from './ConfirmDialog';
import type { Proposal } from './ConfirmDialog';
import { Panel } from './Panel';

const t = it.decisions;

/** In the order shown. */
const KINDS: ProposableKind[] = ['replaceCeo', 'dividend', 'seekSale', 'liquidation'];

/** Why the proposal cannot be made now, in words. */
function whyNot(option: ProposalOption & { available: false }, kind: ProposableKind): string {
  if (option.reason === 'cooldown') return t.cooldown[kind];
  if (option.reason !== 'cashBelowReserve') return t.block[option.reason];
  const { months, missing } = option.reserve;
  return missing === null
    ? fill(t.cashBelowReserve.plain, { months: fmtMonths(months) })
    : fill(t.cashBelowReserve.missing, { months: fmtMonths(months), amount: fmtMoney(missing) });
}

function proposalOf(row: CompanyRow, kind: ProposableKind, threshold: MotionView['threshold']): Proposal {
  const { what } = t.proposal[kind];
  const effect = kind === 'dividend' && row.listed && t.dividendListed;
  return {
    title: t.confirm,
    text: [fill(what, { company: row.name }), effect, t.confirmRules[threshold]]
      .filter(Boolean).join(' '),
    facts: [],
    note: t.confirmNote,
    command: { c: 'proposeMotion', companyId: row.id, kind },
    refusals: { alreadyOpen: t.alreadyOpen },
    done: t.proposed,
  };
}

/** What the player has just proposed. */
interface Proposed {
  text: string;
  kind: ProposableKind;
  /** Once it shows up: at most one of each kind is open. */
  id: Id | null;
}

export function ProposeVote({ row, view }: { row: CompanyRow; view: CompanyView }) {
  const [done, setDone] = useState<Proposed | null>(null);
  const id = useId();

  // It is said until they vote on it, or until it closes.
  const awaited = view.openMotions.filter((m) => m.myVote === null);
  if (done !== null && done.id === null) {
    const motion = awaited.find((m) => m.kind === done.kind);
    if (motion !== undefined) setDone({ ...done, id: motion.id });
  } else if (done !== null && !awaited.some((m) => m.id === done.id)) {
    setDone(null);
  }

  const stake = fmtStake(row.myStake);
  return (
    <Panel title={t.propose} testId="propose-vote">
      <p className="quiet" id={`${id}-lead`}>
        {fill(view.canPropose ? t.proposeLead : t.belowThreshold, { stake })}
      </p>
      {done !== null && (
        <p className="done" role="status">
          {done.text}
        </p>
      )}
      <ul className="proposals">
        {KINDS.map((kind) => {
          const option = view.proposals[kind];
          const { reason, threshold } = option;
          const { name } = t.proposal[kind];
          // Said once for all of them, above.
          const isTooSmall = reason === 'belowThreshold';
          return (
            <li key={kind}>
              <span>{name}</span>
              <ProposalButton
                label={t.proposeButton}
                name={fill(t.proposeLabel, { name })}
                describedBy={reason === null ? undefined : `${id}-${isTooSmall ? 'lead' : kind}`}
                disabled={reason !== null}
                proposal={proposalOf(row, kind, threshold)}
                onDone={(text) => setDone({ text, kind, id: null })}
              />
              {reason !== null && !isTooSmall && (
                <p className="quiet" id={`${id}-${kind}`}>
                  {whyNot(option, kind)}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
