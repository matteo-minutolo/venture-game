import { useMemo, useState } from 'react';
import { founding } from '../../../i18n/founding';
import { fill, it } from '../../../i18n/it';
import type { LayeredLogo } from '../../../logos/v2/model';
import { LogoDialog } from '../LogoDialog';
import { isForAnother, PROPOSALS } from './draft';
import type { Draft } from './draft';
import type { LogoKit } from './useLogoKit';

const t = founding.logo;
/** The side of a proposal, in pixels. */
const SIDE = 96;

const isSame = (a: LayeredLogo, b: LayeredLogo) => JSON.stringify(a) === JSON.stringify(b);

/** What of a draft the choice of a logo is made of: the same for a company and for a holding. */
export type LogoDraft = Pick<Draft, 'page' | 'chosen' | 'mine' | 'earlier'>;

interface Props {
  draft: LogoDraft;
  /** Without the spaces around it. */
  name: string;
  sectorId: string;
  seed: number;
  /** The one of the company as things are. */
  shown: LayeredLogo;
  kit: LogoKit;
  onChange(part: Partial<LogoDraft>): void;
}

export function LogoStep({ draft, name, sectorId, seed, shown, kit, onChange }: Props) {
  const { page, chosen, mine, earlier } = draft;
  const [opened, setOpened] = useState<'draw' | 'describe' | null>(null);
  const { generateLogo, LayeredMark } = kit;
  const proposals = useMemo(
    () => Array.from({ length: PROPOSALS }, (_, i) => generateLogo(seed, page * PROPOSALS + i, name, sectorId)),
    [generateLogo, seed, page, name, sectorId],
  );
  const isOneOf = (logo: LayeredLogo, others: (LayeredLogo | null)[]) => others.some((other) => other !== null && isSame(logo, other));
  // Whatever is chosen stays on show: also one of proposals that have given way to others.
  const kept = chosen !== null && !isOneOf(chosen.logo, [mine, ...proposals]) ? chosen.logo : earlier;
  const own = [
    ...(mine === null ? [] : [{ label: t.mine, logo: mine, isOwn: true }]),
    ...(kept === null ? [] : [{ label: t.earlier, logo: kept, isOwn: true }]),
  ];
  const options = [
    ...own,
    ...proposals.slice(0, PROPOSALS - own.length).map((logo, i) => ({ label: fill(t.option, { n: String(i + 1) }), logo, isOwn: false })),
  ];
  const choose = (logo: LayeredLogo) => onChange({ chosen: { logo, name, sectorId }, earlier: kept });
  /** The one on show counts as chosen, even if nothing was ever pressed: it is what the player is leaving behind. */
  const askOthers = () => onChange({
    page: page + 1, chosen: chosen ?? { logo: shown, name, sectorId }, earlier: isOneOf(shown, [mine]) ? kept : shown,
  });
  const at = options.findIndex(({ logo }) => isSame(logo, shown));
  return (
    <>
      {chosen !== null && isForAnother(chosen, name, sectorId) && (
        <div className="found-renamed" role="group" aria-labelledby="found-renamed">
          <p id="found-renamed">
            {chosen.name !== name ? fill(t.renamed, { name, old: chosen.name })
              : fill(t.otherSector, { sector: it.sector[sectorId] ?? sectorId, old: it.sector[chosen.sectorId] ?? chosen.sectorId })}
          </p>
          <button type="button" className="control" onClick={() => choose(chosen.logo)}>{t.keep}</button>
          <button type="button" className="control" onClick={() => onChange({ chosen: null, earlier: null, page: 0 })}>{t.redo}</button>
        </div>
      )}
      <div className="found-row">
        <p className="quiet">{fill(t.lead, { name })}</p>
        <button type="button" className="control" onClick={askOthers}>{t.others}</button>
      </div>
      <fieldset className="found-set">
        <legend className="found-unseen">{t.legend}</legend>
        <div className="found-logos">
          {options.map(({ label, logo, isOwn }, i) => (
            <label key={label} className={i === at ? 'found-card chosen' : 'found-card'}>
              <input type="radio" name="found-logo" aria-label={label} checked={i === at} onChange={() => choose(logo)} />
              <LayeredMark logo={logo} size={SIDE} />
              {isOwn && <span className="quiet" aria-hidden="true">{label}</span>}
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
            // Taken as it was, it is not one of theirs.
            if (!isSame(logo, shown)) onChange({ mine: logo, chosen: { logo, name, sectorId }, earlier: kept });
            else choose(logo);
            setOpened(null);
          }}
          onCancel={() => setOpened(null)}
        />
      )}
    </>
  );
}
