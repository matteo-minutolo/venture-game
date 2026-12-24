/** The card of a person: what everybody knows of them, and their skill as far as the player can tell. */
import type { Id } from '../../engine/types';
import type { PersonView, RulesView } from '../../engine/viewTypes';
import { fmtDate, fmtNumber } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { EstimateText } from '../components/EstimateText';
import { Fame } from '../components/Governance';
import { Link } from '../components/Link';
import { Fact, Panel } from '../components/Panel';
import { RealPersonNote } from '../components/RealNames';
import { Stars } from '../components/Stars';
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

/** A post in words: an executive is told by what they look after. */
function roleText({ kind, area }: Pick<PersonView['roles'][number], 'kind' | 'area'>): string {
  return kind === 'cLevel' && area !== null ? fill(t.execOf, { area: it.execArea[area] }) : it.roleKind[kind];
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

/** The posts of the past that are worth telling, with the years; nothing if there are none. */
function PastRoles({ person }: { person: PersonView }) {
  if (person.pastRoles.length === 0) return null;
  return (
    <Panel title={t.pastRoles} testId="person-past-roles">
      <ul className="person-roles">
        {person.pastRoles.map((role) => (
          <li key={`${role.companyId} ${role.companyName} ${role.kind} ${role.area} ${role.fromIso}`}>
            <span>{roleText(role)}</span>
            {role.companyId === null ? (
              <span>{role.companyName}</span>
            ) : (
              <Link to="company" params={{ companyId: role.companyId }} className="company-link">
                {role.companyName}
              </Link>
            )}
            <span className="quiet num">{fill(t.fromTo, { from: role.fromIso.slice(0, 4), to: role.toIso.slice(0, 4) })}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function Card({ person }: { person: PersonView }) {
  const { fameStars, skillStars, isPlayer } = person;
  // What fame and skill are worth to a company is said only in a game where the team moves its accounts.
  const rules = useSimQuery<RulesView>('rules').answer?.value;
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
        {skillStars !== null && (
          <Fact label={t.skill} help={isPlayer ? t.skillMine : t.skillHelp}>
            <span data-testid="person-skill">
              <Stars {...skillStars} />
            </span>
          </Fact>
        )}
        {!person.alive && (
          <Fact label={t.wealth} help={t.wealthHelp}>
            <span data-testid="person-wealth">
              {person.wealthAtDeath === null ? t.wealthUnknown : <EstimateText value={person.wealthAtDeath} />}
            </span>
          </Fact>
        )}
      </dl>
      <div className="person-grid">
        {person.alive && <Roles person={person} />}
        <PastRoles person={person} />
        <Panel title={t.counts}>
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
