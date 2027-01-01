/** What is said that weighs on a company the player leads: of the player, or of who is in its advertising; at the top of its page, and beside the news that tells of it. Nothing while nothing is said. */
import { useState } from 'react';
import type { CompanyFacesView, CompanySaidView, NewsView } from '../../../engine/viewTypes';
import type { Id } from '../../../engine/types';
import { fmtDate, fmtPay } from '../../../i18n/format';
import { fill, withAd } from '../../../i18n/it';
import { said, saidOfOther } from '../../../i18n/publicLife';
import { publicPage } from '../../../i18n/publicPage';
import { setbackText } from '../../../i18n/setbacks';
import { useHasPublicLife } from '../../reach';
import { useStore } from '../../store';
import { useSimQuery } from '../../useSimQuery';
import { ProposalButton } from '../ConfirmDialog';
import { Link } from '../Link';
import { PersonLink } from '../PersonLink';
import { Said } from '../Said';
import { Sentence } from '../Sentence';
import type { Company } from './FaceSearch';
import { lossPart } from './said';
import './publicLife.css';

const t = said.company, c = publicPage.company;

/** What there is to know of it, and what may be done: the contract may be ended, and what is lost does not come back for that. */
function EndIt({ of, faces, company, onDone }: { of: CompanySaidView; faces: CompanyFacesView; company: Company; onDone(text: string): void }) {
  const { who, loss, tradesIso } = of, deal = faces.deals.find(({ person }) => person.id === who?.id);
  if (who === null || deal === undefined) return null;
  const words = { name: who.name, company: company.name }, why = fill(withAd(wordsOf({ ...of, loss: null }), { person: who.name, company: company.name }), { person: who.name, company: company.name });
  return (
    <ProposalButton
      label={t.end} name={fill(publicPage.deals.leaveName, { name: who.name })} className="control small" onDone={onDone}
      proposal={{
        title: fill(c.leaveTitle, words), text: `${why} ${fill(c.leaveText, words)}`, action: publicPage.deals.leave,
        facts: [{ label: t.pay, value: <span className="num">{fmtPay(deal.feeM)}</span> }, ...(loss === null ? [] : [{ label: t.lost, value: lossPart(loss) }, { label: t.until, value: <span className="num">{fmtDate(loss.untilIso)}</span> }])],
        note: [loss !== null && fill(t.endNote, { date: fmtDate(loss.untilIso) }), tradesIso !== null && fill(t.trades, { date: fmtDate(tradesIso) })].filter(Boolean).join(' '), command: { c: 'leaveFace', companyId: company.id, personId: who.id }, quiet: true, done: fill(c.left, words),
      }}
    />
  );
}

/** What has happened to who is in its advertising, as the news have it, and what it takes. */
function wordsOf({ who, loss, isThere, waits, told, isBefore }: CompanySaidView): string {
  if (who === null) return waits === true ? t.waits : isBefore === true ? t.before : t.mine;
  const { def, company: other = '' } = told ?? {}, setback = def === undefined ? null : setbackText(String(def), { company: String(other) })?.title ?? null;
  return [(saidOfOther({ id: 0, data: told ?? {} }, setback !== null) ?? '').replace('{setback}', setback ?? ''), loss !== null && t.face, !isThere && t.gone].filter(Boolean).join(' ');
}

export function CompanySaid({ company }: { company: Company }) {
  return useHasPublicLife() ? <OfCompany company={company} /> : null;
}
function OfCompany({ company }: { company: Company }) {
  const faces = useSimQuery<CompanyFacesView | null>('companyFaces', company.id).answer?.value ?? null, [done, setDone] = useState<string | null>(null);
  if (faces === null || (faces.said.length === 0 && done === null)) return null;
  return (
    <section className="company-said" data-testid="company-said">
      {done !== null && <Said text={done} />}
      {faces.said.map((of) => {
        const { who, loss, tradesIso, sinceIso } = of;
        return (
          <div key={who?.id ?? (of.isBefore === true ? sinceIso : 0)}>
            <p className="num">
              <Sentence template={withAd(wordsOf(of), { company: company.name, person: who?.name ?? '' })} words={{ company: company.name, person: who === null ? '' : <PersonLink id={who.id} name={who.name} />, part: loss === null ? '' : lossPart(loss), date: loss === null ? fmtDate(sinceIso) : fmtDate(loss.untilIso) }} />
              {of.waits === true && <span className="quiet"> {t.waitsTrades}</span>}
              {tradesIso !== null && <span className="quiet"> {fill(t.trades, { date: fmtDate(tradesIso) })}</span>}
            </p>
            {/* Of who was there before nothing is to be seen, nor answered, among what is of the player. */}
            {who === null ? of.isBefore !== true && <Link to="publicLife" className="control small">{t.go}</Link> : <EndIt of={of} faces={faces} company={company} onDone={setDone} />}
          </div>
        );
      })}
    </section>
  );
}

/** Of an entry of the news, what may be done from there. */
export function NewsAction({ news: { kind, data, companyId, companyName, personId } }: { news: NewsView }) {
  return kind === 'publicTalk' && data.face === 1 && companyId !== null && personId !== null ? <EndFromNews companyId={companyId} companyName={companyName ?? ''} personId={personId} /> : null;
}
/** Beside the news of it: nothing once the contract is over, or where the player does not lead the company any more. */
function EndFromNews({ companyId, companyName, personId }: { companyId: Id; companyName: string; personId: Id }) {
  const faces = useSimQuery<CompanyFacesView | null>('companyFaces', companyId).answer?.value ?? null, of = faces?.said.find(({ who }) => who?.id === personId), tellDone = useStore((s) => s.tellDone);
  return faces === null || of === undefined ? null : <EndIt of={of} faces={faces} company={{ id: companyId, name: companyName }} onDone={(text) => tellDone({ kind: 'done', text })} />;
}
