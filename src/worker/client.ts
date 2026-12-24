/** The interface's side of the simulation worker: messages as promises. */
import { SaveError } from '../engine/save';
import type { Command, CommandResult, PlayerSetup, World } from '../engine/types';
import type { Header } from '../engine/viewTypes';
import type { NewGameOptions } from '../engine/worldgen';
import type { RescueCopy } from '../storage/file';
import type { PackedWorld } from '../storage/saves';
import type { FromWorker, Speed, TickNotice, ToWorker } from './protocol';

interface Pending {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
}

/** The world does not pass the check made before every save. Its message says what is wrong, for a report. */
export class DamagedWorldError extends Error {
  constructor(readonly problems: string[]) {
    super(problems.slice(0, 10).join('; '));
    this.name = 'DamagedWorldError';
  }
}

type TickListener = (h: Header, autoPaused: boolean, notices: TickNotice[]) => void;

export class SimClient {
  private nextRid = 1;
  /** By request id. */
  private readonly requests = new Map<number, Pending>();
  /** Calls to `newGame` and `load` awaiting `ready`, oldest first. */
  private opening: Pending[] = [];
  private readonly listeners = new Set<TickListener>();

  constructor(private readonly worker: Worker) {
    worker.onmessage = (e: MessageEvent<FromWorker>) => this.receive(e.data);
    worker.onerror = (e) => this.fail(new Error(e.message));
  }

  newGame(o: NewGameOptions, player: PlayerSetup | null): Promise<void> {
    return this.open({ t: 'new', options: o, player });
  }

  /** Takes a world, its JSON or a file of it; rejects with `SaveError` if it cannot be played. */
  load(w: World | string | Blob): Promise<void> {
    return this.open({ t: 'load', world: w });
  }

  setSpeed(s: Speed): void {
    this.send({ t: 'speed', speed: s });
  }

  query<T>(q: string, ...args: unknown[]): Promise<T> {
    return this.request<T>((rid) => ({ t: 'query', rid, q, args }));
  }

  command(cmd: Command): Promise<CommandResult> {
    return this.request<CommandResult>((rid) => ({ t: 'command', rid, cmd }));
  }

  /** The world ready to be stored; rejects if the simulation broke, or with `DamagedWorldError` if the world could not be loaded again. */
  pack(): Promise<PackedWorld> {
    return this.request<PackedWorld>((rid) => ({ t: 'pack', rid }));
  }

  /** A marked copy of the world as it is, even if it is damaged or the simulation broke. */
  rescue(): Promise<RescueCopy> {
    return this.request<RescueCopy>((rid) => ({ t: 'rescue', rid }));
  }

  /** Ends the worker, and its game with it. What was asked and not answered yet is rejected. */
  close(): void {
    this.worker.terminate();
    this.fail(new Error('closed'));
  }

  /** Returns the function that unsubscribes. */
  onTick(cb: TickListener): () => void {
    this.listeners.add(cb);
    return () => void this.listeners.delete(cb);
  }

  private send(message: ToWorker): void {
    this.worker.postMessage(message);
  }

  private open(message: ToWorker): Promise<void> {
    return new Promise((resolve, reject) => {
      this.opening.push({ resolve: () => resolve(), reject });
      this.send(message);
    });
  }

  private request<T>(message: (rid: number) => ToWorker): Promise<T> {
    const rid = this.nextRid++;
    return new Promise<T>((resolve, reject) => {
      this.requests.set(rid, { resolve: resolve as Pending['resolve'], reject });
      this.send(message(rid));
    });
  }

  private receive(m: FromWorker): void {
    if (m.t === 'ready') {
      this.opening.shift()?.resolve(undefined);
    } else if (m.t === 'loadError') {
      const { code, details } = m;
      this.opening.shift()?.reject(code === 'failed' ? new Error(details?.join('; ')) : new SaveError(code, details));
    } else if (m.t === 'tick') {
      for (const listener of this.listeners) listener(m.header, m.autoPaused, m.notices ?? []);
    } else {
      const pending = this.requests.get(m.rid);
      this.requests.delete(m.rid);
      if (m.ok) pending?.resolve(m.value);
      else pending?.reject(m.damaged === undefined ? new Error(m.error) : new DamagedWorldError(m.damaged));
    }
  }

  private fail(error: Error): void {
    const pending = [...this.opening, ...this.requests.values()];
    this.opening = [];
    this.requests.clear();
    for (const p of pending) p.reject(error);
  }
}
