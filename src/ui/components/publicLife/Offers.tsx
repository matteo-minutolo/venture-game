/** Who would pay who is played to be the face of their advertising: what is on the table, to be taken, bargained about or turned down; and, for whoever proposes themself, who would listen. */
import { useState } from 'react';
import type { ReactNode } from 'react';
import type { Id } from '../../../engine/types';
import { fmtDate, fmtNumber, fmtPay } from '../../../i18n/format';
import { fill } from '../../../i18n/it';
import { publicPage } from '../../../i18n/publicPage';
import type { FaceOfferView, PublicLifeView, RulesView, TalksView } from '../../../engine/viewTypes';
import { useSimQuery } from '../../useSimQuery';
import { BargainConfirm } from '../bargain/BargainConfirm';
import { CompanyMark } from '../CompanyMark';
import { ConfirmDialog, Dialog, ProposalButton } from '../ConfirmDialog';
import type { Proposal } from '../ConfirmDialog';
import { Link } from '../Link';
import { SectorTag } from '../Tags';
import { useStore } from '../../store';
import { ANSWERS } from './offerCards';
import type { Me } from './usePublicLife';
import { wholeText, yearsText } from './words';

const t = publicPage.offers, s = publicPage.sign;

const clashText = ({ clash }: FaceOfferView): string | null => (clash === null ? null : fill(t.clash, { company: clash.companyName }));
const FALLS = ['low', 'fair', 'high'] as const;
/** What it does to how much people believe them; nothing where it does nothing. */
const beliefText = (offer: FaceOfferView, { belief }: PublicLifeView): string | null =>
  clashText(offer) ?? (FALLS.indexOf(offer.beliefAfter) < FALLS.indexOf(belief) ? t.falls : null);

type Waiting = PublicLifeView['offers'][number];

/** Of what is signed: what it is worth to them once taxed, and what it does to them. `payM`: the figure that is agreed on, or how it is said. */
function termsOf({ years, beliefAfter }: FaceOfferView, { belief }: PublicLifeView, rate: number | undefined, payM: number, pay: ReactNode = <span className="num">{fmtPay(payM)}</span>): Proposal['facts'] {
  const { beliefs } = publicPage;
  return [
    { label: s.pay, value: pay }, { label: wholeText(years), value: <span className="num">{fmtPay(12 * years * payM)}</span> },
    ...(rate === undefined ? [] : [{ label: s.net, value: <span className="num">{fmtPay(payM * (1 - rate))}</span> }]),
    { label: s.belief, value: beliefAfter === belief ? beliefs[belief] : <>{beliefs[beliefAfter]} <span className="quiet">({beliefs[belief].toLocaleLowerCase('it')} adesso)</span></> },
  ];
}
const useTaxRate = () => useSimQuery<RulesView>('rules').answer?.value?.taxRate;

/** One that has come as a card of their life: it is answered as that is, and gone from there too. */
function CardConfirm({ offer, cardId, life, onDone, onCancel }: { offer: FaceOfferView; cardId: Id; life: PublicLifeView; onDone(done: string): void; onCancel(): void }) {
  const rate = useTaxRate(), { companyName, payM, years } = offer, words = { company: companyName }, warning = clashText(offer);
  return (
    <ConfirmDialog
      onCancel={onCancel} onDone={() => onDone(fill(s.done, words))}
      proposal={{
        title: fill(s.title, words), text: fill(s.text, { ...words, years: yearsText(years) }), facts: termsOf(offer, life, rate, payM), action: s.action, ...(warning !== null && { warning }),
        command: { c: 'answerLife', cardId, option: ANSWERS.sign }, quiet: true, refusals: GONE, done: fill(s.done, words),
      }}
    />
  );
}
const GONE = { notFound: t.gone, notAllowed: t.gone };

/** Before they sign: what it is worth to them once taxed, and what it does to them. */
export function SignConfirm({ offer, me, life, startsOpen, onDone, onCancel }: { offer: FaceOfferView; me: Me; life: PublicLifeView; startsOpen: boolean; onDone(done: string): void; onCancel(): void }) {
  const rate = useTaxRate(), { companyId, companyName, payM, years } = offer, warning = clashText(offer);
  return (
    <BargainConfirm
      post={{ kind: 'face', companyId }} person={{ id: me.id, name: companyName }} asked={{ payM, sharesPermille: 0 }} payer="them" face={<CompanyMark id={companyId} name={companyName} size="page" />}
      again={s.again} startsOpen={startsOpen} onDone={onDone} onCancel={onCancel}
      about={(terms, figureOf) => ({
        title: fill(s.title, { company: companyName }), text: fill(s.text, { years: yearsText(years), company: companyName }), action: s.action,
        facts: termsOf(offer, life, rate, terms.payM, figureOf('payM')),
        ...(warning !== null && { warning }), command: { c: 'signFace', companyId, personId: me.id, feeM: terms.payM }, quiet: true, done: fill(s.done, { company: companyName }),
      })}
    />
  );
}

