/** Before somebody found in the search is taken: what they ask, what becomes of the shares of the player and of the board, what they leave, and who has the last word. */
import type { AskTerms, ExecArea, Id } from '../../../engine/types';
import type { CareerView, CompanyRow, CompanyView, SoughtPage, SoughtView } from '../../../engine/viewTypes';
import { fmtNumber } from '../../../i18n/format';
import { feudText } from '../../../i18n/houseFeuds';
import { fill } from '../../../i18n/it';
import { areaInText, mandate } from '../../../i18n/mandate';
import { willMindIfPassed } from '../../../i18n/relations';
import { search as t } from '../../../i18n/search';
import { useRelationsCount } from '../../reach';
import { resignNote } from '../../resignWords';
import { useSimQuery } from '../../useSimQuery';
import { BargainConfirm } from '../bargain/BargainConfirm';
import type { Figure } from '../bargain/BargainConfirm';
import { isSame } from '../bargain/terms';
import type { Proposal } from '../ConfirmDialog';
import { partTerms } from './partTerms';
import { fmtPart } from './words';

const HALF = 0.5;
const said = (lines: (string | false | null | undefined)[]): string => lines.filter(Boolean).join(' ');

/** What they leave to come. `day`: today, that of the founding or that of the vote; `companyId`: the company they come to. */
function leavesText({ answer }: Pick<SoughtView, 'answer'>, day: keyof typeof t.leavesThen, companyId: Id | null = null): (string | false)[] {
  if (!answer.comes) return [];
  const { leaves, seats } = answer;
  return [leaves !== null && (leaves.companyId === companyId ? t.fromHereThen : fill(t.leavesThen[day], { company: leaves.companyName })), seats > 0 && fill(seats === 1 ? t.seatThen : t.seatsThen, { n: fmtNumber(seats) })];
}
const mindText = ({ answer }: Pick<SoughtView, 'answer'>): (string | false)[] => (answer.comes ? [answer.isEarly === true && t.early, answer.isUnwanted === true && t.unwanted] : []);

/** What they ask of the company every month: nothing, some relatives. */
const payFacts = ({ asksNothing }: Pick<SoughtView, 'asksNothing'>, figureOf: Figure): Proposal['facts'] => (asksNothing === true ? [{ label: t.columns.asks, value: t.nothing }] : [{ label: t.pay, value: figureOf('payM') }]);
const paidBy = ({ payM }: AskTerms): string | false => payM > 0 && t.paidBy;

/** `onDone`: with the terms on which they come, those they first asked or those they have come to. */
interface Asking { row: SoughtView; onDone(done: string, terms: AskTerms): void; onCancel(): void }
const askedBy = ({ payM, sharesPermille }: AskTerms): AskTerms => ({ payM, sharesPermille });

/** Of a company to be founded: nothing is done yet but to choose them. `pool`: what is to be kept for executives, in thousandths. One of the month's few is asked as anybody, and is known by the same. */
export function FoundingConfirm({ row, sectorId, pool, startsOpen, onDone, onCancel }: Omit<Asking, 'row'> & { row: Pick<SoughtView, 'person' | 'asksNothing'> & AskTerms & Partial<Pick<SoughtView, 'answer'>>; sectorId: string; pool: number; startsOpen?: boolean }) {
  const { person, answer } = row, { name } = person;
  return (
    <BargainConfirm
      post={{ kind: 'founding', sectorId }} person={person} asked={askedBy(row)} startsOpen={startsOpen} onDone={onDone} onCancel={onCancel}
      about={(terms, figureOf) => {
        const { sharesPermille } = terms, left = 1000 - sharesPermille, kept = left - pool;
        return {
          title: fill(t.confirm.founding, { name }), action: t.choose, done: '',
          text: said([fill(t.text.founding, { name }), ...(answer === undefined ? [] : leavesText({ answer }, 'founding')), sharesPermille > 0 && t.startsBoard, left > 1000 * HALF && kept <= 1000 * HALF && t.losesHalfWithPool]),
          facts: [...payFacts(row, figureOf), ...(sharesPermille > 0 ? [{ label: t.asksPart, value: figureOf('sharesPermille') }] : []), ...(pool > 0 ? [{ label: t.pool, value: fmtPart(pool) }] : []), { label: t.left, value: fmtPart(kept) }],
          note: said([paidBy(terms), ...(answer === undefined ? [] : mindText({ answer }))]),
        };
      }}
    />
  );
}

