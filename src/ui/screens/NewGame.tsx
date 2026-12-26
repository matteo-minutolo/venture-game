import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { PlayerSetup } from '../../engine/types';
import { creation } from '../../i18n/creation';
import { it } from '../../i18n/it';
import type { PackMeta } from '../../storage/packs';
import { PackError } from '../../storage/realPack';
import type { Kept } from '../components/creation/draft';
import { late } from '../components/late';
import { LifeLines } from '../components/LifeLines';
import { packProblem, WorldChoice } from '../components/RealWorlds';
import { Segmented } from '../components/Segmented';
import { useLibrary } from '../library';
import { usePacks } from '../packs';
import { refusalOf } from '../refusals';
import { useStore } from '../store';
import { characterKeeps, newGameKeeps } from '../tabKeeps';

const t = it.newGame;
const MAX_RANDOM_SEED = 1_000_000;
const randomSeed = () => String(Math.floor(Math.random() * MAX_RANDOM_SEED));

/** With the faces and the names: a part of the game of its own, which comes while the world is being chosen. */
export const useCreation = late(async () => (await import('../components/creation/Creation')).Creation);

/** The frame of what comes before a game, or after it. */
export function Opening({ wide = false, children }: { wide?: boolean; children: ReactNode }) {
  return (
    <main className="opening">
      <LifeLines />
      <div className={wide ? 'opening-panel wide' : 'opening-panel'}>{children}</div>
    </main>
  );
}

const MODES = [
  { value: 'play', label: t.play },
  { value: 'observe', label: t.observe },
];

interface WorldFields { name: string; seed: string; mode: string }

function AboutTheWorld({ fields: { name, seed, mode }, disabled, onChange }: { fields: WorldFields; disabled: boolean; onChange(part: Partial<WorldFields>): void }) {
  const isValid = isSeed(seed);
  return (
    <>
      <div className="fields world">
        <label className="field">
          {t.name}
          <input value={name} maxLength={40} disabled={disabled} onChange={(e) => onChange({ name: e.target.value })} />
        </label>
        <div className="field">
          <label htmlFor="game-seed">{t.seed}</label>
          <div className="seed">
            <input
              id="game-seed" className="num" inputMode="numeric" value={seed} disabled={disabled} aria-invalid={!isValid}
              aria-describedby="game-seed-help" onChange={(e) => onChange({ seed: e.target.value })}
            />
            <button type="button" className="control" disabled={disabled} onClick={() => onChange({ seed: randomSeed() })}>{t.reroll}</button>
          </div>
          <p id="game-seed-help" className={isValid ? 'help' : 'help error'}>{isValid ? t.seedHelp : t.seedError}</p>
        </div>
      </div>
      <div className="game-mode">
        <Segmented label={t.mode} options={MODES} value={mode} onChange={(to) => !disabled && onChange({ mode: to })} />
        <p className="quiet">{mode === 'play' ? t.playHelp : t.observeHelp}</p>
      </div>
    </>
  );
}

const isSeed = (seed: string) => /^\d{1,9}$/.test(seed.trim());

/** The world first, then who the player is in it. Whatever has been chosen stays when going back and forth. */
export function NewGame() {
  const startGame = useStore((s) => s.startGame);
  const go = useStore((s) => s.go);
  const hasGames = useLibrary((s) => (s.games?.length ?? 0) > 0);
  const Creation = useCreation();
  const [fields, setFields] = useState<WorldFields>(() => newGameKeeps.get() ?? { name: t.defaultName, seed: randomSeed(), mode: 'play' });
  const [isStarting, setStarting] = useState(false);
  const [step, setStep] = useState<'world' | 'character'>('world');
  const [kept] = useState<Kept>(() => ({ draft: null }));
  const shelf = usePacks();
  /** Null for the invented one. */
  const [world, setWorld] = useState<PackMeta | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const sending = useRef(false);

  const start = async (player: PlayerSetup | null) => {
    if (sending.current) return;
    sending.current = true;
    setStarting(true);
    setFailure(null);
    try {
      await startGame(fields.name.trim() || t.defaultName, Number(fields.seed), player, world?.id);
      newGameKeeps.drop();
      characterKeeps.drop();
    } catch (error) {
      if (error instanceof PackError) shelf.refresh();
      if (error instanceof PackError) setFailure(error.code === 'missing' ? it.worlds.gone : packProblem(error));
      else setFailure(refusalOf(error) === 'tooManyGames' ? it.errors.tooManyGames : t.failed);
      sending.current = false;
      setStarting(false);
    }
  };

  if (step === 'world') {
    const isWatching = fields.mode === 'observe';
    return (
      <Opening wide>
        <div className="opening-head">
          <h1>{t.title}</h1>
          <p className="quiet">{t.steps.world}</p>
        </div>
        <WorldChoice
          shelf={shelf}
          value={world}
          onChange={setWorld}
          next={isStarting ? t.creating : isWatching ? t.start : it.worlds.next}
          disabled={isStarting || !isSeed(fields.seed)}
          onNext={() => {
            setFailure(null);
            if (isWatching) void start(null);
            else {
              newGameKeeps.put(fields);
              setStep('character');
            }
          }}
          onLeave={hasGames ? () => go('title') : undefined}
        >
          <AboutTheWorld fields={fields} disabled={isStarting} onChange={(part) => {
            const now = { ...fields, ...part };
            newGameKeeps.put(now);
            setFields(now);
          }} />
          {failure !== null && <p className="help error" role="alert">{failure}</p>}
        </WorldChoice>
      </Opening>
    );
  }
  const chosen = (
    <p className="world-chosen" data-testid="world-chosen">
      {t.world} <strong>{world === null ? it.worlds.invented : world.title}</strong>
      <button type="button" className="plain" disabled={isStarting} onClick={() => setStep('world')}>
        {t.changeWorld}
      </button>
    </p>
  );
  if (Creation === null) {
    return (
      <Opening>
        <h1>{creation.title}</h1>
        {chosen}
        <p className="quiet" role="status">{creation.loading}</p>
      </Opening>
    );
  }
  return <Creation kept={kept} world={chosen} isStarting={isStarting} failure={failure} onStart={(setup) => void start(setup)} />;
}
