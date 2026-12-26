import { isHoldingId } from '../../engine/holdingIds';
import type { PortfolioRow } from '../../engine/viewTypes';
import { fmtExactMoney, fmtGain, fmtNumber, fmtStake } from '../../i18n/format';
import { groupPage } from '../../i18n/groupPage';
import { fill, it } from '../../i18n/it';
import { MarkedLink } from '../components/CompanyMark';
import { DataTable } from '../components/DataTable';
import type { Column } from '../components/DataTable';
import { EstimateText } from '../components/EstimateText';
import { FoundLink } from '../components/founding/FoundLink';
import { Link } from '../components/Link';
import { Money } from '../components/Money';
import { Fact } from '../components/Panel';
import { ListedTag, StageTag } from '../components/Tags';
import { sumOf } from '../deals';
import { useStore } from '../store';
import { useSimQuery } from '../useSimQuery';

const t = it.portfolio;

/** Good or bad only when both ends of the range agree. */
function toneOf({ low, high }: { low: number; high: number }): string | undefined {
  if (low > 0) return 'gain';
  return high < 0 ? 'loss' : undefined;
}

const COLUMNS: Column<PortfolioRow, never>[] = [
  {
    id: 'name',
    title: t.column.name,
    width: 'minmax(150px, 1.5fr)',
    cell: (r) => <MarkedLink id={r.companyId} name={r.name} className="company-link" />,
  },
  { id: 'stage', title: t.column.stage, width: 'minmax(134px, 1fr)', cell: (r) => (isHoldingId(r.companyId) ? <span className="tag">{groupPage.page.tag}</span> : <StageTag stage={r.stage} />) },
  { id: 'status', title: t.column.status, width: '76px', cell: (r) => r.listed && <ListedTag /> },
  {
    id: 'stake',
    title: t.column.stake,
    width: '64px',
    numeric: true,
    cell: (r) => <span className="num">{fmtStake(r.stake)}</span>,
  },
  {
    id: 'shares',
    title: t.column.shares,
    width: '82px',
    numeric: true,
    cell: (r) => <span className="num">{fmtNumber(r.shares)}</span>,
  },
  { id: 'cost', title: t.column.cost, width: '96px', numeric: true, cell: (r) => <Money value={r.cost} /> },
  {
    id: 'each',
    title: t.column.each,
    width: '84px',
    numeric: true,
    cell: (r) =>
      r.cost === 0 ? it.common.none : <span className="num" title={t.eachHelp}>{fmtExactMoney(Math.round(r.cost / r.shares))}</span>,
  },
  {
    id: 'value',
    title: t.column.value,
    width: 'minmax(148px, 1fr)',
    numeric: true,
    cell: (r) => <EstimateText value={r.value} />,
  },
  {
    id: 'gain',
    title: t.column.gain,
    width: '124px',
    numeric: true,
    cell: (r) =>
      r.cost === 0 ? (
        it.common.none
      ) : (
        <span className={`num range ${toneOf(r.gainPct) ?? ''}`}>{fmtGain(r.gainPct)}</span>
      ),
  },
];

/** In a game with marks the names need more room, and the stage gives it. */
const MARKED_COLUMNS = COLUMNS.map((c) =>
  ({ ...c, width: c.id === 'name' ? 'minmax(176px, 1.6fr)' : c.id === 'stage' ? 'minmax(108px, 0.9fr)' : c.width }));

function Totals({ rows }: { rows: PortfolioRow[] }) {
  const cost = rows.reduce((sum, r) => sum + r.cost, 0);
  const value = sumOf(rows.map((r) => r.value));
  const gain = { low: value.low - cost, high: value.high - cost, exact: value.exact };
  return (
    <dl className="figures">
      <Fact label={t.paid}>
        <Money value={cost} />
      </Fact>
      <Fact label={t.value}>
        <EstimateText value={value} />
      </Fact>
      <Fact label={t.gain}>
        <span className={toneOf(gain)}>
          <EstimateText value={gain} />
        </span>
      </Fact>
    </dl>
  );
}

/** What the player owns, the most valuable first. */
export function Portfolio() {
  const go = useStore((s) => s.go);
  const hasMarks = useStore((s) => s.identities !== null);
  const { answer, failed } = useSimQuery<PortfolioRow[]>('portfolio');
  const middle = ({ value }: PortfolioRow) => value.low + value.high;
  const rows = answer && [...answer.value].sort((a, b) => middle(b) - middle(a));
  const byIdea = rows?.filter((r) => r.byIdea) ?? [];
  return (
    <section className="screen">
      <header className="screen-head">
        <h1>{t.title}</h1>
        {rows !== null && rows.length > 0 && (
          <p className="count num">
            {rows.length === 1 ? t.countOne : fill(t.count, { n: fmtNumber(rows.length) })}
          </p>
        )}
        {rows !== null && rows.length > 0 && <Link to="group" className="control found-link">{rows.some(({ companyId }) => isHoldingId(companyId)) ? groupPage.map.toGroup : groupPage.map.put}</Link>}
        {rows !== null && <FoundLink />}
      </header>
      {rows !== null && (
        <div className="portfolio" data-testid="portfolio-table">
          {rows.length === 0 ? (
            <div className="empty">
              <p>{t.empty}</p>
              <p>{t.emptyHelp}</p>
              <Link to="deals">{t.toDeals}</Link>
            </div>
          ) : (
            <>
              <Totals rows={rows} />
              <p className="quiet table-note">{t.note}</p>
              {byIdea.length > 0 && <p className="quiet table-note">{fill(t.byIdea, { names: byIdea.map((r) => r.name).join(', ') })}</p>}
              <DataTable
                label={t.title}
                columns={hasMarks ? MARKED_COLUMNS : COLUMNS}
                total={rows.length}
                rowAt={(i) => rows[i]}
                onOpen={(r) => go('company', { companyId: r.companyId })}
                // One column more than fits at the usual distance on a small screen.
                layout="packed"
              />
            </>
          )}
        </div>
      )}
      {failed && rows === null && <p className="empty">{it.common.failed}</p>}
    </section>
  );
}
