/** Colours of skin, hair, eyes and clothes, and how light changes them. */
import type { Anatomy } from './anatomy';
import type { Means } from './sizes';

export type Rgb = readonly [number, number, number];
export const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as unknown as Rgb;
export const hex = (c: Rgb): string => `#${c.map((x) => Math.round(Math.min(255, Math.max(0, x))).toString(16).padStart(2, '0')).join('')}`;
export const mix = (a: Rgb, b: Rgb, t: number): Rgb => [0, 1, 2].map((i) => a[i]! + (b[i]! - a[i]!) * t) as unknown as Rgb;
export const times = (a: Rgb, b: Rgb): Rgb => [0, 1, 2].map((i) => (a[i]! * b[i]!) / 255) as unknown as Rgb;

/** A scale of colours, from the darkest at 0 to the lightest at 1. */
export function ramp(stops: readonly (readonly [at: number, colour: Rgb])[]): (t: number) => Rgb {
  return (t) => {
    const i = stops.findIndex(([at]) => at >= t);
    if (i === 0) return stops[0]![1];
    if (i === -1) return stops.at(-1)![1];
    const [a, b] = [stops[i - 1]!, stops[i]!];
    return mix(a[1], b[1], (t - a[0]) / (b[0] - a[0]));
  };
}

/** The skin in full light, lightest first: rosy and golden ones in turn. */
export const SKINS = ['#f3cdb6', '#edc3a4', '#e6b591', '#dba680', '#cd946b', '#b97d55', '#a06846', '#8a573e', '#734733', '#5f3b2c'].map(rgb);
export const LIPS = ['#c56f68', '#bd6660', '#b45f58', '#a95650', '#9c4d47', '#8c4440', '#7a3b38', '#683331', '#562b2a', '#482423'].map(rgb);

/** From black to blond; the last is red. */
const HAIRS = ['#1d1917', '#2c211c', '#42301f', '#5c4128', '#7d5a35', '#a67e4a', '#cda768', '#9a4a26'].map(rgb);
export function hairColour({ gene, grey: usual, child }: Anatomy, more = 0): Rgb {
  const grey = Math.min(1, usual + more * Math.min(1, usual * 4));
  // Light hair goes with light skin.
  const step = gene.skin <= 3 ? gene.hairColour : Math.min(gene.hairColour, Math.max(0, 7 - gene.skin));
  const white = mix(rgb('#8e8c87'), rgb('#d2cfc8'), Math.max(0, (grey - 0.35) / 0.65));
  if (child !== undefined) return mix(mix(HAIRS[step]!, rgb('#a8824f'), (step >= 2 ? 0.28 : 0.08) * child), rgb('#9a7a5c'), 0.12 * Math.max(0, child - 0.85) / 0.15);
  return mix(HAIRS[step]!, white, Math.min(1, grey * 1.25));
}

const IRISES = ['#3a2317', '#54341f', '#6f4a28', '#7b6a38', '#5f7a58', '#527897', '#7d95a3'].map(rgb);
export const irisColour = ({ gene }: Anatomy): Rgb => IRISES[gene.skin <= 3 ? gene.eyeColour : Math.min(gene.eyeColour, Math.max(0, 6 - gene.skin))]!;

export interface Cloth { main: Rgb; shirt: Rgb; accent: Rgb }
const JACKETS = ['#2b3340', '#33363c', '#26344c', '#443b37', '#3a4a45', '#54414a', '#5d6470', '#7a6650'].map(rgb);
const SOFT = ['#4d5a66', '#39424c', '#7b6a58', '#5d6b57', '#8a5a4a', '#a08a6c', '#456a78', '#94505a'].map(rgb);
const SHIRTS = ['#eef0f2', '#e9edf3', '#dbe6f0', '#f2ece2', '#eef0f2', '#e4dcea', '#cfdcea', '#f0e4dc'].map(rgb);
const TIES = ['#6d2a33', '#2c4468', '#3d5a4d', '#7b5a2c', '#51406b', '#8a3f34', '#2b6070', '#b0863c'].map(rgb);
/** What children wear: a little brighter, another every three years. */
const YOUNG = ['#4f7a8c', '#a5564a', '#5f8260', '#c0923f', '#52658c', '#8c5a78', '#7d8a94', '#b87452'].map(rgb), CRADLE = ['#c9bfa8', '#9fb4b8', '#b9c0a2', '#cdb09a'].map(rgb);
export function clothOf({ gene, draw, age, child }: Anatomy, formal: boolean, means: Means): Cloth {
  if (child !== undefined) {
    const from = age < 2 ? CRADLE : YOUNG;
    return { main: from[Math.floor(from.length * draw('child colour', Math.floor(age / 3)))]!, shirt: SHIRTS[0]!, accent: TIES[1]! };
  }
  const pick = <T>(from: readonly T[], what: string) => from[(gene.dress + Math.floor(draw(what) * 3)) % from.length]!;
  // Deep and clean for the rich, washed out for those who count their money; quieter with the years.
  const quiet = (c: Rgb) => mix(c, rgb('#6f6a66'), 0.28 * Math.max(0, Math.min(1, (age - 55) / 25)));
  const worn = (c: Rgb): Rgb => (means === 'rich' ? times(c, rgb('#e2e0e6')) : means === 'modest' ? mix(c, rgb('#8d877e'), 0.24) : c);
  return { main: worn(quiet(pick(formal ? JACKETS : SOFT, 'main colour'))), shirt: means === 'modest' ? mix(pick(SHIRTS, 'shirt colour'), rgb('#c9c2b4'), 0.3) : pick(SHIRTS, 'shirt colour'), accent: worn(pick(TIES, 'tie colour')) };
}
