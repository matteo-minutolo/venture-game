/** Small helpers that write SVG paths, in absolute upper-case commands only. */

const n = (x: number) => String(Math.round(x * 100) / 100);

/** Degrees clockwise from the right, as SVG turns. */
export function polar(cx: number, cy: number, r: number, degrees: number): [number, number] {
  const a = (degrees * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
}

export function ellipse(cx: number, cy: number, rx: number, ry: number): string {
  const arc = `A${n(rx)} ${n(ry)} 0 1 1`;
  return `M${n(cx - rx)} ${n(cy)}${arc} ${n(cx + rx)} ${n(cy)}${arc} ${n(cx - rx)} ${n(cy)}Z`;
}

export const circle = (cx: number, cy: number, r: number) => ellipse(cx, cy, r, r);

/** With a hole: paths are filled by the even-odd rule. */
export const ring = (cx: number, cy: number, r: number, hole: number) => circle(cx, cy, r) + circle(cx, cy, hole);

export function rect(x: number, y: number, w: number, h: number, r = 0): string {
  if (r === 0) return `M${n(x)} ${n(y)}H${n(x + w)}V${n(y + h)}H${n(x)}Z`;
  const arc = `A${n(r)} ${n(r)} 0 0 1`;
  return `M${n(x + r)} ${n(y)}H${n(x + w - r)}${arc} ${n(x + w)} ${n(y + r)}V${n(y + h - r)}${arc} ${n(x + w - r)} ${n(y + h)}`
    + `H${n(x + r)}${arc} ${n(x)} ${n(y + h - r)}V${n(y + r)}${arc} ${n(x + r)} ${n(y)}Z`;
}

/** The polygon through x1, y1, x2, y2, … */
export function poly(...at: number[]): string {
  let d = '';
  for (let i = 0; i < at.length; i += 2) d += `${i === 0 ? 'M' : 'L'}${n(at[i]!)} ${n(at[i + 1]!)}`;
  return `${d}Z`;
}

/** A slice of a disc, or of a ring where `hole` is more than zero. Angles in degrees, less than a full turn. */
export function sector(cx: number, cy: number, r: number, from: number, to: number, hole = 0): string {
  const large = to - from > 180 ? 1 : 0;
  const at = (radius: number, a: number) => polar(cx, cy, radius, a).map(n).join(' ');
  const back = hole === 0 ? `L${n(cx)} ${n(cy)}` : `L${at(hole, to)}A${n(hole)} ${n(hole)} 0 ${large} 0 ${at(hole, from)}`;
  return `M${at(r, from)}A${n(r)} ${n(r)} 0 ${large} 1 ${at(r, to)}${back}Z`;
}

/** The regular polygon of `sides` corners, the first one straight up. */
export function regular(sides: number, r: number, cx = 50, cy = 50, start = -90): string {
  return poly(...Array.from({ length: sides }, (_, i) => polar(cx, cy, r, start + (i * 360) / sides)).flat());
}

/** Moves every point of a path; `turned` is added to the angle of its arcs, `mirrored` reverses them. */
function map(d: string, to: (x: number, y: number) => [number, number], turned = 0, mirrored = false): string {
  let [x, y] = [0, 0];
  return d.replace(/([A-Z])([^A-Z]*)/g, (_, command: string, rest: string) => {
    const v = (rest.match(/-?\d*\.?\d+/g) ?? []).map(Number);
    if (command === 'Z') return 'Z';
    if (command === 'H' || command === 'V') {
      [x, y] = command === 'H' ? [v[0]!, y] : [x, v[0]!];
      return `L${to(x, y).map(n).join(' ')}`;
    }
    [x, y] = [v.at(-2)!, v.at(-1)!];
    if (command === 'A') {
      const sweep = mirrored ? 1 - v[4]! : v[4]!;
      return `A${n(v[0]!)} ${n(v[1]!)} ${n(mirrored ? -v[2]! : v[2]! + turned)} ${v[3]} ${sweep} ${to(x, y).map(n).join(' ')}`;
    }
    const points: string[] = [];
    for (let i = 0; i < v.length; i += 2) points.push(to(v[i]!, v[i + 1]!).map(n).join(' '));
    return command + points.join(' ');
  });
}

export function turn(d: string, degrees: number, cx = 50, cy = 50): string {
  const a = (degrees * Math.PI) / 180;
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  return map(d, (x, y) => [cx + (x - cx) * cos - (y - cy) * sin, cy + (x - cx) * sin + (y - cy) * cos], degrees);
}

export const move = (d: string, dx: number, dy: number) => map(d, (x, y) => [x + dx, y + dy]);

/** Seen in a mirror standing on the middle of the box. */
export const flip = (d: string) => map(d, (x, y) => [100 - x, y], 0, true);

/** The same drawing `times` times around the middle. */
export function around(times: number, draw: (degrees: number, i: number) => string): string {
  return Array.from({ length: times }, (_, i) => draw((i * 360) / times, i)).join('');
}
