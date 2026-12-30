/** Whom the player may meet: whom they would like to, where, and the people who are there this quarter. */
import { useState } from 'react';
import { MEETING_PLACES } from '../../../engine/types';
import type { MeetingPlace } from '../../../engine/types';
import type { PartnersView } from '../../../engine/viewTypes';
import { familyPage } from '../../../i18n/familyPage';
import { fmtDate, fmtExactMoney } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import { fillFamily } from '../../../i18n/surnames';
import { traitText } from '../../../i18n/traits';
import { useTraitsReach } from '../../reach';
import { useSimQuery } from '../../useSimQuery';
import { ProposalButton } from '../ConfirmDialog';
import { TraitMark } from '../creation/marks';
import { Portrait } from '../person/Portrait';
import { Segmented } from '../Segmented';
import { OfHouse } from './Couple';
import { ageText, nameOf } from './words';

const t = familyPage.meet;
type Whom = keyof typeof t.whom;
const WHOM: Whom[] = ['f', 'm', 'any'];

function Offer({ offer, quarter, place, sex, say }: { offer: PartnersView['offers'][number]; quarter: number; place: MeetingPlace; sex: 'm' | 'f' | null; say(text: string): void }) {
  const { index, id, look, age, traits, cost, block, firstName, house } = offer, name = nameOf(offer);
  const reach = useTraitsReach() ?? 'world';
  return (
    <li className="family-met" data-testid="partner">
      <Portrait id={id ?? index} name={name} size="page" facts={{ look, sex: offer.sex, age }} dress={place === 'work' ? 'smart' : 'relaxed'} />
      <div>
        <p className="family-met-name">{name}</p>
        <OfHouse house={house} />
        <p className="quiet num">{ageText(age)}</p>
        {traits.length > 0 && (
          <ul className="trait-badges" aria-label={t.traits}>
            {traits.map((trait) => {
              const words = traitText(trait, offer.sex, reach);
              return words !== null && <li key={trait} title={`+ ${words.good}\n− ${words.bad}`}><TraitMark id={trait} size={16} /> {words.name}</li>;
            })}
          </ul>
        )}
        <p className="quiet num">{block === null ? (cost > 0 ? fmtExactMoney(cost) : t.free) : it.errors[block]}</p>
        <ProposalButton
          label={t.short} name={fill(t.choose, { name })} disabled={block !== null} onDone={say}
          proposal={{
            title: fill(t.choose, { name: firstName }), text: fill(t.text, { name }), note: house === undefined ? t.note : [`${fillFamily(familyPage.ofHouse.who, { family: house.name })}.`, familyPage.ofHouse[house.isFull ? 'invitedFull' : 'invited'], familyPage.ofHouse.leaves, t.note].join(' '), facts: cost > 0 ? [{ label: familyPage.cost, value: fmtExactMoney(cost) }] : [],
            command: { c: 'meetSomebody', place, quarter, sex, index, cost }, quiet: true, refusals: { termsChanged: t.gone }, done: fill(t.done, { name: firstName }),
          }}
        />
      </div>
    </li>
  );
}

export function Meet({ say }: { say(text: string): void }) {
  // Said each time, and kept nowhere.
  const [whom, setWhom] = useState<Whom>('any');
  const [place, setPlace] = useState<MeetingPlace>('friends');
  const sex = whom === 'any' ? null : whom;
  const { answer } = useSimQuery<PartnersView>('partners', place, sex);
  const isCurrent = answer !== null && answer.args[0] === place && answer.args[1] === sex, view = answer?.value;
  return (
    <section className="family-told" data-testid="family-meet">
      <h2>{t.title}</h2>
      <p className="quiet">{t.lead}</p>
      <div className="family-choices">
        <Segmented<Whom> label={t.who} value={whom} onChange={setWhom} options={WHOM.map((value) => ({ value, label: t.whom[value] }))} />
        <Segmented<MeetingPlace> label={t.where} value={place} onChange={setPlace} options={MEETING_PLACES.map((value) => ({ value, label: t.places[value] }))} />
      </div>
      {view !== undefined && (view.offers.length === 0
        ? <p className="quiet">{t.none}</p>
        : (
          <>
            <ul className="family-offers" aria-busy={!isCurrent}>
              {view.offers.map((offer) => <Offer key={`${view.quarter} ${place} ${whom} ${offer.index}`} offer={offer} quarter={view.quarter} place={place} sex={sex} say={say} />)}
            </ul>
            <p className="quiet num">{fill(t.until, { date: fmtDate(view.untilIso) })}</p>
          </>
        ))}
    </section>
  );
}
