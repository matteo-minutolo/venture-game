import { useEffect } from 'react';
import { fmtDate } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { newestOf, useLibrary } from '../library';
import type { NewsView, PortfolioRow, StoryView } from '../../engine/viewTypes';
import { DynastyEnd } from '../components/estate/StoryPage';
import { useStore } from '../store';
import { useSimQuery } from '../useSimQuery';
import { Opening } from './NewGame';

/** For how long the sales of a crisis may have been going on. */
const CRISIS_DAYS = 366;
const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000;

/** Whether the player had shares to sell in this crisis, sold or not; null until it is known. */
function useHadHoldings(): boolean | null {
  const today = useStore((s) => s.header?.dateIso);
  const left = useSimQuery<PortfolioRow[]>('portfolio').answer;
  const sales = useSimQuery<{ rows: NewsView[] }>('news', 0, 1, true, ['playerForcedSale']).answer;
  if (left === null || sales === null || today === undefined) return null;
  const [last] = sales.value.rows;
  return left.value.length > 0 || (last !== undefined && daysBetween(last.dateIso, today) <= CRISIS_DAYS);
}

/** The end of the game of the player, in place of everything else: there is nobody left to go on as, and their story can be read; or their money is over. */
export function GameOver() {
  const { answer, failed } = useSimQuery<StoryView | null>('story');
  if (answer === null && !failed) return null;
  return answer?.value?.endedIso != null ? <DynastyEnd story={answer.value} /> : <OutOfMoney />;
}

function OutOfMoney() {
  const leaveGame = useStore((s) => s.leaveGame);
  const gameId = useStore((s) => s.gameId);
  const loadSave = useStore((s) => s.loadSave);
  const loading = useStore((s) => s.loading);
  const before = useLibrary((s) =>
    newestOf((gameId === null ? [] : (s.saves[gameId] ?? [])).filter((x) => x.label === it.save.crisisLabel)));
  const go = useStore((s) => s.go);
  const setSpeed = useStore((s) => s.setSpeed);
  const hadHoldings = useHadHoldings();
  // The world would go on without anybody watching.
  useEffect(() => setSpeed(0), [setSpeed]);
  return (
    <Opening>
      <div role="alert" data-testid="game-over">
        <h1>{it.gameOver.title}</h1>
        {hadHoldings !== null && (
          <>
            <p className="lead">{hadHoldings ? it.gameOver.text : it.gameOver.textNoHoldings}</p>
            <p className="over-why">{hadHoldings ? it.gameOver.why : it.gameOver.whyNoHoldings}</p>
          </>
        )}
        {before !== undefined && (
          <p className="over-why">{fill(it.gameOver.before, { date: fmtDate(before.dateIso) })}</p>
        )}
      </div>
      {before !== undefined && (
        <button
          type="button"
          className="primary"
          autoFocus
          disabled={loading}
          onClick={() => void loadSave(before.gameId, before.slot)}
        >
          {it.gameOver.loadBefore}
        </button>
      )}
      <div className="opening-foot">
        <button type="button" className={before === undefined ? 'primary' : 'control'} autoFocus={before === undefined} onClick={() => leaveGame()}>
          {it.gameOver.newGame}
        </button>
        <button type="button" className="control" onClick={() => go('games')}>
          {it.gameOver.load}
        </button>
      </div>
    </Opening>
  );
}
