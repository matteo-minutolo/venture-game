/** The face of a person, beside their name: whoever cannot see it loses nothing. */
import { memo } from 'react';
import type { Look } from '../engine/looks';
import type { Sex } from './anatomy';
import { drawFace } from './draw';
import type { Manner } from './draw';
import { FRAMES } from './sizes';
import type { Size } from './sizes';

export interface FaceProps extends Manner { look: Look; sex: Sex; age: number; size: Size }

export const Face = memo(function Face({ look, sex, age, size, ...manner }: FaceProps) {
  const { box, width, height } = FRAMES[size];
  return (
    <svg
      aria-hidden="true" focusable="false" className={`face face-${size}`} width={width} height={height} viewBox={box.join(' ')}
      dangerouslySetInnerHTML={{ __html: drawFace(look, sex, age, size, manner) }}
    />
  );
});
