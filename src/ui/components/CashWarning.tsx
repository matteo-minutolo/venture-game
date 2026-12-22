import type { CharacterView, RulesView } from '../../engine/viewTypes';
import { fmtExactMoney, fmtNumber } from '../../i18n/format';
import { fill, it } from '../../i18n/it';

const t = it.overview.warning;
const none = it.overview.warningNoHoldings;

function textOf({ cash, negativeMonths: n }: CharacterView, rules: RulesView, hasHoldings: boolean): string {
  const { forcedSaleMonths: limit, lastMonth } = rules;
  const words = {
    amount: fmtExactMoney(Math.abs(cash)), n: fmtNumber(n), limit: fmtNumber(limit), last: fmtNumber(lastMonth),
  };
  if (cash >= 0) return t.recovering;
  if (!hasHoldings) {
    if (n === 0) return fill(none.now, words);
    return fill(n >= limit - 1 ? none.next : none.counting, words);
  }
  if (n === 0) return fill(t.now, words);
  if (n >= limit) return fill(t.selling, words);
  return fill(n === limit - 1 ? t.next : t.counting, words);
}

/** Says what being out of cash leads to, and how far it has gone; nothing if all is well. */
export function CashWarning({ character, rules, hasHoldings }: {
  character: CharacterView;
  rules: RulesView;
  hasHoldings: boolean;
}) {
  if (character.cash >= 0 && character.negativeMonths === 0) return null;
  return (
    <div className="warning" role="alert">
      <p>{textOf(character, rules, hasHoldings)}</p>
      {character.cash < 0 && <p className="quiet">{hasHoldings ? t.advice : none.advice}</p>}
    </div>
  );
}
