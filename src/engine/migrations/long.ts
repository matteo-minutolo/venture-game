/**
 * The second part of version 7: a world fit to last for centuries. Of a game begun before, it gives the new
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

/** The numbers that keep a world within bounds, as they were when this step was written. */
const LONG = {
  ramp: [0, 30],
  room: { from: 0.3, push: 0.04, fill: 0.04, max: 0.012, thinBelow: 0.2, thinPush: 0.01, thinBirths: 2, foreseen: 36 },
  growthSeen: 0,
  ageingM: 0.001,
  overtaken: {
    afterYears: 30, hazardY: 0.02, perShare: 0.5, hazardMax: 0.12,
    warningMonths: [12, 24], keep: [0.4, 0.8], months: [24, 60], lossM: 0.03, foreseen: 0.5,
  },
  money: { cashMonths: 12, cashPart: 0.33, spendFrom: 100_000_000, spendY: 0.04, fundYears: 10, fundReturnY: 0.3 },
};
/** The first years of any game, which these rules leave alone. */
const UNTOUCHED_YEARS = 30;

/**
 * When and how those rules come into a game begun without them. One younger than thirty
 * years is like a new one: nothing until then, and the same from there. In an older one all
 * of it comes in over thirty years from the day it is opened: such a world may be long past
 * the bounds, and gets a slow deflation, never a fall: a crowded sector empties more gently
 * than in a new game, and companies keep three years of costs in cash before they pay out.
 */
function longFor(raw: any): any {
  const start = new Date(Date.UTC(2000, 0, 1) + raw.startDay * DAY);
  const untouched = (start.setUTCFullYear(start.getUTCFullYear() + UNTOUCHED_YEARS) - Date.UTC(2000, 0, 1)) / DAY;
  const long = structuredClone(LONG);
  if (raw.day <= untouched) return { ...long, fromDay: untouched, marketsFade: [20, 70] };
  return {
    ...long, fromDay: raw.day, marketsFade: [0, 30],
    room: { ...long.room, push: 0.03, max: 0.008 }, money: { ...long.money, cashMonths: 36 },
  };
}

/**
 * Ended companies did not say whether they had been listed or established: every one that
 * lived long enough to grow up may have been, and is kept as if it had.
 */
function endedCompanies(raw: any): any {
  const { minAgeMonths } = raw.pack.params.model.stageGates.growth;
  return Object.fromEntries(Object.entries<any>(raw.tombstones).map(([id, t]) => (
    [id, t.endedDay - t.foundedDay >= 30 * minAgeMonths ? { ...t, major: true } : t])));
}

export function toLongShape(raw: any): any {
  const { params } = raw.pack;
  return {
    // Companies were born at the pace of a full world, whatever the size of the one they were born in.
    scale: 1,
    past: {},
    careers: {},
    ...raw,
    tombstones: endedCompanies(raw),
    player: raw.player === null ? null : toLongPlayer(raw),
    pack: {
      ...raw.pack,
      params: { ...params, model: { long: longFor(raw), ...params.model } },
    },
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */
