/** Who would pay who is played to be the face of their advertising: what is on the table, to be taken, bargained about or turned down; and, for whoever proposes themself, who would listen. */
import { useState } from 'react';
import { fmtDate, fmtNumber, fmtPay } from '../../../i18n/format';
import { fill } from '../../../i18n/it';
import { publicPage } from '../../../i18n/publicPage';
import type { RulesView } from '../../../engine/viewTypes';
import { useSimQuery } from '../../useSimQuery';
import { BargainConfirm } from '../bargain/BargainConfirm';
import { CompanyMark } from '../CompanyMark';
import { Dialog, ProposalButton } from '../ConfirmDialog';
import { Link } from '../Link';
import { SectorTag } from '../Tags';
import type { Me, Offer } from './usePublicLife';
import type { LifeInPublic } from './wanted';
import { wholeText, yearsText } from './words';

const t = publicPage.offers, s = publicPage.sign;
/** Until the engine says for how long: a contract is for a year (`PublicParams.faces.years`). */
const YEARS = 1;

const clashText = ({ clash }: Offer): string | null => (clash == null ? null : fill(t.clash, { company: clash.companyName }));
const FALLS = ['low', 'fair', 'high'] as const;
/** What it does to how much people believe them; nothing where it does nothing, or it is not known. */
const beliefText = (offer: Offer, { belief }: LifeInPublic): string | null =>
  clashText(offer) ?? (offer.beliefAfter !== undefined && FALLS.indexOf(offer.beliefAfter) < FALLS.indexOf(belief) ? t.falls : null);

/** Before they sign: what it is worth to them once taxed, and what it does to them. */
export function SignConfirm({ offer, me, life, startsOpen, onDone, onCancel }: { offer: Offer; me: Me; life: LifeInPublic; startsOpen: boolean; onDone(done: string): void; onCancel(): void }) {
  const rate = useSimQuery<RulesView>('rules').answer?.value?.taxRate, { companyId, companyName, payM, years = YEARS } = offer;
  const now = life.belief, after = offer.beliefAfter, beliefs = publicPage.beliefs, warning = clashText(offer);
  return (
    <BargainConfirm
      post={{ kind: 'face', companyId }} person={{ id: me.id, name: companyName }} asked={{ payM, sharesPermille: 0 }} payer="them" face={<CompanyMark id={companyId} name={companyName} size="page" />}
      again={s.again} startsOpen={startsOpen} onDone={onDone} onCancel={onCancel}
      about={(terms, figureOf) => ({
        title: fill(s.title, { company: companyName }), text: fill(s.text, { years: yearsText(years), company: companyName }), action: s.action,
        facts: [
          { label: s.pay, value: figureOf('payM') }, { label: wholeText(years), value: <span className="num">{fmtPay(12 * years * terms.payM)}</span> },
          ...(rate === undefined ? [] : [{ label: s.net, value: <span className="num">{fmtPay(terms.payM * (1 - rate))}</span> }]),
          ...(after === undefined ? [] : [{ label: s.belief, value: after === now ? beliefs[now] : <>{beliefs[after]} <span className="quiet">({beliefs[now].toLocaleLowerCase('it')} adesso)</span></> }]),
        ],
        ...(warning !== null && { warning }), command: { c: 'signFace', companyId, personId: me.id, feeM: terms.payM }, quiet: true, done: fill(s.done, { company: companyName }),
      })}
    />
  );
}

