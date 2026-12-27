import { Fragment } from 'react';
import type { ReactNode } from 'react';
import type { Id } from '../../engine/types';
import type { HolderRef } from '../../engine/viewTypes';
import { fmtNames } from '../../i18n/format';
import { Link } from './Link';
import { PersonFace } from './person/Portrait';

/** The name of a person, which leads to their card. */
export function PersonLink({ id, name, className }: { id: Id; name: string; className?: string }) {
  return (
    <Link to="person" params={{ personId: id }} className={className}>
      {name}
    </Link>
  );
}

/** The same with their face, as lists show it. */
export function FacedLink({ id, name, dead }: { id: Id; name: string; dead?: boolean }) {
  return (
    <Link to="person" params={{ personId: id }} className="faced">
      <PersonFace id={id} name={name} size="row" dead={dead} />
      <span title={name}>{name}</span>
    </Link>
  );
}

/** Whoever holds shares, buys them or sells them; `kind` is that of a holder. Funds have no page. */
export function HolderName({ id, name, kind }: { id: Id; name: string; kind: string }) {
  if (kind === 'person') return <PersonLink id={id} name={name} />;
  return kind === 'company' ? <Link to="company" params={{ companyId: id }}>{name}</Link> : <>{name}</>;
}

/** «Ada Riva, Ugo Neri e Riva Holding», each with a link to their page, whoever has one. */
export function HolderNames({ people }: { people: readonly HolderRef[] }) {
  const parts: ReactNode[] = [];
  let rest = fmtNames(people.map(({ name }) => name));
  for (const { id, name, kind } of people) {
    const at = rest.indexOf(name);
    parts.push(rest.slice(0, at), <HolderName id={id} name={name} kind={kind} />);
    rest = rest.slice(at + name.length);
  }
  return <>{[...parts, rest].map((part, i) => <Fragment key={i}>{part}</Fragment>)}</>;
}
