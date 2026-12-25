import { useState } from 'react';
import type { SectorPhase, Stage, Trend } from '../../engine/types';
import type { CompanyFilter, CompanyRow, CompanySort } from '../../engine/viewTypes';
import { fmtEstimate, fmtEstimateOfOffer, fmtNumber } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { CompanyMark } from '../components/CompanyMark';
import { DataTable } from '../components/DataTable';
import type { Column } from '../components/DataTable';
import { EstimateText } from '../components/EstimateText';
import { FilterMenu } from '../components/FilterMenu';
import { Link } from '../components/Link';
import { Money } from '../components/Money';
import { Segmented } from '../components/Segmented';
import { ListedTag, OpenRoundTag, PhaseMark, SectorTag, StageTag, TrendTag, VerdictTag } from '../components/Tags';
import { useStore } from '../store';
import { useSimRows } from '../useSimQuery';

const optionsOf = <T extends string>(labels: Record<T, string>) =>
  (Object.entries(labels) as [T, string][]).map(([value, label]) => ({ value, label }));

const SECTORS = optionsOf(it.sector);
const STAGES = optionsOf<Stage>(it.stage);
const PHASES = optionsOf<SectorPhase>(it.sectorPhase);
const TRENDS = optionsOf<Trend>(it.trend);

const LISTING = [
  { value: 'any', label: it.market.any },
  { value: 'listed', label: it.market.onlyListed },
  { value: 'private', label: it.market.onlyPrivate },
];

const { column } = it.market;
type MarketColumn = Column<CompanyRow, CompanySort['by']>;
const COLUMNS: MarketColumn[] = [
  {
    id: 'name',
    title: column.name,
    width: 'minmax(144px, 1.6fr)',
    sortBy: 'name',
    cell: (c) => (
      <span title={c.name}>
        <CompanyMark id={c.id} name={c.name} size="row" />
        <Link to="company" params={{ companyId: c.id }} className="company-link">
          {c.name}
        </Link>
      </span>
    ),
  },
  {
    id: 'sector',
    title: column.sector,
    width: 'minmax(132px, 1fr)',
    sortBy: 'sector',
    cell: (c) => (
      <>
        <SectorTag sectorId={c.sectorId} />
        {c.sectorPhase !== null && <PhaseMark phase={c.sectorPhase} />}
      </>
    ),
  },
  {
    id: 'stage',
    title: column.stage,
    width: 'minmax(134px, 1fr)',
    sortBy: 'stage',
    cell: (c) => <StageTag stage={c.stage} />,
  },
  {
    id: 'revenueY',
    title: column.revenueY,
    width: 'minmax(148px, 1.1fr)',
    sortBy: 'revenueY',
    numeric: true,
    cell: (c) => <EstimateText value={c.revenueY} />,
  },
  {
    id: 'valuation',
    title: column.valuation,
    width: 'minmax(148px, 1.1fr)',
    sortBy: 'valuation',
    numeric: true,
    cell: (c) => <EstimateText value={c.valuation} />,
  },
  {
    id: 'trend',
    title: column.trend,
    width: 'minmax(126px, 0.9fr)',
    sortBy: 'trend',
    // Exact sales are those of the accounts: for who has a share or a post there, or of a listed company. Else it is what is said outside.
    cell: (c) =>
      c.growthTrend !== null && <TrendTag trend={c.growthTrend} fromAccounts={c.listed || c.myStake > 0 || c.revenueY.exact} />,
  },
  {
    id: 'status',
    title: it.market.status,
    width: 'minmax(124px, 0.9fr)',
    cell: (c) => (
      <>
        {c.listed && <ListedTag />}
        {c.offer !== null && <OpenRoundTag />}
      </>
    ),
  },
];

/** With the open rounds only: their price next to the estimate, in place of what matters less then. */
const ROUND_COLUMNS: MarketColumn[] = [
  ...COLUMNS.filter((c) => ['name', 'sector', 'stage', 'revenueY'].includes(c.id)),
  {
    id: 'agreed',
    title: column.agreed,
    width: 'minmax(104px, 0.8fr)',
    sortBy: 'agreed',
    numeric: true,
    cell: (c) => c.offer !== null && <Money value={c.offer.agreed} />,
  },
  {
    id: 'valuation',
    title: it.market.myEstimate,
    width: 'minmax(120px, 0.9fr)',
    sortBy: 'valuation',
    numeric: true,
    cell: (c) => (
      <span className="num range" title={it.common.estimateHelp}>
        {c.offer === null ? fmtEstimate(c.valuation, 'money') : fmtEstimateOfOffer(c.valuation, c.offer)}
      </span>
    ),
  },
  {
    id: 'offer',
    title: column.offer,
    width: 'minmax(136px, 0.9fr)',
    sortBy: 'offer',
    cell: (c) => c.offer !== null && <VerdictTag verdict={c.offer.verdict} />,
  },
];
const isOfRounds = (by: CompanySort['by']) => by === 'agreed' || by === 'offer';

/** Text goes up from A, numbers down from the largest. */
const FIRST_DIR: Record<CompanySort['by'], CompanySort['dir']> = {
  name: 'asc', sector: 'asc', stage: 'asc', founded: 'desc', revenueY: 'desc', valuation: 'desc', myStake: 'desc',
  agreed: 'desc', offer: 'asc', trend: 'desc',
};

