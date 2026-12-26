/** `row` beside a name in a list, `card` on a small card, `page` at the head of a person's page. */
export type Size = 'row' | 'card' | 'page';
export type Large = Exclude<Size, 'row'>;
/** What people wear for what they do: a tie or a tailored jacket at the top, knitwear in a young company. */
export type Dress = 'formal' | 'smart' | 'relaxed';
/** What they can afford: it shows in the cut, the cloth and the jewels. */
export type Means = 'modest' | 'comfortable' | 'rich';
export interface Outfit { dress: Dress; means: Means }

/** What part of the drawing is shown: the smaller the picture, the closer the face. In whole numbers, as the outlines are. */
export const FRAMES: Record<Size, { box: readonly [x: number, y: number, width: number, height: number]; width: number; height: number }> = {
  row: { box: [420, 480, 1460, 1460], width: 24, height: 24 },
  card: { box: [230, 340, 1840, 1840], width: 56, height: 56 },
  page: { box: [170, 340, 1960, 2450], width: 192, height: 240 },
};
