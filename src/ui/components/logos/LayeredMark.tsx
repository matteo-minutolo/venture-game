import { memo } from 'react';
import type { LayeredLogo } from '../../../logos/v2/model';
import { renderLogo } from '../../../logos/v2/render';
import { useDrawings } from './useDrawings';

/** Pictures already made, by logo and form. The browser draws each of them once, however many rows of a list show it. */
const made = new Map<string, string>();
const MADE_MAX = 600;

/** From this many pixels up the whole logo is drawn, unless it is so wide that it would be a thread. */
const WHOLE_FROM = 44;
const TALL_FROM = 30;

export const isWhole = (logo: LayeredLogo, size: number) => size >= WHOLE_FROM && (size * 100) / logo.width >= TALL_FROM;

function pictureOf(logo: LayeredLogo, whole: boolean): string {
  const key = `${whole ? 'w' : 's'}${JSON.stringify(logo)}`;
  let picture = made.get(key);
  if (picture === undefined) {
    const { body, box } = renderLogo(logo, { size: whole ? 100 : 20 });
    const side = Math.max(box[2], box[3]);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${(256 * box[2]) / side}" height="${(256 * box[3]) / side}" viewBox="${box.join(' ')}">${body}</svg>`;
    picture = `data:image/svg+xml,${encodeURIComponent(svg)}`;
    if (made.size >= MADE_MAX) made.delete(made.keys().next().value!);
    made.set(key, picture);
  }
  return picture;
}

interface Props {
  logo: LayeredLogo;
  /** Side in pixels of the square it is fitted in. */
  size: number;
  /** What it says to who cannot see it. Leave it out beside the name of the company. */
  label?: string;
  /** Draw it whole even when small. */
  whole?: boolean;
}

/** A layered logo as a picture, for lists, tiles and headings. */
export const LayeredMark = memo(function LayeredMark({ logo, size, label = '', whole }: Props) {
  const isReady = useDrawings(logo);
  // An empty square of the same size meanwhile, so that nothing moves when the drawing comes.
  if (!isReady) return <span className="layered-mark waiting" style={{ width: size, height: size }} role={label === '' ? undefined : 'img'} aria-label={label === '' ? undefined : label} />;
  return (
    <img className="layered-mark" src={pictureOf(logo, whole ?? isWhole(logo, size))} width={size} height={size} alt={label} decoding="async" draggable={false} />
  );
});
