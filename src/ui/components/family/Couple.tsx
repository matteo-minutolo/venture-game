/** Who the player courts or is married to: how close the two are, what to do for the two of them, the wedding, and how it ends. */
import { useId, useState } from 'react';
import type { Id } from '../../../engine/types';
import type { CourtGestureView, CourtshipView, CoupleView, SpouseView, WeddingTieView } from '../../../engine/viewTypes';
import { coupleText } from '../../../i18n/family';
import { familyPage as t } from '../../../i18n/familyPage';
import { fmtDate, fmtExactMoney, fmtMoney, fmtNumber, fmtShortMoney } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import { pointsText } from '../../../i18n/lifeEvents';
import { fillFamily } from '../../../i18n/surnames';
import { ConfirmDialog, Dialog, ProposalButton } from '../ConfirmDialog';
import { useStore } from '../../store';
import { Link } from '../Link';
import { FamilyMark } from '../person/FamilyMark';
import { gesturePrice, nameOf } from './words';

type Say = (text: string) => void;
type Sex = 'm' | 'f';
/** For so many days two people are only getting to know each other. */
const BEGUN_DAYS = 45;
export const isJustBegun = ({ sinceIso }: CoupleView, today: string | undefined): boolean => today !== undefined && Date.parse(today) - Date.parse(sinceIso) < BEGUN_DAYS * 86_400_000;

function Gesture({ one, name, both, say }: { one: CourtGestureView; name: string; both(line: string): string; say: Say }) {
  const [asking, setAsking] = useState(false);
  const { gesture, cost, attention, block } = one, id = useId();
  return (
    <li>
      <button type="button" className="family-option" disabled={block !== null} aria-labelledby={`${id}-what`} aria-describedby={`${id}-price`} onClick={() => setAsking(true)}>
        <span id={`${id}-what`} className="family-option-name">{t.gestures[gesture]}</span>
        <span id={`${id}-price`} className="quiet num">{block === null ? gesturePrice(cost, attention) : t.gestureBlock[block]}</span>
      </button>
      {asking && (
        <ConfirmDialog
          proposal={{
            title: t.gestures[gesture], text: fill(t.gestureSay[gesture], { name }), command: { c: 'court', gesture, cost }, quiet: true, done: both(t.gestureDone[gesture]),
            facts: [{ label: t.cost, value: fmtExactMoney(cost) }, ...(attention > 0 ? [{ label: t.attention, value: pointsText(attention) }] : [])], ...(attention > 0 && { note: t.gestureNote }),
          }}
          onCancel={() => setAsking(false)}
          onDone={() => { setAsking(false); say(both(t.gestureDone[gesture])); }}
        />
      )}
    </li>
  );
}

export function Together({ couple, mySex, isWed, say }: { couple: CoupleView; mySex: Sex; isWed: boolean; say: Say }) {
  const both = (line: string) => coupleText(line, mySex, couple.person.sex);
  return (
    <section className="family-part">
      <h3>{t.together}</h3>
      <p className="quiet">{t.togetherHelp[isWed ? 'wed' : 'courted']}</p>
      <ul className="family-options" data-testid="family-gestures">
        {couple.gestures.map((one) => <Gesture key={one.gesture} one={one} name={couple.person.firstName} both={both} say={say} />)}
      </ul>
    </section>
  );
}

/** Of who is of a great family: which. Shown wherever one meets them, before anything is asked. */
export const OfHouse = ({ house }: { house: WeddingTieView | undefined }) => (house === undefined ? null
  : <p className="family-of-house"><FamilyMark id={house.familyId} name={house.name} size={18} /> <Link to="family" params={{ houseId: house.familyId }}>{fillFamily(t.ofHouse.who, { family: house.name })}</Link></p>);

const partWords = ({ name, feudYears, restMonths, peace }: WeddingTieView) => ({ family: name, feud: fmtNumber(feudYears), months: fmtNumber(restMonths), cost: `${it.format.currency}\u00a0${fmtShortMoney(peace)}` });
/** What the wedding makes of the two families, and what a separation would. */
function makesText(house: WeddingTieView): string {
  const { makes, ifParted, ifPartedFull } = t.ofHouse, { tie, isFull, allianceYears } = house;
  const made = isFull ? [makes.full, ...(tie === 'feud' ? [makes.fullFeud] : [])] : [fill(makes[tie ?? 'none'], { years: fmtNumber(allianceYears) })];
  return [...made, t.ofHouse.leaves, fill(isFull ? ifPartedFull : ifParted, partWords(house))].join(' ');
}
const partsText = (house: WeddingTieView): string => [t.ofHouse.parting[house.tie ?? 'none'], t.ofHouse.peace].map((line) => fillFamily(line, partWords(house))).join(' ');

