import { memo, useEffect, useMemo, useReducer, useRef } from 'react';
import type { RefObject } from 'react';
import type { LayeredLogo } from '../../../logos/v2/model';
import { renderLogo } from '../../../logos/v2/render';
import { canPaint, paint, paintedOf } from './painted';
import { hasTime, now, soonSeen } from '../../slices';
import { useDrawings } from './useDrawings';

/** Pictures already made, by logo and form. The browser draws each of them once, however many rows of a list show it. */
const made = new Map<string, string>();
const MADE_MAX = 600;

/** From this many pixels up the whole logo is drawn, unless it is so wide that it would be a thread. */
const WHOLE_FROM = 44;
const TALL_FROM = 30;

export const isWhole = (logo: LayeredLogo, size: number) => size >= WHOLE_FROM && (size * 100) / logo.width >= TALL_FROM;

const texts = new WeakMap<LayeredLogo, string>();
function keyOf(logo: LayeredLogo, whole: boolean): string {
  let text = texts.get(logo);
  if (text === undefined) texts.set(logo, text = JSON.stringify(logo));
  return `${whole ? 'w' : 's'}${text}`;
}
const dotsOf = (size: number) => Math.round(size * devicePixelRatio);
const isPainted = (size: number) => canPaint && size < WHOLE_FROM;

/** The picture of a logo if it is already there, at no cost. */
export function pictureOf(logo: LayeredLogo, size: number): string | null {
  const key = keyOf(logo, isWhole(logo, size));
  return (isPainted(size) ? paintedOf(`${dotsOf(size)} ${key}`) : made.get(key)) ?? null;
}

function draw(key: string, logo: LayeredLogo, whole: boolean): string {
  const { body, box } = renderLogo(logo, { size: whole ? 100 : 20 });
  const side = Math.max(box[2], box[3]);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${(256 * box[2]) / side}" height="${(256 * box[3]) / side}" viewBox="${box.join(' ')}">${body}</svg>`;
  const picture = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  if (made.size >= MADE_MAX) made.delete(made.keys().next().value!);
  made.set(key, picture);
  return picture;
}

/** The picture of a logo, or null while its drawings are on their way or its turn has not come, or if nobody needs it. */
function usePicture(logo: LayeredLogo, whole: boolean, place: RefObject<HTMLElement | null>, isNeeded = true): string | null {
  const isReady = useDrawings(logo) && isNeeded;
  const key = useMemo(() => keyOf(logo, whole), [logo, whole]);
  const [, again] = useReducer((n: number) => n + 1, 0);
  const picture = !isReady ? null : made.get(key) ?? (hasTime() ? now(() => draw(key, logo, whole)) : null);
  const isWaiting = isReady && picture === null;
  useEffect(() => (isWaiting ? soonSeen(place.current, () => { if (!made.has(key)) draw(key, logo, whole); }, again) : undefined), [isWaiting, key, logo, whole, place]);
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

/** A layered logo, for lists, tiles and headings. */
export const LayeredMark = memo(function LayeredMark({ logo, size, label = '', whole }: Props) {
  const Mark = isPainted(size) ? PaintedMark : PictureMark;
  return <Mark logo={logo} size={size} label={label} whole={whole ?? isWhole(logo, size)} />;
});

/** A small one, which many rows show again and again: painted once. */
function PaintedMark({ logo, size, label, whole }: Required<Props>) {
  const place = useRef<HTMLSpanElement>(null);
  const [, again] = useReducer((n: number) => n + 1, 0);
  const dots = dotsOf(size);
  const id = useMemo(() => `${dots} ${keyOf(logo, whole)}`, [dots, logo, whole]);
  const painted = paintedOf(id) ?? null;
  const picture = usePicture(logo, whole, place, painted === null);
  useEffect(() => (painted === null && picture !== null ? paint(id, picture, dots, again) : undefined), [painted, picture, id, dots]);
  return <Picture place={place} picture={painted} size={size} label={label} />;
}

function PictureMark({ logo, size, label, whole }: Required<Props>) {
  const place = useRef<HTMLSpanElement>(null);
  return <Picture place={place} picture={usePicture(logo, whole, place)} size={size} label={label} />;
}

export function Picture({ place, picture, size, label }: { place?: RefObject<HTMLSpanElement | null>; picture: string | null; size: number; label: string }) {
  // An empty square of the same size meanwhile, so that nothing moves when the drawing comes.
  if (picture === null) return <span ref={place as RefObject<HTMLSpanElement>} className="layered-mark waiting" style={{ width: size, height: size }} role={label === '' ? undefined : 'img'} aria-label={label === '' ? undefined : label} />;
  return (
    <img className="layered-mark" src={picture} width={size} height={size} alt={label} decoding="async" draggable={false} />
  );
}
