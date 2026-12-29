/** Before somebody found in the search is taken: what they ask, what becomes of the shares of the player and of the board, what they leave, and who has the last word. */
import type { ExecArea, Id } from '../../../engine/types';
import type { CareerView, CompanyRow, CompanyView, SoughtPage, SoughtView } from '../../../engine/viewTypes';
import { fmtNumber, fmtPay } from '../../../i18n/format';
import { feudText } from '../../../i18n/houseFeuds';
import { fill } from '../../../i18n/it';
import { areaInText, mandate } from '../../../i18n/mandate';
import { willMindIfPassed } from '../../../i18n/relations';
import { search as t } from '../../../i18n/search';
import { useRelationsCount } from '../../reach';
import { resignNote } from '../../resignWords';
import { useSimQuery } from '../../useSimQuery';
import { ConfirmDialog, Dialog } from '../ConfirmDialog';
import type { Proposal } from '../ConfirmDialog';
import { partTerms } from './partTerms';
import { fmtPart } from './words';

const HALF = 0.5;
const said = (lines: (string | false | null | undefined)[]): string => lines.filter(Boolean).join(' ');

/** What they leave to come. `day`: today, that of the founding or that of the vote; `companyId`: the company they come to. */
function leavesText({ answer }: SoughtView, day: keyof typeof t.leavesThen, companyId: Id | null = null): (string | false)[] {
  if (!answer.comes) return [];
  const { leaves, seats } = answer;
  return [leaves !== null && (leaves.companyId === companyId ? t.fromHereThen : fill(t.leavesThen[day], { company: leaves.companyName })), seats > 0 && fill(seats === 1 ? t.seatThen : t.seatsThen, { n: fmtNumber(seats) })];
}
const mindText = ({ answer }: SoughtView): (string | false)[] => (answer.comes ? [answer.isEarly === true && t.early, answer.isUnwanted === true && t.unwanted] : []);

/** What they ask of the company every month: nothing, some relatives. */
const payFacts = ({ payM, asksNothing }: SoughtView): Proposal['facts'] => (asksNothing === true ? [{ label: t.columns.asks, value: t.nothing }] : [{ label: t.pay, value: fmtPay(payM) }]);
const paidBy = ({ payM }: SoughtView): string | false => payM > 0 && t.paidBy;

interface Asking { row: SoughtView; onDone(done: string): void; onCancel(): void }

/** Of a company to be founded: nothing is done yet but to choose them. `pool`: what is to be kept for executives, in thousandths. */
export function FoundingConfirm({ row, pool, onDone, onCancel }: Asking & { pool: number }) {
  const { person: { name }, sharesPermille } = row, left = 1000 - sharesPermille, kept = left - pool;
  return (
    <Dialog
      title={fill(t.confirm.founding, { name })} action={t.choose} act={() => Promise.resolve(null)} onDone={() => onDone('')} onCancel={onCancel}
      text={said([fill(t.text.founding, { name }), ...leavesText(row, 'founding'), sharesPermille > 0 && t.startsBoard, left > 1000 * HALF && kept <= 1000 * HALF && t.losesHalfWithPool])}
      facts={[...payFacts(row), ...(sharesPermille > 0 ? [{ label: t.asksPart, value: fmtPart(sharesPermille) }] : []), ...(pool > 0 ? [{ label: t.pool, value: fmtPart(pool) }] : []), { label: t.left, value: fmtPart(kept) }]}
      note={said([paidBy(row), ...mindText(row)])}
    />
  );
}

/** For who leads the company, or what an executive will. `note`: what else whoever comes may have of it. */
export function ExecConfirm({ row, company, area, note, onDone, onCancel }: Asking & { company: CompanyRow; area: ExecArea; note: string | null }) {
  const { person: { id, name }, payM } = row, words = { name, company: company.name, area: areaInText[area] };
  const proposal: Proposal = {
    title: fill(t.confirm.cLevel, words), text: said([fill(t.text.cLevel, words), ...leavesText(row, 'today', company.id)]), facts: payFacts(row), note: said([paidBy(row), note, ...mindText(row)]),
    command: { c: 'hireExec', companyId: company.id, area, personId: id, payM }, quiet: true,
    refusals: { ...mandate.block, ...t.refused, noCash: mandate.blockOf.hire!.noCash!, postTaken: mandate.candidates.gone }, done: fill(t.done.cLevel, words),
  };
  return <ConfirmDialog proposal={proposal} onCancel={onCancel} onDone={() => onDone(proposal.done)} />;
}

/** Of who is to lead a company there is: from today, or if they are voted. */
export function LeadConfirm({ row, road, view, company, onDone, onCancel }: Asking & { road: SoughtPage['road']; view: CompanyView; company: CompanyRow }) {
  const relationsCount = useRelationsCount(), career = useSimQuery<CareerView | null>('career');
  const { person: { id, name }, payM, sharesPermille } = row, words = { name, company: company.name };
  const board = view.governance?.board ?? null, isMine = view.delegation !== null, mine = career.answer?.value?.posts.find((post) => post.companyId === company.id && post.kind === 'ceo');
  // What it costs them to go is said before they are asked.
  if (career.answer === null && !career.failed) return null;
  const toBoard = board !== null && board.seats.length > 0, how = road === 'atOnce' ? 'ceo' : toBoard ? 'board' : 'shareholders';
  const { text, facts, startsBoard } = partTerms(company, view, sharesPermille), outgoing = isMine ? null : view.governance?.ceo?.person.name ?? null;
  const proposal: Proposal = {
    title: fill(t.confirm.ceo, words),
    text: said([
      fill(t.text[how], words), ...leavesText(row, road === 'atOnce' ? 'today' : 'vote', company.id), mine !== undefined && t.youLeave[road === 'atOnce' ? 'today' : 'vote'],
      ...text,
    ]),
    facts: [...payFacts(row), ...facts],
    note: said([paidBy(row), ...mindText(row), // Once a board is born their seat there has its own rules on when they may trade.
      mine?.resign != null && resignNote(mine, startsBoard ? { ...mine.resign, trades: null } : mine.resign, career.answer!.value!.posts), outgoing !== null && relationsCount && fill(willMindIfPassed, { name: outgoing })]),
    ...(view.dismissFeud !== undefined && { warning: feudText('dismissal', view.dismissFeud) }),
    command: { c: 'proposeMotion', companyId: company.id, kind: 'replaceCeo', personId: id, payM, ...(sharesPermille > 0 && { sharesPermille }) },
    quiet: how !== 'shareholders', refusals: t.refused, done: fill(t.done[how], words),
  };
  return <ConfirmDialog proposal={proposal} onCancel={onCancel} onDone={() => onDone(proposal.done)} />;
}
