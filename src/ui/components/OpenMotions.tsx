/** The votes the player can take part in, and what came of the last one cast here. */
import { Fragment, useRef, useState } from 'react';
import type { DecisionsView, MotionView, PortfolioRow } from '../../engine/viewTypes';
import { fill, it } from '../../i18n/it';
import { useStore } from '../store';
import { useSimQuery } from '../useSimQuery';
import { MotionCard } from './MotionCard';
import type { Vote } from './MotionCard';
import { Panel } from './Panel';

const t = it.decisions;

/** Shown where the card was, which may be gone. */
interface Message {
  at: number;
  text: string;
  isError: boolean;
  /** The day an outcome was decided: from the next one the news tell what came of it. */
  day?: number;
}

function MessageLine({ text, isError }: Message) {
  return (
    <li className={isError ? 'refusal' : 'done'} role={isError ? 'alert' : 'status'}>
      {text}
    </li>
  );
}

interface Props {
  title: string;
  motions: MotionView[];
  /** What to say when there are none; without it there is then no box at all. */
  empty?: string;
}

export function OpenMotions({ title, motions, empty }: Props) {
  const run = useStore((s) => s.run);
  const { answer } = useSimQuery<PortfolioRow[]>('portfolio');
  const today = useStore((s) => s.header?.day);
  const [last, setMessage] = useState<Message | null>(null);
  const message = last?.day === undefined || last.day === today ? last : null;
  const sending = useRef(false);

  /** How a motion ended, or null if it is still open. */
  const outcomeOf = async (id: number): Promise<'passed' | 'rejected' | null> => {
    const decisions = await useStore.getState().client?.query<DecisionsView>('decisions').catch(() => null);
    const status = decisions?.recent.find((m) => m.id === id)?.status;
    return status === 'passed' || status === 'rejected' ? status : null;
  };
  const vote = async (motion: MotionView, choice: Vote, at: number) => {
    if (sending.current || motion.myVote === choice) return;
    sending.current = true;
    setMessage(null);
    const refusal = await run({ c: 'castVote', motionId: motion.id, vote: choice });
    sending.current = false;
    if (refusal !== null) {
      setMessage({ at, text: refusal === 'notFound' ? t.voteClosed : it.errors[refusal], isError: true });
      return;
    }
    const outcome = await outcomeOf(motion.id);
    if (outcome === null) return;
    const words = { company: motion.companyName, motion: it.motion[motion.kind] };
    const day = useStore.getState().header?.day;
    setMessage({ at, text: fill(t.settled[outcome], words), isError: false, day });
  };

  if (motions.length === 0 && message === null && empty === undefined) return null;
  return (
    <Panel title={title} testId="open-motions">
      {motions.length === 0 && message === null && <p className="quiet">{empty}</p>}
      <ul className="motion-list">
        {motions.map((m, i) => (
          <Fragment key={m.id}>
            {message?.at === i && <MessageLine {...message} />}
            <MotionCard
              motion={m}
              holding={answer?.value.find((p) => p.companyId === m.companyId)}
              showCompany={empty !== undefined}
              onVote={(choice) => void vote(m, choice, i)}
            />
          </Fragment>
        ))}
        {message !== null && message.at >= motions.length && <MessageLine {...message} />}
      </ul>
    </Panel>
  );
}
