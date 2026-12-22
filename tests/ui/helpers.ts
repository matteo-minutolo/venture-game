import { vi } from 'vitest';
import type { NewsKind } from '../../src/engine/types';
import type { Header, NewsView } from '../../src/engine/viewTypes';
import { useStore } from '../../src/ui/store';
import type { SimClient } from '../../src/worker/client';
import type { FromWorker, ToWorker } from '../../src/worker/protocol';

export const HEADER: Header = {
  dateIso: '2027-01-01', day: 0, cash: 0, netWorth: { low: 0, high: 0, exact: true },
  pendingDecisions: 0, gameOver: false,
};

/** A client whose questions are answered by hand, in any order, and whose days pass on demand. */
export function fakeClient() {
  const asked: { q: string; args: unknown[]; answer(value: unknown): void; fail(): void }[] = [];
  const listeners = new Set<() => void>();
  const client = {
    query: (q: string, ...args: unknown[]) =>
      new Promise((resolve, reject) =>
        asked.push({ q, args, answer: resolve, fail: () => reject(new Error('no')) }),
      ),
    onTick: (cb: () => void) => {
      listeners.add(cb);
      return () => void listeners.delete(cb);
    },
  };
  useStore.setState({ client: client as unknown as SimClient, header: HEADER });
  return { asked, tick: () => listeners.forEach((cb) => cb()) };
}

/** Stands for the browser's Worker: opens games at once and answers what `answers` knows. */
export class FakeWorker {
  static made: FakeWorker[] = [];
  static answers: Record<string, unknown> = {};
  posted: ToWorker[] = [];
  terminated = false;
  onmessage: ((e: { data: FromWorker }) => void) | null = null;
  onerror: ((e: { message: string }) => void) | null = null;
  private readonly listeners: ((e: { message: string }) => void)[] = [];

  constructor() {
    FakeWorker.made.push(this);
  }

  postMessage(m: ToWorker): void {
    this.posted.push(m);
    queueMicrotask(() => {
      if (m.t === 'new') this.onmessage?.({ data: { t: 'ready' } });
      if (m.t === 'new' || m.t === 'speed') {
        this.onmessage?.({ data: { t: 'tick', header: HEADER, autoPaused: false } });
      }
      if (m.t === 'query') {
        this.onmessage?.({ data: { t: 'reply', rid: m.rid, ok: true, value: FakeWorker.answers[m.q] } });
      }
    });
  }

  addEventListener(_type: 'error', cb: (e: { message: string }) => void): void {
    this.listeners.push(cb);
  }

  terminate(): void {
    this.terminated = true;
  }

  crash(message: string): void {
    this.onerror?.({ message });
    for (const cb of this.listeners) cb({ message });
  }
}

/** Gives elements a size, which jsdom does not, so that long lists show some rows. */
export function giveSize(height: number): void {
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(height);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1000);
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(1e6);
  HTMLElement.prototype.scrollTo = function (this: HTMLElement, ...args: unknown[]) {
    const [first, second] = args as [ScrollToOptions | number, number?];
    this.scrollTop = typeof first === 'number' ? (second ?? 0) : (first.top ?? 0);
    this.dispatchEvent(new Event('scroll'));
  } as typeof HTMLElement.prototype.scrollTo;
}

export function news(kind: NewsKind, change: Partial<NewsView> = {}): NewsView {
  return {
    id: 1, dateIso: '2027-01-01', kind, companyId: 20, companyName: 'Alfa', personName: null,
    acquirer: null, data: {}, concernsPlayer: false, ...change,
  };
}
