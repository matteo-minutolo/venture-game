/** Everything the player can do with a company, and nothing they cannot. */
import { useEffect, useId, useState } from 'react';
import type { ReactNode } from 'react';
import type { Id } from '../../engine/types';
import type { Interest } from '../../engine/ideaWorth';
import type { ActingView, CompanyRow, CompanyView, PositionView, RulesView, ViaOption } from '../../engine/viewTypes';
import { fmtExactMoney, fmtHeld, fmtMoney, fmtShares, fmtStake } from '../../i18n/format';
import { founding } from '../../i18n/founding';
import { groupPage } from '../../i18n/groupPage';
import { fill, it } from '../../i18n/it';
import { useSimQuery } from '../useSimQuery';
import { Through } from './actions/ActionForm';
import type { ActionProps } from './actions/ActionForm';
import { MarketAction } from './actions/MarketAction';
import { ListingAction, OfferAction } from './actions/PrivateActions';
import { RoundAction } from './actions/RoundAction';
import { Panel } from './Panel';
import { Segmented } from './Segmented';

const t = it.action, v = groupPage.via;
type Kind = keyof typeof t.kinds;

/** For how long an operation under way is said to have just started, on the player's own clock. */
const FRESH_MS = 6000;

/** What investors make of a young company of the player's, how many might ask for its shares, and why nobody does now. */
const interestText = ({ idea, expected, why }: Interest): string =>
  [founding.idea[idea], founding.expected[expected], why !== null && founding.whyNobody[why], idea !== 'grown' && founding.price]
    .filter(Boolean).join(' ');

/** What makes sense now, the most pressing first. */
function possible(view: CompanyView, { shares, sellers }: PositionView): Kind[] {
  const kinds: Kind[] = [];
  if (view.openRound !== null) kinds.push('round');
  if (view.price !== null) kinds.push('buy');
  if (view.price !== null && shares > 0) kinds.push('sell');
  if (view.price === null && shares > 0) kinds.push('list');
  if (sellers.length > 0) kinds.push('offer');
  return kinds;
}

function Action({ kind, ...props }: ActionProps & { kind: Kind }) {
  const { openRound, price } = props.view;
  switch (kind) {
    case 'round':
      return openRound === null ? null : <RoundAction round={openRound} {...props} />;
    case 'buy':
    case 'sell':
      return price === null ? null : <MarketAction side={kind} price={price} {...props} />;
    case 'offer':
      return <OfferAction {...props} />;
    case 'list':
      return <ListingAction {...props} />;
  }
}

/** What is waiting for an answer, oldest first; the last has its own box in the form of its kind. */
function waiting(kind: Kind | undefined, { openRound }: CompanyView, { offers, listings }: PositionView): Id[] {
  if (kind === 'round') return openRound !== null && openRound.myCommitment > 0 ? [openRound.id] : [];
  if (kind === 'offer') return offers.map((o) => o.id);
  return kind === 'list' ? listings.map((l) => l.id) : [];
}

/** The last thing the player did here. */
interface Done {
  text: string;
  /** What was waiting before it, if it is something that waits for an answer: it is not one of these. */
  before: Id[] | null;
  /** The operation it started, once it shows up. */
  id: Id | null;
}

/**
 * What the player holds and what it cost; for whoever is about to sell, also what each
 * share cost and since when they hold them. Only then: elsewhere there is no room for a line more.
 */
function holdingText({ shares, cost, heldDays }: PositionView, sharesOutstanding: number, selling: boolean): string {
  const stake = fmtStake(shares / sharesOutstanding);
  const isOne = shares === 1;
  const said = [fill(isOne ? t.holdingOne : t.holding, { shares: fmtShares(shares), stake, cost: fmtMoney(cost) })];
  if (!selling) return said[0]!;
  if (!isOne && cost > 0) said.push(fill(t.holdingAvg, { avg: fmtExactMoney(Math.round(cost / shares)) }));
  if (heldDays !== null && heldDays > 0) {
    said.push(fill(isOne ? t.holdingSinceOne : t.holdingSince, { time: fmtHeld(heldDays) }));
  }
  return said.join(' ');
}

interface Props {
  view: CompanyView;
  row: CompanyRow;
  position: PositionView;
}

/** With whose money: their own, or that of a holding they decide for. */
function Whose({ options, value, onChange }: { options: ViaOption[]; value: Id | null; onChange(id: Id | null): void }) {
  const id = useId();
  return (
    <div className="choice via-choice">
      <label htmlFor={id}>{v.label}</label>
      <select id={id} value={value ?? 0} onChange={(e) => onChange(Number(e.target.value) || null)}>
        <option value={0}>{v.mine}</option>
        {options.map(({ holdingId, name }) => <option key={holdingId} value={holdingId}>{name}</option>)}
      </select>
    </div>
  );
}

/** What can be done with the shares of the company, with the money of the player or of a holding of theirs. */
export function ActionPanel(props: Props) {
  const { view, row, position } = props;
  const via = (useSimQuery<ViaOption[]>('via').answer?.value ?? []).filter(({ holdingId }) => holdingId !== row.id);
  const [chosen, setChosen] = useState<Id | null | undefined>(undefined);
  // Who has shares only through a holding begins from there.
  const holdingId = chosen === undefined ? (position.shares > 0 ? null : via.find((one) => view.holders.some(({ holderId }) => holderId === one.holdingId))?.holdingId ?? null) : chosen;
  const current = via.some((one) => one.holdingId === holdingId) ? holdingId : null;
  const choice = via.length > 0 && <Whose options={via} value={current} onChange={setChosen} />;
  return current === null ? <Panels key="own" {...props} choice={choice} /> : <WithHolding key={current} {...props} holdingId={current} choice={choice} />;
}

