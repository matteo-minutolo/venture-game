/**
 * `npx tsx scripts/logos/v2/makeIndex.ts`: writes `src/logos/v2/drawings.ts`, what is known of every drawing without loading it.
 * To be run after adding or changing a drawing; a test says when it was forgotten.
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { drawingsTable } from './table';

writeFileSync(fileURLToPath(new URL('../../../src/logos/v2/drawings.ts', import.meta.url)), drawingsTable());
