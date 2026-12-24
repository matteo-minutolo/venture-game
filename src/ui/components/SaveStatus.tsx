/** What the player sees of saving while they play. */
import { useEffect, useState } from 'react';
import { isoFromDay } from '../../engine/calendar';
import { fmtDate } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { useStore } from '../store';
import type { Done, Refusal } from '../store';
import { isUnfit } from '../refusals';
import { DamagedGame } from './DamagedGame';

const t = it.save;

const NOTES = { noPlace: 'noPlace', failed: 'crisisFailed', none: 'noEarlier' } as const;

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

/** Whether the game as it is now is saved, or when it last was. */
export function SaveStatus() {
  const saving = useStore((s) => s.saving === 'saving' || s.savingByHand);
  // While time runs the answer would change with every day: the date of the last save stays.
  const isSaved = useStore((s) => s.speed === 0 && s.autosave?.hasUnsaved() === false);
  const last = useStore((s) => s.autosave?.lastDay() ?? null);
  const failed = useStore((s) => s.saveProblem !== null || s.isTaken);
  const note = useStore((s) => s.crisisNote);
  // An attempt under way does not hide that the last one failed.
  const word = failed ? t.failed
    : saving ? t.saving
    : isSaved ? t.saved
    : last === null ? ''
    : fill(t.last, { date: fmtDate(isoFromDay(last)) });
  return (
    <p className={failed ? 'save-status loss' : 'save-status'} data-testid="save-status">
      {word}
      {note !== null && <span className="crisis-note">{t[NOTES[note]]}</span>}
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
  if (isUnfit(problem)) return <DamagedGame />;
  const hasRoomToMake = problem === 'storageFull' || problem === 'tooManyGames';
  const onExport = async () => {
    const why = await exportGame();
    // The notice of a game that cannot be saved takes the place of this one.
    setExportRefusal(isUnfit(why) ? null : why);
  };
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
        <button type="button" className="control" onClick={() => void onExport()}>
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
      return done.hasRealNames ? `${it.games.exported} ${it.games.exportedPrivate}` : it.games.exported;
    case 'chooseSlot':
      return it.games.chooseSlot;
    case 'imported':
      return fill(it.games.imported, { name: done.name });
    case 'done':
      return done.text;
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
