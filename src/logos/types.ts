/** What a logo is made of: a few words, never an image, so that it weighs nothing in a save. */

export const SHAPE_IDS = [
  'circle', 'badge', 'splitCircle', 'square', 'rounded', 'squircle', 'splitSquare', 'corner', 'leaf', 'shield', 'crest',
  'hexagon', 'octagon', 'diamond', 'arch', 'seal', 'plaque', 'pennant', 'ring', 'frame', 'none',
] as const;
export type ShapeId = (typeof SHAPE_IDS)[number];

export const FACE_IDS = [
  'linear', 'heavy', 'rounded', 'condensed', 'slanted', 'technical', 'fine', 'serif', 'slab',
] as const;
export type FaceId = (typeof FACE_IDS)[number];

/** Where symbol and letters go. At small sizes only the more telling of the two is drawn. */
export const LAYOUT_IDS = ['symbol', 'letters', 'above', 'beside', 'band', 'backdrop'] as const;
export type LayoutId = (typeof LAYOUT_IDS)[number];

export interface Logo {
  shape: ShapeId;
  /** One of the catalogue in `symbols`. Kept also by a layout that does not show it. */
  symbol: string;
  /** Initials or a short text, in capitals. Empty only where the layout shows no letters. */
  text: string;
  face: FaceId;
  /** The colour of the shape, as #rrggbb. */
  ground: string;
  /** The colour of symbol and letters, as #rrggbb. */
  ink: string;
  layout: LayoutId;
}

/** Everything a symbol, a shape or a letter is drawn in is a square of this side. */
export const BOX = 100;