/** `isShort`: one of some, on one line; a conflict takes another, for it is read before anything is pressed. The rest is in the window that asks. */
function OfferRow({ offer, isShort, mayBargain, me, life, onAnswer, onSaid }: { offer: Waiting; isShort: boolean; /** Not once there is no more to say. */ mayBargain: boolean; me: Me; life: PublicLifeView; onAnswer(offer: Waiting, startsOpen: boolean): void; onSaid(text: string): void }) {
  const { companyId, companyName, sectorId, payM, years, untilIso } = offer, words = { company: companyName }, belief = beliefText(offer, life), size = isShort ? 'control small' : 'control';
  return (
    <li className={isShort ? 'public-offer short' : 'public-offer'} data-testid="public-offer">
      <CompanyMark id={companyId} name={companyName} size={isShort ? 'row' : 'page'} />
      {isShort ? (
        <div>
          <p className="public-who"><Link to="company" params={{ companyId }}>{companyName}</Link><strong className="num">{fill(t.pay, { pay: fmtPay(payM) })}</strong>{untilIso !== null && <span className="quiet num">{fill(t.short.until, { date: fmtDate(untilIso) })}</span>}</p>
          {offer.clash != null && <p className="public-clash">{fill(t.short.clash, { company: offer.clash.companyName })}</p>}
        </div>
      ) : <div>
        <p className="public-who"><Link to="company" params={{ companyId }}>{companyName}</Link><SectorTag sectorId={sectorId} /></p>
        <p className="public-price num"><span><strong>{fill(t.pay, { pay: fmtPay(payM) })}</strong> {years === 1 ? t.years.one : fill(t.years.many, { n: fmtNumber(years) })}</span>{untilIso !== null && <span className="quiet public-until">{fill(t.until, { date: fmtDate(untilIso) })}</span>}</p>
        {belief !== null && <p className={offer.clash === null ? 'quiet' : 'public-clash'}>{belief}</p>}
      </div>}
      <div className="public-answers">
        <button type="button" className="primary" aria-label={fill(t.takeName, words)} onClick={() => onAnswer(offer, false)}>{t.take}</button>
        {mayBargain && <button type="button" className={size} aria-label={fill(t.bargainName, words)} onClick={() => onAnswer(offer, true)}>{t.bargain}</button>}
        <ProposalButton
          label={t.refuse} className={size} name={fill(t.refuseName, words)} onDone={onSaid}
          proposal={{ title: fill(t.refuseTitle, words), text: offer.isReal === true ? publicPage.real.refuseText : fill(t.refuseText, words), facts: [], action: t.refuse, ...(offer.cardId === undefined ? { command: { c: 'leaveTalks', post: { kind: 'face', companyId }, personId: me.id } } : { command: { c: 'answerLife', cardId: offer.cardId, option: ANSWERS.refuse }, refusals: GONE }), quiet: true, done: fill(t.refused, words) }}
        />
      </div>
    </li>
  );
}

/** Whom to propose themself to: one is chosen, and it goes on as with any offer. */
function Propose({ listening, listensIso, onChoose, onCancel }: Pick<PublicLifeView, 'listening' | 'listensIso'> & { onChoose(offer: FaceOfferView): void; onCancel(): void }) {
  return (
    <Dialog title={t.proposeTitle} text={listensIso !== null ? fill(t.proposeLater, { date: fmtDate(listensIso) }) : listening.length === 0 ? t.proposeNone : t.proposeLead} facts={[]} act={() => Promise.resolve(null)} onDone={onCancel} onCancel={onCancel} isOver>
      <ul className="public-listening">
        {listening.map((one) => (
          <li key={one.companyId}>
            <CompanyMark id={one.companyId} name={one.companyName} size="row" />
            <span><span className="public-who"><b>{one.companyName}</b><SectorTag sectorId={one.sectorId} /></span>{clashText(one) !== null && <span className="public-clash">{clashText(one)}</span>}</span>
            <span className="num">{fill(t.pay, { pay: fmtPay(one.payM) })}</span>
            <button type="button" className="control small" aria-label={fill(t.chooseName, { company: one.companyName })} onClick={() => onChoose(one)}>{t.choose}</button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}

export function Offers({ life, me, onSaid }: { life: PublicLifeView; me: Me; onSaid(text: string): void }) {
  const [answering, setAnswering] = useState<{ offer: Waiting; startsOpen: boolean } | null>(null), [isProposing, setProposing] = useState(false), run = useStore((s) => s.run);
  const spent = (useSimQuery<TalksView[]>('talks').answer?.value ?? []).flatMap(({ post, person, roundsLeft }) => (post.kind === 'face' && person.id === me.id && roundsLeft === 0 ? [post.companyId] : []));
  const { listening, listensIso, offers } = life, done = (text: string) => { setAnswering(null); onSaid(text); };
  const answer = async ({ cardId, ...offer }: Waiting, startsOpen: boolean) => {
    setProposing(false);
    // One that has come as a card is on the table from the moment they ask to talk about it.
    const why = cardId === undefined || !startsOpen ? null : await run({ c: 'answerLife', cardId, option: ANSWERS.talk }, { quiet: true });
    if (why !== null) onSaid(t.gone);
    else setAnswering({ offer: startsOpen || cardId === undefined ? offer : { ...offer, cardId }, startsOpen });
  };
  return (
    <section className="public-offers" data-testid="public-offers">
      <header>
        <h2>{t.title}</h2>
        <button type="button" className="control small" onClick={() => setProposing(true)}>{t.propose}</button>
      </header>
      {offers.length === 0 ? <p className="quiet">{t.none}</p> : <ul>{offers.map((offer) => <OfferRow key={offer.companyId} offer={offer} isShort={offers.length > 1} mayBargain={!spent.includes(offer.companyId)} me={me} life={life} onAnswer={(one, startsOpen) => void answer(one, startsOpen)} onSaid={onSaid} />)}</ul>}
      {isProposing && <Propose listening={listening} listensIso={listensIso} onChoose={(offer) => void answer(offer, false)} onCancel={() => setProposing(false)} />}
      {answering !== null && (answering.offer.cardId !== undefined ? <CardConfirm offer={answering.offer} cardId={answering.offer.cardId} life={life} onCancel={() => setAnswering(null)} onDone={done} />
        : <SignConfirm {...answering} me={me} life={life} onCancel={() => setAnswering(null)} onDone={done} />)}
    </section>
  );
}
