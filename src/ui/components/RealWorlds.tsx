/** The worlds a game can begin from: choosing one for a new game, and keeping the files of the real ones. */
import { useEffect, useRef } from 'react';
import type { ChangeEvent, FormEvent, ReactNode } from 'react';
import { fmtDate, fmtNumber } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import type { PackMeta } from '../../storage/packs';
import { PackError } from '../../storage/realPack';
import { usePacks } from '../packs';
import type { PackShelf } from '../packs';

const t = it.worlds;

/** What is wrong with a file, and where. */
export function packProblem(error: unknown): string {
  if (!(error instanceof PackError)) return t.problems.unavailable;
  if (error.code !== 'invalid') return t.problems[error.code];
  return fill(t.problems.invalid, { where: error.detail });
}

function valuesOf(known: Record<string, number>, all: number, words: { none: string; one: string; many: string }): string[] {
  return Object.entries(known).map(([key, n]) =>
    fill(n === 0 ? words.none : n === 1 ? words.one : words.many, {
      value: t.value[key as keyof typeof t.value], n: fmtNumber(n), all: fmtNumber(all),
    }));
}

/** What is in the file, and what the game makes of it for now. */
function Contents({ pack }: { pack: PackMeta }) {
  const { companies, people, logos, logosLeftOut, known, createdOn } = pack;
  const values = [...valuesOf(known.companies, companies, t.ofCompanies), ...valuesOf(known.people, people, t.ofPeople)];
  return (
    <>
      <p className="num">
        {fill(logosLeftOut === 0 ? t.counts : logosLeftOut === 1 ? t.countsWithoutOne : t.countsWithoutSome, {
          companies: fmtNumber(companies), people: fmtNumber(people), logos: fmtNumber(logos), out: fmtNumber(logosLeftOut),
          date: fmtDate(createdOn),
        })}
      </p>
      <p className="num">
        {t.values} {values.join(' · ')}.
      </p>
    </>
  );
}

/** A button that asks for a file. */
function FileButton({ className, label, testId, disabled, onFile, children }: {
  className: string;
  label?: string;
  testId: string;
  disabled: boolean;
  onFile(file: File): void;
  children: ReactNode;
}) {
  const input = useRef<HTMLInputElement>(null);
  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // So that the same file can be chosen again.
    e.target.value = '';
    if (file !== undefined) onFile(file);
  };
  return (
    <>
      <button type="button" className={className} aria-label={label} disabled={disabled} onClick={() => input.current?.click()}>
        {children}
      </button>
      <input ref={input} type="file" hidden accept=".zip,application/zip" data-testid={testId} onChange={onChange} />
    </>
  );
}

interface CardProps {
  pack: PackMeta;
  disabled: boolean;
  /** The name of the world, or the choice of it. */
  title: ReactNode;
  chosen?: boolean;
  onReplace(file: File): void;
  onRemove(): void;
  children?: ReactNode;
}

function WorldCard({ pack, disabled, title, chosen = false, onReplace, onRemove, children }: CardProps) {
  return (
    <div className={chosen ? 'world-card chosen' : 'world-card'} data-testid="world">
      {title}
      <div className="world-buttons">
        <FileButton
          className="plain" label={fill(t.replaceThis, { title: pack.title })} testId="replace-file" disabled={disabled} onFile={onReplace}
        >
          {t.replace}
        </FileButton>
        <button type="button" className="plain" aria-label={fill(t.removeThis, { title: pack.title })} disabled={disabled} onClick={onRemove}>
          {t.remove}
        </button>
      </div>
      <Contents pack={pack} />
      {children}
    </div>
  );
}

function LoadFile({ shelf, onFile }: { shelf: PackShelf; onFile(file: File): void }) {
  const { packs, reading, drawn, problem } = shelf;
  const progress = drawn === 0 ? t.reading : fill(t.readingLogos, { n: fmtNumber(drawn) });
  return (
    <>
      <div className="world-load">
        <FileButton className="control" testId="pack-file" disabled={reading || packs === null} onFile={onFile}>
          {t.load}
        </FileButton>
        <p role="status">{reading ? progress : t.loadHelp}</p>
      </div>
      {problem !== null && (
        <p className="help error worlds-problem" role="alert">
          {packProblem(problem)}
        </p>
      )}
    </>
  );
}

