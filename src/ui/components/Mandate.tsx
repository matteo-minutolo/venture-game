/**
 * What the player can do in a company for the post they have there: everything a company does if they
 * lead it, capital and dividends for its head of finance. What the board or the shareholders
 * decide is asked for from here too, and says so; what cannot be done now stays, off, with the reason.
 */
import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { Delegation, MotionKind, Power, PowerBlock } from '../../engine/types';
import type { AgendaView, CareerView, CompanyRow, CompanyView, HoldingView } from '../../engine/viewTypes';
import { fmtMonths, fmtPay } from '../../i18n/format';
import { founding } from '../../i18n/founding';
import { groupPage } from '../../i18n/groupPage';
import { fill, it } from '../../i18n/it';
import { mandate as t } from '../../i18n/mandate';
import { search } from '../../i18n/search';
import { agendaTerms, agendaWhen } from '../agenda';
import { useStore } from '../store';
import { useSaidToday } from '../useSaidToday';
import { useSimQuery } from '../useSimQuery';
import { ProposalButton } from './ConfirmDialog';
import type { Proposal } from './ConfirmDialog';
import { HoldingDividendForm, holdingListing } from './group/HoldingForms';
import { CourseForm, DividendForm, PayForm, PurchaseForm, RoundForm } from './MandateForms';
import type { FormProps } from './MandateForms';
import { Panel } from './Panel';
import { LeadSearch } from './search/LeadSearch';
import { Team } from './Team';
import './mandate.css';

/** Whether the player leads the company. */
export const isLeader = (view: CompanyView): boolean => view.delegation !== null;

/** Whether they lead it or head one of its areas: who only sits on its board has the powers of a director, which are elsewhere. */
export const hasOperativePost = (view: CompanyView): boolean =>
  isLeader(view) || (view.mandate !== null && Object.values(view.mandate).some((block) => block === null || block === 'otherArea'));

/** What is asked for from here, in the order shown. */
type Command = Exclude<Power, 'hire' | 'dismiss' | 'delegate'>;
const COMMANDS: Command[] = ['course', 'round', 'dividend', 'purchase', 'ownPay', 'seekSale', 'listing'];

/** What the board has on its table when each is asked for. */
const ITEM_OF: Partial<Record<MotionKind, Command>> = {
  course: 'course', capitalIncrease: 'round', dividend: 'dividend', acquire: 'purchase', ceoPay: 'ownPay',
};

/** What its board has on the table in a matter: from the agenda where they have no vote, or among the votes where they have one. */
const onTheTable = (view: CompanyView, power: Power): Pick<AgendaView, 'motionId' | 'summary' | 'meetingIso'>[] => [
  ...view.agenda.filter(({ kind }) => ITEM_OF[kind] === power),
  ...view.openMotions.filter(({ kind, body, status }) => ITEM_OF[kind] === power && body === 'board' && status === 'open')
    .map(({ id, summary, waitsForMeeting, votingFromIso }) => ({ motionId: id, summary, meetingIso: waitsForMeeting ? votingFromIso : null })),
];

/** What there is for who leads a holding: it has no people, no course, and buys and sells from the pages of what it buys and sells. */
const IN_HOLDINGS: Command[] = ['round', 'dividend', 'ownPay', 'seekSale', 'listing'];
const h = groupPage.desk;
/** The same reasons, of what sells nothing. */
function holdingWhy(holding: HoldingView, power: Power, block: PowerBlock): string {
  if (holding.blockedSinceIso !== null) return it.errors.groupBlocked;
  if (power === 'listing' && holding.deeds.list !== null) return it.errors[holding.deeds.list];
  const own: Partial<Record<PowerBlock, string>> = power === 'dividend' ? h.dividendWhy : {};
  return own[block] ?? h.why[block as keyof typeof h.why] ?? t.blockOf[power]?.[block] ?? t.block[block];
}

/** Why something cannot be done now, in words; null if it can. */
export function whyNot(view: CompanyView, power: Power, hireMonths?: number): string | null {
  const block = view.mandate?.[power] ?? null;
  if (view.holding !== undefined && block !== null) return holdingWhy(view.holding, power, block);
  if (block === 'hireMonths' && hireMonths !== undefined) return fill(t.team.needsMonths, { time: fmtMonths(hireMonths) });
  if (power === 'listing' && block === 'notReady' && view.row?.listed === true) return t.alreadyListed;
  // What it waits for is their own vote.
  const isToVote = view.openMotions.some(({ kind, status, waitsForMeeting, myVote }) => kind === 'capitalIncrease' && status === 'open' && !waitsForMeeting && myVote === null);
  if (power === 'round' && block === 'pending' && isToVote) return t.round.toVote;
  if (block === 'pending' && onTheTable(view, power).length > 0) return t.onTable;
  if (power === 'round' && block === 'notReady' && view.founded?.byIdea && view.history?.length === 0) return founding.addMoney.firstMonth;
  const lasting = power === 'round' && block === 'moneyLasts' ? view.roundTerms?.moneyLasts : undefined;
  if (lasting !== undefined) {
    const { lastsStill, lastsAlways } = founding.addMoney;
    const below = fmtMonths(lasting.below);
    return lasting.months === null ? fill(lastsAlways, { below }) : fill(lastsStill, { time: fmtMonths(lasting.months), below });
  }
  // Nobody else would: they still can.
  const isTheirs = power === 'round' && block === 'notReady' && view.founded?.addMoney?.block === null;
  if (isTheirs) return `${t.blockOf.round?.notReady ?? t.block.notReady} ${founding.addMoney.instead}`;
  return block === null ? null : (t.blockOf[power]?.[block] ?? t.block[block]);
}