/** The same with the money of a holding: its cash, its shares, and what they cost it. */
function WithHolding({ view, row, holdingId, choice }: Props & { holdingId: Id; choice: ReactNode }) {
  const acting = useSimQuery<ActingView | null>('acting', row.id, holdingId).answer?.value ?? null;
  if (acting === null) return <Panel title={t.title} className="actions" testId="action-panel">{choice}</Panel>;
  const words = { name: acting.via.name, amount: fmtMoney(acting.via.boardFrom ?? 0), cash: fmtMoney(acting.via.cash) };
  const note = <p className="quiet num">{fill(v.has, words)}{acting.via.boardFrom !== null && `. ${fill(acting.asksForNew === true && acting.openRound !== null ? v.boardNew : v.board, words)}`}</p>;
  if (acting.block !== null && acting.position.shares === 0) {
    return <Panel title={t.title} className="actions" testId="action-panel">{choice}<p className="quiet">{fill(v.block, { ...words, why: it.errors[acting.block].charAt(0).toLocaleLowerCase('it') + it.errors[acting.block].slice(1) })}</p></Panel>;
  }
  return (
    <Through.Provider value={{ via: acting.via, saleTax: acting.saleTax, backIn: acting.backIn, price: view.price, asksForNew: acting.asksForNew === true, near: acting.position.sellers.filter(({ isNear }) => isNear).map(({ holderId }) => holderId) }}>
      <Panels view={{ ...view, position: acting.position, openRound: acting.openRound, founded: null }} row={row} position={acting.position} acting={acting} choice={<>{choice}{note}</>} />
    </Through.Provider>
  );
}

function Panels({ view, row, position, acting, choice }: Props & { acting?: ActingView; choice: ReactNode }) {
  const { answer } = useSimQuery<RulesView>('rules');
  const [chosen, setChosen] = useState<Kind | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [round, setRound] = useState(view.openRound?.id ?? null);
  const [roundClosed, setRoundClosed] = useState(false);
  /** Counts what has been done: each time the fields start again from empty. */
  const [times, setTimes] = useState(0);
  const kinds = possible(view, position);
  const kind = chosen !== null && kinds.includes(chosen) ? chosen : kinds[0];

  // The form and dialog of a round go away with it: that must not happen in silence.
  const openId = view.openRound?.id ?? null;
  if (openId !== round) {
    setRound(openId);
    setRoundClosed(round !== null);
    if (round !== null) setDone(null);
  }

  // The box of the operation itself says that it has just started.
  const ids = waiting(kind, view, position);
  const latest = ids.at(-1);
  if (done !== null && done.before !== null) {
    if (done.id === null && latest !== undefined && !done.before.includes(latest)) {
      setDone({ ...done, id: latest });
    } else if (done.id !== null && !ids.includes(done.id)) {
      setDone(null);
    }
  }
  const fresh = done !== null && done.id !== null && done.id === latest ? done.text : null;

  useEffect(() => {
    if (fresh === null) return;
    const timer = setTimeout(() => setDone(null), FRESH_MS);
    return () => clearTimeout(timer);
    // `times` too: the same words may be about another operation.
  }, [fresh, times]);

  const banner = done !== null && fresh === null ? done.text : null;
  // The forms for private shares are the tallest: there what was just done takes the place of
  // what is held, or it would push the button out of view.
  const hidesHolding = banner !== null && view.price === null;

  const onDone = (text: string, started = false) => {
    // A new subscription to the same round takes the place of the old one, under the same id.
    const before = kind === 'round' ? [] : ids;
    setDone({ text, before: started ? before : null, id: null });
    setRoundClosed(false);
    setTimes(times + 1);
    // What was just done stays in view, even if it makes something else more pressing.
    setChosen(kind ?? null);
  };
  return (
    <Panel
      title={t.title}
      side={
        kind === 'round' && view.openRound !== null && (
          <span className="quiet">{fill(t.roundKind, { n: it.roundNumber[view.openRound.label] })}</span>
        )
      }
      className="actions"
      testId="action-panel"
    >
      {choice}
      {position.shares > 0 && !hidesHolding && (
        <p className="quiet num holding">
          {acting === undefined ? holdingText(position, view.sharesOutstanding, kind === 'sell' || kind === 'list')
            : fill(v.holds, { name: acting.via.name, shares: fmtShares(position.shares), part: fmtStake(position.shares / view.sharesOutstanding), cost: fmtMoney(position.cost) })}
        </p>
      )}
      {position.shares > 0 && view.founded?.byIdea && (
        <p className="quiet">{fill(it.portfolio.byIdea, { names: row.name })}</p>
      )}
      {position.shares > 0 && view.founded?.interest && (
        <p className="quiet">{interestText(view.founded.interest)}</p>
      )}
      {kinds.length > 1 && kind !== undefined && (
        <Segmented<Kind>
          label={t.label}
          options={kinds.map((value) => ({ value, label: t.kinds[value] }))}
          value={kind}
          onChange={(value) => {
            setChosen(value);
            setDone(null);
            setRoundClosed(false);
          }}
        />
      )}
      {roundClosed && (
        <p className="done" role="status">
          {t.roundClosed}
        </p>
      )}
      {banner !== null && (
        <p className="done" role="status">
          {banner}
        </p>
      )}
      {kind === undefined && <p className="quiet">{t.nothing}</p>}
      {kind !== undefined && answer !== null && (
        <Action
          key={`${kind}-${times}`}
          kind={kind}
          view={view}
          row={row}
          position={position}
          rules={acting === undefined ? answer.value : { ...answer.value, taxRate: acting.taxRate }}
          fresh={fresh}
          onDone={onDone}
        />
      )}
    </Panel>
  );
}
