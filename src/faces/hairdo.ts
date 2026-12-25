/** The whole head of hair, ready to lay: what goes behind the neck, what before the face, what shades the skin. */
import type { Anatomy } from './anatomy';
import { place, SCALE } from './features';
import { cutOf, sheetsOf } from './hair';
import type { CutName } from './hair';
import type { Head, Point } from './head';
import { hairColour, hex, mix, ramp, rgb, times } from './palette';
import type { Rgb } from './palette';
import { plait, sheetShapes } from './sheets';
import { blob, brush, closed, cornered, disc, line, loose } from './shapes';
import type { Drawing, Shape } from './shapes';
import type { Size } from './sizes';

export interface Hairdo { cut: CutName; behind: Drawing[number][]; front: Drawing[number][]; edge: string; tone: (t: number, grey?: number) => Rgb }

/** From the shade between the locks to their shine; `grey` is how much greyer a part is. */
export function hairTone(a: Anatomy): (t: number, grey?: number) => Rgb {
  const at = (grey: number) => {
    const colour = hairColour(a, grey);
    const bright = (colour[0] + colour[1] + colour[2]) / 765;
    return ramp([
      [0, times(colour, rgb('#4b4345'))], [0.22, times(colour, rgb('#8d8282'))], [0.45, colour],
      [0.75, mix(colour, mix(rgb('#a8794f'), rgb('#dcdad6'), Math.min(1, a.grey * 1.4)), 0.42 - 0.2 * bright)],
      [1, mix(colour, mix(rgb('#f2d3a6'), rgb('#f6f4f0'), Math.min(1, a.grey * 1.4)), 0.5 + 0.3 * bright)],
    ]);
  };
  const made = new Map<number, (t: number) => Rgb>();
  return (t, grey = 0) => {
    const key = Math.round(grey * 20);
    let one = made.get(key);
    if (one === undefined) made.set(key, one = at(key / 20));
    return one(t);
  };
}

