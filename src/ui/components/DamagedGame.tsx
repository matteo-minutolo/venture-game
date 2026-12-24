/** What the player can do with a game that has gone wrong: go back to a good save, or keep a copy to have it examined. */
import { useState } from 'react';
import { fmtAgo, fmtDate } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import type { SaveMeta } from '../../storage/saves';
import { newestOf, useLibrary } from '../library';
import { isUnfit } from '../refusals';
import { useStore } from '../store';
import { LoadDialog } from './GameDialogs';

const t = it.save.damaged;

/** The save made last of the running game: only a game that passes every check is ever saved. */
function useLastGood(): SaveMeta | undefined {
  const gameId = useStore((s) => s.gameId);
  return useLibrary((s) => (gameId === null ? undefined : newestOf(s.saves[gameId] ?? [])));
}

/** Up to when the player can go back. */
export function LastGoodSave() {
  const save = useLastGood();
  // While the list has not been read, or cannot be, there is no saying what is in it.
  const isKnown = useLibrary((s) => s.games !== null && (s.problem === null || s.problem === 'storageUnavailable'));
  if (save === undefined) return <>{isKnown && t.noneGood}</>;
  return <>{fill(t.lastGood, { date: fmtDate(save.dateIso), when: fmtAgo(save.savedAt, Date.now()) })}</>;
}

/** A game that is sound, and only cannot be saved, is not to be called damaged. */
const useIsSound = () => useStore((s) =>
  s.crash === null && (s.saveProblem === 'gameTooLarge' || s.saveProblem === 'gameUnsavable'));

/** What the copy is for, or why there is none. */
export function AboutCopy() {
  const isSound = useIsSound();
  const hasFailed = useStore((s) => s.copyProblem === 'failed');
  const hasRealNames = useStore((s) => s.identities !== null);
  return (
    <p className="crash-detail">
      {hasFailed ? t.copyFailed : isSound ? t.copySoundWhy : t.copyWhy} {hasRealNames && !hasFailed && t.copyPrivate}
    </p>
  );
}

export function DamagedCopyButton() {
  const exportDamaged = useStore((s) => s.exportDamaged);
  const isSound = useIsSound();
  const [busy, setBusy] = useState(false);
  const onClick = async () => {
    if (busy) return;
    setBusy(true);
    await exportDamaged();
    setBusy(false);
  };
  return (
    // Not disabled meanwhile, or who uses the keyboard would lose their place.
    <button type="button" className="control" aria-disabled={busy} onClick={() => void onClick()}>
      {busy ? t.copying : isSound ? t.copySound : t.copy}
    </button>
  );
}

/** Shown for as long as the running game cannot go into a save, whatever the reason. */
export function DamagedGame() {
  const problem = useStore((s) => s.saveProblem);
  const isTaken = useStore((s) => s.isTaken);
  const loading = useStore((s) => s.loading);
  const gameId = useStore((s) => s.gameId);
  const save = useLastGood();
  const game = useLibrary((s) => s.games?.find((g) => g.id === gameId));
  const automatic = useLibrary((s) => (gameId === null ? undefined : s.saves[gameId]?.find((x) => x.slot === 'auto')));
  const [asking, setAsking] = useState(false);
  if (!isUnfit(problem)) return null;
  return (
    <div className="crash" role="alert" data-testid="save-trouble">
      <div>
        <p>
          {it.errors[problem]} <LastGoodSave /> {isTaken && t.elsewhere}
        </p>
        <AboutCopy />
      </div>
      <div className="crash-buttons">
        {save !== undefined && game !== undefined && !isTaken && (
          <button type="button" className="control" disabled={loading} onClick={() => setAsking(true)}>
            {t.goBack}
          </button>
        )}
        <DamagedCopyButton />
      </div>
      {asking && save !== undefined && game !== undefined && (
        <LoadDialog
          game={game}
          save={save}
          automatic={automatic}
          onDone={() => setAsking(false)}
          onCancel={() => setAsking(false)}
        />
      )}
    </div>
  );
}
