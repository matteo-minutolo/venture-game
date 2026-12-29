/** Lets a shareholder with enough of a company ask the others to vote on something. */
import { useId, useState } from 'react';
import type { Id, ProposableKind } from '../../engine/types';
import type { CharacterView, ClosingAsks, CompanyRow, CompanyView, MotionView, ProposalOption } from '../../engine/viewTypes';
import { fmtMoney, fmtMonths, fmtStake } from '../../i18n/format';
import { founding } from '../../i18n/founding';
import { fill, it } from '../../i18n/it';
import { search } from '../../i18n/search';
import { feudText } from '../../i18n/houseFeuds';
import { willMindIfPassed } from '../../i18n/relations';
import { useRelationsCount } from '../reach';
import { useSaidToday } from '../useSaidToday';
import { useSimQuery } from '../useSimQuery';
import { ProposalButton } from './ConfirmDialog';
import type { Proposal } from './ConfirmDialog';
import { Said } from './Said';
import { LeadSearch } from './search/LeadSearch';
import { Panel } from './Panel';

const t = it.decisions;

/** In the order shown. */
const KINDS: ProposableKind[] = ['replaceCeo', 'dividend', 'seekSale', 'liquidation', 'appointIndependent', 'revokeIndependent'];

/** What a board decides, where there is one with somebody on it: a shareholder can only ask it to discuss them. */
const BOARD_MATTERS: readonly ProposableKind[] = ['replaceCeo', 'dividend'];

/** What who leads the company asks for from their own desk, with the figures: not here too. */
const ON_THE_DESK: readonly ProposableKind[] = ['dividend', 'seekSale'];

/** Why the proposal cannot be made now, in words. */
export function whyNot(option: ProposalOption & { available: false }, kind: ProposableKind): string {
  if (option.reason === 'cooldown') return t.cooldown[kind];
  if (option.reason !== 'cashBelowReserve') return t.block[option.reason];
  const { months, missing } = option.reserve;
  return missing === null
    ? fill(t.cashBelowReserve.plain, { months: fmtMonths(months) })
    : fill(t.cashBelowReserve.missing, { months: fmtMonths(months), amount: fmtMoney(missing) });
}

/** A proposal about an independent director that the board, as it is, leaves no room for; null if it does. */
function seatBlock(kind: ProposableKind, governance: CompanyView['governance']): string | null {
  const board = governance?.board ?? null;
  if (kind !== 'appointIndependent' && kind !== 'revokeIndependent') return null;
  if (board === null) return t.noBoard;
  if (kind === 'revokeIndependent') return board.seats.some((seat) => seat.kind === 'independent') ? null : t.noIndependent;
  const why = governance?.independentAsk?.reason ?? null;
  return why === null ? null : { noBoard: t.noBoard, seated: t.alreadySeated, delegateSits: t.alreadyTheirs, noFreeSeat: t.noFreeSeat }[why];
}

interface Asking {
  row: CompanyRow;
  kind: ProposableKind;
  threshold: MotionView['threshold'];
  /** The board decides it: the proposal is a request to discuss it. */
  toBoard: boolean;
  /** Whom it names, for the removal of an independent director. */
  person: { id: Id; name: string } | null;
  /** Of a company they founded: who else must agree to close it. */
  closeAsks: ClosingAsks | undefined;
  /** Who loses a place by it, and will hold it against the player. */
  hurts: string | null;
  /** The feud that may come of it, in words. */
  feud: string | null;
  /** The company itself would put none of its executives at its head. */
  noneRises: boolean;
}

function proposalOf({ row, kind, threshold, toBoard, person, closeAsks, hurts, feud, noneRises }: Asking): Proposal {
  const { what, toBoard: whatToBoard } = t.proposal[kind];
  const words = { company: row.name, person: person?.name ?? '' };
  const minds = hurts === null ? '' : `${fill(willMindIfPassed, { name: hurts })} `, warning = feud === null ? {} : { warning: feud };
  const command = { c: 'proposeMotion', companyId: row.id, kind, ...(person !== null && { personId: person.id }) } as const;
  if (toBoard) {
    return {
      title: t.confirmToBoard,
      text: [fill(whatToBoard ?? what, words), noneRises && search.noneRises].filter(Boolean).join(' '),
      facts: [],
      note: minds + t.confirmToBoardNote, ...warning,
      command,
      // Nothing to vote on now: time goes on.
      quiet: true,
      refusals: { alreadyOpen: t.block.alreadyAsked },
      done: t.askedBoard,
    };
  }
  const effect = kind === 'dividend' && row.listed && t.dividendListed;
  return {
    title: t.confirm,
    text: [fill(what, words), noneRises && search.noneRises, effect, t.confirmRules[threshold], kind === 'liquidation' && (closeAsks === undefined ? founding.closing : founding.closingAsks[closeAsks])].filter(Boolean).join(' '),
    facts: [],
    note: minds + t.confirmNote, ...warning,
    command,
    refusals: { alreadyOpen: t.alreadyOpen },
    done: t.proposed,
  };
}

