/** What the player may do in a company because they have founded it: change its logo, put more money in it, see the shares kept for executives, close it. */
import { useState } from 'react';
import type { CompanyRow, CompanyView, FoundedView } from '../../engine/viewTypes';
import { fmtEstimate, fmtShares, fmtStake } from '../../i18n/format';
import { founding } from '../../i18n/founding';
import { fill, it } from '../../i18n/it';
import type { LayeredLogo } from '../../logos/v2/model';
import { useStore } from '../store';
import { redText } from '../workWords';
import { AddMoney } from './AddMoney';
import { ProposalButton } from './ConfirmDialog';
import { useLogoKit } from './founding/useLogoKit';
import { LogoDialog } from './LogoDialog';
import { Panel } from './Panel';
import { FIRST_GENERATOR } from './CompanyMark';

const t = founding.desk;

/** Opens the editor on the logo there is. */
export function ChangeLogo({ row }: { row: CompanyRow }) {
  const run = useStore((s) => s.run);
  const tellDone = useStore((s) => s.tellDone);
  const seed = useStore((s) => s.marks?.seed);
  const saved = useStore((s) => s.marks?.byId.get(row.id)?.[2]);
  const { kit } = useLogoKit();
  const [initial, setInitial] = useState<LayeredLogo | null>(null);
  const [isRefused, setRefused] = useState(false);
  const { id, name, sectorId } = row;

  const open = () => {
    if (kit === null || seed === undefined) return;
    setRefused(false);
    setInitial((saved === undefined ? null : kit.readSavedLogo(saved)) ?? kit.companyLogo(seed, id, name, sectorId, FIRST_GENERATOR));
  };
  const save = async (logo: LayeredLogo) => {
    setInitial(null);
    const refusal = await run({ c: 'setLogo', companyId: id, logo: kit!.saveLogo(logo) });
    if (refusal === null) tellDone({ kind: 'done', text: t.logoDone });
    else setRefused(true);
  };
  return (
    <span className="change-logo">
      <button type="button" className="control" disabled={kit === null || seed === undefined} onClick={open}>{t.logo}</button>
      {isRefused && <span className="loss" role="alert">{t.logoRefused}</span>}
      {initial !== null && (
        <LogoDialog company={name} sector={sectorId} initial={initial} onSave={(logo) => void save(logo)} onCancel={() => setInitial(null)} />
      )}
    </span>
  );
}

/** Nothing where there is nothing to say: no shares are kept, no money may be added, and it is not theirs to close. */
export function FounderDesk({ row, view, founded: { addMoney, close, closeAsks, closeBlock, pool } }: { row: CompanyRow; view: CompanyView; founded: FoundedView }) {
  const tellDone = useStore((s) => s.tellDone);
  const { red, cash } = view;
  if (pool.shares === 0 && close === null && addMoney === undefined && red === undefined && closeBlock === undefined) return null;
  const words = { company: row.name };
  // All theirs: what is in the cash comes back to them, and to nobody else.
  const isEmpty = cash !== null && cash.high <= 0;
  const back = cash === null || isEmpty ? [] : [{ label: t.closeBack, value: fmtEstimate({ ...cash, low: Math.max(0, cash.low) }, 'money') }];
  return (
    <Panel title={t.title} testId="founder-desk">
      <div className="founder-desk">
        {red !== undefined && <p className="loss" data-testid="in-red">{founding.red.now} {redText(red)}</p>}
        {pool.shares > 0 && (
          <p className="quiet num">{fill(t.pool, { shares: fmtShares(pool.shares), part: fmtStake(pool.stake) })}</p>
        )}
        {addMoney !== undefined && <AddMoney view={view} terms={addMoney} />}
        {close === null && closeBlock !== undefined && <p className="quiet">{it.errors[closeBlock]}</p>}
        {close === 'vote' && <p className="quiet">{t.closeVote} {closeAsks === undefined ? founding.closing : founding.closingAsks[closeAsks]}</p>}
        {close === 'now' && (
          <div className="founder-close">
            <p className="quiet">{t.closeNow}</p>
            <ProposalButton
              label={t.close}
              proposal={{
                title: fill(t.closeTitle, words), text: [fill(t.closeText, words), isEmpty && t.closeNothing].filter(Boolean).join(' '), facts: back, note: t.closeNote,
                command: { c: 'closeCompany', companyId: row.id }, done: fill(t.closeDone, words),
              }}
              // The page is then of a company that is no more: it is said outside of it.
              onDone={(text) => tellDone({ kind: 'done', text })}
            />
          </div>
        )}
      </div>
    </Panel>
  );
}
