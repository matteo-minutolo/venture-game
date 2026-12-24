/** Grounds as people name them; `v2/propose.ts` finds the ones each style has. */
export const SHAPE_IDS = [
  'circle', 'badge', 'splitCircle', 'square', 'rounded', 'squircle', 'splitSquare', 'corner', 'leaf', 'shield', 'crest',
  'hexagon', 'octagon', 'diamond', 'arch', 'seal', 'plaque', 'pennant', 'ring', 'frame', 'none',
] as const;
export type ShapeId = (typeof SHAPE_IDS)[number];
