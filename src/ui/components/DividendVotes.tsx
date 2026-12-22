/** One vote for all the dividends that wait for the player: nearly always the same answer. */
import { useEffect, useRef, useState } from 'react';
import type { MotionView } from '../../engine/viewTypes';
import { fmtMoney, fmtNumber } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { useStore } from '../store';
import { Dialog } from './ConfirmDialog';

const t = it.decisions.dividends;
/** For how long the outcome is said. */
const DONE_MS = 6000;

export function DividendVotes({ motions }: { motions: MotionView[] }) {
  const run = useStore((s) => s.run);
  /** The votes the player is asked to confirm: they do not change while they are cast. */
  const [asked, setAsked] = useState<MotionView[] | null>(null);
  /** What has just been done. */
  const [done, setDone] = useState<string | null>(null);
  /** The votes cast since the dialog opened, not to be sent again if it has to be confirmed again. */
  const cast = useRef(new Set<number>());
  useEffect(() => {
    if (done === null) return;
    const timer = setTimeout(() => setDone(null), DONE_MS);
    return () => clearTimeout(timer);
  }, [done]);

  const waiting = motions.filter((m) => m.kind === 'dividend' && m.myVote === null);
  /** Votes on each; returns why it could not go on, or null. */
  const voteAll = async (all: MotionView[]): Promise<string | null> => {
    for (const { id } of all) {
      if (cast.current.has(id)) continue;
      const refusal = await run({ c: 'castVote', motionId: id, vote: 'yes' });
      // One that has just closed takes nothing from the others.
      if (refusal !== null && refusal !== 'notFound') {
        const words = { why: it.errors[refusal], done: fmtNumber(cast.current.size), n: fmtNumber(all.length) };
        return fill(t.failed, words);
      }
      if (refusal === null) cast.current.add(id);
    }
    const votes = cast.current.size;
    const words = { done: fmtNumber(votes), n: fmtNumber(all.length) };
    setDone(fill(votes < all.length ? t.some : t.done, words));
    return null;
  };
  return (
    <>
      {waiting.length > 1 && (
        <p className="dividend-votes">
          <button type="button" className="control" onClick={() => {
            cast.current.clear();
            setAsked(waiting);
          }}>
            {fill(t.button, { n: fmtNumber(waiting.length) })}
          </button>
        </p>
      )}
      {done !== null && (
        <p className="done" role="status">
          {done}
        </p>
      )}
      {asked !== null && (
        <Dialog
          title={fill(t.title, { n: fmtNumber(asked.length) })}
          text={fill(t.text, { n: fmtNumber(asked.length) })}
          facts={[
            { label: t.count, value: fmtNumber(asked.length) },
            { label: t.gross, value: fmtMoney(asked.reduce((sum, m) => sum + Number(m.summary.myGross ?? 0), 0)) },
          ]}
          action={t.confirm}
          act={() => voteAll(asked)}
          onDone={() => setAsked(null)}
          onCancel={() => setAsked(null)}
        />
      )}
    </>
  );
}
