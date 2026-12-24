/**
 * Version 8: a world fit to last for centuries. Of a game begun before, it gives the new
 * fields their places and works out what the save itself can still tell; whom the engine
 * of today remembers and whom it forgets, once, on loading, is in `upgrade.ts`.
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- old shapes have no type */

/** Every company the player has held shares of, and since when: those of today, and those their log is about. */
function everHeld(raw: any): Record<string, number> {
  const held: Record<string, number> = {};
  const note = (id: any, day: number) => {
    if (id !== null && (held[id] === undefined || day < held[id])) held[id] = day;
  };
  for (const n of raw.news) if (n.concernsPlayer) note(n.companyId, n.day);
  for (const id of raw.holdings[raw.playerId] ?? []) note(id, raw.heldSince[`${raw.playerId}:${id}`] ?? raw.day);
  return held;
}

export function toLongShape(raw: any): any {
  return {
    // Companies were born at the pace of a full world, whatever the size of the one they were born in.
    scale: 1,
    past: {},
    careers: {},
    ...raw,
    player: raw.player === null ? null : { met: {}, everHeld: everHeld(raw), ...raw.player },
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */
