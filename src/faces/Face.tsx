/** The face of a person, beside their name: whoever cannot see it loses nothing. */
import { memo } from 'react';
import type { Look } from '../engine/looks';
import type { Sex } from './anatomy';
import { drawFace } from './draw';
import type { Style } from './draw';
import { FRAMES } from './sizes';
import type { Dress, Size } from './sizes';

export interface FaceProps { look: Look; sex: Sex; age: number; size: Size; dress?: Dress; style?: Style }

export const Face = memo(function Face({ look, sex, age, size, dress, style }: FaceProps) {
  const { box, width, height } = FRAMES[size];
  return (
    <svg
      aria-hidden="true" focusable="false" className={`face face-${size}`} width={width} height={height} viewBox={box.join(' ')}
      dangerouslySetInnerHTML={{ __html: drawFace(look, sex, age, size, dress, style) }}
    />
  );
});
