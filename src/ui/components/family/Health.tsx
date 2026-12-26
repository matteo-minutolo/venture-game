/** What somebody of the household suffers from, and how they are looked after: what is felt, and nothing of how it will go. */
import type { Care } from '../../../engine/types';
import type { ConditionView, FamilyAskView, LifePerson } from '../../../engine/viewTypes';
import { familyPage } from '../../../i18n/familyPage';
import { fmtDate, fmtExactMoney } from '../../../i18n/format';
import { fill } from '../../../i18n/it';
import { pointsText } from '../../../i18n/lifeEvents';
import { ProposalButton } from '../ConfirmDialog';
import { nameOf } from './words';

const t = familyPage.health;
const CARES: Care[] = [0, 1, 2];
const priceOf = (cost: number) => (cost === 0 ? t.free : fill(t.month, { sum: fmtExactMoney(cost) }));

interface Props { person: LifePerson; conditions: ConditionView[]; isMine: boolean; /** The choice waits for an answer, be it to leave things as they are. */ ask: FamilyAskView | undefined; say(text: string): void }

export function Health({ person, conditions, isMine, ask, say }: Props) {
  return (
    <section className={`family-part${ask === undefined ? '' : ' family-asked'}`} data-testid="family-health">
      <h3>{t.title}</h3>
      {conditions.map(({ condition, sinceIso, attention, care }, i) => (
        <div key={`${condition} ${i}`} className="family-ill">
          <p>
            <strong>{t.names[condition]}</strong> <span className="quiet num">{fill(t.since, { date: fmtDate(sinceIso) })}</span>
          </p>
          {isMine && attention > 0 && <p>{fill(t.attention, { points: pointsText(attention) })} {t.advice[condition]}</p>}
          {care !== null && ask !== undefined && <p>{fill(familyPage.until, { date: fmtDate(ask.untilIso) })} {t.keeps}</p>}
          {care !== null && (
            <ul className="family-options three" aria-label={t.care}>
              {CARES.map((level) => {
                // Promised only where it is so: the player heals whatever the care, and of the last stretch nobody does.
                const helps = !isMine && condition === 'serious';
                const cost = care.costsM[level], isNow = care.level === level && ask === undefined, words = { name: nameOf(person), care: t.cares[level].toLocaleLowerCase('it') };
                return (
                  <li key={level} className={isNow ? 'family-now' : undefined}>
                    <span className="family-option-name">{t.cares[level]}</span>
                    <span className="quiet num">{priceOf(cost)}</span>
                    {isNow ? <span className="family-is">{t.now}</span> : (
                      <ProposalButton
                        label={familyPage.pick} name={fill(t.choose, { care: t.cares[level] })} className="control small" onDone={say}
                        proposal={{
                          title: t.care, text: fill(isMine ? t.careTextMine : t.careText, words), ...(helps && { note: t.careNote }), facts: [{ label: familyPage.cost, value: priceOf(cost) }],
                          command: { c: 'chooseCare', personId: person.id, care: level, costM: cost }, quiet: true, done: t.careDone,
                        }}
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ))}
    </section>
  );
}
