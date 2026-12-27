/** Why have a holding and when not, with the figures of this world: before the first, and for who has one and asks again. */
import type { HoldingTermsView } from '../../../engine/viewTypes';
import { fmtMoney, fmtNumber } from '../../../i18n/format';
import { groupPage } from '../../../i18n/groupPage';
import { fill } from '../../../i18n/it';
import { rateText, theRate } from '../actions/ActionForm';
import { aboutMoney } from './knots';

const t = groupPage.first;
/** To two figures: it is only about how much. */
const roughly = (c: number): number => { const unit = 10 ** Math.max(0, Math.floor(Math.log10(c)) - 1); return Math.round(c / unit) * unit; };

export function WhyHolding({ terms, companies }: { terms: HoldingTermsView; companies: number }) {
  const n = Math.max(1, companies), each = terms.costY + terms.perCompanyY * n;
  const words = {
    sale: theRate(terms.saleTax), low: theRate(terms.dividendTax), high: theRate(terms.personTax), part: rateText(terms.leastPart), levels: String(terms.maxLevels), cost: fmtMoney(terms.cost), costY: fmtMoney(terms.costY), perCompanyY: fmtMoney(terms.perCompanyY),
    companies: n === 1 ? t.one : fill(t.many, { n: fmtNumber(n) }), even: aboutMoney(roughly(each / (terms.personTax - terms.saleTax))),
  };
  return (
    <div className="why-holding">
      <section>
        <h3>{t.why}</h3>
        <ul>{t.points.map((point) => <li key={point}>{fill(point, words)}</li>)}</ul>
      </section>
      <section>
        <h3>{t.whyNot}</h3>
        <ul>{[t.cost, t.small, t.toYou].map((point) => <li key={point}>{fill(point, words)}</li>)}</ul>
      </section>
    </div>
  );
}