/** What the player has just put to the vote of the shareholders. */
interface Proposed {
  text: string;
  kind: ProposableKind;
  /** Once it shows up: at most one of each kind is open. */
  id: Id | null;
}

export function ProposeVote({ row, view }: { row: CompanyRow; view: CompanyView }) {
  const [done, setDone] = useState<Proposed | null>(null);
  const relationsCount = useRelationsCount();
  const playerId = useSimQuery<CharacterView | null>('character').answer?.value?.id;
  /** What they have just asked the board to discuss. */
  const [asked, setAsked] = useSaidToday();
  /** The independent director to remove. */
  const [whom, setWhom] = useState<Id | null>(null);
  const id = useId();
  const board = view.governance?.board ?? null;
  const hasDirectors = board !== null && board.seats.length > 0;
  const independents = (board?.seats ?? []).filter((seat) => seat.kind === 'independent');
  const named = independents.find((seat) => seat.person.id === whom)?.person ?? null;

  // It is said until they vote on it, or until it closes.
  const awaited = view.openMotions.filter((m) => m.myVote === null);
  if (done !== null && done.id === null) {
    const motion = awaited.find((m) => m.kind === done.kind);
    if (motion !== undefined) setDone({ ...done, id: motion.id });
  } else if (done !== null && !awaited.some((m) => m.id === done.id)) {
    setDone(null);
  }

  /** Not here what is asked from the desk, nor to be asked to end a company they may close by themself. */
  const isHere = (kind: ProposableKind) =>
    (view.delegation === null || !ON_THE_DESK.includes(kind)) && !(kind === 'liquidation' && view.founded?.close === 'now');
  const said = asked ?? done?.text ?? null;
  const ceo = view.governance?.ceo?.person ?? null;
  /** Not the player themself. */
  const whoLoses = (kind: ProposableKind) =>
    (kind === 'replaceCeo' ? (ceo?.id === playerId ? null : ceo?.name) : kind === 'revokeIndependent' ? named?.name : null) ?? null;
  // Whoever sits on the board, or leads the company, names somebody from there; of a holding it is another matter.
  const canName = view.holding === undefined && row.myStake > 0.5 && (view.delegation === null || board !== null) && !(board?.seats ?? []).some((seat) => seat.isMe);
  const stake = fmtStake(row.myStake);
  const lead = !view.canPropose ? t.belowThreshold : hasDirectors ? t.proposeLeadBoard : row.myStake === 1 ? t.proposeLeadAlone : t.proposeLead;
  return (
    <Panel title={t.propose} testId="propose-vote">
      <p className="quiet" id={`${id}-lead`}>
        {fill(lead, { stake })}
      </p>
      {said !== null && <Said text={said} />}
      <ul className="proposals">
        {KINDS.filter(isHere).map((kind) => {
          const option = view.proposals[kind];
          const { reason, threshold } = option;
          const { name } = t.proposal[kind];
          // Said once for all of them, above.
          const isTooSmall = reason === 'belowThreshold';
          const toBoard = hasDirectors && BOARD_MATTERS.includes(kind);
          const noRoom = isTooSmall ? null : seatBlock(kind, view.governance);
          const choosing = kind === 'revokeIndependent' && reason === null && noRoom === null;
          const why = reason !== null && !isTooSmall ? whyNot(option, kind) : noRoom;
          const disabled = reason !== null || noRoom !== null || (choosing && named === null);
          return (
            <li key={kind} id={`propose-${kind}`}>
              <span>{name}</span>
              <ProposalButton
                label={t.proposeButton}
                name={fill(t.proposeLabel, { name })}
                describedBy={isTooSmall ? `${id}-lead` : why !== null || toBoard ? `${id}-${kind}` : undefined}
                disabled={disabled}
                proposal={proposalOf({ row, kind, threshold, toBoard, person: kind === 'revokeIndependent' ? named : null, closeAsks: view.founded?.closeAsks, hurts: relationsCount ? whoLoses(kind) : null, feud: kind === 'replaceCeo' && view.dismissFeud !== undefined ? feudText('dismissal', view.dismissFeud) : null,
                  noneRises: kind === 'replaceCeo' && view.someAskPart === true })}
                onDone={(text) => {
                  setAsked(toBoard ? text : null);
                  setDone(toBoard ? null : { text, kind, id: null });
                }}
              />
              {canName && kind === 'replaceCeo' && !disabled && <LeadSearch view={view} row={row} label={search.openHand} onDone={(text) => { setAsked(toBoard ? text : null); setDone(toBoard ? null : { text, kind, id: null }); }} />}
              {choosing && (
                <label className="choice proposal-whom">
                  {t.whom}
                  <select value={whom ?? ''} onChange={(e) => setWhom(e.target.value === '' ? null : Number(e.target.value))}>
                    <option value="">{t.chooseWhom}</option>
                    {independents.map(({ person }) => (
                      <option key={person.id} value={person.id}>
                        {person.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {why !== null ? (
                <p className="quiet" id={`${id}-${kind}`}>
                  {why}
                </p>
              ) : toBoard && !isTooSmall && (
                <p className="quiet" id={`${id}-${kind}`}>
                  {t.toBoard}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