/** `isShort`: one of some, on one line; a conflict takes another, for it is read before anything is pressed. The rest is in the window that asks. */
function OfferRow({ offer, isShort, me, life, onAnswer, onSaid }: { offer: Offer; isShort: boolean; me: Me; life: LifeInPublic; onAnswer(offer: Offer, startsOpen: boolean): void; onSaid(text: string): void }) {
  const { companyId, companyName, sectorId, payM, years = YEARS, untilIso } = offer, words = { company: companyName }, belief = beliefText(offer, life), size = isShort ? 'control small' : 'control';
  return (
    <li className={isShort ? 'public-offer short' : 'public-offer'} data-testid="public-offer">
      <CompanyMark id={companyId} name={companyName} size={isShort ? 'row' : 'page'} />
      {isShort ? (
        <div>
          <p className="public-who"><Link to="company" params={{ companyId }}>{companyName}</Link><strong className="num">{fill(t.pay, { pay: fmtPay(payM) })}</strong>{untilIso !== null && <span className="quiet num">{fill(t.short.until, { date: fmtDate(untilIso) })}</span>}</p>
          {offer.clash != null && <p className="public-clash">{fill(t.short.clash, { company: offer.clash.companyName })}</p>}
        </div>
      ) : <div>
        <p className="public-who"><Link to="company" params={{ companyId }}>{companyName}</Link>{sectorId !== undefined && <SectorTag sectorId={sectorId} />}</p>
        <p className="public-price num"><span><strong>{fill(t.pay, { pay: fmtPay(payM) })}</strong> {years === 1 ? t.years.one : fill(t.years.many, { n: fmtNumber(years) })}</span>{untilIso !== null && <span className="quiet public-until">{fill(t.until, { date: fmtDate(untilIso) })}</span>}</p>
        {belief !== null && <p className={offer.clash == null ? 'quiet' : 'public-clash'}>{belief}</p>}
      </div>}
      <div className="public-answers">
        <button type="button" className="primary" aria-label={fill(t.takeName, words)} onClick={() => onAnswer(offer, false)}>{t.take}</button>
        <button type="button" className={size} aria-label={fill(t.bargainName, words)} onClick={() => onAnswer(offer, true)}>{t.bargain}</button>
        <ProposalButton
          label={t.refuse} className={size} name={fill(t.refuseName, words)} onDone={onSaid}
          proposal={{ title: fill(t.refuseTitle, words), text: fill(t.refuseText, words), facts: [], action: t.refuse, command: { c: 'leaveTalks', post: { kind: 'face', companyId }, personId: me.id }, quiet: true, done: fill(t.refused, words) }}
        />
      </div>
    </li>
  );
}

/** Whom to propose themself to: one is chosen, and it goes on as with any offer. */
function Propose({ listening, onChoose, onCancel }: { listening: readonly Offer[]; onChoose(offer: Offer): void; onCancel(): void }) {
  return (
    <Dialog title={t.proposeTitle} text={listening.length === 0 ? t.proposeNone : t.proposeLead} facts={[]} act={() => Promise.resolve(null)} onDone={onCancel} onCancel={onCancel} isOver>
      <ul className="public-listening">
        {listening.map((one) => (
          <li key={one.companyId}>
            <CompanyMark id={one.companyId} name={one.companyName} size="row" />
            <span><span className="public-who"><b>{one.companyName}</b>{one.sectorId !== undefined && <SectorTag sectorId={one.sectorId} />}</span>{clashText(one) !== null && <span className="public-clash">{clashText(one)}</span>}</span>
            <span className="num">{fill(t.pay, { pay: fmtPay(one.payM) })}</span>
            <button type="button" className="control small" aria-label={fill(t.chooseName, { company: one.companyName })} onClick={() => onChoose(one)}>{t.choose}</button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}

export function Offers({ life, me, offers, onSaid }: { life: LifeInPublic; me: Me; offers: readonly Offer[]; onSaid(text: string): void }) {
  const [answering, setAnswering] = useState<{ offer: Offer; startsOpen: boolean } | null>(null), [isProposing, setProposing] = useState(false);
  const { listening } = life, answer = (offer: Offer, startsOpen: boolean) => { setProposing(false); setAnswering({ offer, startsOpen }); };
  return (
    <section className="public-offers" data-testid="public-offers">
      <header>
        <h2>{t.title}</h2>
        {listening !== undefined && <button type="button" className="control small" onClick={() => setProposing(true)}>{t.propose}</button>}
      </header>
      {offers.length === 0 ? <p className="quiet">{t.none}</p> : <ul>{offers.map((offer) => <OfferRow key={offer.companyId} offer={offer} isShort={offers.length > 1} me={me} life={life} onAnswer={answer} onSaid={onSaid} />)}</ul>}
      {isProposing && <Propose listening={listening ?? []} onChoose={(offer) => answer(offer, false)} onCancel={() => setProposing(false)} />}
      {answering !== null && <SignConfirm {...answering} me={me} life={life} onCancel={() => setAnswering(null)} onDone={(done) => { setAnswering(null); onSaid(done); }} />}
    </section>
  );
}
