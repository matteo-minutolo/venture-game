/** The simple form of a logo, for sizes of a line of text. */
import { boundsOf } from './bounds';
import type { Element, LayeredLogo } from './model';

type Box = [number, number, number, number];

/** The shape that an element lies on, even where it sticks out a little. */
function groundOf(logo: LayeredLogo, e: Element): Element | undefined {
  const [x, y, w, h] = boundsOf(e);
  return logo.elements.find((g) => {
    if (g.kind !== 'shape' || g === e) return false;
    const [gx, gy, gw, gh] = boundsOf(g);
    return Math.abs(gx + gw / 2 - x - w / 2) < gw * 0.25 && Math.abs(gy + gh / 2 - y - h / 2) < gh * 0.25 && w < gw * 1.35 && h < gh * 1.35 && w > gw * 0.2;
  });
}

/**
 * One thing only: the main element, and the ground it lies on if there is one. The main element is the largest symbol on a
 * ground, or else the largest symbol; with no symbol, the first letter of the largest text. Fine parts of the drawings are left out by `renderLogo`.
 */
export function smallForm(whole: LayeredLogo): { logo: LayeredLogo; box: Box } {
  const logo = { ...whole, elements: whole.elements.filter((e) => e.hidden !== true) };
  const symbols = logo.elements.filter((e) => e.kind === 'symbol');
  const texts = logo.elements.filter((e) => e.kind === 'text');
  // By the room it takes: waves are wide and low, and are never what a logo is about if there is something else.
  const area = (e: Element) => { const [, , w, h] = boundsOf(e); return w * h; };
  const largest = <T extends Element>(list: T[]) => list.reduce<T | null>((a, b) => (a === null || area(b) > area(a) * 1.02 ? b : a), null);
  /** What stands on the ground: for a text the whole of it, not its first letter. */
  let stands: Element | null = null;
  let main: Element | null = largest(symbols.filter((e) => groundOf(logo, e) !== undefined)) ?? largest(symbols);
  if (main === null) {
    const text = largest(texts);
    if (text !== null) {
      stands = text;
      main = { ...text, arc: undefined };
      if (text.laced !== true) main = { ...main, text: [...text.text][0] ?? '' };
    }
  }
  if (main === null) return { logo, box: [0, 0, logo.width, 100] };
  const [x, y, w, h] = boundsOf(main);
  const ground = groundOf(logo, stands ?? main);
  const [mx, my] = [x + w / 2, y + h / 2];
  if (ground === undefined) {
    const side = Math.max(w, h) * 1.04;
    return { logo: { ...logo, elements: [main] }, box: [mx - side / 2, my - side / 2, side, side] };
  }
  // The main element is made to nearly fill the ground.
  const [gx, gy, gw, gh] = boundsOf(ground);
  const grow = (0.82 * Math.min(gw, gh)) / Math.max(w, h);
  const [cx, cy] = [gx + gw / 2, gy + gh / 2];
  const moved = { ...main, size: main.size * grow, x: cx + (main.x - mx) * grow, y: cy + (main.y - my) * grow };
  const side = Math.max(gw, gh) * 1.02;
  return { logo: { ...logo, elements: [ground, moved] }, box: [cx - side / 2, cy - side / 2, side, side] };
}
