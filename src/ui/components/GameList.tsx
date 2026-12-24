/** The stored games, each with its places for saving. */
import { useState } from 'react';
import { MAX_MANUAL } from '../../storage/saves';
import type { GameMeta, SaveMeta, Slot } from '../../storage/saves';
import { fmtAgo, fmtBytes, fmtDate, fmtNumber } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { exportSave, newestOf, useLibrary } from '../library';
import type { Refusal } from '../refusals';
import { useStore } from '../store';
import {
  DeleteGameDialog, DeleteSaveDialog, isUnderWay, LoadDialog, SaveDialog, slotName,
} from './GameDialogs';
import { EstimateText } from './EstimateText';
import { WorldNumber } from './WorldNumber';

const t = it.games;
const SLOTS = ['auto', ...Array.from({ length: MAX_MANUAL }, (_, i) => i + 1)] as Slot[];

/** What the player had, as they know it; who only watches has nothing. */
export function GameWorth({ game: { netWorth, worth } }: { game: GameMeta }) {
  const isNothing = worth === undefined || (worth.low === 0 && worth.high === 0);
  if (netWorth === 0 && isNothing) return it.common.none;
  // Older saves tell only the middle: two digits of it are all that can be meant.
  const middle = Number(netWorth.toPrecision(2));
  return <EstimateText value={worth ?? { low: middle, high: middle, exact: false }} />;
}

function SmallButton({ label, what, disabled, onClick }: {
  label: string;
  /** What it acts on, for who cannot see the row. */
  what: string;
  disabled?: boolean;
  onClick(): void;
}) {
  return (
    <button
      type="button"
      className="control small"
      aria-label={fill(t.of, { action: label, what })}
      disabled={disabled}
      onClick={onClick}
    >
      {label}
    </button>
  );
}

type Asking = { what: 'load' | 'save' | 'delete'; slot: Slot } | { what: 'deleteGame' } | null;

/** Opens a save at once if nothing can be lost, or asks before. */
function useOpening(game: GameMeta, saves: SaveMeta[], ask: (slot: Slot) => void) {
  const loadSave = useStore((s) => s.loadSave);
  const automatic = saves.find((s) => s.slot === 'auto');
  return (save: SaveMeta) => {
    const isBehind = save.slot !== 'auto' && automatic !== undefined && automatic.dateIso > save.dateIso;
    if (isUnderWay() || isBehind) ask(save.slot);
    else void loadSave(game.id, save.slot);
  };
}

