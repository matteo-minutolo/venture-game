import type { SectorView } from '../../engine/viewTypes';
import { fmtDate, fmtGain, fmtNumber } from '../../i18n/format';
import { it } from '../../i18n/it';
import { DataTable } from '../components/DataTable';
import type { Column } from '../components/DataTable';
import { Link } from '../components/Link';
import { PhaseTag, SectorTag } from '../components/Tags';
import { useStore } from '../store';
import { useSimQuery } from '../useSimQuery';

const t = it.sectors;

const WIDTH = 220, HEIGHT = 24;

/** The index over the years, without a scale: the figure next to it says how much. */
function Sparkline({ index }: { index: number[] }) {
  const [least, most] = [Math.min(...index), Math.max(...index)];
  const y = (x: number) => HEIGHT - 2 - ((x - least) / Math.max(1e-9, most - least)) * (HEIGHT - 4);
  const points = index.map((x, i) => `${((i / Math.max(1, index.length - 1)) * WIDTH).toFixed(1)},${y(x).toFixed(1)}`);
  return (
    <svg className="sparkline" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
      <polyline points={points.join(' ')} />
    </svg>
  );
}

/** Change over the last year, as a fraction; null without a year of index. */
function lastYear({ index }: SectorView): number | null {
  const before = index.at(-13);
  return before === undefined ? null : index.at(-1)! / before - 1;
}

/** The list of companies, showing those of the sector alone. */
const showOnly = (id: string) => useStore.getState().setMarket({ filter: { sectorIds: [id] } });

const COLUMNS: Column<SectorView, never>[] = [
  { id: 'name', title: t.name, width: 'minmax(150px, 1fr)', cell: (s) => (
    <Link to="market" className="company-link" onFollow={() => showOnly(s.id)}>
      <SectorTag sectorId={s.id} />
    </Link>
  ) },
  { id: 'phase', title: t.phase, width: 'minmax(140px, 0.8fr)', cell: (s) => <PhaseTag phase={s.phase} /> },
  { id: 'since', title: t.since, width: 'minmax(110px, 0.7fr)', cell: (s) => fmtDate(s.sinceIso) },
  { id: 'index', title: t.index, width: 'minmax(240px, 1.6fr)', cell: (s) => <Sparkline index={s.index} /> },
  {
    id: 'year',
    title: t.year,
    width: '120px',
    numeric: true,
    cell: (s) => {
      const change = lastYear(s);
      return change === null ? it.common.none : <span className="num">{fmtGain({ low: change, high: change, exact: true })}</span>;
    },
  },
  {
    id: 'companies',
    title: t.companies,
    width: '90px',
    numeric: true,
    cell: (s) => <span className="num">{fmtNumber(s.companies)}</span>,
  },
];

/** How every sector is going; a click shows its companies. */
export function Sectors() {
  const go = useStore((s) => s.go);
  const { answer, failed } = useSimQuery<SectorView[]>('sectors');
  const rows = answer?.value;
  return (
    <section className="screen">
      <header className="screen-head">
        <h1>{t.title}</h1>
        <p className="count">{t.note}</p>
      </header>
      {rows !== undefined && rows.length > 0 && (
        <>
          <p className="quiet table-note">{t.help}</p>
          <DataTable
            label={t.title}
            columns={COLUMNS}
            total={rows.length}
            rowAt={(i) => rows[i]}
            onOpen={({ id }) => {
              showOnly(id);
              go('market');
            }}
          />
        </>
      )}
      {rows?.length === 0 && <p className="empty">{t.none}</p>}
      {failed && rows === undefined && <p className="empty">{it.common.failed}</p>}
    </section>
  );
}
