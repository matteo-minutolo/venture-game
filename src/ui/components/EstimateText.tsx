import type { Estimate } from '../../engine/types';
import { fmtEstimate, fmtGain } from '../../i18n/format';
import { it } from '../../i18n/it';

/** A figure as the player knows it: plain if exact, else a range marked as an estimate. */
export function EstimateText({ value, kind = 'money' }: { value: Estimate; kind?: 'money' | 'gain' }) {
  return (
    <span className="estimate num">
      {!value.exact && (
        <span className="estimate-tag" title={it.common.estimateHelp}>
          {it.common.estimate}
        </span>
      )}
      <span className="estimate-figure">{kind === 'gain' ? fmtGain(value) : fmtEstimate(value, 'money')}</span>
    </span>
  );
}