export function Wedding({ courtship, mySex, say }: { courtship: CourtshipView; mySex: Sex; say: Say }) {
  const { person, wedding: { cost, answer, block }, hasProposed, house } = courtship;
  const isBegun = isJustBegun(courtship, useStore((s) => s.header?.dateIso));
  const name = person.firstName, w = t.wedding;
  const reason = block === null || (block === 'notYet' && answer !== 'yes') ? null : it.errors[block];
  return (
    <section className="family-part" data-testid="family-wedding">
      <h3>{w.title}</h3>
      <p>{hasProposed ? fill(w.proposed, { name }) : reason ?? (isBegun && answer !== 'yes' ? w.tooSoon : w.answer[answer])}</p>
      {hasProposed && reason !== null && <p className="quiet">{reason}</p>}
      {house !== undefined && <p className="quiet">{makesText(house)}</p>}
      <div className="family-actions">
        <ProposalButton
          label={hasProposed ? w.accept : fill(w.ask, { name })} className="primary" disabled={block !== null || answer !== 'yes'}
          proposal={{
            title: w.title, text: [fill(w.text, { name: nameOf(person) }), ...(house === undefined ? [] : [makesText(house)])].join(' '), note: fill(w.note, { name }), facts: [{ label: w.cost, value: fmtExactMoney(cost) }], command: { c: 'marry', cost },
            quiet: true, refusals: { notYet: w.refused }, done: fill(coupleText(w.done, mySex, person.sex), { name }),
          }}
        />
        <ProposalButton
          label={fill(t.part.stop, { name })} onDone={say}
          proposal={{ title: fill(t.part.stop, { name }), text: fill(t.part.stopText, { name: nameOf(person) }), note: t.part.stopNote, facts: [], command: { c: 'endCourtship' }, quiet: true, done: fill(t.part.stopDone, { name }) }}
        />
      </div>
    </section>
  );
}

/** What it takes, in full, before anything happens; the player says whose shares go first. */
function PartDialog({ spouse: { person, separation, house }, mySex, onCancel, onDone }: { spouse: SpouseView; mySex: Sex; onCancel(): void; onDone: Say }) {
  const run = useStore((s) => s.run);
  const [order, setOrder] = useState<Id[]>(() => separation.shares.map(({ companyId }) => companyId));
  const p = t.part, name = person.firstName, inShares = separation.settlement - separation.cash;
  const byId = new Map(separation.shares.map((one) => [one.companyId, one]));
  return (
    <Dialog
      title={fill(p.title, { name })} text={[fill(p.text, { name: nameOf(person) }), ...(house === undefined ? [] : [partsText(house)])].join(' ')} note={[fill(p.note, { name }), separation.hasChildren && p.noteChildren].filter(Boolean).join(' ')} action={p.open}
      facts={[
        { label: fill(p.esteem, { name }), value: fill(p.esteemBy, { n: fmtNumber(Math.abs(separation.esteem)) }) },
        { label: p.grown, value: fmtMoney(separation.grown) }, { label: fill(p.settlement, { name }), value: fmtMoney(separation.settlement) },
        ...(separation.settlement > 0 ? [{ label: p.cash, value: fmtMoney(separation.cash) }] : []), ...(separation.released !== undefined ? [{ label: p.released, value: fmtMoney(separation.released) }] : []), ...(inShares > 0 ? [{ label: p.shares, value: fmtMoney(inShares) }] : []),
      ]}
      act={async () => {
        const refusal = await run({ c: 'separate', settlement: separation.settlement, cash: separation.cash, shares: order }, { quiet: true });
        return refusal && it.errors[refusal];
      }}
      onCancel={onCancel} onDone={() => onDone(fill(coupleText(p.done, mySex, person.sex), { name }))}
    >
      {separation.shares.length > 0 && (
        <div className="family-order">
          <h3>{p.order}</h3>
          <ol>
            {order.map((id, i) => {
              const one = byId.get(id)!;
              return (
                <li key={id}>
                  <span>{fmtNumber(i + 1)}. {one.companyName}</span> <span className="quiet num">{fmtMoney(one.value)}</span>
                  {i > 0 && <button type="button" className="control small" aria-label={fill(p.first, { name: one.companyName })} onClick={() => setOrder([id, ...order.filter((other) => other !== id)])}>↑</button>}
                </li>
              );
            })}
          </ol>
          {separation.shares.length > 1 && <p className="quiet">{p.orderHelp}</p>}
        </div>
      )}
    </Dialog>
  );
}

export function Parting({ spouse, mySex, say }: { spouse: SpouseView; mySex: Sex; say: Say }) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <button type="button" className="control small family-part-button" onClick={() => setAsking(true)}>{t.part.open}</button>
      {asking && <PartDialog spouse={spouse} mySex={mySex} onCancel={() => setAsking(false)} onDone={(done) => { setAsking(false); say(done); }} />}
    </>
  );
}

/** In a word, never a number; and what they have said, if they think of leaving. */
export function Closeness({ couple, mySex, coldUntilIso }: { couple: CoupleView; mySex: Sex; coldUntilIso: string | null }) {
  const { closeness, person } = couple, isBegun = isJustBegun(couple, useStore((s) => s.header?.dateIso)) && closeness !== 'inLove';
  return (
    <>
      <p className={`family-close close-${isBegun ? 'begun' : closeness}`}>{isBegun ? t.begun : coupleText(t.closeness[closeness], mySex, person.sex)}</p>
      {coldUntilIso !== null && <p className="family-cold">{fill(t.untilCold, { date: fmtDate(coldUntilIso) })}</p>}
    </>
  );
}
