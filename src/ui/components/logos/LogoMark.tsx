import { memo, useId } from 'react';
import { clipOf, composeLogo } from '../../../logos/compose';
import type { Part } from '../../../logos/compose';
import type { Logo } from '../../../logos/types';

/** Under this many pixels only symbol or initials are drawn, larger. */
const COMPACT_BELOW = 44;

function LogoPart({ part }: { part: Part }) {
  const { d, colour, line, swell, square, letters, place } = part;
  const stroke = line ?? swell;
  return (
    <path
      d={d}
      fill={line === undefined ? colour : 'none'}
      fillRule={letters === true ? 'nonzero' : 'evenodd'}
      stroke={stroke === undefined ? undefined : colour}
      strokeWidth={stroke}
      strokeLinecap={stroke === undefined || square === true ? undefined : 'round'}
      strokeLinejoin={stroke === undefined ? undefined : 'round'}
      transform={place && `translate(${place[0]} ${place[1]}) scale(${place[2]})`}
    />
  );
}

interface Props {
  logo: Logo;
  /** Side in pixels. */
  size: number;
  /** What it says to who cannot see it. Leave it out beside the name of the company, which already says it. */
  label?: string;
  /** Draw it whole even when small, or simplified even when large. */
  compact?: boolean;
}

/** The logo of a company. */
export const LogoMark = memo(function LogoMark({ logo, size, label, compact = size < COMPACT_BELOW }: Props) {
  const id = useId();
  const parts = composeLogo(logo, compact);
  const clipped = parts.some((part) => part.clipped);
  const naming = label === undefined ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label };
  return (
    <svg className="logo-mark" width={size} height={size} viewBox="0 0 100 100" style={{ flex: 'none' }} {...naming}>
      {clipped && (
        <clipPath id={id}>
          <path d={clipOf(logo)} />
        </clipPath>
      )}
      {parts.map((part, i) => (part.clipped === true ? (
        <g key={i} clipPath={`url(#${id})`}>
          <LogoPart part={part} />
        </g>
      ) : (
        <LogoPart key={i} part={part} />
      )))}
    </svg>
  );
});
