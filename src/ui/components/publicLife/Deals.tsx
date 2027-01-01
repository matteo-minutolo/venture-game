/** A contract by which somebody lends their face to a company, on either side of it: what it is worth so far, whether it goes on, and to end it. */
import { useState } from 'react';
import type { ReactNode } from 'react';
import type { FaceDealView, PublicLifeView } from '../../../engine/viewTypes';
import { fmtDate, fmtExactMoney, fmtPay } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import { publicPage } from '../../../i18n/publicPage';
import { useStore } from '../../store';
import { tradesOnceLeft } from '../../tradesOnceLeft';
import { CompanyMark } from '../CompanyMark';
import { ProposalButton } from '../ConfirmDialog';
import type { Proposal } from '../ConfirmDialog';
import { Link } from '../Link';
import { SectorTag } from '../Tags';

const t = publicPage.deals;

/** `other`: whom it is with, as the other side reads it. `ending`: what is asked before it is ended. */
export function DealRow({ deal, mark, who, other, worth, ending, isRepriced, onSaid }: { deal: FaceDealView; /** Of a contract that is renewed at what the company would offer then. */ isRepriced?: boolean; mark: ReactNode; who: ReactNode; other: string; worth: ReactNode; ending: Pick<Proposal, 'title' | 'text' | 'note' | 'done'>; onSaid(text: string): void }) {
  const run = useStore((s) => s.run), [refusal, setRefusal] = useState<string | null>(null), { companyId, person, feeM, agreedM, untilIso, renews, isReal, trades } = deal, on = { companyId, personId: person.id };
  const keep = async (goesOn: boolean) => {
    const why = await run({ c: 'keepFace', ...on, renews: goesOn }, { quiet: true });
    setRefusal(why === null ? null : it.errors[why]);
  };
  return (
    <li className="public-deal">
      {mark}
      <div>
        <p className="public-who">{who}</p>
        <p className="num">{fill(feeM === 0 && agreedM === undefined ? t.termsFree : t.terms, { pay: fmtPay(feeM), date: fmtDate(untilIso) })}</p>
        {agreedM !== undefined && <p className="quiet num">{fill(isReal === true ? publicPage.real.cut : t.cut, { agreed: fmtPay(agreedM) })}</p>}
        <p className="quiet num">{worth}</p>
        {refusal !== null && <p className="refusal" role="alert">{refusal}</p>}
      </div>
      <div className="public-ends">
        <label className="check"><input type="checkbox" checked={renews} aria-label={fill(t.renewsName, { name: other })} onChange={(e) => void keep(e.target.checked)} onClick={(e) => e.detail > 0 && e.currentTarget.blur()} />{isRepriced === true ? t.renewsToday : t.renews}</label>
        <ProposalButton label={t.leave} name={fill(t.leaveName, { name: other })} className="control small" onDone={onSaid} proposal={{ ...ending, ...(trades !== undefined && { note: [ending.note, tradesOnceLeft(trades)].filter(Boolean).join(' ') }), facts: [], action: t.leave, command: { c: 'leaveFace', ...on }, quiet: true }} />
      </div>
    </li>
  );
}

/** Those of who is played. */
export function MyDeals({ life: { deals, earned }, onSaid }: { life: PublicLifeView; onSaid(text: string): void }) {
  return (
    <section className="public-deals" data-testid="public-deals">
      <header><h2>{t.title}</h2>{earned > 0 && <span className="quiet num">{fill(t.earned, { sum: fmtExactMoney(earned) })}</span>}</header>
      {deals.length === 0 ? <p className="quiet">{t.none}</p> : (
        <ul>
          {deals.map((deal) => {
            const { companyId, companyName, sectorId, paid } = deal, words = { company: companyName };
            return (
              <DealRow
                key={companyId} deal={deal} isRepriced={deal.isRepriced === true} other={companyName} onSaid={onSaid} mark={<CompanyMark id={companyId} name={companyName} size="row" />} who={<><Link to="company" params={{ companyId }}>{companyName}</Link><SectorTag sectorId={sectorId} /></>}
                worth={paid === 0 ? t.nothingYet : fill(t.paid, { sum: fmtExactMoney(paid) })} ending={{ title: fill(t.leaveTitle, words), text: fill(t.leaveText, words), note: t.leaveNote, done: fill(t.left, words) }}
              />
            );
          })}
        </ul>
      )}
    </section>
  );
}
