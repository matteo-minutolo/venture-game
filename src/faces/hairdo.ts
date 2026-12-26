/** The cuts: how each is combed, how long it is, what is tied or wound. */
import type { Anatomy } from './anatomy';
import { childCut } from './child';
import { place, UNIT } from './features';
import type { Head } from './features';
import { curls, hairlineOf, hairOf, rope, together, SKULL_Y, SKULL_Z, baldTop, aroundOf } from './hair';
import type { Groom, HairTone, Root } from './hair';
import { KEY } from './light';
import type { Point, Vec } from './light';
import { hairColour, hex, mix, ramp, rgb, times } from './palette';
import type { Rgb } from './palette';
import { brush, closed, cornered, disc, line, loose } from './shapes';
import type { Drawing, Shape } from './shapes';

/** The shape of the cut; `veil` covers the hair. */
export type CutName =
  | 'shorn' | 'crop' | 'textured' | 'side' | 'back' | 'quiff' | 'wavy' | 'curtain' | 'nape' | 'long' | 'topknot' | 'thin'
  | 'pixie' | 'layered' | 'bob' | 'fringe' | 'lob' | 'chignon' | 'highBun' | 'longSide' | 'longBack' | 'tail' | 'crown' | 'veil'
  | 'fade' | 'afro' | 'puff' | 'braids';
const MEN: readonly CutName[] = ['shorn', 'crop', 'textured', 'side', 'side', 'back', 'quiff', 'quiff', 'wavy', 'side', 'curtain', 'nape', 'long', 'topknot'];
const WOMEN: readonly CutName[] = ['pixie', 'pixie', 'layered', 'bob', 'fringe', 'lob', 'chignon', 'highBun', 'longSide', 'longSide', 'longBack', 'tail', 'crown', 'veil'];
/** The same places of the scale, for hair that coils. */
const MEN_COILED: readonly CutName[] = ['shorn', 'shorn', 'fade', 'fade', 'fade', 'shorn', 'afro', 'fade', 'fade', 'afro', 'fade', 'afro', 'braids', 'fade'];
const WOMEN_COILED: readonly CutName[] = ['shorn', 'fade', 'afro', 'afro', 'afro', 'braids', 'chignon', 'puff', 'braids', 'braids', 'afro', 'puff', 'crown', 'veil'];

const LATER: Partial<Record<CutName, CutName>> = { long: 'nape', topknot: 'nape', curtain: 'side', textured: 'side', braids: 'fade' };

export function cutOf(a: Anatomy): CutName {
  const { gene, sex, bald, age } = a, coiled = gene.hairKind === 4;
  if (a.child !== undefined) return childCut((sex === 'm' ? (coiled ? MEN_COILED : MEN) : coiled ? WOMEN_COILED : WOMEN)[gene.style]!, sex, age, coiled);
  if (sex === 'm') {
    const own = (coiled ? MEN_COILED : MEN)[gene.style]!;
    // Few men keep long hair for the whole of their life.
    const worn = age >= 60 ? LATER[own] ?? own : own, cut = age >= 70 && worn === 'nape' ? 'back' : worn;
    // As it goes it is worn shorter, one step at a time: `bald` never moves by more than a third in five years.
    const rung = bald < 0.16 ? 0 : bald < 0.5 ? 1 : bald < 0.84 ? 2 : 3;
    if (rung === 0 || cut === 'shorn') return cut;
    if (coiled) return rung === 1 ? 'fade' : 'shorn';
    return rung === 1 ? (cut === 'crop' ? cut : 'thin') : rung === 2 ? 'crop' : a.draw('shaves') < 0.5 ? 'shorn' : 'crop';
  }
  const cut = (coiled ? WOMEN_COILED : WOMEN)[gene.style]!;
  if (age >= 65) return ({ longSide: 'lob', longBack: 'chignon', highBun: 'chignon', tail: 'chignon', fringe: 'bob' } as Partial<Record<CutName, CutName>>)[cut] ?? cut;
  return cut;
}

export interface Hairdo { cut: CutName; behind: Drawing[number][]; front: Drawing[number][]; mass: string; massWide: number; tone: HairTone }

