/** Writes a drawing as SVG. Only numbers and colours of ours go in it: no text from outside. */
import { COARSE, GRAIN } from './shapes';
import type { Drawing, Paint } from './shapes';

/** Where the page is folded to look the other way: half way across every frame. */
const MIDDLE = 1150;

function nameOf(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = (Math.imul(h, 33) ^ text.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

/** Stands for the name of the picture until all of it is written; no number, colour or small picture has it. */
const OWN = '~';

/**
 * What goes inside the <svg>. Names inside hold for the whole page, where many pictures may be: they begin with
 * a name made from all of this picture, so that no other one can answer for it, and the same picture always has the same.
 */
export function markup(drawing: Drawing): string {
  let defs = '', grain = GRAIN;
  const made = new Map<string, string>();
  const define = (body: string, wrap: (id: string) => string): string => {
    let id = made.get(body);
    if (id === undefined) {
      made.set(body, id = `f${OWN}${made.size.toString(36)}`);
      defs += wrap(id);
    }
    return `url(#${id})`;
  };
  const paint = (p: Paint): string => {
    if (typeof p === 'string') return p;
    const stops = p.stops.map(([at, colour, opacity]) => `<stop offset="${at}" stop-color="${colour}"${opacity === undefined ? '' : ` stop-opacity="${opacity}"`}/>`).join('');
    const r = (x: number) => Math.round(x * grain);
    if (p.round !== undefined) {
      const [cx, cy, rx, ry] = p.round;
      const where = `gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(${r(cx)} ${r(cy)}) scale(${r(rx)} ${r(ry)})"`;
      return define(stops + where, (id) => `<radialGradient id="${id}" ${where}>${stops}</radialGradient>`);
    }
    const [x1, y1, x2, y2] = p.line ?? [0, 0, 0, 1];
    const where = `gradientUnits="userSpaceOnUse" x1="${r(x1)}" y1="${r(y1)}" x2="${r(x2)}" y2="${r(y2)}"`;
    return define(stops + where, (id) => `<linearGradient id="${id}" ${where}>${stops}</linearGradient>`);
  };
  const write = (all: Drawing): string => all.map((item) => {
    if ('shapes' in item) {
      if (item.coarse) {
        grain = GRAIN / COARSE;
        const inside = write(item.shapes);
        grain = GRAIN;
        return `<g transform="scale(${COARSE})">${inside}</g>`;
      }
      const inside = write(item.shapes);
      if (inside === '') return '';
      const cut = item.clip === undefined ? '' : ` clip-path="${define(item.clip, (id) => `<clipPath id="${id}"><path d="${item.clip}"/></clipPath>`)}"`;
      const turn = item.mirror ? ` transform="matrix(-1 0 0 1 ${2 * MIDDLE * (grain / GRAIN)} 0)"` : item.fit !== undefined ? ` transform="matrix(${item.fit[0]} 0 0 ${item.fit[0]} ${Math.round(item.fit[1] * grain)} ${Math.round(item.fit[2] * grain)})"` : item.turn === undefined ? '' : ` transform="rotate(${[item.turn[0].toFixed(2), ...item.turn.slice(1).map((x) => Math.round(x * grain))].join(' ')})"`;
      const soft = item.blur === undefined ? '' : ` filter="${define(`b${Math.round(item.blur * grain)}`, (id) => `<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="${Math.round(item.blur! * grain)}"/></filter>`)}"`;
      return `<g${cut}${turn}${soft}${item.fade === undefined ? '' : ` opacity="${item.fade}"`}>${inside}</g>`;
    }
    if ('image' in item) {
      const [x, y, width, height] = [item.x, item.y, item.width, item.height].map((v) => Math.round(v * grain));
      return `<image x="${x}" y="${y}" width="${width}" height="${height}" preserveAspectRatio="none" href="${item.image}"/>`;
    }
    if (item.d === '') return '';
    const { d, fill, stroke, width, opacity } = item;
    return `<path d="${d}"${fill === undefined ? '' : ` fill="${paint(fill)}"`}${stroke === undefined ? '' : ` stroke="${stroke}" stroke-width="${Math.round((width ?? 1) * grain)}"`}${opacity === undefined ? '' : ` opacity="${Math.round(opacity * 100) / 100}"`}/>`;
  }).join('');
  const body = write(drawing);
  const picture = `${defs === '' ? '' : `<defs>${defs}</defs>`}<g fill="none" stroke-linecap="round" stroke-linejoin="round">${body}</g>`;
  return picture.replaceAll(OWN, `${nameOf(picture)}-`);
}