/** The first step of a new game. A real world is loaded, checked and stored here: the next step only needs to know which. */
export function WorldChoice({ shelf, value, onChange, onNext, onLeave, next = t.next, disabled = false, children }: {
  /** Kept by whoever shows this, so that coming back finds the list there. */
  shelf: PackShelf;
  /** Null for the invented one. */
  value: PackMeta | null;
  onChange(pack: PackMeta | null): void;
  onNext(): void;
  /** Goes back to the games, if there are any. */
  onLeave?(): void;
  /** What going on is called. */
  next?: string;
  disabled?: boolean;
  /** What else is asked of the world. */
  children?: ReactNode;
}) {
  const { packs, reading, refresh } = shelf;
  useEffect(refresh, [refresh]);
  const form = useRef<HTMLFormElement>(null);
  const isGone = value !== null && packs !== null && !packs.some((p) => p.id === value.id);
  const chosenId = isGone ? null : (value?.id ?? null);
  // It may have been removed since, here or in another tab.
  useEffect(() => {
    if (isGone && !reading) onChange(null);
  }, [isGone, reading, onChange]);
  // From the choice the arrows change it and Enter goes on. Also after a world has come or gone with what was pressed for it.
  useEffect(() => {
    if (!reading) form.current?.querySelector<HTMLInputElement>('input:checked')?.focus();
  }, [chosenId, reading]);

  const onFile = async (file: File, old?: PackMeta) => {
    const loaded = await shelf.load(file, old);
    if (loaded !== null) onChange(loaded);
  };
  const onRemove = async (pack: PackMeta) => {
    if ((await shelf.remove(pack)) && pack.id === chosenId) onChange(null);
  };
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!reading && !disabled) onNext();
  };
  const choice = (pack: PackMeta | null, title: string) => (
    <label>
      <input
        type="radio" name="world" checked={chosenId === (pack?.id ?? null)} disabled={reading} onChange={() => onChange(pack)}
      />
      {title}
    </label>
  );
  return (
    <form ref={form} onSubmit={onSubmit}>
      <fieldset className="worlds">
        <legend>{t.choose}</legend>
        <div className="world-list">
          <div className={chosenId === null ? 'world-card chosen' : 'world-card'}>
            {choice(null, t.invented)}
            <p>{t.inventedHelp}</p>
          </div>
          {packs?.map((pack) => (
            <WorldCard
              key={pack.id}
              pack={pack}
              disabled={reading}
              title={choice(pack, pack.title)}
              chosen={pack.id === chosenId}
              onReplace={(file) => void onFile(file, pack)}
              onRemove={() => void onRemove(pack)}
            >
              {pack.id === chosenId && (
                <>
                  <p>
                    <strong>{t.notYet}</strong>
                  </p>
                  <p>
                    {it.realNames.truth} {t.howMany}
                  </p>
                </>
              )}
            </WorldCard>
          ))}
        </div>
      </fieldset>
      <LoadFile shelf={shelf} onFile={(file) => void onFile(file)} />
      {children}
      <div className="opening-foot">
        <button type="submit" className="primary" disabled={reading || disabled}>
          {next}
        </button>
        {onLeave !== undefined && (
          <button type="button" className="plain" disabled={reading} onClick={onLeave}>
            {it.games.back}
          </button>
        )}
      </div>
    </form>
  );
}

/** The real worlds among the games, to look after them without beginning one. */
export function WorldShelf() {
  const shelf = usePacks();
  const { packs, reading } = shelf;
  return (
    <section className="world-shelf" data-testid="world-shelf">
      <h2>{t.shelf}</h2>
      {packs?.length === 0 && <p className="quiet">{t.none}</p>}
      <div className="world-list">
        {packs?.map((pack) => (
          <WorldCard
            key={pack.id}
            pack={pack}
            disabled={reading}
            title={<strong>{pack.title}</strong>}
            onReplace={(file) => void shelf.load(file, pack)}
            onRemove={() => void shelf.remove(pack)}
          />
        ))}
      </div>
      <LoadFile shelf={shelf} onFile={(file) => void shelf.load(file)} />
      {packs !== null && packs.length > 0 && (
        <p className="quiet">
          {t.notYet} {t.removeHelp}
        </p>
      )}
    </section>
  );
}
