/** What the player can do from their own seat on a board: a little as a director, more as its Chair. */
import { useId, useState } from 'react';
import type { Id } from '../../engine/types';
import type { CareerView, CompanyRow, CompanyView, GovernanceView, JobPreviewView, PostPreviewView, SeatView } from '../../engine/viewTypes';
import { fmtDate, fmtNames, fmtPay } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { useStore } from '../store';
import { tradesOnceLeft } from '../tradesOnceLeft';
import { useSaidToday } from '../useSaidToday';
import { feudText } from '../../i18n/houseFeuds';
import { willMindIfPassed } from '../../i18n/relations';
import { useRelationsCount } from '../reach';
import { useSimQuery } from '../useSimQuery';
import { Agenda, boardItems } from './Agenda';
import { Candidates } from './Candidates';
import { Dialog, ProposalButton } from './ConfirmDialog';
import type { Proposal } from './ConfirmDialog';
import { AttentionChange } from './JobOffers';
import { hasOperativePost, isLeader } from './Mandate';
import { isLeadSearched, LeadSearch } from './search/LeadSearch';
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

function leavingSeat(company: CompanyRow, { kind, isChair }: SeatView, view: CompanyView): Proposal {
  return {
    title: t.post.leaveSeatConfirm,
    text: [
      fill(t.post.leaveSeatText, { company: company.name }),
      isChair && t.post.alsoChair,
      kind === 'independent' ? t.post.vacant : t.post.delegate,
    ].filter(Boolean).join(' '),
    facts: [],
    // Who works there goes on seeing it from inside.
    note: `${hasOperativePost(view) ? '' : t.post.leaveSeatNote} ${tradesOnceLeft(view.ifSeatLeft)}`.trim(),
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

/** They put themself forward to lead it: says first what it takes, as for any post. */
function MyselfButton({ row, playerId, outgoing, feud, onDone }: { row: CompanyRow; playerId: Id; outgoing: string | null; feud: string | null; onDone(done: string): void }) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <button type="button" className="control" onClick={() => setAsking(true)}>
        {t.ceo.me.button}
      </button>
      {asking && (
        <MyselfDialog
          row={row}
          playerId={playerId}
          outgoing={outgoing}
          feud={feud}
          onCancel={() => setAsking(false)}
          onDone={() => {
            setAsking(false);
            onDone(t.ceo.me.done);
          }}
        />
      )}
    </>
  );
}

function MyselfDialog({ row, playerId, outgoing, feud, onDone, onCancel }: { row: CompanyRow; playerId: Id; outgoing: string | null; feud: string | null; onDone(): void; onCancel(): void }) {
  const relationsCount = useRelationsCount();
  const run = useStore((s) => s.run);
  const preview = useSimQuery<PostPreviewView | null>('jobPreview', { companyId: row.id, kind: 'ceo', area: null });
  const career = useSimQuery<CareerView | null>('career');
  if ((preview.answer === null && !preview.failed) || (career.answer === null && !career.failed)) return null;
  const change = preview.answer?.value ?? null;
  const now = career.answer?.value?.attention;
  const { confirm, text, pay, refused } = t.ceo.me;
  const act = async () => {
    const why = await run({ c: 'proposeMotion', companyId: row.id, kind: 'replaceCeo', personId: playerId }, { quiet: true });
    return why && (why === 'alreadyOpen' ? t.candidate.waiting : why === 'notAllowed' ? refused : it.errors[why]);
  };
  return (
    <Dialog title={confirm} text={fill(text, { company: row.name })} note={[pay, outgoing !== null && relationsCount && fill(willMindIfPassed, { name: outgoing })].filter(Boolean).join(' ')} warning={feud ?? undefined} act={act} onDone={onDone} onCancel={onCancel}>
      {change !== null && now !== undefined && <AttentionChange preview={change} now={now} />}
      {change !== null && change.salaryLost > 0 && <p className="dialog-line">{fill(t.ceo.me.salary, { amount: fmtPay(change.salaryLost) })}</p>}
    </Dialog>
  );
}

/** A seat of theirs where somebody else sits: they may have it back. */
function DelegatedSeat({ row, seats, back, onDone }: { row: CompanyRow; seats: SeatView[]; back: CompanyView['seatBack']; onDone(done: string): void }) {
  const [asking, setAsking] = useState(false);
  const id = useId();
  const from = back?.fromIso ?? null;
  const names = seats.map(({ person }) => person.name);
  return (
    <Panel title={t.seatTitle} className="chair-desk" testId="seat-delegated">
      <div className="desk-row">
        <div>
          <p>{names.length === 1 ? fill(t.back.one, { name: names[0]! }) : fill(t.back.many, { names: fmtNames(names) })}</p>
          {from !== null && <p className="quiet num" id={id}>{fill(t.back.from, { date: fmtDate(from) })}</p>}
        </div>
        <button type="button" className="control" disabled={from !== null} aria-describedby={from === null ? undefined : id} onClick={() => setAsking(true)}>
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

/** For who does not sit there in person, only the seat they may take back, if there is one. */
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
        {theirs.length > 0 && <DelegatedSeat row={row} seats={theirs} back={view.seatBack} onDone={setDone} />}
      </>
    );
  }
  const { isChair } = me;
  const isSearching = isLeadSearched(row.id);
  const outgoing = isLeader(view) ? null : view.governance?.ceo?.person.name ?? null;
  const reason = view.governance?.standing?.reason ?? null;
  const block = reason === null ? null : it.career.standing[reason];
  return (
    <Panel title={isChair ? t.title : t.seatTitle} className="chair-desk" testId="chair-desk">
      <p className="quiet">{isChair ? t.lead : isLeader(view) ? t.seatLeadHead : t.seatLead}</p>
      {done !== null && <Said text={done} />}
      {isChair && (
        <section>
          <h3>{t.agenda.title}</h3>
          <Agenda companyId={row.id} items={boardItems(view.openMotions, row.id)} />
        </section>
      )}
      {/* Who leads it does not look for somebody in their own place: to go, they resign. */}
      {!isLeader(view) && (
        <Candidates
          company={row} view={view} opening="ceo" outgoing={outgoing} block={successorBlock(view)} onDone={setDone} startsOpen={isSearching}
          more={<LeadSearch view={view} row={row} onDone={setDone} />}
        >
          <MyselfButton row={row} outgoing={outgoing} feud={view.dismissFeud === undefined ? null : feudText('dismissal', view.dismissFeud)} playerId={me.person.id} onDone={setDone} />
        </Candidates>
      )}
      {isChair && board.blocs.vacant > 0 && <Candidates company={row} view={view} opening="director" outgoing={null} block={null} onDone={setDone} />}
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
          <ProposalButton label={t.post.leaveSeat} proposal={leavingSeat(row, me, view)} onDone={setDone} />
        </div>
      </section>
    </Panel>
  );
}
