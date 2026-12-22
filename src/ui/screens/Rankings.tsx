import { useMemo } from 'react';
import type { RankRow } from '../../engine/viewTypes';
import { it } from '../../i18n/it';
import { DataTable } from '../components/DataTable';
import type { Column } from '../components/DataTable';
import { EstimateText } from '../components/EstimateText';
import { Link } from '../components/Link';
import { useStore } from '../store';
import { useSimQuery } from '../useSimQuery';

const LENGTH = 100;

function columnsOf(kind: 'persons' | 'companies'): Column<RankRow, never>[] {
  const ofCompanies = kind === 'companies';
  return [
    {
      id: 'rank',
      title: it.rankings.rank,
      width: '52px',
      numeric: true,
      cell: (r) => <span className="num quiet">{r.rank}</span>,
    },
    {
      id: 'name',
      title: ofCompanies ? it.rankings.company : it.rankings.person,
      width: 'minmax(150px, 1fr)',
      cell: (r) =>
        ofCompanies ? (
          <Link to="company" params={{ companyId: r.id }} className="company-link">
            {r.name}
          </Link>
        ) : (
          r.name
        ),
    },
    {
      id: 'value',
      title: ofCompanies ? it.rankings.value : it.rankings.netWorth,
      width: '190px',
      numeric: true,
      cell: (r) => <EstimateText value={r.value} />,
    },
  ];
}

function Ranking({ kind }: { kind: 'persons' | 'companies' }) {
  const go = useStore((s) => s.go);
  const { answer, failed } = useSimQuery<RankRow[]>('rankings', kind, LENGTH);
  const columns = useMemo(() => columnsOf(kind), [kind]);
  const rows = answer?.value;
  return (
    <section className="ranking">
      <h2>{it.rankings[kind]}</h2>
      {rows !== undefined && (
        <DataTable
          label={it.rankings[kind]}
          columns={columns}
          total={rows.length}
          rowAt={(i) => rows[i]}
          onOpen={kind === 'companies' ? (r) => go('company', { companyId: r.id }) : undefined}
        />
      )}
      {failed && rows === undefined && <p className="empty">{it.common.failed}</p>}
    </section>
  );
}

export function Rankings() {
  return (
    <section className="screen">
      <header className="screen-head">
        <h1>{it.rankings.title}</h1>
        <p className="count">{it.rankings.note}</p>
      </header>
      <div className="rankings">
        <Ranking kind="persons" />
        <Ranking kind="companies" />
      </div>
    </section>
  );
}
