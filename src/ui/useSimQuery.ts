/** Reading from the simulation: answers that keep up with time as it passes. */
import { useEffect, useState } from 'react';
import { useStore } from './store';

/** While time passes, each answer is asked for again at most this often. */
const REFRESH_MS = 500;

export interface Answer<T> {
  value: T;
  /** The question it answers: during a change it may still be the previous one. */
  args: unknown[];
}

/**
 * Asks at once when the question changes or the player has done something, then again as days pass. The previous
 * answer stays until the new one arrives; late answers to old questions are dropped.
 */
export function useSimQuery<T>(
  q: string,
  ...args: unknown[]
): { answer: Answer<T> | null; failed: boolean } {
  const client = useStore((s) => s.client);
  const commands = useStore((s) => s.commands);
  const [answer, setAnswer] = useState<Answer<T> | null>(null);
  const [failed, setFailed] = useState(false);
  const question = JSON.stringify(args);

  useEffect(() => {
    if (client === null) return;
    const asked = JSON.parse(question) as unknown[];
    let current = true;
    let busy = false;
    let stale = false;
    let askedAt = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const ask = async () => {
      timer = undefined;
      busy = true;
      stale = false;
      askedAt = performance.now();
      try {
        const value = await client.query<T>(q, ...asked);
        if (!current) return;
        setAnswer({ value, args: asked });
        setFailed(false);
      } catch {
        if (!current) return;
        setFailed(true);
      }
      busy = false;
      if (stale) askLater();
    };
    const askLater = () => {
      if (busy) stale = true;
      else timer ??= setTimeout(ask, Math.max(0, askedAt + REFRESH_MS - performance.now()));
    };

    void ask();
    const stopListening = client.onTick(askLater);
    return () => {
      current = false;
      clearTimeout(timer);
      stopListening();
    };
  }, [client, q, question, commands]);

  return { answer, failed };
}

/** Rows are fetched in pages of this size, one before and two after the visible one. */
const PAGE = 50;

export interface Rows<T> {
  /** Null until the first answer. */
  total: number | null;
  /** Undefined for a row not fetched yet. */
  at(index: number): T | undefined;
  failed: boolean;
}

/** The part around row `first` of a long list; `before` and `after` go around offset and limit. */
export function useSimRows<T>(
  q: string,
  before: unknown[],
  after: unknown[],
  first: number,
): Rows<T> {
  const offset = Math.max(0, Math.floor(first / PAGE) - 1) * PAGE;
  const { answer, failed } = useSimQuery<{ total: number; rows: T[] }>(
    q, ...before, offset, PAGE * 4, ...after,
  );
  const from = (answer?.args[before.length] as number | undefined) ?? 0;
  return {
    total: answer?.value.total ?? null,
    at: (index) => answer?.value.rows[index - from],
    failed,
  };
}
