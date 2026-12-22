import { useEffect } from 'react';
import { fmtDate } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { newestOf, useLibrary } from '../library';
import { useStore } from '../store';
import { Opening } from './NewGame';

/** The end of the player's game, in place of everything else. */
export function GameOver() {
  const leaveGame = useStore((s) => s.leaveGame);
  const gameId = useStore((s) => s.gameId);
  const loadSave = useStore((s) => s.loadSave);
  const loading = useStore((s) => s.loading);
  const before = useLibrary((s) =>
    newestOf((gameId === null ? [] : (s.saves[gameId] ?? [])).filter((x) => x.label === it.save.crisisLabel)));
  const go = useStore((s) => s.go);
  const setSpeed = useStore((s) => s.setSpeed);
  // The world would go on without anybody watching.
  useEffect(() => setSpeed(0), [setSpeed]);
  return (
    <Opening>
      <div role="alert" data-testid="game-over">
        <h1>{it.gameOver.title}</h1>
        <p className="lead">{it.gameOver.text}</p>
        <p className="over-why">{it.gameOver.why}</p>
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
