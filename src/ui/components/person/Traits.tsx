/** The character of a person as far as the player knows it: small marks beside a name, and on their card what each means. */
import type { Id, TraitId } from '../../../engine/types';
import type { PersonView } from '../../../engine/viewTypes';
import { myTraitText, traitForYou } from '../../../i18n/myTraits';
import { personCard } from '../../../i18n/person';
import { traitText } from '../../../i18n/traits';
import { useFace } from '../../faces';
import { useTraitsReach } from '../../reach';
import { TraitMark } from '../creation/marks';
import { Panel } from '../Panel';

const t = personCard.traits;

/** Beside whoever is in a list, if anything is known of them; `traits` is left out of the views when there is nothing to tell. */
export function TraitBadges({ id, traits }: { id: Id; traits: readonly TraitId[] | undefined }) {
  if (traits === undefined || traits.length === 0) return null;
  return <Badges id={id} traits={traits} />;
}

function Badges({ id, traits }: { id: Id; traits: readonly TraitId[] }) {
  const reach = useTraitsReach() ?? 'world';
  // The words change with who has them, and the game says it with their face.
  const sex = useFace(id)?.sex;
  return (
    <ul className="trait-badges" aria-label={t.title}>
      {traits.map((trait) => {
        const words = sex === undefined ? null : traitText(trait, sex, reach);
        return (
          <li key={trait} title={words === null ? undefined : `+ ${words.good}\n− ${words.bad}`}>
            <TraitMark id={trait} size={15} /> {words?.name}
          </li>
        );
      })}
    </ul>
  );
}

/** Each opens on what it gives, what it costs and, of another, what to expect from them. */
export function TraitsPanel({ person: { id, traits, moreTraits, isPlayer }, reach }: { person: PersonView; reach: 'world' | 'player' }) {
  const sex = useFace(id)?.sex ?? 'm';
  const isOld = reach === 'player';
  const note = isPlayer ? (traits.length === 0 ? t.none : null) : traits.length === 0 ? t.unknown : moreTraits ? t.more : null;
  return (
    <Panel title={isPlayer ? t.titleMine : t.title} testId="person-traits">
      {traits.length > 0 && (
        <ul className="person-traits">
          {traits.map((trait) => {
            const words = isPlayer ? myTraitText(trait, sex, reach) : traitText(trait, sex, reach);
            const forYou = isPlayer || isOld ? null : traitForYou(trait);
            return words !== null && (
              <li key={trait}>
                <details name="trait">
                  <summary>
                    <TraitMark id={trait} />
                    <strong>{words.name}</strong>
                    <svg width="12" height="8" viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1.500l5 5 5-5" /></svg>
                  </summary>
                  <div className="person-trait-more">
                    <p className="trait-words">
                      <span className="trait-good">{words.good}</span>
                      <span className="trait-bad">{words.bad}</span>
                    </p>
                    {forYou !== null && <p className="person-trait-you"><strong>{t.forYou}:</strong> {forYou}</p>}
                  </div>
                </details>
              </li>
            );
          })}
        </ul>
      )}
      {note !== null && <p className="quiet">{note} {!isPlayer && t.how}</p>}
      {isOld && traits.length > 0 && <p className="quiet">{t.oldGame}</p>}
    </Panel>
  );
}
