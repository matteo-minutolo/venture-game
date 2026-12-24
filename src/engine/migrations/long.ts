/**
 * Version 8: a world fit to last for centuries. Of a game begun before, it only gives
 * the new fields their places; what the engine of today does with them, once, on
 * loading, is in `upgrade.ts`.
 */
/* eslint-disable @typescript-eslint/no-explicit-any -- old shapes have no type */
export function toLongShape(raw: any): any {
  // Companies were born at the pace of a full world, whatever the size of the one they were born in.
  return { scale: 1, ...raw };
}
/* eslint-enable @typescript-eslint/no-explicit-any */
