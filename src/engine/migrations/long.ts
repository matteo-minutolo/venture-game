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

/** What the dividends of each company held have brought since the holding began: told by the log, which kept them all. */
function received(raw: any): Record<string, { net: number; tax: number }> {
  const sums: Record<string, { net: number; tax: number }> = {};
  for (const n of raw.news) {
    const since = raw.heldSince[`${raw.playerId}:${n.companyId}`];
    if (n.kind !== 'playerDividend' || since === undefined || n.day < since) continue;
    const sum = (sums[n.companyId] ??= { net: 0, tax: 0 });
    sum.net += n.data.net;
    sum.tax += n.data.tax ?? 0;
  }
  return sums;
}

const DAY = 86_400_000;
const isNewYear = (day: number) => new Date(Date.UTC(2000, 0, 1) + day * DAY).toISOString().slice(5, 10) === '01-01';

function toLongPlayer(raw: any): any {
  const { player, playerId } = raw;
  return {
    met: {},
    everHeld: everHeld(raw),
    received: received(raw),
    longWorth: player.netWorthHistory.filter(({ day }: any) => isNewYear(day)),
    ...player,
    careerHistory: player.careerHistory.map((point: any) => ({ personId: playerId, ...point })),
  };
}

export function toLongShape(raw: any): any {
  return {
    // Companies were born at the pace of a full world, whatever the size of the one they were born in.
    scale: 1,
    past: {},
    careers: {},
    ...raw,
    player: raw.player === null ? null : toLongPlayer(raw),
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */
