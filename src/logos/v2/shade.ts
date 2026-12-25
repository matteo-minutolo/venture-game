import { HOLE } from './model';

function channel(hex: string, i: number): number {
  return parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
}
/** A colour made lighter (above zero) or darker (below). */
export function shaded(hex: string, by = 0): string {
  if (by === 0 || hex === HOLE) return hex;
  const to = by > 0 ? 255 : 0;
  // Shadows keep some blue and lights some yellow, as they do outdoors.
  const lean = by > 0 ? [1, 0.98, 0.9] : [1.04, 1.02, 0.86];
  return `#${[0, 1, 2].map((i) => {
    const v = channel(hex, i) + (to - channel(hex, i)) * Math.min(1, Math.abs(by) * lean[i]!);
    return Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  }).join('')}`;
}
