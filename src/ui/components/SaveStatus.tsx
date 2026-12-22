/** What the player sees of saving while they play. */
import { useEffect, useState } from 'react';
import { fill, it } from '../../i18n/it';
import { useStore } from '../store';
import type { Done, Refusal } from '../store';

const t = it.save;

export function SaveButton() {
  const quickSave = useStore((s) => s.quickSave);
  const isBroken = useStore((s) => s.crash !== null);
  return (
    <button
      type="button"
      className="control save-button"
      title={t.shortcut}
      disabled={isBroken}
      onClick={() => void quickSave()}
    >
      {t.button}
    </button>
  );
}

/** Whether the game is being saved by itself, in a word. */
export function SaveStatus() {
  const saving = useStore((s) => s.saving);
  const failed = useStore((s) => s.saveProblem !== null || s.isTaken);
  const note = useStore((s) => s.crisisNote);
  // An attempt under way does not hide that the last one failed.
  const word = failed ? t.failed : saving === 'idle' ? '' : t[saving];
  return (
    <p className={failed ? 'save-status loss' : 'save-status'} data-testid="save-status">
      {word}
      {note !== null && <span className="crisis-note">{note === 'noPlace' ? t.noPlace : t.crisisFailed}</span>}
    </p>
  );
}

/** Says for as long as it lasts that the game is not being saved, and what can be done. */
export function SaveTrouble() {
  const problem = useStore((s) => s.saveProblem);
  const isTaken = useStore((s) => s.isTaken);
  const isBroken = useStore((s) => s.crash !== null);
  const go = useStore((s) => s.go);
  const exportGame = useStore((s) => s.exportGame);
  const [exportRefusal, setExportRefusal] = useState<Refusal | null>(null);
  if (isBroken || (problem === null && !isTaken)) return null;
  const hasRoomToMake = problem === 'storageFull' || problem === 'tooManyGames';
  return (
    <div className="crash" role={problem === 'storageUnavailable' ? 'status' : 'alert'} data-testid="save-trouble">
      <p>
        {isTaken ? t.alsoElsewhere : it.errors[problem!]}
        {exportRefusal !== null && ` ${it.errors[exportRefusal]}`}
      </p>
      <div className="crash-buttons">
        {hasRoomToMake && !isTaken && (
          <button type="button" className="control" onClick={() => go('games')}>
            {t.toGames}
          </button>
        )}
        <button type="button" className="control" onClick={() => void exportGame().then(setExportRefusal)}>
          {t.export}
        </button>
      </div>
    </div>
  );
}

const SHOWN_MS = 5000;

function textOf(done: Done): string {
  switch (done.kind) {
    case 'saved':
      return fill(t.done, { n: String(done.slot) });
    case 'exported':
      return it.games.exported;
    case 'chooseSlot':
      return it.games.chooseSlot;
    case 'imported':
      return fill(it.games.imported, { name: done.name });
  }
}

/** Says for a moment what has just been done. */
export function DoneNotice() {
  const done = useStore((s) => s.done);
  const tellDone = useStore((s) => s.tellDone);
  useEffect(() => {
    if (done === null) return;
    const timer = setTimeout(() => tellDone(null), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [done, tellDone]);
  return (
    <div className="done-place" role="status" data-testid="done-notice">
      {done !== null && <p className="notice">{textOf(done)}</p>}
    </div>
  );
}
