import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import type { PlayerSetup } from '../../engine/types';
import { fmtMoney } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { AGE, START_OPTIONS } from '../../worker/starts';
import type { StartOption } from '../../worker/starts';
import type { PackMeta } from '../../storage/packs';
import { PackError } from '../../storage/realPack';
import { LifeLines } from '../components/LifeLines';
import { packProblem, WorldChoice } from '../components/RealWorlds';
import { Segmented } from '../components/Segmented';
import { useLibrary } from '../library';
import { usePacks } from '../packs';
import { refusalOf } from '../refusals';
import { useStore } from '../store';

const t = it.newGame;
const MAX_RANDOM_SEED = 1_000_000;
const randomSeed = () => String(Math.floor(Math.random() * MAX_RANDOM_SEED));

/** The frame of what comes before a game, or after it. */
export function Opening({ wide = false, children }: { wide?: boolean; children: ReactNode }) {
  return (
    <main className="opening">
      <LifeLines />
      <div className={wide ? 'opening-panel wide' : 'opening-panel'}>{children}</div>
    </main>
  );
}

/** The character as it is being written. */
interface Draft {
  firstName: string;
  lastName: string;
  sex: PlayerSetup['sex'] | '';
  age: string;
  start: PlayerSetup['start'];
}

const NOBODY: Draft = { firstName: '', lastName: '', sex: '', age: '30', start: 'medium' };

const hasName = (d: Draft) => d.firstName.trim() !== '' && d.lastName.trim() !== '';
const hasAge = (d: Draft) =>
  /^\d{2}$/.test(d.age.trim()) && Number(d.age) >= AGE.min && Number(d.age) <= AGE.max;

/** Null while something is missing. */
function setupOf(d: Draft): PlayerSetup | null {
  if (d.sex === '' || !hasName(d) || !hasAge(d)) return null;
  const { sex, start } = d;
  return { firstName: d.firstName.trim(), lastName: d.lastName.trim(), sex, age: Number(d.age), start };
}

function StartCard({ option, chosen, disabled, onChoose }: {
  option: StartOption;
  chosen: boolean;
  disabled: boolean;
  onChoose(): void;
}) {
  const { start, cash, salaryM, livingM } = option;
  const { name, difficulty } = t.starts[start];
  const monthly = (amount: number) => fill(t.perMonth, { amount: fmtMoney(amount) });
  return (
    <label className={chosen ? 'start chosen' : 'start'} data-testid={`start-${start}`}>
      <input
        type="radio"
        name="start"
        value={start}
        checked={chosen}
        disabled={disabled}
        onChange={onChoose}
      />
      <span className="start-head">
        <strong>{name}</strong>
        <span className={`difficulty difficulty-${start}`}>{difficulty}</span>
      </span>
      <span className="start-cash num">{fmtMoney(cash)}</span>
      <span className="start-line">
        {t.startSalary} <span className="num">{salaryM === 0 ? t.noSalary : monthly(salaryM)}</span>
      </span>
      <span className="start-line">
        {t.startLiving} <span className="num">{monthly(livingM)}</span>
      </span>
    </label>
  );
}

interface CharacterProps {
  draft: Draft;
  /** Whether to say what is missing: not before the player has tried to start. */
  strict: boolean;
  disabled: boolean;
  onChange(change: Partial<Draft>): void;
}

function CharacterForm({ draft, strict, disabled, onChange }: CharacterProps) {
  const badAge = !hasAge(draft) && (strict || draft.age.trim().length >= 2);
  const problems = [
    strict && !hasName(draft) && t.missingName,
    strict && draft.sex === '' && t.missingSex,
    badAge && fill(t.badAge, { min: String(AGE.min), max: String(AGE.max) }),
  ].filter((p) => p !== false);
  const field = (key: 'firstName' | 'lastName') => (
    <label className="field">
      {t[key]}
      <input
        value={draft[key]}
        maxLength={30}
        autoComplete="off"
        autoFocus={key === 'firstName'}
        disabled={disabled}
        aria-invalid={strict && draft[key].trim() === ''}
        onChange={(e) => onChange({ [key]: e.target.value })}
      />
    </label>
  );
  return (
    <>
      <div className="fields person">
        {field('firstName')}
        {field('lastName')}
        <div className="field">
          <span>{t.sex}</span>
          <Segmented
            label={t.sex}
            options={[
              { value: 'f', label: t.sexes.f },
              { value: 'm', label: t.sexes.m },
            ]}
            value={draft.sex}
            onChange={(sex) => !disabled && onChange({ sex })}
          />
        </div>
        <label className="field">
          {t.age}
          <input
            className="num"
            inputMode="numeric"
            value={draft.age}
            maxLength={2}
            disabled={disabled}
            aria-invalid={badAge}
            onChange={(e) => onChange({ age: e.target.value })}
          />
        </label>
      </div>
      {problems.length > 0 && (
        <p className="help error" role="alert">
          {problems.join(' ')}
        </p>
      )}
      <fieldset className="starts">
        <legend>{t.startLabel}</legend>
        {START_OPTIONS.map((option) => (
          <StartCard
            key={option.start}
            option={option}
            chosen={draft.start === option.start}
            disabled={disabled}
            onChoose={() => onChange({ start: option.start })}
          />
        ))}
      </fieldset>
    </>
  );
}

