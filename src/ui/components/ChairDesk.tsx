/** What the player can do from their own seat on a board: a little as a director, more as its Chair. */
import { useId, useState } from 'react';
import type { CompanyRow, CompanyView, GovernanceView, SeatView } from '../../engine/viewTypes';
import { fill, it } from '../../i18n/it';
import { Agenda, boardItems } from './Agenda';
import { Candidates } from './Candidates';
import { ProposalButton } from './ConfirmDialog';
import type { Proposal } from './ConfirmDialog';
import { Panel } from './Panel';
import { whyNot } from './ProposeVote';
import './chairDesk.css';

const t = it.chair;

/** Why the player cannot stand for Chair now, in words; null if they can. The game has the last word. */
function standingBlock({ openMotions }: CompanyView): string | null {
  return openMotions.some((m) => m.kind === 'electChair' && m.status === 'open') ? t.post.standPending : null;
}

/** Why no successor can be named now, in words. A director needs no part of the shares for it. */
function successorBlock({ proposals }: CompanyView): string | null {
  const option = proposals.replaceCeo;
  return option.available || option.reason === 'belowThreshold' ? null : whyNot(option, 'replaceCeo');
}

function standing(company: CompanyRow): Proposal {
  return {
    title: t.post.standConfirm,
    text: fill(t.post.standText, { company: company.name }),
    facts: [],
    note: t.post.standNote,
    command: { c: 'standForChair', companyId: company.id },
    quiet: true,
    refusals: { alreadyOpen: t.post.standPending, notAllowed: t.post.standRefused },
    done: t.post.standDone,
  };
}

function leavingChair(company: CompanyRow): Proposal {
  return {
    title: t.post.leaveChairConfirm,
    text: fill(t.post.leaveChairText, { company: company.name }),
    facts: [],
    command: { c: 'leaveSeat', companyId: company.id, what: 'chair' },
    quiet: true,
    done: t.post.leaveChairDone,
  };
}

function leavingSeat(company: CompanyRow, { kind, isChair }: SeatView): Proposal {
  return {
    title: t.post.leaveSeatConfirm,
    text: [
      fill(t.post.leaveSeatText, { company: company.name }),
      isChair && t.post.alsoChair,
      kind === 'independent' ? t.post.vacant : t.post.delegate,
    ].filter(Boolean).join(' '),
    facts: [],
    note: t.post.leaveSeatNote,
    command: { c: 'leaveSeat', companyId: company.id, what: 'seat' },
    quiet: true,
    done: t.post.leaveSeatDone,
  };
}

interface Props {
  view: CompanyView;
  row: CompanyRow;
  board: NonNullable<GovernanceView['board']>;
}

/** Nothing for who does not sit there in person: a seat in their right only votes as they do. */
export function ChairDesk({ view, row, board }: Props) {
  const [done, setDone] = useState<string | null>(null);
  const id = useId();
  const me = board.seats.find((seat) => seat.isMe);
  // What was just done may be to leave: that is still said where the desk was.
  if (me === undefined) {
    return done === null ? null : (
      <p className="done" role="status">
        {done}
      </p>
    );
  }
  const { isChair } = me;
  const block = isChair ? null : standingBlock(view);
  return (
    <Panel title={isChair ? t.title : t.seatTitle} className="chair-desk" testId="chair-desk">
      <p className="quiet">{isChair ? t.lead : t.seatLead}</p>
      {done !== null && (
        <p className="done" role="status">
          {done}
        </p>
      )}
      {isChair && (
        <section>
          <h3>{t.agenda.title}</h3>
          <Agenda companyId={row.id} items={boardItems(view.openMotions, row.id)} />
        </section>
      )}
      <Candidates company={row} opening="ceo" block={successorBlock(view)} onDone={setDone} />
      {isChair && board.blocs.vacant > 0 && <Candidates company={row} opening="director" block={null} onDone={setDone} />}
      <section className="desk-row">
        <div>
          <h3>{t.post.title}</h3>
          {!isChair && (
            <p className="quiet" id={id}>
              {block ?? t.post.standHelp}
            </p>
          )}
        </div>
        <div className="desk-buttons">
          {isChair ? (
            <ProposalButton label={t.post.leaveChair} proposal={leavingChair(row)} onDone={setDone} />
          ) : (
            <ProposalButton label={t.post.stand} describedBy={id} disabled={block !== null} proposal={standing(row)} onDone={setDone} />
          )}
          <ProposalButton label={t.post.leaveSeat} proposal={leavingSeat(row, me)} onDone={setDone} />
        </div>
      </section>
    </Panel>
  );
}
