import type { Drawing } from '../../pen';

/** One subject of the catalogue: its Italian name, what each colour paints, colours to begin with, the drawing. */
export interface Subject { name: string; parts: string[]; inks: string[]; drawing: Drawing }
