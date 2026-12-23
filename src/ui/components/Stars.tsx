import { useId } from 'react';
import { fill, it } from '../../i18n/it';

const COUNT = 5;
const SIZE = 20;
const STAR = 'M10 1.8l2.5 5.3 5.8.7-4.3 4 1.1 5.7-5.1-2.8-5.1 2.8 1.1-5.7-4.3-4 5.8-.7z';

function Row({ className }: { className: string }) {
  return Array.from({ length: COUNT }, (_, i) => (
    <path key={i} className={className} d={STAR} transform={`translate(${i * SIZE} 0)`} />
  ));
}

const fmtStars = (x: number) => String(x).replace('.', ',');

/**
 * A judgement known only within a range: solid up to its low end, hatched up to its high end.
 * One that is known exactly, as fame is, has both ends at the same place and says a single number.
 */
export function Stars({ low, high }: { low: number; high: number }) {
  const id = useId();
  const range = low === high
    ? fill(it.common.starsExact, { n: fmtStars(low) })
    : fill(it.common.starsRange, { low: fmtStars(low), high: fmtStars(high) });
  return (
    <span className="stars">
      <svg width={COUNT * 18} height={18} viewBox={`0 0 ${COUNT * SIZE} ${SIZE}`} aria-hidden="true">
        <clipPath id={`${id}-sure`}>
          <rect width={low * SIZE} height={SIZE} />
        </clipPath>
        <clipPath id={`${id}-maybe`}>
          <rect x={low * SIZE} width={(high - low) * SIZE} height={SIZE} />
        </clipPath>
        <Row className="star-empty" />
        <g clipPath={`url(#${id}-maybe)`}>
          <Row className="star-maybe" />
        </g>
        <g clipPath={`url(#${id}-sure)`}>
          <Row className="star-sure" />
        </g>
      </svg>
      <span className="stars-text num">{range}</span>
    </span>
  );
}
