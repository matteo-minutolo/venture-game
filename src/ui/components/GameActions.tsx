/** What can be done with games as a whole: start one, bring one in from a file, take the running one out. */
import { useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { MAX_GAMES } from '../../storage/saves';
import type { PackedWorld } from '../../storage/saves';
import { it } from '../../i18n/it';
import { readFile, refreshLibrary, useLibrary } from '../library';
import { isUnfit, refusalOf } from '../refusals';
import type { Refusal } from '../refusals';
import { useStore } from '../store';
import { WorldShelf } from './RealWorlds';
import { ImportDialog, isUnderWay, MAX_NAME, NewGameDialog } from './GameDialogs';

const t = it.games;

/** `Prova 2031-07-01 (1).vgsave` was made from a game called Prova. */
const nameFrom = (fileName: string) =>
  fileName
    .replace(/\.[^.]*$/, '')
    .replace(/\s*\(\d+\)$/, '')
    .replace(/ \d{4}-\d{2}-\d{2}$/, '')
    .trim()
    .slice(0, MAX_NAME) || it.newGame.defaultName;

export function GameActions({ prominent = false }: { prominent?: boolean }) {
  const isPlaying = useStore((s) => s.client !== null);
  const isBroken = useStore((s) => s.crash !== null);
  const go = useStore((s) => s.go);
  const leaveGame = useStore((s) => s.leaveGame);
  const exportGame = useStore((s) => s.exportGame);
  const input = useRef<HTMLInputElement>(null);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const [reading, setReading] = useState(false);
  const [found, setFound] = useState<{ packed: PackedWorld; suggested: string } | null>(null);
  const [starting, setStarting] = useState(false);
  const [worlds, setWorlds] = useState(false);

  /** Says so at once, rather than after the player has done all the rest. */
  const hasRoom = async () => {
    await refreshLibrary();
    const isFull = (useLibrary.getState().games?.length ?? 0) >= MAX_GAMES;
    setRefusal(isFull ? 'tooManyGames' : null);
    return !isFull;
  };
  const onNew = async () => {
    if (!(await hasRoom())) return;
    if (isUnderWay()) setStarting(true);
    else if (isPlaying) leaveGame();
    else go('newGame');
  };
  const onImport = async () => {
    if (await hasRoom()) input.current?.click();
  };
  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // So that the same file can be chosen again.
    e.target.value = '';
    if (file === undefined || !(await hasRoom())) return;
    setReading(true);
    try {
      setFound({ packed: await readFile(file), suggested: nameFrom(file.name) });
    } catch (error) {
      setRefusal(refusalOf(error, 'loadFailed'));
    } finally {
      setReading(false);
    }
  };

  const onExport = async () => {
    const why = await exportGame();
    // Of a game that cannot be saved the notice above says more, and offers a way out.
    setRefusal(isUnfit(why) ? null : why);
  };

  return (
    <div className="game-actions">
      <div className="game-buttons">
        <button type="button" className={prominent ? 'primary' : 'control'} onClick={() => void onNew()}>
          {t.newGame}
        </button>
        <button type="button" className="control" disabled={reading} onClick={() => void onImport()}>
          {reading ? t.importing : t.import}
        </button>
        <input
          ref={input}
          type="file"
          hidden
          accept=".vgsave"
          aria-label={t.import}
          data-testid="import-file"
          onChange={(e) => void onFile(e)}
        />
        {isPlaying && !isBroken && (
          <button type="button" className="control" onClick={() => void onExport()}>
            {t.exportRunning}
          </button>
        )}
        {/* On the first visit there is only a game to begin, and its first step is about them. */}
        {!prominent && (
          <button type="button" className="control" aria-expanded={worlds} onClick={() => setWorlds(!worlds)}>
            {it.worlds.manage}
          </button>
        )}
      </div>
      {worlds && <WorldShelf />}
      {refusal !== null && (
        <p className="help error" role="alert">
          {it.errors[refusal]}
        </p>
      )}
      {starting && <NewGameDialog onDone={() => setStarting(false)} onCancel={() => setStarting(false)} />}
      {found !== null && <ImportDialog {...found} onDone={() => setFound(null)} onCancel={() => setFound(null)} />}
    </div>
  );
}
