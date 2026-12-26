/** A child: born to the two who are married, or adopted; the player says which, and nobody says whether. */
import type { AdoptionView, FamilyView } from '../../../engine/viewTypes';
import { familyPage } from '../../../i18n/familyPage';
import { fmtExactMoney } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import { useSimQuery } from '../../useSimQuery';
import { ProposalButton } from '../ConfirmDialog';
import { Portrait } from '../person/Portrait';
import { ageText } from './words';

const t = familyPage.wish;

function Born({ family: { child: { wants, block }, spouse }, say }: { family: FamilyView; say(text: string): void }) {
  const name = spouse?.person.firstName ?? '';
  return (
    <section className="family-part" data-testid="family-wish">
      <h3>{t.born}</h3>
      <p>{block === 'onlyAdoption' ? t.noMore : block !== null ? it.errors[block] : fill(wants ? t.on : t.off, { name })}</p>
      {(wants || block === null) && (
        <ProposalButton
          label={wants ? t.stop : t.start} onDone={say}
          proposal={{ title: wants ? t.stop : t.start, text: fill(wants ? t.stopText : t.startText, { name }), ...(!wants && { note: t.startNote }), facts: [], command: { c: 'tryForChild', on: !wants }, quiet: true, done: wants ? t.stopDone : t.startDone }}
        />
      )}
    </section>
  );
}

/** That they are at home is told by the large card of that day. */
function Adoption() {
  const view = useSimQuery<AdoptionView>('adoption').answer?.value;
  if (view === undefined) return null;
  return (
    <section className="family-part" data-testid="family-adoption">
      <h3>{t.adopt}</h3>
      <p className="quiet">{view.offers.length === 0 ? t.none : fill(t.adoptLead, { sum: fmtExactMoney(view.offers[0]!.cost) })}{view.block !== null && ` ${it.errors[view.block]}`}</p>
      <ul className="family-offers">
        {view.offers.map(({ index, firstName, sex, look, age, cost }) => (
          <li key={`${view.year} ${index}`} className="family-met" data-testid="adoptable">
            <Portrait id={index} name={firstName} size="page" facts={{ look, sex, age }} />
            <div>
              <p className="family-met-name">{firstName}</p>
              <p className="quiet num">{ageText(age)}</p>
              <ProposalButton
                label={t.adopt} name={fill(t.adoptOne[sex], { name: firstName })} disabled={view.block !== null}
                proposal={{
                  title: fill(t.adoptOne[sex], { name: firstName }), text: fill(t.adoptText[sex], { name: firstName }), note: t.adoptNote, facts: [{ label: t.adoptCost, value: fmtExactMoney(cost) }],
                  command: { c: 'adopt', year: view.year, index, cost }, quiet: true, refusals: { termsChanged: t.gone }, done: fill(t.adoptDone, { name: firstName }),
                }}
              />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Wish({ family, mySex, say }: { family: FamilyView; mySex: 'm' | 'f'; say(text: string): void }) {
  const { spouse } = family, isSame = spouse?.person.sex === mySex, mayBear = spouse !== null && !isSame;
  return (
    <section className="family-told" data-testid="family-children">
      <h2>{mayBear ? t.title : t.alone.title}</h2>
      <p className="quiet">{mayBear ? t.lead : isSame ? t.never : t.alone.lead}</p>
      {mayBear && <Born family={family} say={say} />}
      <Adoption />
    </section>
  );
}
