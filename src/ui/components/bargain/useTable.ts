/** What is on the table with somebody: what they say today, what the player names, and what they have answered. The same whatever it is about, and whoever pays. */
import { useEffect, useRef, useState } from 'react';
import type { AskTerms, Id, SoughtPost } from '../../../engine/types';
import type { BargainView, BargainWhy } from '../../../engine/viewTypes';
import { it } from '../../../i18n/it';
import { keptByNow, useStore } from '../../store';
import { useSimQuery } from '../../useSimQuery';
import { isSame } from './terms';

/** `stays`: they are still there, and have come no nearer. */
export interface Said { how: 'yes' | 'halfway' | 'stays' | 'left'; terms: AskTerms; why: { side: 'helps' | 'hinders'; what: BargainWhy }[]; untilIso: string | null; /** They were asked too much, and keep it in mind if it is signed. */ isPushed: boolean }

export interface Table {
  /** Null until it is known, and for who is not there. */
  view: BargainView | null;
  /** The last they have said, since the confirmation was opened. */
  said: Said | null;
  refusal: string | null;
  /** They have been asked, and have not answered yet: until then all is as it was. */
  isWaiting: boolean;
  propose(terms: AskTerms): Promise<void>;
}

/** Reasons are for whoever wants to know how to do better: what counts most, and no more. */
const REASONS = 2;

function whatWasSaid(named: AskTerms, before: BargainView, now: BargainView): Said {
  const how = now.block === 'talksShut' ? 'left' : isSame(now.theirs, named) ? 'yes' : isSame(now.theirs, before.theirs) ? 'stays' : 'halfway', side = how === 'yes' ? 'helps' : 'hinders';
  // What moved them is what was so when they were asked: who has left is asked no more.
  return { how, terms: now.theirs, why: before.why[side].slice(0, REASONS).map((what) => ({ side, what })), untilIso: now.untilIso, isPushed: now.isPushed === true };
}

export function useTable(post: SoughtPost, personId: Id): Table {
  const run = useStore((s) => s.run), client = useStore((s) => s.client);
  const { answer } = useSimQuery<BargainView | null>('bargain', post, personId, null);
  const [last, setLast] = useState<{ said: Said; view: BargainView } | null>(null), [refusal, setRefusal] = useState<string | null>(null);
  const [asked, setAsked] = useState<BargainView | null>(null);
  const isAsking = useRef(false), isThere = useRef(true);
  useEffect(() => {
    isThere.current = true;
    return () => { isThere.current = false; };
  }, []);
  // What they say now is known a moment before it may be told.
  const view = asked ?? last?.view ?? answer?.value ?? null;

  const propose = async (terms: AskTerms) => {
    if (isAsking.current || view === null || client === null) return;
    isAsking.current = true;
    setAsked(view);
    setRefusal(null);
    try {
      // Both at once, so that the answer comes before the save that follows and not after it: of a long game the save takes a while.
      const naming = run({ c: 'nameTerms', post, personId, ...terms }, { quiet: true }), answering = client.query<BargainView | null>('bargain', post, personId, null).catch(() => null);
      const why = await naming;
      if (!isThere.current) return;
      if (why !== null) return setRefusal(it.errors[why]);
      // Whoever has read the answer is not to undo it by opening the page again.
      const [now] = await Promise.all([answering, keptByNow()]);
      if (now === null) return setRefusal(it.common.failed);
      if (isThere.current) setLast({ said: whatWasSaid(terms, view, now), view: now });
    } catch {
      if (isThere.current) setRefusal(it.common.failed);
    } finally {
      isAsking.current = false;
      if (isThere.current) setAsked(null);
    }
  };
  return { view, said: last?.said ?? null, refusal, isWaiting: asked !== null, propose };
}
