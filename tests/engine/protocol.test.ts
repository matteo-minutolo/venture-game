import { describe, expect, it, vi } from 'vitest';
import { SimClient } from '../../src/worker/client';
import { createSimHandler } from '../../src/worker/handler';
import type { FromWorker, ToWorker } from '../../src/worker/protocol';
import { PLAYER } from './helpers';

const OPTIONS = { seed: 1, scale: 0.02 };

function setup() {
  const sent: FromWorker[] = [];
  const handler = createSimHandler((m) => sent.push(m));
  const ticks = () => sent.filter((m) => m.t === 'tick');
  return { sent, handler, ticks };
}

function started() {
  const s = setup();
  s.handler.handle({ t: 'new', options: OPTIONS, player: null });
  return s;
}

/** A clock that moves forward every time it is read. */
function clock(step: number) {
  let t = 0;
  return () => (t += step);
}

describe('sim handler', () => {
  it('answers new with ready and a first tick', () => {
    const { sent } = started();
    expect(sent.map((m) => m.t)).toEqual(['ready', 'tick']);
    expect(sent[1]).toMatchObject({ autoPaused: false, header: { dateIso: '2027-01-01', cash: 0 } });
  });

  it('starts a game with a player, who can look at and do things', () => {
    const { handler, sent } = setup();
    handler.handle({ t: 'new', options: OPTIONS, player: PLAYER });
    expect(sent.at(-1)).toMatchObject({ t: 'tick', header: { cash: 500_000_00, gameOver: false } });
    handler.handle({ t: 'command', rid: 1, cmd: { c: 'setLifestyle', level: 0 } });
    ['character', 'portfolio', 'deals', 'overview'].forEach((q, i) =>
      handler.handle({ t: 'query', rid: 2 + i, q, args: [] }));
    expect(sent.filter((m) => m.t === 'reply')).toMatchObject([
      { rid: 1, ok: true, value: { ok: true } },
      { rid: 2, ok: true, value: { name: 'Anna Bruni', lifestyle: 0 } },
      { rid: 3, ok: true, value: [] },
      { rid: 4, ok: true, value: { myOffers: [] } },
      { rid: 5, ok: true, value: { warnings: [] } },
    ]);
  });

  it('starts nothing for an impossible player', () => {
    const { handler, sent } = setup();
    const player = { ...PLAYER, age: 5 };
    expect(() => handler.handle({ t: 'new', options: OPTIONS, player })).toThrow();
    expect(sent).toEqual([]);
    expect(handler.world).toBeNull();
  });

  it('answers queries, and refuses unknown names', () => {
    const { handler, sent } = started();
    handler.handle({ t: 'query', rid: 1, q: 'rankings', args: ['companies', 3] });
    handler.handle({ t: 'query', rid: 2, q: 'nope', args: [] });
    handler.handle({ t: 'query', rid: 3, q: 'toString', args: [] });
    handler.handle({ t: 'query', rid: 4, q: 'company', args: [-1] });
    const replies = sent.filter((m) => m.t === 'reply');
    expect(replies.map((m) => [m.rid, m.ok])).toEqual([[1, true], [2, false], [3, false], [4, false]]);
    expect(replies[0]).toMatchObject({ value: [{ rank: 1 }, { rank: 2 }, { rank: 3 }] });
  });

  it('answers a query before any game with an error', () => {
    const { handler, sent } = setup();
    handler.handle({ t: 'query', rid: 1, q: 'header', args: [] });
    expect(sent[0]).toMatchObject({ t: 'reply', rid: 1, ok: false });
  });

  it('advances at max speed for as long as the slice lasts', () => {
    const { handler } = started();
    const day = handler.world!.day;
    handler.handle({ t: 'speed', speed: 'max' });
    const now = clock(1);
    handler.runSlice(50, now);
    expect(handler.world!.day).toBeGreaterThan(day);
    expect(handler.world!.day).toBeLessThanOrEqual(day + 50);
  });

  it('never advances again once a slice has thrown, but still answers', () => {
    const { handler, sent } = started();
    const healthy = handler.world!.macro;
    handler.handle({ t: 'speed', speed: 'max' });
    Object.assign(handler.world!, { macro: null });
    expect(() => handler.runSlice(2000, clock(1))).toThrow();
    // Even if the world could go on, it may have been left half way through a day.
    handler.world!.macro = healthy;
    const { day } = handler.world!;

    handler.handle({ t: 'query', rid: 1, q: 'header', args: [] });
    expect(sent.at(-1)).toMatchObject({ t: 'reply', rid: 1, ok: true });
    for (const speed of ['max', 30] as const) {
      handler.handle({ t: 'speed', speed });
      expect(handler.running).toBe(false);
      handler.runSlice(50, clock(1));
      handler.runSlice(50, clock(1000));
    }
    expect(handler.world!.day).toBe(day);

    // Nor is a broken world changed or saved.
    handler.handle({ t: 'command', rid: 2, cmd: { c: 'setAutoPause', on: true } });
    handler.handle({ t: 'snapshot', rid: 3 });
    const replies = sent.filter((m) => m.t === 'reply');
    expect(replies.map((m) => [m.rid, m.ok])).toEqual([[1, true], [2, false], [3, false]]);

    // A new game is a new world.
    handler.handle({ t: 'new', options: OPTIONS, player: null });
    handler.handle({ t: 'speed', speed: 'max' });
    expect(handler.running).toBe(true);
  });

  it('advances about 7 days per second at speed 7, and none when paused', () => {
    const { handler } = started();
    const day = handler.world!.day;
    let t = 0;
    const run = () => {
      for (let i = 0; i <= 100; i++, t += 10) handler.runSlice(12, () => t);
    };
    run();
    expect(handler.world!.day).toBe(day);
    handler.handle({ t: 'speed', speed: 7 });
    run();
    expect(handler.world!.day - day).toBeGreaterThanOrEqual(6);
    expect(handler.world!.day - day).toBeLessThanOrEqual(7);
  });

  it('sends at most 10 ticks a second, plus one on a speed change', () => {
    const { handler, ticks } = started();
    handler.handle({ t: 'speed', speed: 30 });
    expect(ticks()).toHaveLength(2);
    for (let t = 0; t <= 1000; t += 10) handler.runSlice(12, () => t);
    expect(ticks().length - 2).toBeGreaterThanOrEqual(8);
    expect(ticks().length - 2).toBeLessThanOrEqual(10);
  });

  it('round-trips a command result and then ticks', () => {
    const { handler, sent } = started();
    handler.handle({ t: 'command', rid: 5, cmd: { c: 'setAutoPause', on: true } });
    expect(sent.slice(-2)).toMatchObject([
      { t: 'reply', rid: 5, ok: true, value: { ok: false, error: 'notAllowed' } },
      { t: 'tick' },
    ]);
  });

  it('gives the whole world as a snapshot and loads it back', () => {
    const { handler, sent } = started();
    handler.handle({ t: 'snapshot', rid: 1 });
    const reply = sent.at(-1)!;
    if (reply.t !== 'reply' || !reply.ok) throw new Error('no snapshot');
    expect(reply.value).toEqual(handler.world);

    const other = setup();
    const world = structuredClone(handler.world!);
    other.handler.handle({ t: 'load', world });
    expect(other.sent.map((m) => m.t)).toEqual(['ready', 'tick']);
    expect(other.handler.world).toEqual(world);
    expect(() => other.handler.handle({ t: 'load', world: {} as never })).toThrow();
    expect(other.handler.world).toEqual(world);
  });
});

