import type { CharacterView, RulesView } from '../../engine/viewTypes';
import { fmtExactMoney, fmtNumber } from '../../i18n/format';
import { fill, it } from '../../i18n/it';

const t = it.overview.warning;

function textOf({ cash, negativeMonths: n }: CharacterView, rules: RulesView): string {
  const { forcedSaleMonths: limit, lastMonth } = rules;
  const words = {
    amount: fmtExactMoney(Math.abs(cash)), n: fmtNumber(n), limit: fmtNumber(limit), last: fmtNumber(lastMonth),
  };
  if (cash >= 0) return t.recovering;
  if (n === 0) return fill(t.now, words);
  if (n >= limit) return fill(t.selling, words);
  return fill(n === limit - 1 ? t.next : t.counting, words);
}

/** Says what being out of cash leads to, and how far it has gone; nothing if all is well. */
export function CashWarning({ character, rules }: { character: CharacterView; rules: RulesView }) {
  if (character.cash >= 0 && character.negativeMonths === 0) return null;
  return (
    <div className="warning" role="alert">
      <p>{textOf(character, rules)}</p>
      {character.cash < 0 && <p className="quiet">{t.advice}</p>}
    </div>
  );
}
