/** Lets a shareholder with enough of a company ask the others to vote on something. */
import { useId, useState } from 'react';
import type { ProposableKind } from '../../engine/types';
import type { CompanyRow, CompanyView, MotionView } from '../../engine/viewTypes';
import { fmtStake } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { ProposalButton } from './ConfirmDialog';
import type { Proposal } from './ConfirmDialog';
import { Panel } from './Panel';

const t = it.decisions;

/** In the order shown, with the majority each needs by the rules of the engine. */
const KINDS: [ProposableKind, MotionView['threshold']][] = [
  ['replaceCeo', 'simple'], ['dividend', 'simple'], ['seekSale', 'twoThirds'], ['liquidation', 'twoThirds'],
];

function proposalOf(row: CompanyRow, kind: ProposableKind, threshold: MotionView['threshold']): Proposal {
  const { what, listed } = t.proposal[kind];
  return {
    title: t.confirm,
    text: [fill(what, { company: row.name }), row.listed && listed, t.confirmRules[threshold]]
      .filter(Boolean).join(' '),
    facts: [],
    note: t.confirmNote,
    command: { c: 'proposeMotion', companyId: row.id, kind },
    refusals: { alreadyOpen: t.alreadyOpen },
    done: t.proposed,
  };
}

export function ProposeVote({ row, view }: { row: CompanyRow; view: CompanyView }) {
  const [done, setDone] = useState<string | null>(null);
  const id = useId();
  const stake = fmtStake(row.myStake);
  return (
    <Panel title={t.propose} testId="propose-vote">
      <p className="quiet" id={`${id}-lead`}>
        {fill(view.canPropose ? t.proposeLead : t.belowThreshold, { stake })}
      </p>
      {done !== null && view.openMotions.some((m) => m.myVote === null) && (
        <p className="done" role="status">
          {done}
        </p>
      )}
      <ul className="proposals">
        {KINDS.map(([kind, threshold]) => {
          const { reason } = view.proposals[kind];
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
                onDone={setDone}
              />
              {reason !== null && !isTooSmall && (
                <p className="quiet" id={`${id}-${kind}`}>
                  {reason === 'cooldown' ? t.cooldown[kind] : t.block[reason]}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