/** Just what the client uses of a Worker. */
function fakeWorker() {
  const posted: ToWorker[] = [];
  const worker = {
    onmessage: null as ((e: { data: FromWorker }) => void) | null,
    onerror: null as ((e: { message: string }) => void) | null,
    postMessage: (m: ToWorker) => void posted.push(m),
  };
  const client = new SimClient(worker as unknown as Worker);
  const reply = (data: FromWorker) => worker.onmessage!({ data });
  return { worker, posted, client, reply };
}

describe('SimClient', () => {
  it('matches replies to requests by id, in any order', async () => {
    const { client, posted, reply } = fakeWorker();
    const a = client.query('header');
    const b = client.query('company', 12);
    expect(posted[1]).toMatchObject({ t: 'query', q: 'company', args: [12] });
    const [ra, rb] = posted.map((m) => (m as { rid: number }).rid);
    expect(ra).not.toBe(rb);
    reply({ t: 'reply', rid: rb!, ok: true, value: 'B' });
    reply({ t: 'reply', rid: ra!, ok: false, error: 'boom' });
    await expect(b).resolves.toBe('B');
    await expect(a).rejects.toThrow('boom');
  });

  it('resolves new and load on ready, and commands on their reply', async () => {
    const { client, posted, reply } = fakeWorker();
    const made = client.newGame(OPTIONS, null);
    reply({ t: 'ready' });
    await expect(made).resolves.toBeUndefined();
    const command = client.command({ c: 'setAutoPause', on: false });
    const { rid } = posted.at(-1) as { rid: number };
    reply({ t: 'reply', rid, ok: true, value: { ok: true } });
    await expect(command).resolves.toEqual({ ok: true });
  });

  it('passes ticks to subscribers until they leave', () => {
    const { client, reply } = fakeWorker();
    const seen: number[] = [];
    const leave = client.onTick((h) => seen.push(h.day));
    const tick = (day: number): FromWorker => ({
      t: 'tick',
      autoPaused: false,
      header: {
        day, dateIso: '', cash: 0, netWorth: { low: 0, high: 0, exact: true },
        pendingDecisions: 0, gameOver: false,
      },
    });
    reply(tick(1));
    leave();
    reply(tick(2));
    expect(seen).toEqual([1]);
  });

  it('rejects everything pending when the worker fails', async () => {
    const { client, worker } = fakeWorker();
    const made = client.newGame(OPTIONS, null);
    const query = client.query('header');
    worker.onerror!({ message: 'crash' });
    await expect(made).rejects.toThrow('crash');
    await expect(query).rejects.toThrow('crash');
  });
});

describe('sim worker', () => {
  it('schedules slices about a frame apart, and back to back only at max speed', async () => {
    vi.useFakeTimers();
    const worker = { postMessage: () => {}, onmessage: (() => {}) as (e: { data: ToWorker }) => void };
    vi.stubGlobal('self', worker);
    const timer = vi.spyOn(globalThis, 'setTimeout');
    await import('../../src/worker/sim.worker');
    const send = (data: ToWorker) => worker.onmessage({ data });
    const delayOfNextSlice = () => {
      timer.mockClear();
      vi.advanceTimersToNextTimer();
      return timer.mock.calls.at(-1)?.[1];
    };

    send({ t: 'new', options: OPTIONS, player: null });
    expect(vi.getTimerCount()).toBe(0);
    send({ t: 'speed', speed: 30 });
    expect(delayOfNextSlice()).toBe(16);
    send({ t: 'speed', speed: 'max' });
    // Every reading of the clock is past the budget, so a slice runs one day.
    let t = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => (t += 20));
    vi.advanceTimersToNextTimer(); // the slice already due
    expect(delayOfNextSlice()).toBe(0);
    send({ t: 'speed', speed: 0 });
    vi.runOnlyPendingTimers();
    expect(vi.getTimerCount()).toBe(0);
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
});
