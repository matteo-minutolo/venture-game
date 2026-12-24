import { readFileSync } from 'node:fs';

/** The ids of the sectors of the game. Read from the file, for the tests in a browser cannot import JSON. */
export const sectors: string[] = (JSON.parse(
  readFileSync(new URL('../../src/datapacks/fittizio-it/sectors.json', import.meta.url), 'utf8'),
) as { id: string }[]).map((s) => s.id);
