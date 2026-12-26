/** The second step: where the money, the name and the first contacts come from. */
import { ABILITIES, FAMILY_KINDS } from '../../../engine/types';
import { creation } from '../../../i18n/creation';
import { fmtMoney, fmtNumber } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import { FAMILIES } from '../../../worker/starts';
import { Stars } from '../Stars';
import { hasTrade } from './draft';
import type { Choice, Choose } from './draft';
import { HouseMark } from './marks';
import { Pick } from './Pick';

const t = creation.family;

export function FamilyStep({ choice, choose }: { choice: Choice; choose: Choose }) {
  return (
    <>
      <fieldset className="families">
        <legend className="creation-unseen">{t.label}</legend>
        {FAMILY_KINDS.map((family) => {
          const { cash, fameStars, contacts, salary } = FAMILIES[family];
          return (
            <Pick key={family} name="family" className="family" testId={`family-${family}`} checked={choice.family === family} onChoose={() => choose({ family })}>
              <HouseMark family={family} />
              <strong>{creation.families[family]}</strong>
              <span className="family-cash num">{fmtMoney(cash)}</span>
              <span className="family-what">{t.about[family].what}</span>
              <span className="family-facts">
                <span>{t.fame}</span> <Stars at={fameStars} />
                <span>{t.contacts}</span> <span className="num">{contacts === 0 ? t.contactsNone : fill(t.contactsSome, { n: fmtNumber(contacts) })}</span>
                <span>{t.salary}</span> <span className="num">{salary === 0 ? it.newGame.noSalary : fill(it.newGame.perMonth, { amount: fmtMoney(salary) })}</span>
              </span>
            </Pick>
          );
        })}
      </fieldset>
      {hasTrade(choice.family) && (
        <fieldset className="trades" data-testid="trades">
          <legend>{t.trade} <span className="quiet">{t.tradeHelp}</span></legend>
          <div>
            {ABILITIES.map((ability) => (
              <Pick key={ability} name="trade" className="trade" checked={choice.trade === ability} onChoose={() => choose({ trade: ability })}>
                {it.career.ability[ability]}
              </Pick>
            ))}
          </div>
        </fieldset>
      )}
    </>
  );
}
