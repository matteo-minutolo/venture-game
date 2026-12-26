/** Whom the player knows: friends and rivals, who teaches and who learns, whom they work with; what each thinks of them, and why. */
import { useState } from 'react';
import type { CharacterView, PeopleGroup, PeopleSort, PeopleView } from '../../engine/viewTypes';
import { fmtDate, fmtNumber } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { personCard } from '../../i18n/person';
import { groups, people as t, tieWord } from '../../i18n/relations';
import { DataTable } from '../components/DataTable';
import type { Column } from '../components/DataTable';
import { Link } from '../components/Link';
import { OpinionBar, signed, useReasonText } from '../components/person/Opinion';
import { PersonFace } from '../components/person/Portrait';
import { PersonLink } from '../components/PersonLink';
import { Segmented } from '../components/Segmented';
import { useFace } from '../faces';
import { useStore } from '../store';
import { useSimQuery, useSimRows } from '../useSimQuery';
import './people.css';

type Row = PeopleView['rows'][number];

function Who({ row: { person, age, post } }: { row: Row }) {
  return (
    <span className="people-who">
      <PersonFace id={person.id} name={person.name} size="card" />
      <span>
        <span className="people-first">
          <PersonLink id={person.id} name={person.name} className="people-name" />
          <span className="quiet num">{fill(it.person.age, { n: fmtNumber(age) })}</span>
        </span>
        <span className="quiet">{post === null ? t.noPost : fill(t.postAt, { role: it.roleKind[post.kind], company: post.companyName })}</span>
      </span>
    </span>
  );
}

function TieOf({ row: { person, tie } }: { row: Row }) {
  const sex = useFace(person.id)?.sex;
  return tie === null || sex === undefined ? null : <span className={`life-tie tie-${tie}`}>{tieWord(tie, sex)}</span>;
}

function Opinion({ value }: { value: number | null }) {
  if (value === null) return <span className="quiet">{it.common.none}</span>;
  return (
    <span className="people-opinion">
      <strong className={`num ${value > 0 ? 'opinion-for' : value < 0 ? 'opinion-against' : 'opinion-even'}`}>{signed(value)}</strong>
      <OpinionBar value={value} />
    </span>
  );
}

function Why({ row: { person, reason, opinion } }: { row: Row }) {
  const textOf = useReasonText(person.id, person.name);
  if (reason === null) return opinion === null ? null : <span className="quiet">{t.noReason}</span>;
  const text = textOf(reason);
  return <span className="people-why" title={text}>{text}{reason.companyName !== null && <span className="quiet"> {reason.companyName}</span>}</span>;
}

const COLUMNS: Column<Row, never>[] = [
  { id: 'person', title: t.columns.person, width: 'minmax(320px, 1.4fr)', cell: (row) => <Who row={row} /> },
  { id: 'tie', title: t.columns.tie, width: '96px', cell: (row) => <TieOf row={row} /> },
  { id: 'opinion', title: t.columns.opinion, width: '150px', cell: ({ opinion }) => <Opinion value={opinion} /> },
  { id: 'reason', title: t.columns.reason, width: 'minmax(200px, 1.1fr)', cell: (row) => <Why row={row} /> },
  { id: 'met', title: t.columns.met, width: '124px', cell: ({ metIso }) => <span className="num quiet">{metIso === null ? t.metBefore : fill(t.metFrom, { date: fmtDate(metIso) })}</span> },
];

const GROUPS = Object.keys(groups) as PeopleGroup[];
const SORTS = Object.keys(t.sorts) as PeopleSort[];
/** Where nobody has an opinion yet, only what there is to tell. */
const PLAIN = {
  columns: COLUMNS.filter(({ id }) => id === 'person' || id === 'met'),
  groups: GROUPS.filter((group) => group !== 'friends' && group !== 'rivals' && group !== 'mentors'),
  sorts: SORTS.filter((sort) => sort !== 'opinion'),
};

export function People() {
  const { group, sort: chosen, scroll } = useStore((s) => s.people);
  const setPeople = useStore((s) => s.setPeople);
  const go = useStore((s) => s.go);
  const [first, setFirst] = useState(0);
  const counts = useSimQuery<PeopleView>('people', 'all', 'name', 0, 0).answer?.value?.counts;
  const choose = useSimQuery<CharacterView | null>('character').answer?.value?.choose ?? null;
  const isPlain = choose !== null;
  const sort = isPlain && chosen === 'opinion' ? 'name' : chosen;
  const rows = useSimRows<Row>('people', [group, sort], [], first);
  return (
    <section className="screen">
      <header className="screen-head">
        <h1>{t.title}</h1>
        <p className="quiet">{t.lead}</p>
      </header>
      {choose !== null && (
        <div className="can-choose people-choose" data-testid="people-choose">
          <p>{t.choose}</p>
          <Link to="character" className="control">{personCard.choose.toCharacter}</Link>
        </div>
      )}
      {counts !== undefined && (
        <div className="people-filters">
          <Segmented
            label={t.group} value={group} onChange={(value) => setPeople({ group: value })}
            // An empty group is still told, for what makes one is worth knowing.
            options={(isPlain ? PLAIN.groups : GROUPS).map((value) => ({ value, label: `${groups[value]} ${fmtNumber(counts[value])}` }))}
          />
          <Segmented label={t.sort} value={sort} onChange={(value) => setPeople({ sort: value })} options={(isPlain ? PLAIN.sorts : SORTS).map((value) => ({ value, label: t.sorts[value] }))} />
        </div>
      )}
      {rows.total === 0 && <p className="empty">{t.empty[group]}</p>}
      {rows.total !== null && rows.total > 0 && (
        <DataTable
          label={t.title} columns={isPlain ? PLAIN.columns : COLUMNS} total={rows.total} rowAt={rows.at} layout="tall" rowTestId="known-person"
          onOpen={({ person }) => go('person', { personId: person.id })}
          onScrollTo={setFirst} rowsKey={`${group} ${sort}`} scroll={scroll} onLeave={(left) => setPeople({ scroll: left })}
        />
      )}
      {rows.failed && rows.total === null && <p className="empty">{it.common.failed}</p>}
    </section>
  );
}
