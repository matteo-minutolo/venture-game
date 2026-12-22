import { useEffect } from 'react';
import { it } from '../../i18n/it';
import { useStore } from '../store';
import { Opening } from './NewGame';

/** The end of the player's game, in place of everything else. */
export function GameOver() {
  const leaveGame = useStore((s) => s.leaveGame);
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
      </div>
      <div className="opening-foot">
        <button type="button" className="primary" autoFocus onClick={() => leaveGame()}>
          {it.gameOver.newGame}
        </button>
        <button type="button" className="control" onClick={() => go('games')}>
          {it.gameOver.load}
        </button>
      </div>
    </Opening>
  );
}
