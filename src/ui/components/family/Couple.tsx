/** Who the player courts or is married to: how close the two are, what to do for the two of them, the wedding, and how it ends. */
import { useId, useState } from 'react';
import type { Id } from '../../../engine/types';
import type { CourtGestureView, CourtshipView, CoupleView, SpouseView } from '../../../engine/viewTypes';
import { familyPage as t } from '../../../i18n/familyPage';
import { fmtDate, fmtExactMoney, fmtMoney, fmtNumber } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import { pointsText } from '../../../i18n/lifeEvents';
import { ConfirmDialog, Dialog, ProposalButton } from '../ConfirmDialog';
import { useStore } from '../../store';
import { gesturePrice, nameOf } from './words';

type Say = (text: string) => void;

function Gesture({ one, name, say }: { one: CourtGestureView; name: string; say: Say }) {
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
            title: t.gestures[gesture], text: fill(t.gestureSay[gesture], { name }), command: { c: 'court', gesture, cost }, quiet: true, done: t.gestureDone[gesture],
            facts: [{ label: t.cost, value: fmtExactMoney(cost) }, ...(attention > 0 ? [{ label: t.attention, value: pointsText(attention) }] : [])], ...(attention > 0 && { note: t.gestureNote }),
          }}
          onCancel={() => setAsking(false)}
          onDone={() => { setAsking(false); say(t.gestureDone[gesture]); }}
        />
      )}
    </li>
  );
}

export function Together({ couple, say }: { couple: CoupleView; say: Say }) {
  return (
    <section className="family-part">
      <h3 title={t.togetherHelp}>{t.together}</h3>
      <ul className="family-options" data-testid="family-gestures">
        {couple.gestures.map((one) => <Gesture key={one.gesture} one={one} name={couple.person.firstName} say={say} />)}
      </ul>
    </section>
  );
}

export function Wedding({ courtship: { person, wedding: { cost, answer, block }, hasProposed }, say }: { courtship: CourtshipView; say: Say }) {
  const name = person.firstName, w = t.wedding;
  const reason = block === null || (block === 'notYet' && answer !== 'yes') ? null : it.errors[block];
  return (
    <section className="family-part" data-testid="family-wedding">
      <h3>{w.title}</h3>
      <p>{hasProposed ? fill(w.proposed, { name }) : reason ?? w.answer[answer]}</p>
      {hasProposed && reason !== null && <p className="quiet">{reason}</p>}
      <div className="family-actions">
        <ProposalButton
          label={hasProposed ? w.accept : fill(w.ask, { name })} className="primary" disabled={block !== null || answer !== 'yes'} onDone={say}
          proposal={{
            title: w.title, text: fill(w.text, { name: nameOf(person) }), note: fill(w.note, { name }), facts: [{ label: w.cost, value: fmtExactMoney(cost) }], command: { c: 'marry', cost },
            quiet: true, refusals: { notYet: w.refused }, done: fill(w.done, { name }),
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
function PartDialog({ spouse: { person, separation }, onCancel, onDone }: { spouse: SpouseView; onCancel(): void; onDone: Say }) {
  const run = useStore((s) => s.run);
  const [order, setOrder] = useState<Id[]>(() => separation.shares.map(({ companyId }) => companyId));
  const p = t.part, name = person.firstName, inShares = separation.settlement - separation.cash;
  const byId = new Map(separation.shares.map((one) => [one.companyId, one]));
  return (
    <Dialog
      title={fill(p.title, { name })} text={fill(p.text, { name: nameOf(person) })} note={fill(p.note, { name })} action={p.open}
      facts={[
        { label: p.grown, value: fmtMoney(separation.grown) }, { label: fill(p.settlement, { name }), value: fmtMoney(separation.settlement) },
        ...(separation.settlement > 0 ? [{ label: p.cash, value: fmtMoney(separation.cash) }] : []), ...(separation.released !== undefined ? [{ label: p.released, value: fmtMoney(separation.released) }] : []), ...(inShares > 0 ? [{ label: p.shares, value: fmtMoney(inShares) }] : []),
      ]}
      act={async () => {
        const refusal = await run({ c: 'separate', settlement: separation.settlement, cash: separation.cash, shares: order }, { quiet: true });
        return refusal && it.errors[refusal];
      }}
      onCancel={onCancel} onDone={() => onDone(fill(p.done, { name }))}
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

export function Parting({ spouse, say }: { spouse: SpouseView; say: Say }) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <button type="button" className="control small family-part-button" onClick={() => setAsking(true)}>{t.part.open}</button>
      {asking && <PartDialog spouse={spouse} onCancel={() => setAsking(false)} onDone={(done) => { setAsking(false); say(done); }} />}
    </>
  );
}

/** In a word, never a number; and what they have said, if they think of leaving. */
export function Closeness({ couple: { closeness }, coldUntilIso }: { couple: CoupleView; coldUntilIso: string | null }) {
  return (
    <>
      <p className={`family-close close-${closeness}`}>{t.closeness[closeness]}</p>
      {coldUntilIso !== null && <p className="family-cold">{fill(t.untilCold, { date: fmtDate(coldUntilIso) })}</p>}
    </>
  );
}
