/** Posts in words, as lists show them. */
import type { PersonView } from '../../engine/viewTypes';
import { fill, it } from '../../i18n/it';
import { MarkedLink, NoMark } from './CompanyMark';
import { Panel } from './Panel';

/** A post in words: an executive is told by what they look after. */
export function roleText({ kind, area }: Pick<PersonView['roles'][number], 'kind' | 'area'>): string {
  return kind === 'cLevel' && area !== null ? fill(it.person.execOf, { area: it.execArea[area] }) : it.roleKind[kind];
}

/** The posts of the past that are worth telling, with the years; nothing if there are none. */
export function PastRoles({ roles, testId }: { roles: PersonView['pastRoles']; testId: string }) {
  if (roles.length === 0) return null;
  return (
    <Panel title={it.person.pastRoles} testId={testId}>
      <ul className="person-roles">
        {roles.map((role) => (
          <li key={`${role.companyId} ${role.companyName} ${role.kind} ${role.area} ${role.fromIso}`}>
            <span>{roleText(role)}</span>
            {role.companyId === null ? (
              <span className="marked">
                <NoMark size="row" />
                {role.companyName}
              </span>
            ) : (
              <MarkedLink id={role.companyId} name={role.companyName} className="company-link" />
            )}
            <span className="quiet num">{fill(it.person.fromTo, { from: role.fromIso.slice(0, 4), to: role.toIso.slice(0, 4) })}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
