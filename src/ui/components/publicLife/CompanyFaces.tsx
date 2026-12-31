/** On the page of a company that who is played leads: who lends it their face, and the way to somebody else, or to do it themself. Nothing of it where there is no public life. */
import { useId, useState } from 'react';
import type { CharacterView, CompanyFacesView, PublicLifeView, RulesView } from '../../../engine/viewTypes';
import { fmtExactMoney, fmtNumber, fmtPay, withArticle } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import { mandate } from '../../../i18n/mandate';
import { publicPage } from '../../../i18n/publicPage';
import { useHasPublicLife } from '../../reach';
import { useStore } from '../../store';
import { useSaidToday } from '../../useSaidToday';
import { useSimQuery } from '../../useSimQuery';
import { AmountInput } from '../AmountInput';
import { Dialog } from '../ConfirmDialog';
import { Link } from '../Link';
import { Panel } from '../Panel';
import { PersonFace } from '../person/Portrait';
import { Said } from '../Said';
import { DealRow } from './Deals';
import { FaceSearch } from './FaceSearch';
import type { Company } from './FaceSearch';
import { bringsText, leftText, salesPart, yearsText } from './words';
import './publicLife.css';

const t = publicPage.company, o = t.own;

/** The player as the face of their own company: for nothing, or for so much; nobody asks them, so there is nothing to bargain about. */
function OwnFace({ own, company, years, meId, onDone, onCancel }: { own: NonNullable<CompanyFacesView['own']>; company: Company; years: number; meId: number; onDone(done: string): void; onCancel(): void }) {
  const run = useStore((s) => s.run), [isPaid, setPaid] = useState(false), [asked, setAsked] = useState<number | null>(null), name = useId(), rate = useSimQuery<RulesView>('rules').answer?.value?.taxRate;
  const words = { company: company.name, years: yearsText(years), most: fmtPay(own.most) }, pay = isPaid ? asked : 0, isVoted = isPaid && own.isVoted;
  const act = async () => {
    const why = await run({ c: 'signFace', companyId: company.id, personId: meId, feeM: pay ?? 0 }, { quiet: true });
    return why === null ? null : it.errors[why];
  };
  return (
    <Dialog
      title={fill(o.title, words)} text={fill(o.text, words)} facts={[{ label: t.sign.brings, value: <span className="num">{bringsText(own.more)}</span> }, { label: t.sign.left, value: <span className="num">{leftText(own.left)}</span> }]} action={t.sign.action} disabled={pay === null}
      note={isVoted ? o.voted : undefined} act={act} onDone={() => onDone(fill(isVoted ? o.asked : o.done, words))} onCancel={onCancel}
    >
      <fieldset className="own-face">
        <legend>{o.pay}</legend>
        <label className="check"><input type="radio" name={name} checked={!isPaid} onChange={() => setPaid(false)} />{o.free}</label>
        {own.most > 0 && <label className="check"><input type="radio" name={name} checked={isPaid} onChange={() => setPaid(true)} />{fill(o.paid, words)}</label>}
        {isPaid && <AmountInput label={o.amount} available={own.most} tooMuch={fill(o.tooMuch, words)} onValid={setAsked} echo={(value) => (rate === undefined ? '' : fill(o.tax, { net: fmtPay(value * (1 - rate)) }))} />}
      </fieldset>
    </Dialog>
  );
}

/** Somebody else, or the player themself: who stays private is shown nowhere, and is not asked to be. */
function Faces({ faces, company, me, isPrivate, onSaid }: { faces: CompanyFacesView; company: Company; me: CharacterView; isPrivate: boolean; onSaid(text: string): void }) {
  const [isOwn, setOwn] = useState(false), whyId = useId(), { sells, most, years, deals, block, own, drawn, isUnsold } = faces;
  const why = block === null ? null : (it.errors as Record<string, string>)[block] ?? (mandate.block as Record<string, string>)[block] ?? null;
  return (
    <>
      {deals.length > 0 && drawn > 0 ? <p className="num">{fill(t.drawn, { part: withArticle(salesPart(drawn)) })}</p>
        : <p className={sells === 'little' || isUnsold === true ? 'public-clash' : 'quiet'}>{isUnsold === true && sells !== 'little' ? t.unsold : t.sells[sells]}</p>}
      {deals.length > 0 && (
        <ul>
          {deals.map((deal) => {
            const { person, paid, more, feeM, agreedM } = deal, isMe = person.id === me.id, name = isMe ? me.name : person.name, about = { name, company: company.name };
            const isFree = feeM === 0 && agreedM === undefined, w = isMe ? t.mine : t, text = !isMe ? t.leaveText : isFree ? t.mine.leaveFree : t.mine.leaveText;
            return (
              <DealRow
                key={person.id} deal={deal} other={isMe ? company.name : name} onSaid={onSaid} mark={<PersonFace id={person.id} name={person.name} size="card" />} who={isMe ? <b>{t.you}</b> : <Link to="person" params={{ personId: person.id }}>{person.name}</Link>}
                worth={<>{more.high <= 0 ? w.noMore : fill(w.more, { range: bringsText(more) })}.{(!isFree || paid > 0) && ` ${paid === 0 ? w.nothingYet : fill(w.paid, { sum: fmtExactMoney(paid) })}.`}</>}
                ending={{ title: fill(w.leaveTitle, about), text: fill(text, about), ...(!(isMe && paid === 0) && { note: isMe ? t.leaveOwnNote : t.leaveNote }), done: fill(w.left, about) }}
              />
            );
          })}
        </ul>
      )}
      <div className="public-ways">
        <FaceSearch company={company} faces={faces} disabled={block !== null} {...(why !== null && { describedBy: whyId })} onSaid={onSaid} />
        {own !== null && !isPrivate && <button type="button" className="control" onClick={() => setOwn(true)}>{o.open}</button>}
      </div>
      {why !== null && <p id={whyId} className="quiet">{why}</p>}
      {isOwn && own !== null && <OwnFace own={own} company={company} years={years} meId={me.id} onCancel={() => setOwn(false)} onDone={(done) => { setOwn(false); onSaid(done); }} />}
      {/* Said here for whoever listens: the figure is at the top of the panel. */}
      <span className="found-unseen">{fill(t.count, { n: fmtNumber(deals.length), most: fmtNumber(most) })}</span>
    </>
  );
}

function OfCompany({ company }: { company: Company }) {
  const faces = useSimQuery<CompanyFacesView | null>('companyFaces', company.id).answer?.value ?? null, life = useSimQuery<PublicLifeView | null>('publicLife').answer?.value ?? null, me = useSimQuery<CharacterView | null>('character').answer?.value ?? null;
  const [said, setSaid] = useSaidToday();
  if (faces === null || life === null || me === null) return null;
  return (
    <Panel title={t.title} testId="company-faces" className={faces.deals.length === 0 ? 'company-faces none-yet' : 'company-faces'} side={faces.deals.length > 0 && <span className="quiet num" aria-hidden="true">{fill(t.count, { n: fmtNumber(faces.deals.length), most: fmtNumber(faces.most) })}</span>}>
      {said !== null && <Said text={said} />}
      <Faces faces={faces} company={company} me={me} isPrivate={life.presence === 'reserved'} onSaid={setSaid} />
    </Panel>
  );
}

export function CompanyFaces({ company }: { company: Company }) {
  return useHasPublicLife() ? <OfCompany company={company} /> : null;
}
