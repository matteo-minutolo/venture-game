/** Every drawing by name. A symbol is `subject.style`; frames and ornaments have a name of their own. */
import type { DrawingElement } from './model';
import type { Drawing } from './pen';
import { ORNAMENTS, SHAPES } from './frames';
import { SYMBOLS } from './styles';

export function drawingOf(e: Pick<DrawingElement, 'kind' | 'id'>): Drawing {
  const from = e.kind === 'symbol' ? SYMBOLS : e.kind === 'shape' ? SHAPES : ORNAMENTS;
  return from[e.id] ?? [];
}
export const isDrawing = (kind: string, id: string) =>
  Object.hasOwn(kind === 'symbol' ? SYMBOLS : kind === 'shape' ? SHAPES : ORNAMENTS, id);
