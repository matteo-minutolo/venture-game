import type { Cents } from '../../engine/types';
import { fmtMoney } from '../../i18n/format';

export function Money({ value }: { value: Cents }) {
  return <span className="num">{fmtMoney(value)}</span>;
}
