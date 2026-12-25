import { useMemo, useState } from 'react';
import { founding } from '../../../i18n/founding';
import { fill } from '../../../i18n/it';
import type { LayeredLogo } from '../../../logos/v2/model';
import { LogoDialog } from '../LogoDialog';
import { PROPOSALS } from './draft';
import type { Draft } from './draft';
import type { LogoKit } from './useLogoKit';

const t = founding.logo;
/** The side of a proposal, in pixels. */
const SIDE = 96;

const isSame = (a: LayeredLogo, b: LayeredLogo) => JSON.stringify(a) === JSON.stringify(b);

interface Props {
  draft: Draft;
  /** Without the spaces around it. */
  name: string;
  sectorId: string;
  seed: number;
  /** The one of the company as things are. */
  shown: LayeredLogo;
  kit: LogoKit;
  onChange(part: Partial<Draft>): void;
}

export function LogoStep({ draft, name, sectorId, seed, shown, kit, onChange }: Props) {
  const { page, chosen } = draft;
  const [opened, setOpened] = useState<'draw' | 'describe' | null>(null);
  const { generateLogo, LayeredMark } = kit;
  const proposals = useMemo(
    () => Array.from({ length: PROPOSALS }, (_, i) => generateLogo(seed, page * PROPOSALS + i, name, sectorId)),
    [generateLogo, seed, page, name, sectorId],
  );
  const choose = (logo: LayeredLogo) => onChange({ chosen: { logo, name } });
  // One drawn by hand, or chosen among others, takes the first place.
  const isOutside = chosen !== null && !proposals.some((logo) => isSame(logo, chosen.logo));
  const options = isOutside
    ? [{ label: t.mine, logo: chosen.logo }, ...proposals.slice(0, -1).map((logo, i) => ({ label: fill(t.option, { n: String(i + 1) }), logo }))]
    : proposals.map((logo, i) => ({ label: fill(t.option, { n: String(i + 1) }), logo }));
  const at = options.findIndex(({ logo }) => isSame(logo, shown));
  return (
    <>
      {chosen !== null && chosen.name !== name && (
        <div className="found-renamed" role="group" aria-labelledby="found-renamed">
          <p id="found-renamed">{fill(t.renamed, { name, old: chosen.name })}</p>
          <button type="button" className="control" onClick={() => choose(chosen.logo)}>{t.keep}</button>
          <button type="button" className="control" onClick={() => onChange({ chosen: null, page: 0 })}>{t.redo}</button>
        </div>
      )}
      <div className="found-row">
        <p className="quiet">{fill(t.lead, { name })}</p>
        <button type="button" className="control" onClick={() => onChange({ page: page + 1 })}>{t.others}</button>
      </div>
      <fieldset className="found-set">
        <legend className="found-unseen">{t.legend}</legend>
        <div className="found-logos">
          {options.map(({ label, logo }, i) => (
            <label key={label} className={i === at ? 'found-card chosen' : 'found-card'}>
              <input type="radio" name="found-logo" aria-label={label} checked={i === at} onChange={() => choose(logo)} />
              <LayeredMark logo={logo} size={SIDE} />
              {isOutside && i === 0 && <span className="quiet" aria-hidden="true">{label}</span>}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="found-ways">
        <button type="button" className="found-way" onClick={() => setOpened('draw')}>
          <strong>{t.draw}</strong>
          <span className="quiet">{t.drawHelp}</span>
        </button>
        <button type="button" className="found-way" onClick={() => setOpened('describe')}>
          <strong>{t.describe}</strong>
          <span className="quiet">{t.describeHelp}</span>
        </button>
      </div>
      {opened !== null && (
        <LogoDialog
          company={name}
          sector={sectorId}
          initial={shown}
          startWith={opened}
          onSave={(logo) => {
            choose(logo);
            setOpened(null);
          }}
          onCancel={() => setOpened(null)}
        />
      )}
    </>
  );
}