/** From the shade between the locks to their shine; `grey` is how much greyer a part is. */
export function hairTone(a: Anatomy): HairTone {
  const at = (grey: number) => {
    const colour = hairColour(a, grey), bright = (colour[0] + colour[1] + colour[2]) / 765, white = Math.min(1, a.grey * 1.4);
    return ramp([
      [0, times(colour, mix(rgb('#40363a'), rgb('#6d6a70'), white * 0.7))], [0.22, times(colour, mix(rgb('#8a7c78'), rgb('#a3a0a4'), white))], [0.45, colour],
      [0.72, mix(colour, mix(rgb('#b98556'), rgb('#e2e0dc'), white), 0.4 - 0.12 * bright)],
      [1, mix(colour, mix(rgb('#f6d9ae'), rgb('#fbfaf7'), white), 0.52 + 0.22 * bright)],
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

const toward = (p: Vec, q: Vec): Vec => [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
const swept = (lo: number, hi: number, x: number) => { const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo))); return t * t * (3 - 2 * t); };

/** How the hair of a cut is combed; more than one when parts of the head differ. */
function groomsOf(a: Anatomy, cut: CutName): Groom[] {
  const kind = a.gene.hairKind, m = a.sex === 'm';
  const wave = ([undefined, [0.16, 6], [0.34, 4.6], [0.5, 3.4], [0.45, 2]] as const)[kind], thick = 1 + 0.25 * kind - 0.35 * a.bald - 0.12 * a.old;
  const curly = wave === undefined ? {} : { wave };
  const part = (a.draw('parting side') < 0.75 ? -1 : 1) * (1.4 + 1.6 * a.draw('parting place'));
  /** Down the sides and the back of the head. */
  const down = ([x, y, z]: Vec): Vec => [x * 0.05, 1, -0.45 - 0.05 * z + (y > 2 ? 0.3 : 0)];
  /** From a parting to both sides, then down. */
  const parted = (at: number, fore: number) => ([x, y, z]: Vec, r: Root): Vec => {
    const s = r.p[0] - at * (1 - swept(2, -7, r.p[2])) >= 0 ? 1 : -1, front = swept(2, 8, z);
    const low = swept(-4, 1, y), across = 1 - low;
    return [s * (1.1 - 0.05 * Math.abs(x)) * across - low * 0.035 * x, 0.35 + 0.1 * Math.abs(x) + low, (fore * front - 0.35 * (1 - front) - (Math.abs(x) > 5 ? 0.25 : 0)) * across - 0.12 * low];
  };
  const high = (r: Root) => swept(-3.5, -7, r.p[1]);
  const sides = (long: number): Groom => ({ locks: 240, where: (r) => high(r) < 0.55, long: (r) => long * (0.45 + 0.75 * high(r)) + 0.5, comb: down, lift: (r) => 0.12 + 0.3 * high(r) * thick, weight: 0.15, wide: 0.75, stray: 0.4, stand: 0.15, over: (r) => -r.p[1] - 20 });
  const top = (long: number, comb: Groom['comb'], lift: number, more: Partial<Groom> = {}): Groom => ({ locks: 260, where: (r) => high(r) >= 0.3, long: (r) => long * (0.75 + 0.25 * r.inside), comb, lift: (r) => lift * thick * (0.5 + 0.5 * r.u) * (0.35 + 0.65 * high(r)), weight: 0.1, wide: 1.05, stray: 0.35, ...curly, ...more });
  const back = ([x, , z]: Vec): Vec => [x * 0.04, z > 5 ? -0.8 : 0.05, -1];
  /** Hair that hangs down to one height: `low` centimetres below the eyes. */
  const fall = (low: number, at: number, more: Partial<Groom> = {}): Groom => ({
    locks: 270, uneven: 0.1, long: (r) => {
      const up = Math.max(0, Math.asin(Math.min(1, (SKULL_Y - r.p[1]) / 8.6)));
      return Math.max(2, low - Math.max(SKULL_Y, r.p[1]) + 9 * up - 1.6 * Math.abs(r.u - 0.5));
    },
    comb: parted(at, 0.25), lift: (r) => (0.5 + 0.45 * swept(-4, -10, r.p[1])) * thick * (0.55 + 0.45 * r.u), weight: 0.9, wide: 1.45 + 0.12 * kind, stray: 0.16, over: (r) => -r.p[1], ...curly, ...more,
  });
  const tied = (knot: Vec): Groom => ({ locks: 270, where: (r) => Math.abs(r.around) < 1.2 || Math.abs(r.around) > 1.75 || r.p[1] < -2.6, long: (r) => Math.min(17, Math.hypot(...toward(r.p, knot)) * 1.12), comb: (p) => toward(p, knot), lift: () => 0.32 * thick, weight: 0, wide: 1.12, stray: 0.05, stand: 0.1, ...(kind >= 2 && kind < 4 ? { wave: [0.1, 4] as const } : {}) });
  switch (cut) {
    case 'shorn': return [{ locks: 860, flat: true, long: () => 0.5, comb: down, lift: () => 0.06, weight: 0, wide: 0.18, stray: 0.5, stand: 0.1, dense: 0 }];
    case 'crop': return [{ ...(kind >= 2 ? { wave: [0.13, 1.5] as const } : {}), locks: kind >= 2 ? 600 : 760, long: (r) => (1.1 + 1.0 * high(r)) * (kind >= 2 ? 1.25 : 1), comb: (p, r) => (high(r) > 0.5 ? [p[0] * 0.05, 0.25, 0.7] : down(p)), lift: (r) => 0.2 + 0.35 * high(r) * thick, weight: 0.1, wide: kind >= 2 ? 0.475 : 0.425, stray: 0.6, stand: 0.35, dense: 2.4, flat: true }];
    case 'textured': return [sides(2.6), top(4, (_, r) => [(r.v - 0.5) * 1.2, 0.3, 1], 0.9, { stray: 0.9, stand: 0.8 })];
    case 'side': return [sides(3), top(8.5, parted(part, 0.05), 0.75, { stand: 0.5 })];
    // What is left on top, combed over or back, no longer hides the skin.
    case 'thin': return [sides(2.8), top(6.4 - 7 * a.bald, a.gene.style % 2 === 0 ? back : parted(part, 0.05), 0.5, { locks: Math.round(260 - 220 * a.bald), stand: 0.4 })];
    case 'back': return [sides(3.4), top(11, back, 0.75, { stand: 0.6 })];
    case 'quiff': return [sides(2.4), top(9, ([x, , z], r) => [0.35 * -Math.sign(part) + x * 0.05 + 0.2 * (r.v - 0.5), z > 6 ? -1.3 : 0, -0.8], 1.35, { stand: 1.1 })];
    case 'wavy': return [sides(3.6), top(8, parted(part, 0.25), 1.35, { stand: 0.8, stray: 0.7, wave: [0.42, 4.2] })];
    case 'curtain': return [sides(4), fall(-2, a.draw('middle parting') - 0.5, { where: (r) => high(r) > 0.3, weight: 0.5 })];
    case 'nape': return [fall(6, part, { comb: ([x, , z], r) => (z > 0 ? [x * 0.12 + 0.2 * (r.v - 0.5), z > 6 ? -0.6 : 0.2, -1] : [x * 0.05, 1, -0.2]), weight: 0.5, stand: 0.6 })];
    case 'long': return [fall(15, a.draw('middle parting') - 0.5)];
    case 'topknot': return [tied([0, -11.6, -4.5])];
    case 'pixie': return [sides(4), top(7, parted(part, 0.5), 0.95, { stray: 0.5, stand: 0.6 })];
    case 'layered': return [fall(4.5, part, { stray: 0.5, stand: 0.7, lift: (r) => (0.9 + 0.6 * swept(-4, -10, r.p[1])) * thick * (0.5 + 0.5 * r.u) })];
    case 'bob': return [fall(9, part)];
    case 'fringe': return [fall(8.5, 0.2, { where: (r) => !(Math.abs(r.around) < 0.62 && r.p[1] < -5.5 && r.p[2] > 3) }), { locks: 330, where: (r) => Math.abs(r.around) < 0.75 && r.p[1] < -5.4 && r.p[2] > 1.5, long: (r) => 5.2 + 0.35 * (r.p[2] < 6 ? 6 - r.p[2] : 0), comb: ([x]) => [x * 0.05, 0.5, 0.9], lift: (r) => 0.55 + 0.3 * r.u, weight: 0.9, wide: 1.0, stray: 0.12, stand: 0.3, over: (r) => 40 - r.p[2] }];
    case 'lob': return [fall(13, part * 0.7)];
    case 'longSide': return [fall(23, part * 0.8)];
    case 'longBack': return [fall(22, part * 0.6, { comb: (p, r) => { const [x, y, z] = parted(part * 0.6, 0.0)(p, r); return p[1] > -4 && p[1] < 3 ? [x * 0.2, y + 0.6, z - 0.9] : [x, y, z - 0.35]; } })];
    case 'chignon': return [tied([0, 1.5, -10.5])];
    case 'highBun': return [tied([0, -10.4, -7])];
    case 'tail': return [tied([0, -2.5, -11])];
    case 'crown': return [{ ...tied([0, 2, -10]), comb: ([x, , z], r) => (z > 1 ? [(r.p[0] - part * 0.4 >= 0 ? 1 : -1), 0.3, -0.35] : toward([x, 0, z], [0, 2, -10])) }];
    case 'puff': return [tied([0, -10.8, -4])];
    case 'braids': return [{ locks: m ? 80 : 88, long: () => (m ? 13 : 27), comb: ([x, , z], r) => (z > -2 ? [Math.sign(r.p[0] - part * 0.5) * 0.9, 0.35, -0.5] : [x * 0.1, 1, -0.3]), lift: (r) => 0.35 + 0.35 * r.u, weight: 0.9, wide: 0.95, stray: 0.1, rope: true, over: (r) => -r.p[1] }];
    default: return [];
  }
}

/** `fine` is 1 on a page, less on a card and in a list. */
export function hairdoOf(head: Head, fine: number): Hairdo {
  const { a, view, put } = head, cut = cutOf(a), tone = hairTone(a), page = fine === 1;
  const all: Hairdo = { cut, behind: [], front: [], mass: '', massWide: 3, tone };
  // Of the first months only a shade of hair is seen.
  if (a.child !== undefined && a.age < 1) return all;
  // Shorn hair, in a list, is only the shade on the skin.
  if (cut !== 'shorn' || fine > 0.2) groomsOf(a, cut).forEach((groom, i) => {
    const laid = hairOf(head, groom, tone, fine, `locks ${i}`);
    all.behind.push(...laid.behind); all.front.push(...laid.front); all.mass += laid.mass;
    all.massWide = groom.wide * UNIT;
  });
  // So few locks, in a list, would leave the crown bare between them.
  if (fine < 0.2 && a.bald < 0.3 && !['shorn', 'fade', 'afro', 'veil'].includes(cut)) {
    const arc = (out: number, to: number, z = SKULL_Z, [x, y] = view.turn(0, SKULL_Y, z)) => loose([-1, -0.55, 0, 0.55, 1].map((t): Point => place([x + (a.form.temple + out) * Math.sin(to * t), y - (8.3 + out) * Math.cos(to * t)])));
    all.front.unshift({ d: arc(-0.6, 1.25), stroke: hex(tone(0.3)), width: 2.4 * UNIT });
    if (['long', 'bob', 'fringe', 'lob', 'longSide', 'longBack', 'braids', 'layered'].includes(cut)) all.behind.push({ d: arc(0, 2.1, 2.5), stroke: hex(tone(0.12)), width: 3 * UNIT });
  }
  if (cut === 'chignon') all.behind.unshift(...knot(put(-1.5, 2.6, -11), 2.9));
  if (cut === 'highBun') all.behind.unshift(...knot(put(0, -12.4, -6.5), 3));
  if (cut === 'topknot') all.behind.unshift(...knot(put(0, -12.6, -4.5), 2.2));
  if (cut === 'puff') all.behind.unshift(...shell(put(0, -11.6, -4.5), 5.4, 4.2, page ? 300 : Math.round(170 * fine) + 6, page ? 0.42 : 0.42 / Math.sqrt(fine)));
  if (cut === 'tail') all.behind.unshift(...tail());
  if (cut === 'afro' || cut === 'fade') coils(cut === 'afro' ? 2.6 + 1.6 * a.draw('afro size') : 0.55);
  if (cut === 'veil') veil();
  if (cut === 'crown') {
    // From ear to ear over the top; what the head hides is left out.
    const row = Array.from({ length: page ? 21 : 11 }, (_, i): Vec => {
      const w = ((2 * i) / (page ? 20 : 10) - 1) * 1.45;
      return [(a.form.temple + 0.7) * Math.sin(w), SKULL_Y - 9 * Math.cos(w), SKULL_Z + 3.6 * Math.cos(w) - 1.5];
    }).filter((p) => view.turn(...p)[2] > 0.2).map((p) => put(...p));
    all.front.push({ blur: 0.5, shapes: [{ d: loose(row.map(([x, y]): Point => [x - 0.3, y + 1.2])), stroke: hex(tone(0)), width: 6, opacity: 0.5 }] }, ...rope(row, 5.2, tone, (t) => 0.3 + 0.35 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.12)), 0, page));
  }
  return all;

  /** Hair wound on itself. */
  function knot([x, y]: Point, r: number): Drawing {
    const R = r * UNIT, turns = page ? 34 : Math.round(30 * fine);
    const winds = Array.from({ length: turns }, (_, i): Shape => {
      const from = 6.28 * a.draw('knot from', i), k = 0.95 - 0.85 * (i / turns), long = 1.6 + a.draw('knot length', i);
      const light = 0.32 - 0.3 * Math.sin(from + long / 2 + 0.75) * k + 0.24 * (a.draw('knot light', i) - 0.5);
      return { d: brush([0, 0.34, 0.67, 1].map((s): Point => [x + R * k * Math.cos(from + s * long), y + R * 0.9 * k * Math.sin(from + s * long)]), (t) => R * 0.3 * Math.sin(Math.PI * (0.12 + 0.76 * t))), fill: hex(tone(light)) };
    });
    return [{ d: disc(x, y, R, R * 0.92), fill: { round: [x + R * 0.35, y - R * 0.45, R * 1.4, R * 1.4], stops: [[0, hex(tone(0.5))], [0.6, hex(tone(0.2))], [1, hex(tone(0.02))]] } }, ...winds];
  }
  function shell([x, y]: Point, rx: number, ry: number, n: number, size: number): Drawing {
    return curls(a, Array.from({ length: n }, (_, i) => {
      const w = 2.399963 * i, k = Math.sqrt((i + 0.5) / n), [u, v] = [k * Math.cos(w), k * Math.sin(w)];
      return { p: [x + rx * UNIT * u, y + ry * UNIT * v] as Point, light: 0.12 + 0.6 * Math.max(0, u * KEY[0] + v * KEY[1] + Math.sqrt(1 - k * k) * KEY[2]) };
    }), size, tone, 'puff', page, fine < 0.2);
  }
  /** Gathered behind and falling between the shoulders. */
  function tail(): Drawing {
    const [x, y] = put(-2.5, -1.5, -11), swing = 2 + 4 * a.draw('tail swing');
    const path: Point[] = [[x, y], [x - 6, y + 4], [x - 9 - swing * 0.4, y + 18], [x - 7, y + 38], [x - 4 - swing, y + 60]];
    return Array.from({ length: page ? 26 : Math.round(3 + 15 * fine) }, (_, i): Shape => {
      const off = (a.draw('tail lock', i) - 0.5) * 2, w = page ? 3 : 5;
      const own = path.map(([px, py], k): Point => [px + off * 5.5 * Math.sin(Math.PI * Math.min(0.75, 0.1 + 0.2 * k)), py]);
      return { d: brush(own, (t) => w * (1 - 0.8 * t)), fill: hex(tone(0.12 + 0.3 * Math.max(0, off) + 0.18 * a.draw('tail light', i))) };
    });
  }
  /** Cloth around the head, closed under the chin and laid on the shoulders. */
  function veil(): void {
    const { temple, jaw, chinY } = a.form;
    const colour = mix(['#7a3f45', '#35566b', '#8a7a5c', '#4d5f50', '#5b4a6b', '#a56a4a', '#c9bda6', '#2f3a4a'].map(rgb)[Math.floor(8 * a.draw('veil colour'))]!, rgb('#8a8580'), 0.1);
    const cloth = ramp([[0, times(colour, rgb('#38343f'))], [0.45, colour], [1, mix(colour, rgb('#fff1dc'), 0.45)]]);
    /** A point of the cloth: around the head, from its edge by the face (0) to behind (1), at a height from the top (0) to the chin (1). */
    const S = (w: number, y: number, out: number): Point => {
      const e = Math.sqrt(Math.max(0, 1 - (Math.min(0, y - SKULL_Y) / 9.2) ** 2)), low = swept(0, chinY, y);
      const rx = (temple + 0.35 + out) * (1 - low) + (jaw + 0.9 + out) * low, rz = 9.9 + out - 1.6 * low;
      return put(rx * Math.sin(w) * e, y - out * (y < -6 ? 0.8 : 0), SKULL_Z + rz * Math.cos(w) * e);
    };
    const opening: Point[] = [head.on(0, chinY - 0.1), head.on(-2.2, chinY - 0.7), S(-1.0, 8.2, -0.5), S(-1.08, 4.5, -0.2), S(-1.05, 0, 0), S(-0.92, -3.6, 0), S(-0.55, -6.2, 0), S(0, -7.1, 0), S(0.55, -6.2, 0), S(0.92, -3.6, 0), S(1.05, 0, 0), S(1.08, 4.5, -0.2), S(1.0, 8.2, -0.5), head.on(2.2, chinY - 0.7)];
    const [cx, crown] = put(0, -12.6, 0), [, foot] = place([0, 23]), [, cheek] = place([0, -2.5]), wide = UNIT * (temple + 1.5);
    /** The outside on one side: the round of the head, then the fall of the cloth over the shoulder. */
    const fall = (s: 1 | -1): Point[] => [
      ...[0.3, 0.6, 0.9, 1.2, 1.5].map((w): Point => [cx + s * wide * Math.sin(w), cheek - (cheek - crown) * Math.cos(w)]),
      [cx + s * (wide + 0.4), cheek + 13], [cx + s * (wide + 1.6), foot - 34], [cx + s * (wide + 7), foot - 22], [cx + s * (wide + 14), foot - 9], [cx + s * (wide + 9), foot + 5 - 3 * s],
    ];
    const outside: Point[] = [[cx, crown], ...fall(1), [cx + 6, foot + 15], [cx - 10, foot + 14], ...fall(-1).reverse()];
    const whole = cornered([...outside, outside[0]!], [opening[7]!, ...opening.slice(8), ...opening.slice(0, 8)].reverse());
    const fold = (points: Point[], light: number, wide: number, opacity = 0.55): Shape => ({ d: brush(points, (t) => wide * Math.sin(Math.PI * (0.06 + 0.88 * t)) ** 0.8), fill: hex(cloth(light)), opacity });
    const [n0, n1] = [head.on(-1.5, chinY - 0.2), head.on(1.8, chinY - 0.4)];
    const folds: Drawing = [
      fold([S(-0.75, -5.3, 0.4), S(-1.25, -2.5, 0.7), S(-1.4, 2, 0.8), S(-1.2, 8, 0.6), [n0[0] - 2, n0[1] + 5]], 0.12, 4.2),
      fold([S(-0.35, -8.5, 0.6), S(-1.2, -6.5, 0.9), S(-1.6, -1, 1), S(-1.6, 6, 0.8), [n0[0] - 10, n0[1] + 10]], 0.1, 4.5, 0.4),
      fold([S(-0.55, -7.0, 0.5), S(-1.15, -4.2, 0.8), S(-1.35, 1, 0.9), S(-1.25, 7, 0.7), [n0[0] - 5, n0[1] + 6]], 0.72, 2.6, 0.4),
      fold([S(0.35, -8.8, 0.6), S(0.95, -6.6, 0.9), S(1.3, -2, 0.9), S(1.35, 4, 0.8)], 0.85, 3.6, 0.45),
      fold([S(0.85, -4.6, 0.3), S(1.12, -1, 0.5), S(1.2, 4, 0.5), S(1.1, 8.5, 0.4), [n1[0] + 3, n1[1] + 6]], 0.12, 2.6, 0.5),
      fold([[n0[0] - 10, n0[1] + 1], [n0[0] + 4, n0[1] + 11], [n1[0] + 8, n1[1] + 3]], 0.08, 6, 0.6),
      fold([[n0[0] - 13, n0[1] + 6], [n0[0] + 5, n0[1] + 17], [n1[0] + 13, n1[1] + 6]], 0.78, 5, 0.5),
      fold([[n0[0] - 17, n0[1] + 11], [n0[0] + 6, n0[1] + 25], [n1[0] + 17, n1[1] + 11]], 0.1, 5.5, 0.55),
      fold([[n0[0] - 19, n0[1] + 17], [n0[0] + 7, n0[1] + 32], [n1[0] + 20, n1[1] + 17]], 0.62, 4.5, 0.4),
    ];
    const [l, r, top] = [cx - wide, cx + wide, crown];
    all.front.push(
      { d: whole, fill: { line: [l, top + 40, r, top + 8], stops: [[0, hex(cloth(0.14))], [0.35, hex(cloth(0.4))], [0.7, hex(cloth(0.68))], [1, hex(cloth(0.44))]] } },
      { clip: whole, shapes: [{ blur: page ? 0.9 : 1.2, shapes: folds }] },
      { d: line(opening.slice(1)), stroke: hex(cloth(0.78)), width: 0.5, opacity: 0.55 },
    );
    all.mass = closed(opening); all.massWide = 3;
  }
  /** Coils all over the head, on a shell that thick. */
  function coils(thick: number): void {
    const lowest = hairlineOf(a), bare = baldTop(a), short = cut === 'fade';
    const n = Math.round((short ? 1300 : 1250) * (page ? 1 : 0.7 * fine)), places: { p: Point; light: number; points: Point[] }[] = [];
    for (let i = 0; i < n; i++) {
      const h = 1 - (1.62 * (i + 0.5)) / n, w = Math.sqrt(1 - h * h), way = 2.399963 * i;
      const [nx, ny, nz] = [w * Math.sin(way), -h, w * Math.cos(way)];
      // Thin at its edge, full above.
      const deep = thick * (0.7 + 0.35 * a.draw('coil depth', i)) * (short ? 1 : 0.25 + 0.75 * swept(-1, -6.5, SKULL_Y + 8.5 * ny));
      const p: Vec = [(a.form.temple + deep) * nx, SKULL_Y + (8.5 + deep) * ny, SKULL_Z + (9.6 + deep) * nz];
      const edge = lowest(aroundOf(a, p[0], p[2]));
      if (p[1] > Math.min(edge, short ? 9 : Math.abs(aroundOf(a, p[0], p[2])) < 1.9 ? -1.5 : 9) - 0.2 || bare(...p) > 0.3) continue;
      // Shorter hair at the sides.
      if (short && p[1] > -4.5 + 1.2 * a.draw('coil edge', i)) continue;
      const [sx, sy, sz] = view.turn(...p);
      // On the far side what is below the temple would hang in the air.
      if (sz < -1 || (sx > 0 && sz < 5.2 && p[1] > -7.2)) continue;
      const [vx, vy, vz] = view.turn(nx, ny, nz);
      const at = place([sx, sy]);
      places.push({ p: at, points: [at], light: 0.08 + 0.62 * Math.max(0, vx * KEY[0] + vy * KEY[1] + vz * KEY[2]) });
    }
    // As in `hairOf`, where coils that touch hold together: no coil by itself, and no small tuft on a head that is losing its hair.
    const size = (short ? 0.26 : 0.36) * (page ? 1 : 1.05 / Math.sqrt(fine)), found = short ? together(places, 3.8 * size * UNIT, (a.bald < 0.3 ? 0.035 : 0.2) * places.length) : places;
    all.front.push(...curls(a, found, size, tone, 'coils', page, fine < 0.2));
    all.mass += found.map(({ p }) => disc(p[0], p[1], 1.2)).join('');
  }
}
