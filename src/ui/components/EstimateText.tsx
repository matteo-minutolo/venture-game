import type { Estimate } from '../../engine/types';
import { fmtEstimate } from '../../i18n/format';
import { it } from '../../i18n/it';

/** A figure as the player knows it: plain if exact, else a range marked as an estimate. */
export function EstimateText({ value }: { value: Estimate }) {
  return (
    <span className="estimate num">
      {!value.exact && (
        <span className="estimate-tag" title={it.common.estimateHelp}>
          {it.common.estimate}
        </span>
      )}
      {fmtEstimate(value, 'money')}
    </span>
  );
}
