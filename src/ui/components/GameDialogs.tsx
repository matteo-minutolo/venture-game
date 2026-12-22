/** The questions asked before anything that changes or replaces a game. */
import { useEffect, useState } from 'react';
import type { GameMeta, PackedWorld, SaveMeta, Slot } from '../../storage/saves';
import { fmtAgo, fmtDate, fmtDuration, fmtNumber } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { addGame, useLibrary } from '../library';
import { useStore } from '../store';
import { Dialog } from './ConfirmDialog';

const t = it.games;
export const MAX_NAME = 40;

interface Closing {
  onDone(): void;
  onCancel(): void;
}

export const slotName = (slot: Slot) => (slot === 'auto' ? t.auto : fill(t.slot, { n: String(slot) }));

const textFor = (refusal: keyof typeof it.errors | null) => refusal && it.errors[refusal];

/** True while there is a game that would be lost: one that is over or broken has nothing more to lose. */
export function isUnderWay(): boolean {
  const { client, crash, header } = useStore.getState();
  return client !== null && crash === null && header?.gameOver !== true;
}

/** Whether leaving the game under way loses anything; follows its saving. */
function LeavingNote() {
  // What has been saved is only known to `autosave`; these say when to ask again.
  const saving = useStore((s) => s.saving);
  const autosave = useStore((s) => s.autosave);
  const gameId = useStore((s) => s.gameId);
  const automatic = useLibrary((s) => (gameId === null ? undefined : s.saves[gameId]?.find((x) => x.slot === 'auto')));
  if (autosave === null || !isUnderWay()) return null;
  if (saving === 'saving') return <p>{t.leaving.saving}</p>;
  if (!autosave.hasUnsaved()) return <p>{t.leaving.saved}</p>;
  return (
    <p className="loss">
      {automatic === undefined
        ? t.leaving.never
        : fill(t.leaving.unsaved, { time: fmtDuration(Date.now() - automatic.savedAt) })}
    </p>
  );
}

/** Waits for the save under way; returns why the game cannot be left just yet, if the player has not been told. */
async function settle(): Promise<string | null> {
  const { autosave, saving } = useStore.getState();
  await autosave?.settled();
  const { saveProblem } = useStore.getState();
  return saving === 'saving' && autosave?.hasUnsaved() === true ? textFor(saveProblem) : null;
}

export function LoadDialog({ game, save, automatic, onDone, onCancel }: Closing & {
  game: GameMeta;
  save: SaveMeta;
  /** The automatic save of the same game. */
  automatic: SaveMeta | undefined;
}) {
  const loadSave = useStore((s) => s.loadSave);
  const isSame = useStore((s) => s.gameId === game.id);
  useEffect(() => {
    const { autosave } = useStore.getState();
    // The automatic save may be the very one to go back to: it must not be replaced meanwhile.
    if (isSame) return autosave?.hold();
    void autosave?.leaving();
  }, [isSame]);
  const act = async () => {
    const refusal = isSame ? null : await settle();
    if (refusal !== null) return refusal;
    // What goes wrong is said on the page, next to the other saves.
    await loadSave(game.id, save.slot);
    return null;
  };
  const isAhead = automatic !== undefined && save.slot !== 'auto' && automatic.dateIso > save.dateIso;
  return (
    <Dialog
      title={fill(t.loadDialog.title, { name: game.name })}
      text={fill(t.loadDialog.text, { date: fmtDate(save.dateIso), slot: slotName(save.slot) })}
      note={(
        <>
          <LeavingNote />
          {isAhead && <p>{fill(t.loadDialog.overwritten, { date: fmtDate(automatic.dateIso) })}</p>}
        </>
      )}
      action={t.loadDialog.confirm}
      act={act}
      onDone={onDone}
      onCancel={onCancel}
    />
  );
}

export function NewGameDialog({ onDone, onCancel }: Closing) {
  const name = useStore((s) => s.gameName);
  const isStored = useStore((s) => s.gameId !== null);
  const leaveGame = useStore((s) => s.leaveGame);
  useEffect(() => void useStore.getState().autosave?.leaving(), []);
  const act = async () => {
    const refusal = await settle();
    if (refusal === null) leaveGame();
    return refusal;
  };
  return (
    <Dialog
      title={t.newDialog.title}
      text={fill(isStored ? t.newDialog.text : t.newDialog.textUnsaved, { name })}
      note={<LeavingNote />}
      action={t.newDialog.confirm}
      act={act}
      onDone={onDone}
      onCancel={onCancel}
    />
  );
}