function Slots({ game, saves, ask, open }: {
  game: GameMeta;
  saves: SaveMeta[];
  ask(what: 'save' | 'delete', slot: Slot): void;
  open(save: SaveMeta): void;
}) {
  const canSave = useStore((s) => s.gameId === game.id && s.crash === null);
  const loading = useStore((s) => s.loading);
  const tellDone = useStore((s) => s.tellDone);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const onExport = async (save: SaveMeta) => {
    const why = await exportSave(game, save);
    setRefusal(why);
    if (why === null) tellDone({ kind: 'exported', hasRealNames: game.hasRealNames === true });
  };
  return (
    <>
      <ul className="slots">
        {SLOTS.map((slot) => {
          const save = saves.find((s) => s.slot === slot);
          const what = slotName(slot);
          return (
            <li key={slot} data-testid={`slot-${slot}`}>
              <strong>{what}</strong>
              {save === undefined ? (
                <span className="quiet slot-empty">{t.empty}</span>
              ) : (
                <>
                  <span className="num">{fmtDate(save.dateIso)}</span>
                  <span className="slot-about">
                    {save.label !== '' && <span className="slot-label" title={save.label}>{save.label}</span>}
                    <span className="quiet">{fill(t.slotSavedAt, { when: fmtAgo(save.savedAt, Date.now()) })}</span>
                  </span>
                  <span className="quiet num numeric">{fmtBytes(save.bytes)}</span>
                </>
              )}
              <span className="slot-buttons">
                {canSave && slot !== 'auto' && (
                  <SmallButton label={t.save} what={what} onClick={() => ask('save', slot)} />
                )}
                {save !== undefined && (
                  <>
                    <SmallButton label={t.load} what={what} disabled={loading} onClick={() => open(save)} />
                    <SmallButton label={t.export} what={what} onClick={() => void onExport(save)} />
                    <SmallButton label={t.delete} what={what} disabled={loading} onClick={() => ask('delete', slot)} />
                  </>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      {refusal !== null && (
        <p className="help error" role="alert">
          {it.errors[refusal]}
        </p>
      )}
    </>
  );
}

function Game({ game, saves, startsOpen }: { game: GameMeta; saves: SaveMeta[]; startsOpen: boolean }) {
  const isRunning = useStore((s) => s.gameId === game.id);
  const loading = useStore((s) => s.loading);
  const [isOpen, setIsOpen] = useState(startsOpen);
  const [asking, setAsking] = useState<Asking>(null);
  const open = useOpening(game, saves, (slot) => setAsking({ what: 'load', slot }));
  const newest = newestOf(saves);
  const close = () => setAsking(null);
  const save = asking !== null && 'slot' in asking ? saves.find((s) => s.slot === asking.slot) : undefined;
  const dialog = { game, onDone: close, onCancel: close };
  return (
    <li className={isOpen ? 'game open' : 'game'} data-testid="game">
      <div className="game-row">
        <div className="game-names">
          <strong className="game-title" title={game.name}>{game.name}</strong>
          {game.seed !== undefined && <WorldNumber seed={game.seed} />}
        </div>
        <div className="game-state">
          <span className="num">{game.dateIso === '' ? t.neverSaved : fmtDate(game.dateIso)}</span>
          {game.dateIso !== '' && <span title={t.netWorth}><GameWorth game={game} /></span>}
        </div>
        <span className="quiet">
          {newest !== undefined && fill(t.savedAt, { when: fmtAgo(newest.savedAt, Date.now()) })}
        </span>
        <span className="slot-buttons">
          {isRunning && <span className="tag tag-round">{t.running}</span>}
          {!isRunning && newest !== undefined && (
            <SmallButton label={t.open} what={game.name} disabled={loading} onClick={() => open(newest)} />
          )}
          <button
            type="button"
            className="control small"
            aria-label={fill(t.of, { action: fill(t.saves, { n: fmtNumber(saves.length) }), what: game.name })}
            aria-expanded={isOpen}
            onClick={() => setIsOpen(!isOpen)}
          >
            {fill(t.saves, { n: fmtNumber(saves.length) })}
          </button>
        </span>
      </div>
      {isOpen && (
        <div className="game-body">
          <Slots game={game} saves={saves} open={open} ask={(what, slot) => setAsking({ what, slot })} />
          <button
            type="button"
            className="plain"
            disabled={loading}
            onClick={() => setAsking({ what: 'deleteGame' })}
          >
            {t.deleteGame}
          </button>
        </div>
      )}
      {asking?.what === 'load' && save !== undefined && (
        <LoadDialog {...dialog} save={save} automatic={saves.find((s) => s.slot === 'auto')} />
      )}
      {asking?.what === 'save' && asking.slot !== 'auto' && <SaveDialog {...dialog} slot={asking.slot} old={save} />}
      {asking?.what === 'delete' && save !== undefined && <DeleteSaveDialog {...dialog} save={save} />}
      {asking?.what === 'deleteGame' && <DeleteGameDialog {...dialog} count={saves.length} />}
    </li>
  );
}

/** Why a save did not open, and where to look for another. */
function LoadTrouble() {
  const problem = useStore((s) => s.loadProblem);
  const game = useLibrary((s) => s.games?.find((g) => g.id === problem?.gameId));
  const others = useLibrary((s) => (problem === null ? undefined : s.saves[problem.gameId]))
    ?.some((s) => s.slot !== problem?.slot) ?? false;
  if (problem === null) return null;
  const canTryAnother = others && game !== undefined && problem.why !== 'openElsewhere';
  return (
    <p className="help error" role="alert">
      {game === undefined || problem.why === 'openElsewhere'
        ? it.errors[problem.why]
        : fill(t.troubleIn, { name: game.name, slot: slotName(problem.slot), why: it.errors[problem.why] })}{' '}
      {canTryAnother && fill(t.tryAnother, { name: game.name })}
    </p>
  );
}

export function GameList() {
  const { games, saves, problem: listProblem } = useLibrary();
  const running = useStore((s) => s.gameId);
  const problem = useStore((s) => s.loadProblem);
  // The notice at the top of the screen may be saying the same already.
  const saveProblem = useStore((s) => s.saveProblem);
  return (
    <>
      <LoadTrouble />
      {listProblem !== null && listProblem !== saveProblem && <p className="help error">{it.errors[listProblem]}</p>}
      {listProblem === null && games?.length === 0 && <p className="quiet">{t.none}</p>}
      <ul className="games">
        {games?.map((game) => {
          const hasTrouble = problem?.gameId === game.id && problem.why !== 'openElsewhere';
          return (
            <Game
              // Shown anew, so that it opens, when one of its saves turns out bad.
              key={hasTrouble ? `${game.id}!` : game.id}
              game={game}
              saves={saves[game.id] ?? []}
              startsOpen={game.id === running || hasTrouble}
            />
          );
        })}
      </ul>
    </>
  );
}
