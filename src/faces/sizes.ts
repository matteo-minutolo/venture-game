/** `row` beside a name in a list, `card` on a small card, `page` at the head of a person's page. */
export type Size = 'row' | 'card' | 'page';
/** What people wear for what they do: a tie or a tailored jacket at the top, knitwear in a young company. */
export type Dress = 'formal' | 'smart' | 'relaxed';

/** What part of the drawing is shown: the smaller the picture, the closer the face. In whole numbers, as the outlines are. */
export const FRAMES: Record<Size, { box: readonly [x: number, y: number, width: number, height: number]; width: number; height: number }> = {
  row: { box: [420, 480, 1460, 1460], width: 24, height: 24 },
  card: { box: [260, 340, 1840, 1840], width: 56, height: 56 },
  page: { box: [160, 340, 1960, 2450], width: 192, height: 240 },
};
