/** Colours that go well together, and how well one is read on another. */

export const SWATCHES = {
  white: '#ffffff', ivory: '#f7f0de', sand: '#e8d5b0', silver: '#d3dbe1',
  black: '#15171c', graphite: '#3a414b',
  navy: '#16264a', royal: '#1f4fbf', sky: '#5fb4ec', ice: '#d4ebf7',
  petrol: '#0d4d5c', teal: '#0f7a75', aqua: '#6fd3c7', mint: '#cdeedd',
  forest: '#164a36', green: '#237d43', lime: '#b5d648', olive: '#5f6b2a', sage: '#a9bf9b',
  gold: '#d9a93b', yellow: '#f6cf47', ochre: '#a96c16',
  orange: '#ee7b30', peach: '#fac7a0', rust: '#a8431f',
  red: '#cf2f35', coral: '#f4706a', burgundy: '#6b1a30', blush: '#f6cfd0',
  magenta: '#c2337f', plum: '#55214f', violet: '#6a45b8', lilac: '#cdbcf0',
  brown: '#5a3825', cocoa: '#35201a', tan: '#c99c6e',
} as const;
export type SwatchId = keyof typeof SWATCHES;
export const SWATCH_IDS = Object.keys(SWATCHES) as SwatchId[];

/** Panel and ground of the game, on which logos are shown (`--panel`, `--ground` and `--raised` in styles.css). */
export const GAME_BACKGROUNDS = ['#162830', '#0f1c22', '#1e353f'] as const;

export type Mood = 'cool' | 'deep' | 'fresh' | 'earth' | 'warm' | 'luxe' | 'vivid' | 'pale';

export interface Pair {
  ground: SwatchId;
  ink: SwatchId;
  mood: Mood;
}

const pairs = (mood: Mood, list: string): Pair[] => list.split(' ').map((pair) => {
  const [ground, ink] = pair.split('/') as [SwatchId, SwatchId];
  return { ground, ink, mood };
});

/** Ground / ink. */
export const PAIRS: readonly Pair[] = [
  ...pairs('cool', 'royal/white royal/ice petrol/aqua petrol/white teal/white sky/navy ice/royal ice/petrol silver/navy royal/mint teal/ivory aqua/petrol'),
  ...pairs('deep', 'navy/white navy/sky navy/gold navy/aqua black/white graphite/yellow graphite/white navy/coral graphite/aqua black/orange navy/peach black/lime'),
  ...pairs('fresh', 'forest/lime green/white forest/mint lime/forest mint/forest forest/white green/ivory sage/forest teal/mint mint/teal olive/ivory lime/navy'),
  ...pairs('earth', 'olive/sand brown/sand cocoa/tan rust/ivory ochre/white sand/brown tan/cocoa brown/ivory sand/forest ivory/rust cocoa/peach sand/burgundy'),
  ...pairs('warm', 'red/white rust/peach burgundy/peach orange/cocoa orange/black yellow/brown coral/cocoa red/ivory peach/burgundy yellow/burgundy burgundy/ivory peach/rust'),
  ...pairs('luxe', 'black/gold black/ivory burgundy/sand ivory/black plum/sand cocoa/sand forest/sand black/blush ivory/burgundy sand/black burgundy/blush navy/sand'),
  ...pairs('vivid', 'violet/white magenta/white violet/yellow plum/coral yellow/black magenta/blush coral/plum violet/mint yellow/violet yellow/navy plum/aqua orange/navy'),
  ...pairs('pale', 'white/navy ivory/petrol blush/plum lilac/plum white/violet white/teal blush/burgundy white/magenta ivory/green lilac/navy white/graphite ivory/navy'),
];

/** The same for shapes with nothing inside, where both colours are seen straight on the game. */
export const OPEN_PAIRS: readonly Pair[] = [
  ...pairs('cool', 'sky/white aqua/white sky/ice silver/sky aqua/sky ice/aqua'),
  ...pairs('deep', 'silver/white silver/gold orange/silver sky/yellow'),
  ...pairs('fresh', 'lime/mint sage/ivory lime/white aqua/lime mint/lime'),
  ...pairs('earth', 'tan/sand sage/sand tan/ivory sand/sage orange/sand'),
  ...pairs('warm', 'coral/peach orange/yellow orange/white gold/peach coral/ivory yellow/orange'),
  ...pairs('luxe', 'gold/ivory tan/blush gold/sand sand/ivory silver/ivory blush/white'),
  ...pairs('vivid', 'coral/yellow lilac/aqua coral/lilac yellow/aqua orange/lilac lilac/white'),
  ...pairs('pale', 'blush/ivory lilac/ice sage/mint peach/white ice/white silver/ice'),
];

export const isColour = (x: unknown): x is string => typeof x === 'string' && /^#[0-9a-f]{6}$/.test(x);

export function channels(hex: string): [number, number, number] {
  const x = parseInt(hex.slice(1), 16);
  return [x >> 16, (x >> 8) & 255, x & 255];
}

function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((c) => {
    const x = c / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** From 1 (the same) to 21 (black on white), as in the accessibility guidelines. */
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** `part` of the way from one colour to the other. */
export function mix(from: string, to: string, part: number): string {
  const end = channels(to);
  const parts = channels(from).map((c, i) => Math.round(c + (end[i]! - c) * part));
  return `#${parts.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
}

/** How far apart two colours are, from 0 to about 765; good enough to find the nearest. */
export function distance(a: string, b: string): number {
  const [p, q] = [channels(a), channels(b)];
  const red = (p[0] + q[0]) / 2;
  const [r, g, bl] = [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
  return Math.sqrt((2 + red / 256) * r * r + 4 * g * g + (2 + (255 - red) / 256) * bl * bl);
}

export type Hue = 'white' | 'grey' | 'black' | 'brown' | 'red' | 'orange' | 'yellow' | 'green' | 'blue' | 'purple' | 'pink';

/** The plain name of a colour, as people would say it. */
export function hueOf(hex: string): Hue {
  const [r, g, b] = channels(hex).map((c) => c / 255) as [number, number, number];
  const [max, min] = [Math.max(r, g, b), Math.min(r, g, b)];
  const [light, chroma] = [(max + min) / 2, max - min];
  if (light > 0.86) return 'white';
  if (light < 0.11) return 'black';
  if (chroma < 0.12) return 'grey';
  const sixth = max === r ? ((g - b) / chroma + 6) % 6 : max === g ? (b - r) / chroma + 2 : (r - g) / chroma + 4;
  const angle = sixth * 60;
  if (angle < 14 || angle >= 345) return light > 0.7 ? 'pink' : light < 0.17 ? 'brown' : 'red';
  if (angle < 42) return light < 0.36 && chroma < 0.6 ? 'brown' : 'orange';
  if (angle < 62) return 'yellow';
  if (angle < 185) return 'green';
  if (angle < 250) return 'blue';
  return angle < 310 ? 'purple' : 'pink';
}
