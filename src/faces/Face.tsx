/** The face of a person, beside their name: whoever cannot see it loses nothing. */
import { memo, useEffect, useReducer, useRef } from 'react';
import type { Look } from '../engine/looks';
import { hasTime, now, soonSeen } from '../ui/slices';
import type { Sex } from './anatomy';
import { canDrawApart, drawApart } from './apart';
import { drawFace, knownFace } from './draw';
import type { Manner } from './draw';
import { FRAMES } from './sizes';
import type { Size } from './sizes';

export interface FaceProps extends Manner { look: Look; sex: Sex; age: number; size: Size }

/**
 * A list of hundreds fills up a few at a time as they come near the window; the place of each is kept, so that nothing moves.
 * A large one is drawn beside the page; as they grow older, or change clothes, the one before stays until the next is there.
 */
export const Face = memo(function Face({ look, sex, age, size, dress, means, warm, keen }: FaceProps) {
  const [, again] = useReducer((n: number) => n + 1, 0);
  const place = useRef<SVGSVGElement>(null);
  const before = useRef<{ look: Look; picture: string } | null>(null);
  const { box, width, height } = FRAMES[size];
  const isApart = size === 'page' && canDrawApart();
  const manner = { dress, means, warm, keen };
  const draw = () => drawFace(look, sex, age, size, manner);
  // Where there is no page to hold up, it is drawn at once.
  const picture = typeof document === 'undefined' ? draw() : knownFace(look, sex, age, size, manner) ?? (!isApart && hasTime() ? now(draw) : null);
  const isMissing = picture === null;
  useEffect(() => {
    if (!isMissing) return undefined;
    const args = [look, sex, age, size, { dress, means, warm, keen }] as const;
    // If it cannot be, it is asked for again, and then drawn here.
    if (isApart) return drawApart([...args], again, again);
    return soonSeen(place.current, () => { drawFace(...args); }, again);
  }, [isMissing, isApart, look, sex, age, size, dress, means, warm, keen]);
  useEffect(() => { if (picture !== null) before.current = { look, picture }; }, [look, picture]);
  const shown = picture ?? (before.current?.look === look ? before.current.picture : null);
  return (
    <svg
      ref={place} aria-hidden="true" focusable="false" className={`face face-${size}${shown === null ? ' waiting' : ''}`} width={width} height={height} viewBox={box.join(' ')}
      dangerouslySetInnerHTML={{ __html: shown ?? '' }}
    />
  );
});
