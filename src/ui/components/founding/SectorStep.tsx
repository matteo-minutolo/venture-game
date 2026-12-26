import { useId } from 'react';
import type { FoundingSector, FoundingView } from '../../../engine/viewTypes';
import { fmtHeld, fmtMoney } from '../../../i18n/format';
import { founding } from '../../../i18n/founding';
import { fill, it } from '../../../i18n/it';
import { PhaseTag, SectorTag } from '../Tags';
import type { Draft } from './draft';

const t = founding.sector;
/** As many as the game takes for a name. */
const NAME_MOST = 32;
/** How many more than that may be written, to be told that they are too many rather than find some missing. */
const NAME_SLACK = 200;
const DAYS_A_YEAR = 365.25;
const DAYS_A_MONTH = 31;

function experienceText(years: number): string | null {
  if (years <= 0) return null;
  const days = Math.round(years * DAYS_A_YEAR);
  return fill(t.experience, { time: days < DAYS_A_MONTH ? t.lessThanMonth : fmtHeld(days) });
}

function SectorCard({ sector, cash, isChosen, onChoose }: {
  sector: FoundingSector; cash: number; isChosen: boolean; onChoose(): void;
}) {
  const short = sector.minCapital - cash;
  const experience = experienceText(sector.experienceYears);
  const className = `found-card found-sector${isChosen ? ' chosen' : ''}${short > 0 ? ' out-of-reach' : ''}`;
  return (
    <label className={className}>
      <input type="radio" name="found-sector" checked={isChosen} disabled={short > 0} onChange={onChoose} />
      <strong><SectorTag sectorId={sector.id} /></strong>
      <span className="num">{fill(t.from, { amount: fmtMoney(sector.minCapital) })}</span>
      {/* Of one that cannot be chosen, what is missing is all there is to know. */}
      {short > 0 ? <span className="loss num">{fill(t.short, { amount: fmtMoney(short) })}</span> : (
        <>
          {sector.phase === null ? <span /> : <PhaseTag phase={sector.phase} />}
          {experience !== null && <span className="gain num">{experience}</span>}
        </>
      )}
    </label>
  );
}

interface Props {
  view: FoundingView;
  draft: Draft;
  /** Of the name as written now: null while it is being checked, or nothing is written. */
  nameState: 'free' | 'invalidName' | 'nameTaken' | null;
  onChange(part: Partial<Draft>): void;
  onNext(): void;
}

export function SectorStep({ view, draft, nameState, onChange, onNext }: Props) {
  const id = useId();
  // The first letters are not a mistake yet.
  const isTooLong = draft.name.trim().length > NAME_MOST;
  const problem = isTooLong ? fill(t.tooLong, { most: String(NAME_MOST), now: String(draft.name.trim().length) }) : nameState === null || nameState === 'free' || draft.name.trim().length < 2 ? null : it.errors[nameState];
  return (
    <>
      <div className="found-name">
        <label htmlFor={id}>{t.name}</label>
        <input
          id={id}
          value={draft.name}
          maxLength={NAME_MOST + NAME_SLACK}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={problem !== null}
          aria-describedby={`${id}-note`}
          onChange={(e) => onChange({ name: e.target.value })}
          onKeyDown={(e) => e.key === 'Enter' && onNext()}
        />
        <p id={`${id}-note`} role="status" className={problem !== null ? 'loss' : nameState === 'free' ? 'gain' : 'quiet'}>
          {problem ?? (nameState === 'free' ? t.free : '')}
        </p>
      </div>
      <fieldset className="found-set">
        <legend>{t.legend} <span className="quiet">{t.help}</span></legend>
        <div className="found-sectors">
          {view.sectors.map((sector) => (
            <SectorCard
              key={sector.id}
              sector={sector}
              cash={view.cash}
              isChosen={sector.id === draft.sectorId}
              onChoose={() => onChange({ sectorId: sector.id })}
            />
          ))}
        </div>
      </fieldset>
    </>
  );
}
