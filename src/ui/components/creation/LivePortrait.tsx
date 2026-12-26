/** A face that changes under the eyes of who chooses it: the last one stays until the new one is drawn, and fades into it. */
import { useEffect, useRef, useState } from 'react';
import type { Look } from '../../../engine/looks';
import { drawFace, knownFace } from '../../../faces/draw';
import { FRAMES } from '../../../faces/sizes';
import type { Dress, Means, Size } from '../../../faces/sizes';
import { soonSeen } from '../../slices';

interface Props { look: Look; sex: 'm' | 'f'; age: number; size: Size; dress?: Dress; means?: Means }
interface Shown { n: number; picture: string | null; before: string | null }

export function LivePortrait({ look, sex, age, size, dress, means }: Props) {
  const place = useRef<HTMLSpanElement>(null);
  const [{ n, picture, before }, setShown] = useState<Shown>(() => ({ n: 0, picture: knownFace(look, sex, age, size, { dress, means }), before: null }));
  useEffect(() => {
    let made: string | null = null;
    const draw = () => { made = drawFace(look, sex, age, size, { dress, means }); };
    const show = () => setShown((shown) => (shown.picture === made ? shown : { n: shown.n + 1, picture: made, before: shown.picture }));
    // The large one goes before the small ones, but only once the page has said what was chosen.
    if (size !== 'page') return soonSeen(place.current, draw, show);
    const timer = setTimeout(() => {
      draw();
      show();
    });
    return () => clearTimeout(timer);
  }, [look, sex, age, size, dress, means]);
  const { box, width, height } = FRAMES[size];
  const layer = (key: number, markup: string, name: string) => (
    <svg
      key={key} className={name} width={width} height={height} viewBox={box.join(' ')} preserveAspectRatio="xMidYMin slice" focusable="false"
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
  return (
    <span ref={place} className={`live-face live-face-${size}`} aria-hidden="true">
      {before !== null && size === 'page' && layer(n - 1, before, 'face-before')}
      {picture !== null && layer(n, picture, 'face-now')}
    </span>
  );
}
