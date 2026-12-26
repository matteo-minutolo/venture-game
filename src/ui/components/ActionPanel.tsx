/** Everything the player can do with a company, and nothing they cannot. */
import { useEffect, useState } from 'react';
import type { Id } from '../../engine/types';
import type { Interest } from '../../engine/ideaWorth';
import type { CompanyRow, CompanyView, PositionView, RulesView } from '../../engine/viewTypes';
import { fmtExactMoney, fmtHeld, fmtMoney, fmtShares, fmtStake } from '../../i18n/format';
import { founding } from '../../i18n/founding';
import { fill, it } from '../../i18n/it';
import { useSimQuery } from '../useSimQuery';
import type { ActionProps } from './actions/ActionForm';
import { MarketAction } from './actions/MarketAction';
import { ListingAction, OfferAction } from './actions/PrivateActions';
import { RoundAction } from './actions/RoundAction';
import { Panel } from './Panel';
import { Segmented } from './Segmented';

const t = it.action;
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

export function ActionPanel({ view, row, position }: Props) {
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
      {position.shares > 0 && !hidesHolding && (
        <p className="quiet num holding">
          {holdingText(position, view.sharesOutstanding, kind === 'sell' || kind === 'list')}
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
          rules={answer.value}
          fresh={fresh}
          onDone={onDone}
        />
      )}
    </Panel>
  );
}
