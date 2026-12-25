/** What the player can do from their own seat on a board: a little as a director, more as its Chair. */
import { useId, useState } from 'react';
import type { CareerView, CompanyRow, CompanyView, GovernanceView, JobPreviewView, SeatView } from '../../engine/viewTypes';
import { fmtDate, fmtNames } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { useStore } from '../store';
import { useSaidToday } from '../useSaidToday';
import { useSimQuery } from '../useSimQuery';
import { Agenda, boardItems } from './Agenda';
import { Candidates } from './Candidates';
import { Dialog, ProposalButton } from './ConfirmDialog';
import type { Proposal } from './ConfirmDialog';
import { AttentionChange } from './JobOffers';
import { Panel } from './Panel';
import { Said } from './Said';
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

/** Whether they will be able to trade its shares once they have left the seat, and if not until when. */
function tradesOnceLeft(then: CompanyView['ifSeatLeft']): string {
  const { trades } = t.post;
  if (then === null) return '';
  const { block, open } = then;
  if (block === null) {
    return open === null ? trades.free : fill(trades.open, { until: fmtDate(open.untilIso), again: fmtDate(open.againIso) });
  }
  return !block.left || block.dayIso === null ? trades.otherPost : fill(trades[block.why], { date: fmtDate(block.dayIso) });
}

function leavingSeat(company: CompanyRow, { kind, isChair }: SeatView, then: CompanyView['ifSeatLeft']): Proposal {
  return {
    title: t.post.leaveSeatConfirm,
    text: [
      fill(t.post.leaveSeatText, { company: company.name }),
      isChair && t.post.alsoChair,
      kind === 'independent' ? t.post.vacant : t.post.delegate,
    ].filter(Boolean).join(' '),
    facts: [],
    note: `${t.post.leaveSeatNote} ${tradesOnceLeft(then)}`.trim(),
    command: { c: 'leaveSeat', companyId: company.id, what: 'seat' },
    quiet: true,
    done: t.post.leaveSeatDone,
  };
}

/** Says what sitting there again takes and forbids, before they do. */
function BackDialog({ row, onDone, onCancel }: { row: CompanyRow; onDone(done: string): void; onCancel(): void }) {
  const run = useStore((s) => s.run);
  const preview = useSimQuery<JobPreviewView | null>('jobPreview', { companyId: row.id, kind: 'director', area: null });
  const career = useSimQuery<CareerView | null>('career');
  if ((preview.answer === null && !preview.failed) || (career.answer === null && !career.failed)) return null;
  const change = preview.answer?.value ?? null;
  const now = career.answer?.value?.attention;
  const act = async () => {
    const why = await run({ c: 'retakeSeat', companyId: row.id });
    return why && (why === 'cooldown' ? t.back.tooSoon : why === 'notAllowed' ? t.back.refused : it.errors[why]);
  };
  return (
    <Dialog
      title={t.back.confirm}
      text={fill(t.back.text, { company: row.name, limits: row.listed ? t.back.limits.listed : t.back.limits.private })}
      note={t.back.note}
      act={act}
      onDone={() => onDone(t.back.done)}
      onCancel={onCancel}
    >
      {change !== null && now !== undefined && <AttentionChange preview={change} now={now} />}
    </Dialog>
  );
}

/** A seat of theirs where somebody else sits: they may have it back. */
function DelegatedSeat({ row, seats, onDone }: { row: CompanyRow; seats: SeatView[]; onDone(done: string): void }) {
  const [asking, setAsking] = useState(false);
  const names = seats.map(({ person }) => person.name);
  return (
    <Panel title={t.seatTitle} className="chair-desk" testId="seat-delegated">
      <div className="desk-row">
        <p>{names.length === 1 ? fill(t.back.one, { name: names[0]! }) : fill(t.back.many, { names: fmtNames(names) })}</p>
        <button type="button" className="control" onClick={() => setAsking(true)}>
          {t.back.button}
        </button>
      </div>
      {asking && (
        <BackDialog
          row={row}
          onCancel={() => setAsking(false)}
          onDone={(done) => {
            setAsking(false);
            onDone(done);
          }}
        />
      )}
    </Panel>
  );
}

interface Props {
  view: CompanyView;
  row: CompanyRow;
  board: NonNullable<GovernanceView['board']>;
}

/** For who does not sit there in person, only the seat they may take back, if there is one: it votes as they do. */
export function ChairDesk({ view, row, board }: Props) {
  const [done, setDone] = useSaidToday();
  const id = useId();
  const me = board.seats.find((seat) => seat.isMe);
  // What was just done may be to leave: that is still said where the desk was.
  if (me === undefined) {
    const theirs = board.seats.filter((seat) => seat.mine);
    return (
      <>
        {done !== null && <Said text={done} />}
        {theirs.length > 0 && <DelegatedSeat row={row} seats={theirs} onDone={setDone} />}
      </>
    );
  }
  const { isChair } = me;
  const reason = view.governance?.standing?.reason ?? null;
  const block = reason === null ? null : it.career.standing[reason];
  return (
    <Panel title={isChair ? t.title : t.seatTitle} className="chair-desk" testId="chair-desk">
      <p className="quiet">{isChair ? t.lead : t.seatLead}</p>
      {done !== null && <Said text={done} />}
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
          <ProposalButton label={t.post.leaveSeat} proposal={leavingSeat(row, me, view.ifSeatLeft)} onDone={setDone} />
        </div>
      </section>
    </Panel>
  );
}
