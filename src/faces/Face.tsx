/** The face of a person, beside their name: whoever cannot see it loses nothing. */
import { memo, useEffect, useReducer, useRef } from 'react';
import type { Look } from '../engine/looks';
import { hasTime, now, soonSeen } from '../ui/components/logos/slices';
import type { Sex } from './anatomy';
import { drawFace, knownFace } from './draw';
import type { Manner } from './draw';
import { FRAMES } from './sizes';
import type { Size } from './sizes';

export interface FaceProps extends Manner { look: Look; sex: Sex; age: number; size: Size }

/** A list of hundreds fills up a few at a time as they come near the window; the place of each is kept, so that nothing moves. */
export const Face = memo(function Face({ look, sex, age, size, dress, means, warm, keen }: FaceProps) {
  const [, again] = useReducer((n: number) => n + 1, 0);
  const place = useRef<SVGSVGElement>(null);
  const { box, width, height } = FRAMES[size];
  const draw = () => drawFace(look, sex, age, size, { dress, means, warm, keen });
  // Where there is no page to hold up, it is drawn at once.
  const picture = typeof document === 'undefined' ? draw() : knownFace(look, sex, age, size, { dress, means, warm, keen }) ?? (hasTime() ? now(draw) : null);
  const isWaiting = picture === null;
  useEffect(
    () => (isWaiting ? soonSeen(place.current, () => { drawFace(look, sex, age, size, { dress, means, warm, keen }); }, again) : undefined),
    [isWaiting, look, sex, age, size, dress, means, warm, keen],
  );
  return (
    <svg
      ref={place} aria-hidden="true" focusable="false" className={`face face-${size}${isWaiting ? ' waiting' : ''}`} width={width} height={height} viewBox={box.join(' ')}
      dangerouslySetInnerHTML={{ __html: picture ?? '' }}
    />
  );
});
