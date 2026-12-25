import { useId } from 'react';
import type { StarRange, Sureness } from '../../engine/viewTypes';
import { fmtStars } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import './stars.css';

const t = it.career;
const COUNT = 5;
const SIZE = 20;
const STAR = 'M10 1.8l2.5 5.3 5.8.7-4.3 4 1.1 5.7-5.1-2.8-5.1 2.8 1.1-5.7-4.3-4 5.8-.7z';
/** An estimate wider than this is said as a range too. */
const WIDE = 1;

function Row({ className }: { className: string }) {
  return Array.from({ length: COUNT }, (_, i) => (
    <path key={i} className={className} d={STAR} transform={`translate(${i * SIZE} 0)`} />
  ));
}

/** The stars from `from` to `to`, whole or in part. */
function Part({ name, from, to }: { name: 'sure' | 'maybe'; from: number; to: number }) {
  const id = useId();
  return (
    <g data-part={name} clipPath={`url(#${id})`}>
      <clipPath id={id}>
        <rect x={from * SIZE} width={(to - from) * SIZE} height={SIZE} />
      </clipPath>
      <Row className={`star-${name}`} />
    </g>
  );
}

/** The middle of an estimate, by half stars. */
export const middleOf = ({ low, high }: StarRange) => Math.round(low + high) / 2;

export const rangeText = ({ low, high }: StarRange) => fill(t.range, { low: fmtStars(low), high: fmtStars(high) });

interface Props {
  /** What there is today, by half stars. */
  at: number;
  /** How far it may go; left out for what has no potential, as quality and fame. */
  upTo?: number;
  /** How closely who looks sees it. */
  sureness?: Sureness;
  /** The estimate of `at`: said in words if it is wide, else kept for who asks. */
  range?: StarRange;
}

/** Solid for what there is, translucent for what may still come, an outline for what is out of reach; and the same in words. */
export function Stars({ at, upTo = at, sureness, range }: Props) {
  const width = range === undefined ? 0 : range.high - range.low;
  const word = sureness === undefined ? (width > 0 ? t.guess : null) : t.sureness[sureness];
  const values = { at: fmtStars(at), upTo: fmtStars(upTo) };
  return (
    <span className="stars">
      <svg width={COUNT * 18} height={18} viewBox={`0 0 ${COUNT * SIZE} ${SIZE}`} aria-hidden="true">
        <Row className="star-empty" />
        {upTo > at && <Part name="maybe" from={at} to={upTo} />}
        <Part name="sure" from={0} to={at} />
      </svg>
      <span className="stars-text num">
        <span className="stars-figure">{fill(upTo > at ? t.stars : t.starsStill, values)}</span>
        {word !== null && (
          <>
            <span className="stars-dot"> · </span>
            <span className="stars-sureness helped" title={range === undefined ? t.surenessHelp : `${fill(t.rangeHelp, { range: rangeText(range) })} ${t.surenessHelp}`}>
              {word}
              {range !== undefined && width > WIDE && `, ${rangeText(range)}`}
            </span>
          </>
        )}
      </span>
    </span>
  );
}