/** One thing to leave to the company, or to take back. */
function Alone({ view, companyId, what }: { view: CompanyView; companyId: number; what: keyof Delegation }) {
  const run = useStore((s) => s.run);
  const id = useId();
  const [refusal, setRefusal] = useState<string | null>(null);
  if (view.delegation === null) return null;
  const { alone, aloneHelp } = what === 'hiring' ? t.team : t.round;
  const choose = async (on: boolean) => {
    const why = await run({ c: 'setDelegation', companyId, what, on });
    setRefusal(why === null ? null : it.errors[why]);
  };
  return (
    <div className="alone">
      <label className="check">
        <input
          type="checkbox"
          checked={view.delegation[what]}
          aria-describedby={id}
          onChange={(e) => void choose(e.target.checked)}
          // After a click of the mouse Space must start time again, not untick the box unseen.
          onClick={(e) => e.detail > 0 && e.currentTarget.blur()}
        />
        {alone}
      </label>
      <p className="quiet" id={id}>
        {aloneHelp}
      </p>
      {refusal !== null && (
        <p className="refusal" role="alert">
          {refusal}
        </p>
      )}
    </div>
  );
}

/** What was just done: the keyboard goes there, for the button that did it may be gone. */
function Said({ text }: { text: string }) {
  const line = useRef<HTMLParagraphElement>(null);
  useEffect(() => line.current?.focus(), [text]);
  return (
    <p ref={line} className="done" role="status" tabIndex={-1}>
      {text}
    </p>
  );
}

/** Asks the shareholders for something that has no figures to choose. */
function toShareholders(company: CompanyRow, power: 'seekSale' | 'listing'): Proposal {
  const { confirm, text, note } = t[power];
  return {
    title: confirm,
    text: fill(text, { company: company.name }),
    facts: [],
    note,
    command: { c: 'askShareholders', companyId: company.id, kind: power === 'listing' ? 'ipo' : 'seekSale' },
    refusals: t.block,
    done: t.asked.shareholders,
  };
}

const FORMS = {
  course: CourseForm, round: RoundForm, dividend: DividendForm, purchase: PurchaseForm, ownPay: PayForm,
} satisfies Record<Exclude<Command, 'seekSale' | 'listing'>, (props: FormProps) => ReactNode>;

interface RowProps extends Omit<FormProps, 'done'> {
  power: Command;
  isOpen: boolean;
  onToggle(): void;
}

/** A thing they can do: what it is, who decides or why not now, and the button that opens it. */
function CommandRow({ power, isOpen, onToggle, onDone, view, row }: RowProps) {
  const id = useId();
  const why = whyNot(view, power);
  const agenda = onTheTable(view, power);
  const decider = view.deciders?.[power] ?? 'leader';
  const shown = isOpen && why === null;
  // Short of cash, a board does not wait for its meeting.
  const isNow = power === 'round' && decider === 'board' && view.roundTerms?.isUrgent === true;
  const who = isNow ? t.roundNow : t.who[decider];
  const pay = view.governance?.ceo?.salaryM ?? null;
  const now = power === 'course' && view.governance !== null ? fill(t.course.now, { course: it.course[view.governance.course] })
    : power === 'ownPay' && pay !== null ? fill(t.ownPay.now, { amount: fmtPay(pay) })
      : null;
  const { holding } = view, Form = power === 'seekSale' || power === 'listing' ? null : power === 'dividend' && holding !== undefined ? HoldingDividendForm : FORMS[power];
  return (
    <li className={why === null ? undefined : 'off'}>
      <div className="desk-row">
        <div>
          <h3>{view.holding !== undefined && power in h.titles ? h.titles[power as keyof typeof h.titles] : t[power].title}</h3>
          <p className="quiet" id={id}>
            {[now, why ?? who].filter(Boolean).join(' ')}
          </p>
          {agenda.map((item) => {
            const terms = agendaTerms(item);
            return <p key={item.motionId} className="num on-agenda">{terms !== null && `${fill(it.decisions.agendaTerms, { terms })} `}{agendaWhen(item)}</p>;
          })}
        </div>
        {power === 'seekSale' || power === 'listing' ? (
          <ProposalButton label={t[power].open} describedBy={id} disabled={why !== null} proposal={power === 'listing' && holding !== undefined ? holdingListing(row, holding) : toShareholders(row, power)} onDone={onDone} />
        ) : (
          <button
            id={`power-${power}`}
            type="button"
            className="control"
            aria-expanded={shown}
            aria-describedby={id}
            disabled={why !== null}
            onClick={onToggle}
          >
            {shown ? t.close : power === 'course' ? t.course.choose : t[power].open}
          </button>
        )}
      </div>
      {shown && Form !== null && (
        <div className="mandate-form">
          <Form view={view} row={row} done={isNow ? t.asked.boardNow : t.asked[decider]} onDone={onDone} />
        </div>
      )}
      {power === 'round' && view.holding === undefined && <Alone view={view} companyId={row.id} what="funding" />}
    </li>
  );
}

