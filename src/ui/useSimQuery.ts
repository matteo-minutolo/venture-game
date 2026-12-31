/** Reading from the simulation: answers that keep up with time as it passes. */
import { useEffect, useState } from 'react';
import { paceOf } from './pace';
import { useStore } from './store';
import { useWaiting } from './whole';

export interface Answer<T> {
  value: T;
  /** The question it answers: during a change it may still be the previous one. */
  args: unknown[];
}

/**
 * Asks at once when the question changes, the player has done something or time stops, then again as days pass, as often
 * as `pace.ts` lets it. The previous answer stays until the new one arrives; late answers to old questions are dropped.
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
  /** The last question that has come to an end, with an answer or without: what is not shown yet waits for that of today. */
  const [settled, setSettled] = useState<string | null>(null);
  useWaiting(client !== null && settled !== question);

  useEffect(() => {
    if (client === null) return;
    const asked = JSON.parse(question) as unknown[];
    let current = true;
    let busy = false;
    let stale = false;
    let ran = useStore.getState().speed !== 0;
    const pace = paceOf(client);

    const ask = async () => {
      busy = true;
      stale = false;
      try {
        const value = await pace.count(client.query<T>(q, ...asked));
        if (!current) return;
        setSettled(question);
        setAnswer({ value, args: asked });
        setFailed(false);
      } catch {
        if (!current) return;
        setSettled(question);
        setFailed(true);
      }
      busy = false;
      if (stale) askLater();
    };
    const askLater = () => {
      if (busy) stale = true;
      else pace.later(ask);
    };
    const onTick = () => {
      const runs = useStore.getState().speed !== 0, hasStopped = ran && !runs;
      ran = runs;
      if (!hasStopped || busy) return askLater();
      pace.forget(ask);
      void ask();
    };

    void ask();
    const stopListening = client.onTick(onTick);
    return () => {
      current = false;
      pace.forget(ask);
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