const isFiltering = (f: CompanyFilter) =>
  Boolean(f.text || f.sectorIds?.length || f.stages?.length || f.trends?.length || f.sectorPhases?.length || f.openRound)
  || f.listed !== undefined;

function Filters({ filter, onChange }: { filter: CompanyFilter; onChange(f: CompanyFilter): void }) {
  const listing = filter.listed === undefined ? 'any' : filter.listed ? 'listed' : 'private';
  return (
    <div className="filters" role="search">
      <input
        type="search"
        value={filter.text ?? ''}
        placeholder={it.market.search}
        aria-label={it.market.search}
        onChange={(e) => onChange({ ...filter, text: e.target.value })}
        onKeyDown={(e) => e.key === 'Escape' && e.currentTarget.blur()}
      />
      <FilterMenu
        label={it.market.sectors}
        options={SECTORS}
        chosen={filter.sectorIds ?? []}
        onChange={(sectorIds) => onChange({ ...filter, sectorIds })}
      />
      <FilterMenu
        label={it.market.sectorPhases}
        options={PHASES}
        chosen={filter.sectorPhases ?? []}
        onChange={(sectorPhases) => onChange({ ...filter, sectorPhases })}
      />
      <FilterMenu
        label={it.market.stages}
        options={STAGES}
        chosen={filter.stages ?? []}
        onChange={(stages) => onChange({ ...filter, stages })}
      />
      <FilterMenu
        label={it.market.trends}
        options={TRENDS}
        chosen={filter.trends ?? []}
        onChange={(trends) => onChange({ ...filter, trends })}
      />
      <Segmented
        label={it.market.listing}
        options={LISTING}
        value={listing}
        onChange={(value) =>
          onChange({ ...filter, listed: value === 'any' ? undefined : value === 'listed' })
        }
      />
      <button
        type="button"
        className="control toggle"
        aria-pressed={filter.openRound === true}
        onClick={() => onChange({ ...filter, openRound: !filter.openRound })}
      >
        {it.market.openRound}
      </button>
      {isFiltering(filter) && (
        <button type="button" className="plain" onClick={() => onChange({})}>
          {it.market.reset}
        </button>
      )}
    </div>
  );
}

/** In a game with marks the names need more room: the space between the columns gives it. */
const WITH_MARKS: Record<string, string> = {
  name: 'minmax(178px, 1.8fr)', stage: 'minmax(143px, 0.9fr)', revenueY: 'minmax(146px, 1fr)', valuation: 'minmax(146px, 1fr)',
  trend: 'minmax(120px, 0.8fr)', status: 'minmax(108px, 0.8fr)', agreed: 'minmax(104px, 0.8fr)', offer: 'minmax(133px, 0.9fr)',
};
const withMarks = (columns: MarketColumn[]) => columns.map((c) => ({ ...c, width: WITH_MARKS[c.id] ?? c.width }));
const MARKED_COLUMNS = withMarks(COLUMNS), MARKED_ROUND_COLUMNS = withMarks(ROUND_COLUMNS);

export function Market() {
  const hasMarks = useStore((s) => s.identities !== null);
  const [columns, roundColumns] = hasMarks ? [MARKED_COLUMNS, MARKED_ROUND_COLUMNS] : [COLUMNS, ROUND_COLUMNS];
  const { filter, sort, scroll } = useStore((s) => s.market);
  const setMarket = useStore((s) => s.setMarket);
  const go = useStore((s) => s.go);
  const [first, setFirst] = useState(0);
  const rows = useSimRows<CompanyRow>('companies', [filter, sort], [], first);

  const onSort = (by: CompanySort['by']) => {
    const flipped = sort.dir === 'asc' ? 'desc' : 'asc';
    setMarket({ sort: { by, dir: by === sort.by ? flipped : FIRST_DIR[by] } });
  };

  const onFilter = (f: CompanyFilter) => {
    // What is no longer on show cannot decide the order.
    const isLost = !f.openRound && isOfRounds(sort.by);
    setMarket(isLost ? { filter: f, sort: { by: 'valuation', dir: 'desc' } } : { filter: f });
  };

  return (
    <section className="screen">
      <header className="screen-head">
        <h1>{it.market.title}</h1>
        {rows.total !== null && (
          <p className="count num">
            {rows.total === 1
              ? it.market.countOne
              : fill(it.market.count, { n: fmtNumber(rows.total) })}
          </p>
        )}
      </header>
      <Filters filter={filter} onChange={onFilter} />
      {rows.total === 0 && <p className="empty">{it.market.empty}</p>}
      {rows.total !== null && rows.total > 0 && (
        <DataTable
          label={it.market.title}
          columns={filter.openRound ? roundColumns : columns}
          total={rows.total}
          rowAt={rows.at}
          sort={sort}
          onSort={onSort}
          onOpen={(c) => go('company', { companyId: c.id })}
          onScrollTo={setFirst}
          rowsKey={JSON.stringify([filter, sort])}
          scroll={scroll}
          layout={hasMarks ? 'dense' : undefined}
          onLeave={(left) => setMarket({ scroll: left })}
        />
      )}
      {rows.failed && rows.total === null && <p className="empty">{it.common.failed}</p>}
    </section>
  );
}
