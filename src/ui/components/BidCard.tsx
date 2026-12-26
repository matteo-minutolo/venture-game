/**
 * A bid for shares of the player, with all it takes to judge it: what the shares
 * cost, what is offered for them, and what selling them would leave.
 */
import type { BidView, RulesView } from '../../engine/viewTypes';
import {
  fmtDate, fmtEstimateOfOffer, fmtExactMoney, fmtNumber, fmtPctWithArticle, fmtShares, fmtStake,
} from '../../i18n/format';
import { groupPage } from '../../i18n/groupPage';
import { fill, it } from '../../i18n/it';
import { saleFigures } from '../deals';
import { BidActions } from './actions/BidActions';
import { MarkedLink } from './CompanyMark';
import { Fact } from './Panel';
import { TraitSaid } from './person/TraitSaid';
import { HolderName } from './PersonLink';
import { daysLeft } from './RoundTerms';
import { costFacts, dividendFact, gainFacts, heldFact, taxText } from './SaleFacts';
import type { SaleFact } from './SaleFacts';
import { Sentence } from './Sentence';
import { VerdictTag } from './Tags';

const t = it.deals.bid;
const a = it.action;

function Facts({ title, facts }: { title: string; facts: SaleFact[] }) {
  return (
    <section>
      <h4>{title}</h4>
      <dl className="pairs">
        {facts.map(({ label, value, help }) => (
          <Fact key={label} label={label} help={help}>
            <span className="num">{value}</span>
          </Fact>
        ))}
      </dl>
    </section>
  );
}

export function BidCard({ bid, rules }: { bid: BidView; rules: RulesView | undefined }) {
  // Shares up for sale cannot go to the bidder: the figures are of those that can.
  const sold = Math.min(bid.free > 0 ? bid.free : bid.shares, bid.held);
  const figures = saleFigures({ ...bid, shares: bid.held }, sold, bid.pricePerShare, {
    taxRate: bid.taxRate, dealingCost: 0,
  });
  const words = {
    name: bid.buyerName, company: bid.companyName, shares: fmtShares(bid.shares),
    part: fmtPctWithArticle(bid.held === 0 ? 0 : bid.shares / bid.held),
  };
  const after = {
    shares: fmtShares(sold), left: fmtNumber(figures.left), company: bid.companyName,
    stake: fmtStake(figures.left / bid.sharesOutstanding),
  };
  const estimate = fmtEstimateOfOffer(bid.estimate, { agreed: bid.pricePerShare, verdict: bid.verdict });
  return (
    <article className="bid-card" data-testid="bid-row">
      <header>
        <h3>
          <MarkedLink id={bid.companyId} name={bid.companyName} className="company-link" />
        </h3>
        <p>
          <Sentence template={bid.shares >= bid.held ? t.asksAll : t.asks} words={{ ...words, name: <HolderName id={bid.buyerId} name={bid.buyerName} kind={bid.buyerKind} /> }} />
        </p>
        {bid.via !== undefined && <p className="quiet">{fill(groupPage.via.bid, { name: bid.via.name })}</p>}
        <span className="quiet num bid-expires" title={fmtDate(bid.expiresIso)}>
          {fill(t.expires, { days: daysLeft(bid.daysLeft) })}
        </span>
      </header>
      <TraitSaid marks={bid.marks} which={bid.id} around={{ isBid: true }} />
      <div className="bid-figures">
        <Facts title={t.paid} facts={[...costFacts(figures), ...heldFact(bid.heldDays, bid.heldSinceIso)]} />
        <Facts
          title={t.offered}
          facts={[
            { label: t.price, value: fill(it.sale.perShare, { amount: fmtExactMoney(bid.pricePerShare) }) },
            { label: t.proceeds, value: fmtExactMoney(figures.proceeds) },
            {
              label: t.estimate,
              help: it.common.estimateHelp,
              value: fill(it.sale.perShare, { amount: estimate }),
            },
          ]}
        />
        <Facts
          title={figures.gain < 0 ? t.outcomeLoss : t.outcome}
          facts={[
            ...gainFacts(figures, bid.costDays, a),
            ...(rules === undefined ? [] : [
              { label: a.tax, value: taxText(figures) },
              { label: it.sale.net, value: fmtExactMoney(figures.net) },
            ]),
            ...dividendFact(bid.dividends, true),
          ]}
        />
      </div>
      <footer>
        <p className="quiet">
          <VerdictTag verdict={bid.verdict} side="sell" help={t.verdictHelp} />
          <span>{fill(figures.left === 0 ? t.afterNone : t.after, after)}</span>
          {sold !== bid.shares && <span>{fill(t.computedOn, { shares: fmtShares(sold) })}</span>}
        </p>
        <BidActions bid={bid} rules={rules} />
      </footer>
    </article>
  );
}
