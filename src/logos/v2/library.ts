/** Every drawing by name. A symbol is `subject.style`; frames and ornaments have a name of their own. */
import { DRAWINGS } from './drawings';
import { ORNAMENTS, SHAPES } from './frames';
import type { DrawingElement, LayeredLogo } from './model';
import { drawnIn, hasPack } from './packs';
import type { Drawing } from './pen';

type Kind = DrawingElement['kind'];
const FRAMES = { shape: SHAPES, ornament: ORNAMENTS };

/** Nothing while the style of a symbol is being loaded: see `isReady`. */
export function drawingOf({ kind, id }: Pick<DrawingElement, 'kind' | 'id'>): Drawing {
  if (kind === 'symbol') return drawnIn(id) ?? [];
  return Object.hasOwn(FRAMES[kind], id) ? FRAMES[kind][id]! : [];
}
export const isDrawing = (kind: Kind, id: string): boolean => Object.hasOwn(kind === 'symbol' ? DRAWINGS : FRAMES[kind], id);

export const styleOf = (id: string): string => id.split('.')[1] ?? '';
export const subjectOf = (id: string): string => id.split('.')[0]!;

/** The styles that must be loaded before a logo can be drawn. */
export const stylesIn = (logo: LayeredLogo): string[] => [...new Set(logo.elements.flatMap((e) => (e.kind === 'symbol' ? [styleOf(e.id)] : [])))];
export const isReady = (logo: LayeredLogo): boolean => stylesIn(logo).every(hasPack);

const counts = new Map<string, number>();
/** How many colours a drawing asks for. */
export function coloursOf({ kind, id }: Pick<DrawingElement, 'kind' | 'id'>): number {
  if (kind === 'symbol') return DRAWINGS[id]?.[1].split(' ').length ?? 1;
  const key = `${kind}/${id}`;
  let count = counts.get(key);
  if (count === undefined) {
    count = 1 + Math.max(0, ...drawingOf({ kind, id }).map((p) => Math.max(p.cut === true ? 0 : p.c, p.fade?.to ?? 0)));
    counts.set(key, count);
  }
  return count;
}
export const inksOf = (id: string): string[] => (DRAWINGS[id]?.[1] ?? 'ffffff').split(' ').map((c) => `#${c}`);
/** Left, top, width and height of a symbol in its box of 100. */
export const boxOf = (id: string): readonly [number, number, number, number] => DRAWINGS[id]?.[2] ?? [0, 0, 100, 100];
export const nameIn = (id: string): string => DRAWINGS[id]?.[0].split('|')[0] ?? id;
/** What each colour paints; empty where a colour is not used. */
export const partsOf = (id: string): string[] => DRAWINGS[id]?.[0].split('|').slice(1) ?? [];
/** The letters a drawing can stand for, the best first, and how wide it is beside them. */
export const lettersOf = (id: string): { letters: string[]; wide: number } => ({ letters: DRAWINGS[id]?.[3]?.split(' ') ?? [], wide: DRAWINGS[id]?.[4] ?? 1 });
