import type { Drawing } from '../../pen';

/** A character: name, what each colour paints, the colours it starts with, and the drawing or how to make it. */
export interface Entry { name: string; parts: string[]; inks: string[]; drawing: Drawing | (() => Drawing) }
export const entry = (name: string, parts: string, inks: string, drawing: Entry['drawing']): Entry => ({ name, parts: parts.split(', '), inks: inks.split(' ').map((c) => `#${c}`), drawing });