interface Props {
  view: CompanyView;
  row: CompanyRow;
  /** False in a game begun before teams, where the course changes nothing: nothing is then said of it. */
  teamCounts: boolean;
  /** Months of expenses it must have in cash to hire; not known until the rules are. */
  hireMonths: number | undefined;
}

/** `commands`: those that are theirs, for their post. */
function Desk({ view, row, title, lead, commands, children }: Omit<Props, 'teamCounts' | 'hireMonths'> & {
  title: string;
  lead: string;
  commands: Command[];
  children?: (say: (done: string) => void) => ReactNode;
}) {
  const [done, setDone] = useSaidToday();
  const [open, setOpen] = useState<Command | null>(null);
  const say = (text: string) => {
    setOpen(null);
    setDone(text);
  };
  return (
    <Panel title={title} className="mandate" testId="mandate">
      <p className="quiet">{lead}</p>
      {done !== null && <Said text={done} />}
      {children?.(say)}
      {commands.length > 0 && (
        <ul className="mandate-commands">
          {commands.map((power) => (
            <CommandRow
              key={power}
              power={power}
              view={view}
              row={row}
              isOpen={open === power}
              onToggle={() => setOpen(open === power ? null : power)}
              onDone={say}
            />
          ))}
        </ul>
      )}
    </Panel>
  );
}

/** Somebody else may lead it in their place: from today where there is no board, or if the board says so (`roadToLead`). */
function HandOver({ view, row, onDone }: { view: CompanyView; row: CompanyRow; onDone(done: string): void }) {
  const id = useId(), reason = view.governance?.board == null ? null : view.governance.successor?.reason ?? null;
  const why = reason === null ? null : reason === 'cooldown' ? it.decisions.cooldown.replaceCeo : it.decisions.block[reason];
  // Without a seat on the board, which decides, there is nothing for them to ask.
  if (view.governance?.board != null && view.governance.successor === null) return null;
  return (
    <div className="desk-row hand-over" data-testid="hand-over">
      <div>
        <h3>{search.hand.title}</h3>
        <p className="quiet" id={id}>{why ?? search.hand.lead}</p>
      </div>
      <LeadSearch view={view} row={row} label={search.openHand} disabled={why !== null} describedBy={id} onDone={onDone} />
    </div>
  );
}

function LeaderDesk({ view, row, teamCounts, hireMonths }: Props) {
  const board = view.governance?.board ?? null;
  if (view.holding !== undefined && view.holding.blockedSinceIso !== null) return <Desk view={view} row={row} title={h.title} lead={`${h.leadNobody} ${h.allStopped}`} commands={[]} />;
  if (view.holding !== undefined) return <Desk view={view} row={row} title={h.title} lead={!view.holding.isMine ? h.leadNobody : board === null ? h.lead : h.leadWithBoard} commands={IN_HOLDINGS.filter((power) => power !== 'ownPay' || board !== null)} />;
  const lead = board === null ? t.leadAlone : board.seats.length > 0 ? t.leadWithBoard : t.leadEmptyBoard;
  return (
    <Desk view={view} row={row} title={t.title} lead={lead} commands={COMMANDS.filter((power) => teamCounts || power !== 'course')}>
      {(say) => (
        <Team view={view} row={row} hireBlock={whyNot(view, 'hire', hireMonths)} dismissBlock={whyNot(view, 'dismiss')} onDone={say}>
          <Alone view={view} companyId={row.id} what="hiring" />
          <HandOver view={view} row={row} onDone={say} />
        </Team>
      )}
    </Desk>
  );
}

/** For who heads an area: what is not theirs is told once, in a sentence, and not as a list of buttons that never work. */
function ExecDesk({ view, row }: Props) {
  const { answer } = useSimQuery<CareerView | null>('career');
  const area = answer?.value?.posts.find((post) => post.companyId === row.id && post.kind === 'cLevel')?.area ?? null;
  const { mandate } = view;
  const isTheirs = (power: Command) => mandate![power] !== 'noPost' && mandate![power] !== 'otherArea' && mandate![power] !== 'boardDecides';
  const commands = COMMANDS.filter(isTheirs);
  return (
    <Desk
      view={view}
      row={row}
      title={area === null ? t.execTitlePlain : fill(t.execTitle, { area: it.execArea[area] })}
      lead={`${commands.length > 0 ? t.financeLead : t.execLead} ${t.execRest}`}
      commands={commands}
    />
  );
}

/** Nothing for who has no operative post there. */
export function Mandate(props: Props) {
  if (!hasOperativePost(props.view)) return null;
  return isLeader(props.view) ? <LeaderDesk {...props} /> : <ExecDesk {...props} />;
}
