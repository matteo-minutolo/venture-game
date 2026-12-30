/** How many know somebody, as a theatre seen from the stage: a row for each star, from the nearest to the last, and a light for whoever knows them. */
import { useId } from 'react';
import type { ReactNode } from 'react';

const ROWS = 5, FIRST = 9, MORE = 4;
/** In the units of the drawing: how far the first row is, how far apart they are, and what part of the circle they take. */
const NEAR = 66, STEP = 25, FROM = Math.PI, TO = 0;
export const WIDTH = 384, HEIGHT = 188;
const CENTRE = { x: WIDTH / 2, y: HEIGHT - 10 };

interface Seat { x: number; y: number; row: number; isLit: boolean }

/** Every seat, and whether whoever sits there knows them: rows fill from the first, each from the middle outwards. */
export function seatsOf(stars: number): Seat[] {
  return Array.from({ length: ROWS }, (_, row) => {
    const count = FIRST + MORE * row, lit = Math.round(count * Math.min(1, Math.max(0, stars - row))), radius = NEAR + STEP * row;
    return Array.from({ length: count }, (_, i): Seat => {
      const angle = FROM + ((TO - FROM) * i) / (count - 1), fromMiddle = Math.abs(i - (count - 1) / 2);
      // As many as are lit, the nearest to the middle first; of two as near, the one on the left.
      const before = 2 * fromMiddle - (i < (count - 1) / 2 ? 1 : 0);
      return { x: CENTRE.x + radius * Math.cos(angle), y: CENTRE.y - radius * Math.sin(angle), row, isLit: lit > 0 && Math.max(0, before) < lit };
    });
  }).flat();
}

/** `children`: who is on the stage. */
export function Audience({ stars, label, children }: { stars: number; label: string; children?: ReactNode }) {
  const id = useId();
  return (
    <figure className="audience" role="img" aria-label={label}>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
        <defs>
          <radialGradient id={id} cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="var(--brass)" stopOpacity={0.1 + 0.05 * stars} />
            <stop offset="1" stopColor="var(--brass)" stopOpacity="0" />
          </radialGradient>
        </defs>
        {stars > 0 && <circle className="glow" cx={CENTRE.x} cy={CENTRE.y} r={WIDTH / 2} fill={`url(#${id})`} />}
        {seatsOf(stars).map(({ x, y, row, isLit }, i) => <circle key={i} className={isLit ? 'lit' : undefined} data-row={row} cx={x.toFixed(1)} cy={y.toFixed(1)} r={3.4 + row * 0.45} />)}
      </svg>
      {children !== undefined && <span className="audience-stage">{children}</span>}
    </figure>
  );
}
