/** Real names and logos in a game: choosing the file they come from, and saying what is real and what is not. */
import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import type { Id } from '../../engine/types';
import { fmtDate, fmtNumber } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { listPacks, removePack } from '../../storage/packs';
import type { PackMeta } from '../../storage/packs';
import { PackError } from '../../storage/realPack';
import { forgetLogos, loadPack } from '../packs';
import { useStore } from '../store';

const t = it.realNames;

/** What is wrong with a file, and where. */
export function packProblem(error: unknown): string {
  if (!(error instanceof PackError)) return t.problems.unavailable;
  if (error.code !== 'invalid') return t.problems[error.code];
  return fill(t.problems.invalid, { where: error.detail });
}

interface Props {
  /** The id of the pack in use; null for the invented names. */
  value: string | null;
  disabled: boolean;
  onChange(packId: string | null): void;
  /** While a file is being read. */
  onBusy(busy: boolean): void;
}

export function RealNamesChoice({ value, disabled, onChange, onBusy }: Props) {
  const input = useRef<HTMLInputElement>(null);
  /** Null until read. */
  const [packs, setPacks] = useState<PackMeta[] | null>(null);
  const [reading, setReading] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    // Without storage there are no packs; it is said to whoever loads one.
    listPacks().then(setPacks, () => setPacks([]));
  }, []);

  const chosen = packs?.find((p) => p.id === value);
  const isBlocked = disabled || reading || packs === null;

  const onToggle = (on: boolean) => {
    setProblem(null);
    if (!on) onChange(null);
    else if (packs !== null && packs.length > 0) onChange(packs[0]!.id);
    else input.current?.click();
  };
  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // So that the same file can be chosen again.
    e.target.value = '';
    if (file === undefined) return;
    setReading(true);
    onBusy(true);
    setProblem(null);
    try {
      const { id } = await loadPack(file);
      setPacks(await listPacks());
      onChange(id);
    } catch (error) {
      console.warn(error);
      setProblem(packProblem(error));
    } finally {
      setReading(false);
      onBusy(false);
    }
  };
  const onRemove = async () => {
    if (chosen === undefined) return;
    try {
      await removePack(chosen.id);
      forgetLogos();
      onChange(null);
      setPacks(await listPacks());
    } catch (error) {
      setProblem(packProblem(error));
    }
  };

  return (
    <div className="real-names" role="group" aria-label={t.use}>
      <div className="real-names-line">
        <label>
          <input type="checkbox" checked={value !== null} disabled={isBlocked} onChange={(e) => onToggle(e.target.checked)} />
          {t.use}
        </label>
        {value !== null && packs !== null && packs.length > 1 && (
          <select aria-label={t.which} value={value} disabled={isBlocked} onChange={(e) => onChange(e.target.value)}>
            {packs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        )}
        <span className="real-names-buttons">
          <button type="button" className="control" disabled={isBlocked} onClick={() => input.current?.click()}>
            {reading ? t.reading : packs !== null && packs.length > 0 ? t.loadOther : t.load}
          </button>
          {chosen !== undefined && (
            <button type="button" className="control" disabled={isBlocked} title={t.removeHelp} onClick={() => void onRemove()}>
              {t.remove}
            </button>
          )}
        </span>
        <input
          ref={input}
          type="file"
          hidden
          accept=".zip,application/zip"
          aria-label={t.load}
          data-testid="pack-file"
          onChange={(e) => void onFile(e)}
        />
      </div>
      {chosen !== undefined ? (
        <div data-testid="pack-chosen">
          <p>
            <strong>{chosen.title}</strong>{' '}
            <span className="quiet num">
              {fill(chosen.logosLeftOut > 0 ? t.countsWithoutSome : t.counts, {
                companies: fmtNumber(chosen.companies), people: fmtNumber(chosen.people), logos: fmtNumber(chosen.logos),
                date: fmtDate(chosen.createdOn), out: fmtNumber(chosen.logosLeftOut),
              })}
            </span>
          </p>
          <p className="quiet">
            {t.truth} {t.howMany}
          </p>
        </div>
      ) : (
        <p className="quiet">{t.help}</p>
      )}
      {problem !== null && (
        <p className="help error" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}

/** On the page of a company with a real name: what is real of it, and why its logo may be missing. */
export function RealCompanyNote({ id }: { id: Id }) {
  const identities = useStore((s) => s.identities);
  const isReal = identities !== null && Object.hasOwn(identities.logos, id);
  const packId = isReal ? identities.packId : null;
  const [isHere, setIsHere] = useState(true);
  useEffect(() => {
    if (packId === null) return;
    let current = true;
    const tell = (here: boolean) => current && setIsHere(here);
    listPacks().then((packs) => tell(packs.some((p) => p.id === packId)), () => tell(false));
    return () => {
      current = false;
    };
  }, [packId]);
  if (!isReal) return null;
  return (
    <p className="quiet real-note" data-testid="real-company">
      {t.truth} {!isHere && fill(t.packMissing, { title: identities.title })}
    </p>
  );
}

/** On the card of a character with the name of a real person. */
export function RealPersonNote({ id }: { id: Id }) {
  const isReal = useStore((s) => s.identities?.personIds.includes(id) === true);
  return isReal ? (
    <p className="quiet real-note" data-testid="real-person">
      {t.person}
    </p>
  ) : null;
}