export function SaveDialog({ slot, old, onDone, onCancel }: Closing & {
  slot: Exclude<Slot, 'auto'>;
  /** What the place holds now. */
  old: SaveMeta | undefined;
}) {
  const saveTo = useStore((s) => s.saveTo);
  const today = useStore((s) => s.header?.dateIso);
  // The game as it is now is not from before the crisis.
  const [label, setLabel] = useState(old === undefined || old.label === it.save.crisisLabel ? '' : old.label);
  const d = t.saveDialog;
  const words = {
    n: String(slot), date: today === undefined ? '' : fmtDate(today),
    ...(old && { label: old.label, old: fmtDate(old.dateIso), when: fmtAgo(old.savedAt, Date.now()) }),
  };
  const replaceText = old?.label ? d.replaceNamed : d.replaceText;
  return (
    <Dialog
      title={fill(old ? d.replaceTitle : d.title, words)}
      text={fill(old ? replaceText : d.text, words)}
      action={old ? d.replace : d.confirm}
      act={async () => textFor(await saveTo(slot, label.trim(), old?.savedAt ?? null))}
      onDone={onDone}
      onCancel={onCancel}
    >
      <label className="field">
        {d.label}
        <input value={label} maxLength={MAX_NAME} autoComplete="off" onChange={(e) => setLabel(e.target.value)} />
      </label>
    </Dialog>
  );
}

export function DeleteSaveDialog({ game, save, onDone, onCancel }: Closing & { game: GameMeta; save: SaveMeta }) {
  const deleteSave = useStore((s) => s.deleteSave);
  const isRunning = useStore((s) => s.gameId === game.id);
  const d = t.deleteDialog;
  return (
    <Dialog
      title={d.title}
      text={fill(d.text, { slot: slotName(save.slot), name: game.name, date: fmtDate(save.dateIso) })}
      note={isRunning && isUnderWay() && save.slot === 'auto' ? d.again : undefined}
      action={d.confirm}
      act={async () => textFor(await deleteSave(game.id, save.slot))}
      onDone={onDone}
      onCancel={onCancel}
    />
  );
}

export function DeleteGameDialog({ game, count, onDone, onCancel }: Closing & { game: GameMeta; count: number }) {
  const deleteGame = useStore((s) => s.deleteGame);
  const isRunning = useStore((s) => s.gameId === game.id);
  const d = t.deleteGameDialog;
  const many = fill(d.withMany, { n: fmtNumber(count) });
  return (
    <Dialog
      title={fill(d.title, { name: game.name })}
      text={count === 0 ? d.withNone : count === 1 ? d.withOne : many}
      note={isRunning ? d.running : undefined}
      action={d.confirm}
      act={async () => textFor(await deleteGame(game.id))}
      onDone={onDone}
      onCancel={onCancel}
    />
  );
}

export function ImportDialog({ packed, suggested, onDone, onCancel }: Closing & {
  packed: PackedWorld;
  /** The name of the file, or what is left of it. */
  suggested: string;
}) {
  const [name, setName] = useState(suggested);
  /** Without storage the game can only be played at once. */
  const mustPlay = useLibrary((s) => s.problem === 'storageUnavailable');
  const d = t.importDialog;
  const act = async () => {
    const chosen = name.trim();
    if (!mustPlay) {
      const refusal = await addGame(chosen, packed);
      if (refusal === null) useStore.getState().tellDone({ kind: 'imported', name: chosen });
      return textFor(refusal);
    }
    try {
      await useStore.getState().loadGame(chosen, new Blob([packed.data]));
      return null;
    } catch {
      return it.errors.loadFailed;
    }
  };
  return (
    <Dialog
      title={d.title}
      text={fill(mustPlay ? d.playText : d.text, { date: fmtDate(packed.dateIso) })}
      note={mustPlay ? <LeavingNote /> : undefined}
      action={mustPlay ? d.play : d.confirm}
      disabled={name.trim() === ''}
      act={act}
      onDone={onDone}
      onCancel={onCancel}
    >
      <label className="field">
        {d.name}
        <input value={name} maxLength={MAX_NAME} autoComplete="off" onChange={(e) => setName(e.target.value)} />
      </label>
    </Dialog>
  );
}
