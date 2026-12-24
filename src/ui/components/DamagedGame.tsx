/** What the player can do with a game that has gone wrong: go back to a good save, or keep a copy to have it examined. */
import { useState } from 'react';
import { fmtAgo, fmtDate } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import type { SaveMeta } from '../../storage/saves';
import { newestOf, useLibrary } from '../library';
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
  return (
    <>
      {save === undefined
        ? t.noneGood
        : fill(t.lastGood, { date: fmtDate(save.dateIso), when: fmtAgo(save.savedAt, Date.now()) })}
    </>
  );
}

export function DamagedCopyButton() {
  const exportDamaged = useStore((s) => s.exportDamaged);
  const [busy, setBusy] = useState(false);
  const onClick = async () => {
    if (busy) return;
    setBusy(true);
    await exportDamaged();
    setBusy(false);
  };
  return (
    // Not disabled meanwhile, or who uses the keyboard would lose their place.
    <button type="button" className="control" aria-disabled={busy} title={t.copyWhy} onClick={() => void onClick()}>
      {busy ? t.copying : t.copy}
    </button>
  );
}

/** Shown for as long as the running game does not pass the check made before every save. */
export function DamagedGame() {
  const isDamaged = useStore((s) => s.saveProblem === 'gameDamaged');
  const isTaken = useStore((s) => s.isTaken);
  const loading = useStore((s) => s.loading);
  const gameId = useStore((s) => s.gameId);
  const save = useLastGood();
  const game = useLibrary((s) => s.games?.find((g) => g.id === gameId));
  const automatic = useLibrary((s) => (gameId === null ? undefined : s.saves[gameId]?.find((x) => x.slot === 'auto')));
  const [asking, setAsking] = useState(false);
  if (!isDamaged) return null;
  return (
    <div className="crash" role="alert" data-testid="save-trouble">
      <div>
        <p>
          {it.errors.gameDamaged} <LastGoodSave />
        </p>
        <p className="crash-detail">{t.copyWhy}</p>
      </div>
      <div className="crash-buttons">
        {/* The other tab has the saves now. */}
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
