/** The card of a person: what everybody knows of them, and their abilities as far as the player can tell. */
import type { Id } from '../../engine/types';
import type { PersonView, RulesView } from '../../engine/viewTypes';
import { fmtNumber } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { Panel } from '../components/Panel';
import { WorkOnCard } from '../components/family/Work';
import { PersonCard } from '../components/person/PersonCard';
import { useSimQuery } from '../useSimQuery';

const t = it.person;

function Back() {
  return (
    <button type="button" className="plain back" onClick={() => history.back()}>
      <svg width="6" height="10" viewBox="0 0 6 10" aria-hidden="true">
        <path d="M5 1L1 5l4 4" />
      </svg>
      {it.company.back}
    </button>
  );
}

/** What fame, skill and attention are worth to a company: said only in a game where the team moves its accounts. */
function WhatCounts({ person: { alive, isPlayer }, rules }: { person: PersonView; rules: RulesView | undefined }) {
  const teamCounts = rules?.teamCounts;
  const fameGetsHarder = rules?.fameGetsHarder === true;
  const [, two, three, four, five] = (rules?.fameSalesY ?? []).map((part) => `+${fmtNumber(Math.round(100 * part))}%`);
  return (
    <Panel title={t.counts} className="person-what-counts">
      <ul className="person-counts">
        <li>
          <strong>{t.fame}.</strong> {t.fameHelp} {teamCounts === true && t.fameCounts}
          {teamCounts === true && (
            <span className="person-fame-sales" data-testid="fame-sales">
              {fill(t.fameSales, { two: two!, three: three!, four: four!, five: five! })} {fameGetsHarder && t.fameTop}
            </span>
          )}
        </li>
        {alive && (
          <>
            <li>
              <strong>{t.skill}.</strong> {isPlayer ? t.skillMine : t.skillHelp} {teamCounts === true && t.skillCounts}
            </li>
            <li>
              <strong>{t.attention}.</strong> {t.attentionHelp} {t.overLimitRule}
            </li>
          </>
        )}
        {teamCounts === false && <li>{it.governance.oldGame}</li>}
      </ul>
    </Panel>
  );
}

export function PersonPage({ id }: { id: Id }) {
  const { answer, failed } = useSimQuery<PersonView | null>('person', id);
  const rules = useSimQuery<RulesView>('rules').answer?.value;
  // While the page changes, the answer may still be about the person before.
  const person = answer !== null && answer.args[0] === id ? answer.value : undefined;
  return (
    <section className="screen page">
      {(person !== undefined || failed) && <Back />}
      {person === undefined && failed && <p className="empty">{it.common.failed}</p>}
      {person === null && <p className="empty">{t.unknown}</p>}
      {person && (
        <PersonCard key={id} person={person} reach={rules?.traits} note={rules?.stillAbilities === true ? it.career.still : undefined}>
          {person.alive && !person.isPlayer && <WorkOnCard personId={id} />}
          {(person.age >= 18 || !person.alive) && <WhatCounts person={person} rules={rules} />}
        </PersonCard>
      )}
    </section>
  );
}
