/** Who is known by everybody: the first few beside the life of who is played, and the first hundred by themselves. Of each what they do and how many follow them, and nothing else. */
import { useMemo } from 'react';
import { fmtNumber } from '../../../i18n/format';
import { fill, it } from '../../../i18n/it';
import { publicPage } from '../../../i18n/publicPage';
import { people } from '../../../i18n/relations';
import type { PopularRow } from '../../../engine/viewTypes';
import { useStore } from '../../store';
import { useSimQuery } from '../../useSimQuery';
import { DataTable } from '../DataTable';
import type { Column } from '../DataTable';
import { Link } from '../Link';
import { PersonFace } from '../person/Portrait';
import { Stars } from '../Stars';
import type { Me } from './usePublicLife';
import type { PopularList } from './wanted';
import { peopleText } from './words';

const t = publicPage.popular;
const FEW = 5, MANY = 100, ROW_HEIGHT = 58;

const workText = ({ post }: PopularRow): string => (post === null ? t.free : fill(people.postAt, { role: it.roleKind[post.kind], company: post.companyName }));

export function BestKnown({ onAll }: { onAll(): void }) {
  const { answer } = useSimQuery<PopularList>('popular', 0, FEW);
  if (answer === null) return null;
  const { rows, mine } = answer.value;
  return (
    <section className="public-popular" data-testid="public-popular">
      <header><h2>{t.title}</h2>{rows.length > 0 && <button type="button" className="plain" onClick={onAll}>{t.all}</button>}</header>
      {rows.length === 0 ? <p className="quiet">{t.none}</p> : (
        <ol>
          {rows.slice(0, FEW).map((row) => (
            <li key={row.person.id}>
              <PersonFace id={row.person.id} name={row.person.name} size="card" />
              <span><Link to="person" params={{ personId: row.person.id }}>{row.person.name}</Link><span className="quiet">{row.post?.companyName ?? t.free}</span></span>
              <span className="num">{peopleText(row.followers)}</span>
            </li>
          ))}
        </ol>
      )}
      {mine != null && mine > FEW && <p className="quiet num">{fill(t.mine, { n: fmtNumber(mine) })}</p>}
    </section>
  );
}

export function PopularTable({ me }: { me: Me }) {
  const { answer, failed } = useSimQuery<PopularList>('popular', 0, MANY), go = useStore((s) => s.go);
  const columns = useMemo((): Column<PopularRow & { rank: number }, never>[] => [
    { id: 'rank', title: t.columns.rank, width: '64px', numeric: true, cell: ({ rank }) => <span className="num quiet">{fmtNumber(rank)}</span> },
    {
      id: 'person', title: t.columns.person, width: 'minmax(220px, 1.4fr)',
      cell: ({ person }) => <span className="public-face"><PersonFace id={person.id} name={person.name} size="card" /><Link to="person" params={{ personId: person.id }}>{person.name}</Link>{person.id === me.id && <span className="tag tag-mine">{it.rankings.me}</span>}</span>,
    },
    { id: 'post', title: t.columns.post, width: 'minmax(200px, 1.6fr)', cell: (row) => (row.post === null ? <span className="quiet">{t.free}</span> : <span className="public-post">{workText(row)}</span>) },
    { id: 'popularity', title: t.columns.popularity, width: '170px', cell: ({ popularity }) => <Stars at={popularity} /> },
    { id: 'followers', title: t.columns.followers, width: '130px', numeric: true, cell: ({ followers }) => <span className="num">{peopleText(followers)}</span> },
  ], [me.id]);
  const rows = useMemo(() => answer?.value.rows.map((row, i) => ({ ...row, rank: i + 1 })) ?? null, [answer]);
  return (
    <section className="public-table">
      <p className="quiet">{t.lead}{answer?.value.mine != null && <> {fill(t.mine, { n: fmtNumber(answer.value.mine) })}</>}</p>
      {rows !== null && (rows.length === 0 ? <p className="empty">{t.none}</p> : (
        <DataTable label={t.title} columns={columns} total={rows.length} rowAt={(i) => rows[i]} rowHeight={ROW_HEIGHT} rowTestId="popular" isMarked={({ person }) => person.id === me.id} onOpen={({ person }) => go('person', { personId: person.id })} />
      ))}
      {failed && rows === null && <p className="empty">{it.common.failed}</p>}
    </section>
  );
}