const MODES = [
  { value: 'play', label: t.play },
  { value: 'observe', label: t.observe },
];

/** Two steps: the world, then who the player is in it. Whatever has been written stays when going back and forth. */
export function NewGame() {
  const startGame = useStore((s) => s.startGame);
  const go = useStore((s) => s.go);
  const hasGames = useLibrary((s) => (s.games?.length ?? 0) > 0);
  const [mode, setMode] = useState('play');
  const [name, setName] = useState<string>(t.defaultName);
  const [seed, setSeed] = useState(randomSeed);
  const [draft, setDraft] = useState(NOBODY);
  const [strict, setStrict] = useState(false);
  const [creating, setCreating] = useState(false);
  const [step, setStep] = useState<'world' | 'character'>('world');
  const shelf = usePacks();
  /** Null for the invented one. */
  const [world, setWorld] = useState<PackMeta | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const validSeed = /^\d{1,9}$/.test(seed.trim());
  const isPlaying = mode === 'play';

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const player = isPlaying ? setupOf(draft) : null;
    setStrict(true);
    if (!validSeed || creating || (isPlaying && player === null)) return;
    setCreating(true);
    setFailure(null);
    try {
      await startGame(name.trim() || t.defaultName, Number(seed), player, world?.id);
    } catch (error) {
      if (error instanceof PackError) setFailure(error.code === 'missing' ? it.worlds.gone : packProblem(error));
      else setFailure(refusalOf(error) === 'tooManyGames' ? it.errors.tooManyGames : t.failed);
      setCreating(false);
    }
  };

  if (step === 'world') {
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
          onNext={() => {
            setFailure(null);
            setStep('character');
          }}
          onLeave={hasGames ? () => go('title') : undefined}
        />
      </Opening>
    );
  }
  return (
    <Opening wide>
      <div className="opening-head">
        <h1>{t.title}</h1>
        <p className="quiet">{t.steps.character}</p>
        <Segmented label={t.mode} options={MODES} value={mode} onChange={(m) => !creating && setMode(m)} />
      </div>
      <p className="world-chosen" data-testid="world-chosen">
        {t.world} <strong>{world === null ? it.worlds.invented : world.title}</strong>
        <button type="button" className="plain" disabled={creating} onClick={() => setStep('world')}>
          {t.changeWorld}
        </button>
      </p>
      <form onSubmit={onSubmit}>
        {isPlaying ? (
          <CharacterForm
            draft={draft}
            strict={strict}
            disabled={creating}
            onChange={(change) => setDraft({ ...draft, ...change })}
          />
        ) : (
          <p className="observe-help">{t.observeHelp}</p>
        )}
        <div className="fields world">
          <label className="field">
            {t.name}
            <input
              value={name}
              maxLength={40}
              disabled={creating}
              autoFocus={!isPlaying}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <div className="field">
            <label htmlFor="game-seed">{t.seed}</label>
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
                {t.reroll}
              </button>
            </div>
            <p id="game-seed-help" className={validSeed ? 'help' : 'help error'}>
              {validSeed ? t.seedHelp : t.seedError}
            </p>
          </div>
        </div>
        <div className="opening-foot">
          <button type="submit" className="primary" disabled={creating || !validSeed}>
            {creating ? t.creating : t.start}
          </button>
          <p className="no-saves">{t.autosave}</p>
        </div>
        {failure !== null && (
          <p className="help error" role="alert">
            {failure}
          </p>
        )}
      </form>
    </Opening>
  );
}
