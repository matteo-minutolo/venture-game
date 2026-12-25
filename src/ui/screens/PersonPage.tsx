/** The card of a person: what everybody knows of them, and their abilities as far as the player can tell. */
import type { Ability, Id } from '../../engine/types';
import type { CareerView, PersonView, RulesView } from '../../engine/viewTypes';
import { fmtDate, fmtNumber } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { Abilities } from '../components/Abilities';
import { EstimateText } from '../components/EstimateText';
import { Fame } from '../components/Governance';
import { Link } from '../components/Link';
import { Fact, Panel } from '../components/Panel';
import { RealPersonNote } from '../components/RealNames';
import { PastRoles, roleText } from '../components/RoleList';
import { schoolingText } from '../schooling';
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

function Roles({ person }: { person: PersonView }) {
  const { roles, isPlayer, attention, attentionLimit } = person;
  const used = { used: fmtNumber(attention), limit: fmtNumber(attentionLimit) };
  const isOver = attention > attentionLimit;
  const side = (
    <span className={isOver ? 'num loss helped' : 'num quiet helped'} title={t.attentionHelp}>
      {fill(t.attentionUsed, used)}
    </span>
  );
  return (
    <Panel title={t.roles} side={side} testId="person-roles">
      {isOver && (
        <p className="person-over" role="note">
          {t.overLimit}
        </p>
      )}
      {roles.length === 0 ? (
        <p className="quiet">{isPlayer ? t.noRolesMine : t.noRoles}</p>
      ) : (
        <ul className="person-roles">
          {roles.map((role) => (
            <li key={`${role.companyId} ${role.kind} ${role.area}`}>
              <span>{roleText(role)}</span>
              <Link to="company" params={{ companyId: role.companyId }} className="company-link">
                {role.companyName}
              </Link>
              <span className="quiet num">{fill(t.since, { date: fmtDate(role.sinceIso) })}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/** What the posts of a person ask of them. */
const askedFor = ({ roles }: PersonView): Ability[] =>
  roles.flatMap(({ kind, area }) => (kind === 'ceo' ? ['lead' as const] : kind === 'cLevel' && area !== null ? [area] : []));

function Card({ person }: { person: PersonView }) {
  const { fameStars, abilities, isPlayer, schooling } = person;
  // What fame and skill are worth to a company is said only in a game where the team moves its accounts.
  const rules = useSimQuery<RulesView>('rules').answer?.value;
  // Whether abilities change is the same for everybody in a game: the player's career tells it.
  const grows = useSimQuery<CareerView | null>('career').answer?.value?.grows;
  const teamCounts = rules?.teamCounts;
  const fameGetsHarder = rules?.fameGetsHarder === true;
  const [, two, three, four, five] = (rules?.fameSalesY ?? []).map((part) => `+${fmtNumber(Math.round(100 * part))}%`);
  return (
    <div data-testid="person-page">
      <header className="company-head">
        <Back />
        <div className="company-title">
          <h1>{person.name}</h1>
          <p className="company-tags">
            {isPlayer && <span className="tag tag-mine">{t.me}</span>}
            {person.diedIso === null ? (
              <span className="quiet num">{fill(t.age, { n: fmtNumber(person.age) })}</span>
            ) : (
              <>
                <span className="tag tag-void">{t.dead}</span>
                <span className="quiet num" data-testid="person-life">
                  {fill(t.life, { born: fmtDate(person.bornIso), died: fmtDate(person.diedIso), n: fmtNumber(person.age) })}
                </span>
              </>
            )}
            {schooling !== null && <span className="quiet">{schoolingText(schooling)}</span>}
          </p>
        </div>
        <RealPersonNote realName={person.realName} />
      </header>
      <dl className="figures person-figures">
        <Fact label={t.fame} help={t.fameHelp}>
          <span data-testid="person-fame">
            <Fame stars={fameStars} />
          </span>
        </Fact>
        {!person.alive && (
          <Fact label={t.wealth} help={t.wealthHelp}>
            <span data-testid="person-wealth">
              {person.wealthAtDeath === null ? t.wealthUnknown : <EstimateText value={person.wealthAtDeath} />}
            </span>
          </Fact>
        )}
      </dl>
      <div className="person-grid">
        {abilities.length > 0 && (
          <Abilities
            views={abilities}
            first={askedFor(person)}
            mark={isPlayer ? it.career.forMyPost : it.career.forPost}
            isMine={isPlayer}
            note={grows === false ? it.career.still : undefined}
          />
        )}
        <div className="person-posts">
          {person.alive && <Roles person={person} />}
          <PastRoles roles={person.pastRoles} testId="person-past-roles" />
        </div>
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
            {person.alive && (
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
      </div>
    </div>
  );
}

export function PersonPage({ id }: { id: Id }) {
  const { answer, failed } = useSimQuery<PersonView | null>('person', id);
  // While the page changes, the answer may still be about the person before.
  const person = answer !== null && answer.args[0] === id ? answer.value : undefined;
  return (
    <section className="screen page">
      {person === undefined && failed && (
        <>
          <Back />
          <p className="empty">{it.common.failed}</p>
        </>
      )}
      {person === null && (
        <>
          <Back />
          <p className="empty">{t.unknown}</p>
        </>
      )}
      {person && <Card person={person} />}
    </section>
  );
}