export function hairdoOf(a: Anatomy, head: Head, size: Size): Hairdo {
  const cut = cutOf(a);
  const detail = size !== 'row';
  const tone = hairTone(a);
  const all: Hairdo = { cut, behind: [], front: [], edge: '', tone };
  sheetsOf(a, head, cut).forEach((sheet, i) => {
    const { behind, front, edge } = sheetShapes(a, head, sheet, tone, size, 10_000_000 * (i + 1));
    all.behind.push(...behind);
    all.front.push(...front);
    if (sheet.thin === undefined) all.edge += edge;
    if (sheet.rough === 0.4 && (cut === 'afro' || (cut === 'crop' && a.gene.hairKind === 4))) all.front.push(...curls(sheet.at));
  });
  const spot = (x: number, y: number, z: number): Point => {
    const [sx, sy] = head.turn(x, y, z);
    return place([sx, sy]);
  };
  if (cut === 'chignon') all.behind.unshift(...knot(spot(-0.34, 0.2, -0.95), 0.27));
  if (cut === 'highBun' || cut === 'topknot') all.behind.unshift(...knot(spot(0, cut === 'topknot' ? -1.13 : -1.24, -0.42), cut === 'topknot' ? 0.2 : 0.27));
  if (cut === 'puff') all.behind.unshift(...puff(spot(0, -1.25, -0.4), 0.46));
  if (cut === 'tail') all.behind.unshift(...tail());
  if (cut === 'crown') {
    const length = detail ? 16 : 8;
    const row = Array.from({ length }, (_, i): Point => {
      const around = ((2 * i) / (length - 1) - 1) * 1.5, up = 1.0 - 0.42 * (Math.abs(around) / 1.5) ** 2;
      return spot(0.83 * Math.sin(around) * Math.cos(up), -0.33 - 0.93 * Math.sin(up), -0.12 + Math.cos(around) * Math.cos(up) * 0.98);
    });
    all.front.push({ d: loose(row.slice(1, -1).map(([x, y]): Point => [x + 0.2, y + 0.9])), stroke: hex(tone(0)), width: 6.4, opacity: 0.45 }, ...plait(row, 5.6, tone, (t) => 0.34 + 0.36 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.12)), size));
  }
  if (cut === 'scarf') scarf();
  return all;

  /** Hair wound on itself. */
  function knot([x, y]: Point, r: number): Shape[] {
    const R = r * SCALE;
    const turns = detail ? Array.from({ length: size === 'page' ? 26 : 10 }, (_, i) => {
      const from = 6.28 * a.draw(4000 + i), k = 0.25 + 0.7 * a.draw(4100 + i);
      return { light: 0.35 - 0.25 * Math.sin(from + 0.9) * k + 0.25 * a.draw(4200 + i), d: line([0, 0.6, 1.2, 1.8].map((s): Point => [x + R * k * Math.cos(from + s), y + R * 0.92 * k * Math.sin(from + s)])) };
    }) : [];
    return [
      { d: disc(x, y, R, R * 0.92), fill: { round: [x + R * 0.35, y - R * 0.45, R * 1.4, R * 1.4], stops: [[0, hex(tone(0.62))], [0.55, hex(tone(0.3))], [1, hex(tone(0.02))]] } },
      ...[0, 1, 2, 3].map((j) => ({ d: turns.filter((t) => Math.min(3, Math.floor(t.light * 4)) === j).map((t) => t.d).join(''), stroke: hex(tone(0.06 + 0.26 * j)), width: size === 'page' ? 0.8 : 1.2, opacity: 0.7 })),
    ];
  }
  function puff([x, y]: Point, r: number): Shape[] {
    const R = r * SCALE;
    const points = Array.from({ length: 22 }, (_, i): Point => {
      const at = (6.283 * i) / 22, far = R * (0.95 + 0.12 * a.draw(4300 + i));
      return [x + far * 1.12 * Math.cos(at), y + far * 0.85 * Math.sin(at)];
    });
    return [{ d: blob(points), fill: { round: [x + R * 0.4, y - R * 0.4, R * 1.5, R * 1.3], stops: [[0, hex(tone(0.5))], [0.6, hex(tone(0.2))], [1, hex(tone(0))]] } },
      ...(detail ? ringlets(Array.from({ length: size === 'page' ? 90 : 30 }, (_, i) => {
        const at = 6.283 * a.draw(4400 + i), k = Math.sqrt(a.draw(4500 + i));
        return { p: [x + R * 1.08 * k * Math.cos(at), y + R * 0.82 * k * Math.sin(at)] as Point, light: 0.32 + 0.22 * k * Math.cos(at + 0.8) };
      })) : [])];
  }
  /** Gathered behind and falling between the shoulders: it shows on both sides of the neck only when it is thick. */
  function tail(): Shape[] {
    const [x, y] = spot(-0.2, -0.25, -1.1), swing = 0.5 + a.draw(4600);
    const path: Point[] = [[x, y], [x - 7, y + 3], [x - 11 - 2 * swing, y + 16], [x - 9, y + 34], [x - 4 - 3 * swing, y + 56]];
    return [
      { d: brush(path, (t) => 4 + 9 * Math.sin(Math.PI * (0.1 + 0.72 * t))), fill: hex(tone(0.14)) },
      ...(detail ? Array.from({ length: 14 }, (_, i) => ({ d: loose(path.map(([px, py], k): Point => [px + (i - 6.5) * 0.62 * Math.sin(Math.PI * (0.12 + 0.17 * k)) , py])), stroke: hex(tone(0.1 + 0.5 * a.draw(4610 + i))), width: 0.8, opacity: 0.7 })) : []),
    ];
  }
  function ringlets(all: { p: Point; light: number }[]): Shape[] {
    const page = size === 'page', r = page ? 1.05 : 1.7;
    const parts: string[] = ['', '', '', ''];
    all.forEach(({ p: [x, y], light }, i) => {
      const from = 6.28 * a.draw(5000 + i), size1 = r * (0.7 + 0.6 * a.draw(6500 + i));
      parts[Math.min(3, Math.max(0, Math.floor((light + 0.35 * (a.draw(8000 + i) - 0.5)) * 5)))] += loose([0, 1.3, 2.6, 3.9].map((s): Point => [x + size1 * Math.cos(from + s), y + size1 * Math.sin(from + s)]));
    });
    return parts.map((d, j) => ({ d, stroke: hex(tone(0.02 + 0.24 * j)), width: page ? 0.85 : 1.4, opacity: 0.85 }));
  }
  /** Coils over the whole head, those at the edge breaking its outline. */
  function curls(at: (u: number, t: number) => readonly [number, number, number]): Shape[] {
    if (!detail) return [];
    const found: { p: Point; light: number }[] = [];
    const n = size === 'page' ? 900 : 260;
    for (let i = 0; i < n; i++) {
      const [x, y, z] = at(a.draw(20000 + 2 * i), Math.sqrt(a.draw(20001 + 2 * i)) * 1.0);
      const [sx, sy, sz] = head.turn(x, y, z + 0.1);
      if (sz < -0.05) continue;
      const n1 = Math.hypot(sx, sy + 0.33, sz) || 1;
      found.push({ p: place([sx, sy]), light: 0.12 + 0.55 * Math.max(0, (0.44 * sx - 0.7 * (sy + 0.33) + 0.56 * sz) / n1) });
    }
    return ringlets(found);
  }
  /** Cloth around the hair, closed under the chin. */
  function scarf(): void {
    const colour = mix(['#7a3f45', '#35566b', '#8a7a5c', '#4d5f50', '#5b4a6b', '#a56a4a', '#c9bda6', '#2f3a4a'].map(rgb)[Math.floor(8 * a.draw(4700))]!, rgb('#8a8580'), 0.12);
    const cloth = ramp([[0, times(colour, rgb('#47434c'))], [0.45, colour], [1, mix(colour, rgb('#fff1dc'), 0.42)]]);
    const S = (around: number, up: number, out = 0): Point => {
      const c = Math.cos(up);
      return spot((a.temple + 0.03) * (1 + out) * Math.sin(around) * c, -0.33 - 0.835 * (1 + out) * Math.sin(up), -0.1 + 0.95 * (1 + out) * Math.cos(around) * c);
    };
    // The opening around the face, then the outside of the cloth.
    const chin = a.chin;
    const face: Point[] = [
      place(head.at(-0.01, chin + 0.01, 0.0)), place(head.at(-0.36, chin - 0.14, 0)), spot(-a.jaw - 0.075, 0.68, 0.22), spot(-a.cheek - 0.03, 0.2, 0.2), S(-1.08, 0.2, 0.03), S(-0.8, 0.55, 0.04), S(-0.4, 0.72, 0.04), S(0, 0.77, 0.04), S(0.4, 0.72, 0.04), S(0.8, 0.55, 0.04), S(1.08, 0.2, 0.03),
      spot(a.cheek + 0.03, 0.2, 0.2), spot(a.jaw + 0.075, 0.68, 0.22), place(head.at(0.36, chin - 0.14, 0)), place(head.at(0.01, chin + 0.01, 0)),
    ];
    const [cx, top] = spot(0, -1.27, -0.1), side = 0.95 * SCALE;
    const [, low] = place([0, 1.95]);
    const outside: Point[] = [[cx + 4, low], [cx - side * 0.8, low - 6], [cx - side * 0.86, low - 22], [cx - side * 0.93, low - 38], [cx - side * 1.0, low - 57], [cx - side * 0.8, top + 9], [cx - 2, top], [cx + side * 0.76, top + 9], [cx + side * 0.94, low - 57], [cx + side * 0.86, low - 38], [cx + side * 0.8, low - 20], [cx + side * 0.72, low - 5]];
    const lit = { line: [cx - side, top + 30, cx + side, top] as const, stops: [[0, hex(cloth(0.08))], [0.35, hex(cloth(0.34))], [0.72, hex(cloth(0.66))], [1, hex(cloth(0.42))]] as const };
    all.front.push({ d: cornered(face, [place(head.at(0, chin + 0.01)), [cx + 4, low]], [...outside].reverse()), fill: lit });
    all.edge += closed([...face]);
    const fold = (points: Point[], light: number, wide: number, opacity = 0.5): Shape => ({ d: brush(points, (t) => wide * Math.sin(Math.PI * (0.08 + 0.84 * t))), fill: hex(cloth(light)), opacity });
    if (!detail) return;
    all.front.push(
      fold([S(-0.95, 0.5, 0.05), S(-1.1, 0.2, 0.06), spot(-a.cheek - 0.1, 0.35, 0.05), spot(-a.jaw - 0.14, 0.85, 0.05), [cx - 8, low - 14]], 0.75, 1.6),
      fold([S(-0.5, 0.95, 0.05), S(-1.25, 0.6, 0.08), spot(-a.cheek - 0.17, 0.3, -0.2), spot(-a.jaw - 0.24, 1.0, -0.1), [cx - 12, low - 6]], 0.02, 1.9, 0.4),
      fold([S(-0.1, 1.15, 0.06), S(-1.4, 0.95, 0.08), spot(-a.cheek - 0.2, -0.1, -0.4), spot(-a.jaw - 0.32, 0.9, -0.3)], 0.02, 1.6, 0.35),
      fold([S(0.9, 0.55, 0.05), S(1.12, 0.2, 0.07), spot(a.cheek + 0.09, 0.4, 0.05), spot(a.jaw + 0.12, 0.9, 0.1), [cx + 9, low - 13]], 0.02, 1.4, 0.4),
      fold([place(head.at(-0.5, chin + 0.02)), [cx, low - 16.5], [cx + 16, low - 27]], 0.9, 1.6, 0.45),
      fold([[cx - 19, low - 27], [cx - 3, low - 11], [cx + 17, low - 20]], 0.0, 2, 0.4),
      fold([[cx - 20, low - 18], [cx - 2, low - 5], [cx + 18, low - 14]], 0.85, 1.4, 0.4),
      { d: line(face.slice(2, -2)), stroke: hex(cloth(0.9)), width: 0.7, opacity: 0.55 },
    );
  }
}
