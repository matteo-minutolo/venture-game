/** Every drawing by name. A symbol is `subject.style`; frames and ornaments have a name of their own. */
import type { DrawingElement } from './model';
import type { Drawing } from './pen';
import { ORNAMENTS, SHAPES } from './frames';
import { PLAIN_SHAPES, PLAIN_SYMBOLS } from './plain';
import { SYMBOLS } from './styles';

type Kind = DrawingElement['kind'];
const LISTS: Record<Kind, Record<string, Drawing>[]> = { symbol: [SYMBOLS, PLAIN_SYMBOLS], shape: [SHAPES, PLAIN_SHAPES], ornament: [ORNAMENTS] };

const find = (kind: Kind, id: string) => LISTS[kind].find((list) => Object.hasOwn(list, id))?.[id];

export const drawingOf = (e: Pick<DrawingElement, 'kind' | 'id'>): Drawing => find(e.kind, e.id) ?? [];
export const isDrawing = (kind: Kind, id: string) => find(kind, id) !== undefined;

/** How many colours a drawing asks for. */
export const coloursOf = (e: Pick<DrawingElement, 'kind' | 'id'>) => 1 + Math.max(0, ...drawingOf(e).map((p) => Math.max(p.cut === true ? 0 : p.c, p.fade?.to ?? 0)));
