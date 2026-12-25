/**
 * `npx tsx scripts/logos/v2/makeIndex.ts`: writes what is known of every drawing without loading it, in `drawings.ts` and `names.ts`.
 * To be run after adding or changing a drawing; a test says when it was forgotten.
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { drawingsTables } from './table';

const { drawings, names } = drawingsTables();
const at = (file: string) => fileURLToPath(new URL(`../../../src/logos/v2/${file}`, import.meta.url));
writeFileSync(at('drawings.ts'), drawings);
writeFileSync(at('names.ts'), names);
