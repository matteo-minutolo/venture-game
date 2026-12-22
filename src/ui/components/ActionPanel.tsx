/** Everything the player can do with a company, and nothing they cannot. */
import { useState } from 'react';
import type { CompanyRow, CompanyView, PositionView, RulesView } from '../../engine/viewTypes';
import { fmtMoney, fmtStake } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { useSimQuery } from '../useSimQuery';
import { sharesText } from './actions/ActionForm';
import type { ActionProps } from './actions/ActionForm';
import { MarketAction } from './actions/MarketAction';
import { ListingAction, OfferAction } from './actions/PrivateActions';
import { RoundAction } from './actions/RoundAction';
import { Panel } from './Panel';
import { Segmented } from './Segmented';

const t = it.action;
type Kind = keyof typeof t.kinds;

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

function holdingText({ shares, cost }: PositionView, sharesOutstanding: number): string {
  const stake = fmtStake(shares / sharesOutstanding);
  const text = shares === 1 ? t.holdingOne : t.holding;
  return fill(text, { shares: sharesText(shares), stake, cost: fmtMoney(cost) });
}

interface Props {
  view: CompanyView;
  row: CompanyRow;
  position: PositionView;
}

export function ActionPanel({ view, row, position }: Props) {
  const { answer } = useSimQuery<RulesView>('rules');
  const [chosen, setChosen] = useState<Kind | null>(null);
  const [done, setDone] = useState<string | null>(null);
  /** Counts what has been done: each time the fields start again from empty. */
  const [times, setTimes] = useState(0);
  const kinds = possible(view, position);
  const kind = chosen !== null && kinds.includes(chosen) ? chosen : kinds[0];

  const onDone = (text: string) => {
    setDone(text);
    setTimes(times + 1);
    // What was just done stays in view, even if it makes something else more pressing.
    setChosen(kind ?? null);
  };
  return (
    <Panel
      title={t.title}
      side={
        kind === 'round' && view.openRound !== null && (
          <span className="quiet">{fill(t.roundKind, { round: it.round[view.openRound.label] })}</span>
        )
      }
      className="actions"
      testId="action-panel"
    >
      {position.shares > 0 && (
        <p className="quiet num">{holdingText(position, view.sharesOutstanding)}</p>
      )}
      {kinds.length > 1 && kind !== undefined && (
        <Segmented<Kind>
          label={t.label}
          options={kinds.map((value) => ({ value, label: t.kinds[value] }))}
          value={kind}
          onChange={(value) => {
            setChosen(value);
            setDone(null);
          }}
        />
      )}
      {done !== null && (
        <p className="done" role="status">
          {done}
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
          onDone={onDone}
        />
      )}
    </Panel>
  );
}
