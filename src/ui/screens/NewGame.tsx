import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { it } from '../../i18n/it';
import { LifeLines } from '../components/LifeLines';
import { useStore } from '../store';

const MAX_RANDOM_SEED = 1_000_000;
const randomSeed = () => String(Math.floor(Math.random() * MAX_RANDOM_SEED));

/** What comes before a game. */
function Opening({ children }: { children: ReactNode }) {
  return (
    <main className="opening">
      <LifeLines />
      <div className="opening-panel">{children}</div>
    </main>
  );
}

export function Title() {
  const go = useStore((s) => s.go);
  return (
    <Opening>
      <h1>{it.app.title}</h1>
      <p className="lead">{it.title.lead}</p>
      <button type="button" className="primary" onClick={() => go('newGame')}>
        {it.title.newGame}
      </button>
    </Opening>
  );
}

export function NewGame() {
  const startGame = useStore((s) => s.startGame);
  const [name, setName] = useState<string>(it.newGame.defaultName);
  const [seed, setSeed] = useState(randomSeed);
  const [creating, setCreating] = useState(false);
  const [failed, setFailed] = useState(false);
  const validSeed = /^\d{1,9}$/.test(seed.trim());

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validSeed || creating) return;
    setCreating(true);
    setFailed(false);
    try {
      await startGame(name.trim() || it.newGame.defaultName, Number(seed));
    } catch {
      setFailed(true);
      setCreating(false);
    }
  };

  return (
    <Opening>
      <h1>{it.newGame.title}</h1>
      <form onSubmit={onSubmit}>
        <label htmlFor="game-name">{it.newGame.name}</label>
        <input
          id="game-name"
          value={name}
          maxLength={40}
          disabled={creating}
          onChange={(e) => setName(e.target.value)}
        />
        <label htmlFor="game-seed">{it.newGame.seed}</label>
        <div className="seed">
          <input
            id="game-seed"
            className="num"
            inputMode="numeric"
            value={seed}
            disabled={creating}
            aria-invalid={!validSeed}
            aria-describedby="game-seed-help"
            onChange={(e) => setSeed(e.target.value)}
          />
          <button type="button" className="control" disabled={creating} onClick={() => setSeed(randomSeed())}>
            {it.newGame.reroll}
          </button>
        </div>
        <p id="game-seed-help" className={validSeed ? 'help' : 'help error'}>
          {validSeed ? it.newGame.seedHelp : it.newGame.seedError}
        </p>
        <button type="submit" className="primary" autoFocus disabled={creating || !validSeed}>
          {creating ? it.newGame.creating : it.newGame.start}
        </button>
        {failed && (
          <p className="help error" role="alert">
            {it.newGame.failed}
          </p>
        )}
      </form>
      <p className="no-saves">{it.newGame.noSaves}</p>
    </Opening>
  );
}
