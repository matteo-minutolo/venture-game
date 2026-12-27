/** The one that is looked at on the map: what is theirs of it, who decides, what it is worth, what it costs, and by which ways it is theirs. */
import type { ReactNode } from 'react';
import type { Id } from '../../../engine/types';
import type { GroupNode, GroupView } from '../../../engine/viewTypes';
import { fmtExactMoney, fmtMoney } from '../../../i18n/format';
import { groupPage } from '../../../i18n/groupPage';
import { fill } from '../../../i18n/it';
import { EstimateText } from '../EstimateText';
import { Link } from '../Link';
import { Fact } from '../Panel';
import { partText, ruleOf, rulerText, stuckIn, waysTo } from './knots';

const t = groupPage.knot;

/** «Tu › Bruni Holding › 51% Bruni Moda»: a way down, each with the part that who is before it has. */
export function Ways({ view, id, top }: { view: Pick<GroupView, 'nodes' | 'links'>; id: Id; top: string | null }) {
  const ways = waysTo(view, id);
  return (
    <ul className="ways">
      {ways.map((way) => (
        <li key={way.map(({ node }) => node.id).join('-')}>
          {top !== null && <span>{top}</span>}
          {way.map(({ node, part }, i) => (
            <span key={node.id} className={node.id === id ? 'way-end' : undefined}>
              {(i > 0 || top !== null) && <i aria-hidden="true" />}
              {i > 0 && <b className="num">{partText(part)}</b>} {node.name}
            </span>
          ))}
        </li>
      ))}
    </ul>
  );
}

/** What it is worth to put so little in it and decide for all of it; null where there is nothing to be said. */
export function leverText({ isMine, mine }: Pick<GroupNode, 'isMine' | 'mine'>): string | null {
  const n = Math.round(mine * 100);
  return !isMine || mine >= 0.5 || n < 1 ? null : n === 1 ? t.leverOne : fill(t.lever, { n: String(n) });
}

export function KnotDetail({ view, node, meId, isBeside, children }: { view: Pick<GroupView, 'nodes' | 'links'>; node: GroupNode; meId: Id | null; /** Beside the map, and not under it. */ isBeside: boolean; children?: ReactNode }) {
  const rule = ruleOf(node, stuckIn(view)), lever = leverText(node), n = Math.round(node.arrives * 100);
  const isTheirs = node.mine > 0, ways = <Ways view={view} id={node.id} top={meId === null ? null : groupPage.you} />;
  return (
    <section className="knot" aria-label={t.label} data-testid="knot">
      <header>
        <h2>{node.name}</h2>
        {isTheirs && !isBeside && ways}
        {lever !== null && <p className="knot-lever">{lever}</p>}
        {!isBeside && <p className="quiet group-help">{groupPage.map.help}</p>}
        <div className="knot-buttons">
          <Link to="company" params={{ companyId: node.id }} className="control">{t.page}</Link>
          {children}
        </div>
      </header>
      <dl className="knot-facts">
        <Fact label={groupPage.column.mine}><strong className="num">{isTheirs ? partText(node.mine) : groupPage.unknown}</strong></Fact>
        <Fact label={groupPage.column.decides}><span className={`rule-${rule}`}>{rulerText(node, rule)}</span></Fact>
        <Fact label={node.isHolding ? t.value.holding : t.value.works}><EstimateText value={node.value} /></Fact>
        {node.through !== null && <Fact label={t.through}><EstimateText value={node.through} /></Fact>}
        {node.cash !== null && <Fact label={groupPage.column.cash}><EstimateText value={node.cash} /></Fact>}
        {node.dividendY !== null && <Fact label={groupPage.column.dividend}><span className="num">{fmtMoney(node.dividendY)}</span></Fact>}
        {isTheirs && <Fact label={t.arrives} help={t.arrivesHelp}><span className="num">{n === 0 ? t.arrivesNone : fill(t.arrivesOf, { n: String(n) })}</span></Fact>}
        {node.costY !== null && <Fact label={t.cost} help={t.costHelp}><span className="num">{fmtExactMoney(node.costY)}</span></Fact>}
      </dl>
      {isTheirs && isBeside && ways}
      {isBeside && <p className="quiet group-help">{groupPage.map.help}</p>}
    </section>
  );
}
