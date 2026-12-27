/** The votes the player can take part in, and what came of the last one cast here. */
import { Fragment, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { DecisionsView, LeanView, MotionView, PortfolioRow } from '../../engine/viewTypes';
import { fill, it } from '../../i18n/it';
import { useStore } from '../store';
import { useSimQuery } from '../useSimQuery';
import { MotionCard } from './MotionCard';
import type { Vote } from './MotionCard';
import { LeansSaid } from './person/PersonSaid';
import { Panel } from './Panel';

const t = it.decisions;

/** For how long a refusal can be read at least, however fast the days go by. */
const READING_MS = 6000;

/** Shown where the card was, which may be gone; it goes the day after. */
interface Message {
  at: number;
  text: string;
  isError: boolean;
  /** Whom what there is between two families has made vote otherwise than they would have. */
  leans?: readonly LeanView[];
  which?: number;
  day: number | undefined;
}

function MessageLine({ text, isError, leans, which = 0 }: Message) {
  return (
    <li className={isError ? 'refusal' : 'done'} role={isError ? 'alert' : 'status'}>
      {text}
      <LeansSaid leans={leans} which={which} />
    </li>
  );
}

interface Props {
  title: string;
  motions: MotionView[];
  /** What to say when there are none; without it there is then no box at all. */
  empty?: string;
  /** Whether each card names its company: not on the page of the company itself. */
  showCompany?: boolean;
  testId?: string;
  /** Said under the title. */
  lead?: string;
  /** Under the cards; with it the box is there even without any. */
  children?: ReactNode;
}

export function OpenMotions({ title, motions, empty, showCompany = empty !== undefined, testId = 'open-motions', lead, children }: Props) {
  const run = useStore((s) => s.run);
  const { answer } = useSimQuery<PortfolioRow[]>('portfolio');
  const today = useStore((s) => s.header?.day);
  const [last, setMessage] = useState<Message | null>(null);
  const [read, setRead] = useState<Message | null>(null);
  useEffect(() => {
    if (last === null) return;
    const timer = setTimeout(() => setRead(last), READING_MS);
    return () => clearTimeout(timer);
  }, [last]);
  // An outcome is in the news from the next day; a refusal is told only here.
  const isFresh = last !== null && (last.day === today || (last.isError && read !== last));
  const message = isFresh ? last : null;
  const sending = useRef(false);

  /** How a motion ended, and whose vote a tie between families has tipped; null if it is still open. */
  const outcomeOf = async (id: number): Promise<{ status: 'passed' | 'rejected'; leans: LeanView[] } | null> => {
    const decisions = await useStore.getState().client?.query<DecisionsView>('decisions').catch(() => null);
    const { status, leans = [] } = decisions?.recent.find((m) => m.id === id) ?? {};
    return status === 'passed' || status === 'rejected' ? { status, leans: leans.filter(({ why }) => why === 'house') } : null;
  };
  const cast = async (motion: MotionView, choice: Vote, at: number) => {
    setMessage(null);
    const refusal = await run({ c: 'castVote', motionId: motion.id, vote: choice });
    const day = () => useStore.getState().header?.day;
    if (refusal !== null) {
      const text = refusal === 'notFound' ? t.voteClosed : it.errors[refusal];
      setMessage({ at, text, isError: true, day: day() });
      return;
    }
    const outcome = await outcomeOf(motion.id);
    if (outcome === null) return;
    const words = { company: motion.companyName, motion: it.motion[motion.kind] };
    setMessage({ at, text: fill(t.settled[outcome.status], words), isError: false, leans: outcome.leans, which: motion.id, day: day() });
  };
  const vote = async (motion: MotionView, choice: Vote, at: number) => {
    if (sending.current || motion.myVote === choice) return;
    sending.current = true;
    // Until its outcome is known: a second click would find the vote closed by the first.
    await cast(motion, choice, at);
    sending.current = false;
  };

  if (motions.length === 0 && message === null && empty === undefined && children === undefined) return null;
  return (
    <Panel title={title} testId={testId}>
      {lead !== undefined && <p className="quiet motions-lead">{lead}</p>}
      {motions.length === 0 && message === null && empty !== undefined && <p className="quiet">{empty}</p>}
      <ul className="motion-list">
        {motions.map((m, i) => (
          <Fragment key={m.id}>
            {message?.at === i && <MessageLine {...message} />}
            <MotionCard
              motion={m}
              holding={answer?.value.find((p) => p.companyId === m.companyId)}
              showCompany={showCompany}
              onVote={(choice) => void vote(m, choice, i)}
            />
          </Fragment>
        ))}
        {message !== null && message.at >= motions.length && <MessageLine {...message} />}
      </ul>
      {children}
    </Panel>
  );
}
