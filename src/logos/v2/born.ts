/**
 * Keeps the automatic logos of a game as they are for ever. Nothing of them is saved but one number for the whole world,
 * the version of the generator the game was started with.
 *
 * Once version 1 has been published, whoever adds drawings or changes the tastes of the sectors:
 *  1. adds one to `LOGO_GENERATOR`;
 *  2. writes the new drawings in `BORN_LATER` with that number, so that older games do not choose them;
 *  3. gives the new version its own tastes in `sectors.ts`, leaving the old ones there.
 * A test holds the fingerprint of every published version: if it fails, a game under way would see its logos change.
 * A figure can be drawn better at any time, if it keeps its first colours and the space it fills; it must not be taken away.
 * A change to the way logos are put together (layouts, colours, faces, known marks) has to ask for the version too.
 */
export const LOGO_GENERATOR = 1;

/** Drawings that came after the first version, with the version they came in. */
export const BORN_LATER: Record<string, number> = {};

export const isBornBy = (id: string, version: number): boolean => (BORN_LATER[id] ?? 1) <= version;
