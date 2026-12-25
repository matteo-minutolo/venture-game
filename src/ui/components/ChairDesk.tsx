/** What the player can do from their own seat on a board: a little as a director, more as its Chair. */
import { useId, useState } from 'react';
import type { CompanyRow, CompanyView, GovernanceView, SeatView } from '../../engine/viewTypes';
import { fill, it } from '../../i18n/it';
import { useStore } from '../store';
import { Agenda, boardItems } from './Agenda';
import { Candidates } from './Candidates';
import { ProposalButton } from './ConfirmDialog';
import type { Proposal } from './ConfirmDialog';
import { Panel } from './Panel';
import './chairDesk.css';

const t = it.chair;

/** Why no successor can be named now, in words. */
function successorBlock({ governance }: CompanyView): string | null {
  const reason = governance?.successor?.reason ?? null;
  if (reason === null) return null;
  return reason === 'cooldown' ? it.decisions.cooldown.replaceCeo : it.decisions.block[reason];
}

function standing(company: CompanyRow): Proposal {
  return {
    title: t.post.standConfirm,
    text: fill(t.post.standText, { company: company.name }),
    facts: [],
    note: t.post.standNote,
    command: { c: 'standForChair', companyId: company.id },
    quiet: true,
    refusals: { alreadyOpen: it.career.standing.alreadyOpen, notAllowed: t.post.standRefused },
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
  const day = useStore((s) => s.header?.day);
  const [said, setSaid] = useState<{ text: string; day: typeof day } | null>(null);
  const setDone = (text: string) => setSaid({ text, day });
  // Of that day: "at the next meeting" is no longer true once it has been held.
  const done = said !== null && said.day === day ? said.text : null;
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
  const reason = view.governance?.standing?.reason ?? null;
  const block = reason === null ? null : it.career.standing[reason];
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