/** For who leads the company, or what an executive will. `note`: what else whoever comes may have of it. */
export function ExecConfirm({ row, company, area, note, onDone, onCancel }: Asking & { company: CompanyRow; area: ExecArea; note: string | null }) {
  const { person } = row, { id, name } = person, words = { name, company: company.name, area: areaInText[area] };
  return (
    <BargainConfirm
      post={{ kind: 'cLevel', companyId: company.id, area }} person={person} asked={askedBy(row)} onDone={onDone} onCancel={onCancel}
      about={(terms, figureOf) => ({
        title: fill(t.confirm.cLevel, words), text: said([fill(t.text.cLevel, words), ...leavesText(row, 'today', company.id)]), facts: payFacts(row, figureOf), note: said([paidBy(terms), note, ...mindText(row)]),
        command: { c: 'hireExec', companyId: company.id, area, personId: id, payM: terms.payM }, quiet: true,
        refusals: { ...mandate.block, ...t.refused, noCash: mandate.blockOf.hire!.noCash!, postTaken: mandate.candidates.gone }, done: fill(t.done.cLevel, words),
      })}
    />
  );
}

/** Of who is to lead a company there is: from today, or if they are voted. */
export function LeadConfirm({ row, road, view, company, onDone, onCancel }: Asking & { road: SoughtPage['road']; view: CompanyView; company: CompanyRow }) {
  const relationsCount = useRelationsCount(), career = useSimQuery<CareerView | null>('career');
  const { person } = row, { id, name } = person, words = { name, company: company.name };
  const board = view.governance?.board ?? null, isMine = view.delegation !== null, mine = career.answer?.value?.posts.find((post) => post.companyId === company.id && post.kind === 'ceo');
  // What it costs them to go is said before they are asked.
  if (career.answer === null && !career.failed) return null;
  const toBoard = board !== null && board.seats.length > 0, how = road === 'atOnce' ? 'ceo' : toBoard ? 'board' : 'shareholders';
  const outgoing = isMine ? null : view.governance?.ceo?.person.name ?? null;
  return (
    <BargainConfirm
      post={{ kind: 'ceo', companyId: company.id }} person={person} asked={askedBy(row)} onDone={onDone} onCancel={onCancel}
      about={(terms, figureOf, hasTalked) => {
        const { payM, sharesPermille } = terms, isAsFew = !hasTalked && !isSame(terms, askedBy(row)), { text, facts, startsBoard } = partTerms(company, view, sharesPermille, figureOf('sharesPermille'));
        return {
          title: fill(t.confirm.ceo, words),
          text: said([
            fill(t.text[how], words), ...leavesText(row, road === 'atOnce' ? 'today' : 'vote', company.id), mine !== undefined && t.youLeave[road === 'atOnce' ? 'today' : 'vote'],
            ...text,
          ]),
          facts: [...payFacts(row, figureOf), ...facts],
          note: said([paidBy(terms), ...mindText(row), // Once a board is born their seat there has its own rules on when they may trade.
            mine?.resign != null && resignNote(mine, startsBoard ? { ...mine.resign, trades: null } : mine.resign, career.answer!.value!.posts), outgoing !== null && relationsCount && fill(willMindIfPassed, { name: outgoing })]),
          ...(view.dismissFeud !== undefined && { warning: feudText('dismissal', view.dismissFeud) }),
          // Among the month's few they are proposed for what they ask there, which is not to be said.
          command: { c: 'proposeMotion', companyId: company.id, kind: 'replaceCeo', personId: id, ...(!isAsFew && { payM }), ...(sharesPermille > 0 && { sharesPermille }) },
          quiet: how !== 'shareholders', refusals: t.refused, done: fill(t.done[how], words), isVoted: road === 'vote',
        };
      }}
    />
  );
}
