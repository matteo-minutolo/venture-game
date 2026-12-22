import { useState } from 'react';
import type { ReactNode } from 'react';
import { isoFromDay, yearsBetween } from '../../engine/calendar';
import type { Estimate, Id, Tombstone } from '../../engine/types';
import type {
  AcquirerView, CompanyRow, CompanyView, MotionView, NewsView, RoundView,
} from '../../engine/viewTypes';
import { fmtDate, fmtNumber, fmtPct } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { EstimateText } from '../components/EstimateText';
import { LineChart } from '../components/LineChart';
import { Link } from '../components/Link';
import { Money } from '../components/Money';
import { NewsLine } from '../components/NewsLine';
import { Segmented } from '../components/Segmented';
import { Stars } from '../components/Stars';
import { ListedTag, NewsTag, SectorTag, StageTag } from '../components/Tags';
import { useSimQuery } from '../useSimQuery';

const t = it.company;

function Panel({ title, side, children }: { title: string; side?: ReactNode; children: ReactNode }) {
  return (
    <section className="panel">
      <header>
        <h2>{title}</h2>
        {side}
      </header>
      {children}
    </section>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="fact">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function Back() {
  return (
    <button type="button" className="plain back" onClick={() => history.back()}>
      <svg width="6" height="10" viewBox="0 0 6 10" aria-hidden="true">
        <path d="M5 1L1 5l4 4" />
      </svg>
      {t.back}
    </button>
  );
}

function News({ news }: { news: NewsView[] }) {
  return (
    <Panel title={t.news}>
      {news.length === 0 && <p className="quiet">{t.noNews}</p>}
      <ul className="company-news">
        {news.map((n) => (
          <li key={n.id} className="news-item">
            <span className="news-date num">{fmtDate(n.dateIso)}</span>
            <NewsTag kind={n.kind} />
            <NewsLine news={n} />
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function Figures({ row, view }: { row: CompanyRow; view: CompanyView }) {
  const profit = view.profitY;
  const isLoss = profit !== null && profit.high < 0;
  const size = (e: Estimate): Estimate => ({ low: -e.high, high: -e.low, exact: e.exact });
  return (
    <dl className="figures">
      <Fact label={row.listed ? t.marketCap : t.valuation}>
        <EstimateText value={row.valuation} />
      </Fact>
      {view.price !== null && (
        <Fact label={t.price}>
          <Money value={view.price} />
        </Fact>
      )}
      <Fact label={t.revenue}>
        <EstimateText value={row.revenueY} />
      </Fact>
      {profit !== null && (
        <Fact label={isLoss ? t.loss : t.profit}>
          <span className={isLoss ? 'loss' : undefined}>
            <EstimateText value={isLoss ? size(profit) : profit} />
          </span>
        </Fact>
      )}
      {view.cash !== null && (
        <Fact label={t.cash}>
          <EstimateText value={view.cash} />
        </Fact>
      )}
    </dl>
  );
}

type Series = keyof typeof t.series;
const SERIES = (Object.entries(t.series) as [Series, string][]).map(([value, label]) => ({
  value,
  label,
}));

function History({ history }: { history: CompanyView['history'] }) {
  const [series, setSeries] = useState<Series>('valuation');
  if (history === null || history.length < 2) {
    return (
      <Panel title={t.chart}>
        <p className="quiet chart-empty">{history === null ? t.noHistory : t.emptyHistory}</p>
      </Panel>
    );
  }
  return (
    <Panel
      title={t.chart}
      side={<Segmented<Series> label={t.chartKind} options={SERIES} value={series} onChange={setSeries} />}
    >
      <LineChart
        label={t.series[series]}
        points={history.map((p) => ({ dateIso: p.dateIso, value: p[series] }))}
      />
    </Panel>
  );
}

function Judgement({ view }: { view: CompanyView }) {
  const { ceo, qualityStars } = view;
  return (
    <Panel title={t.judgement}>
      <dl className="pairs">
        {qualityStars !== null && (
          <Fact label={t.quality}>
            <Stars {...qualityStars} />
          </Fact>
        )}
        <Fact label={t.ceo}>
          {ceo === null ? t.noCeo : `${ceo.name}, ${fill(t.age, { n: String(ceo.age) })}`}
        </Fact>
        {ceo !== null && (
          <Fact label={t.ceoSkill}>
            <Stars {...ceo.stars} />
          </Fact>
        )}
      </dl>
    </Panel>
  );
}

function Holders({ holders }: { holders: CompanyView['holders'] }) {
  return (
    <Panel title={t.holders}>
      <ul className="holders">
        {holders.map((h) => (
          <li key={h.holderId}>
            {h.kind === 'company' ? (
              <Link to="company" params={{ companyId: h.holderId }}>
                {h.name}
              </Link>
            ) : (
              <span>{h.kind === 'public' ? t.publicHolder : h.name}</span>
            )}
            <span className="num">{fmtPct(h.stake)}</span>
            <i aria-hidden="true" style={{ width: `${h.stake * 100}%` }} />
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function daysLeft(n: number): string {
  if (n <= 0) return t.daysLeftNone;
  return n === 1 ? t.daysLeftOne : fill(t.daysLeft, { n: fmtNumber(n) });
}

function OpenRound({ round }: { round: RoundView }) {
  return (
    <Panel title={t.round}>
      <dl className="pairs">
        <Fact label={t.roundLabel}>{it.round[round.label]}</Fact>
        <Fact label={t.target}>
          <Money value={round.targetAmount} />
        </Fact>
        <Fact label={t.price}>
          <Money value={round.pricePerShare} />
        </Fact>
        <Fact label={t.minTicket}>
          <Money value={round.minTicket} />
        </Fact>
        <Fact label={t.closes}>
          <span className="num">
            {fmtDate(round.closesIso)} ({daysLeft(round.daysLeft)})
          </span>
        </Fact>
      </dl>
    </Panel>
  );
}

function OpenMotions({ motions }: { motions: MotionView[] }) {
  return (
    <Panel title={t.motions}>
      <ul className="motions">
        {motions.map((m) => (
          <li key={m.id}>
            <strong>{it.motion[m.kind]}</strong>
            <span className="num">
              {t.yes} {fmtPct(m.yesShare)}, {t.no} {fmtPct(m.noShare)}
            </span>
            <span className="quiet num">
              {t.closes} {fmtDate(m.deadlineIso)} ({daysLeft(m.daysLeft)})
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function LiveCompany({ row, view }: { row: CompanyRow; view: CompanyView }) {
  // Without a chart there is room for the holders in the wide column.
  const isPrivate = view.history === null;
  return (
    <>
      <header className="company-head">
        <Back />
        <h1 data-testid="company-name">{row.name}</h1>
        <p className="company-tags">
          <SectorTag sectorId={row.sectorId} />
          <StageTag stage={row.stage} />
          {row.listed && <ListedTag />}
          <span className="quiet num">{fill(t.founded, { date: fmtDate(row.foundedIso) })}</span>
          <span className="quiet num">
            {view.employees === 1
              ? t.employeesOne
              : fill(t.employees, { n: fmtNumber(view.employees) })}
          </span>
        </p>
      </header>
      <Figures row={row} view={view} />
      {view.access === 'listed' && <p className="quiet published">{t.published}</p>}
      <div className="company-grid">
        <div>
          <History history={view.history} />
          {isPrivate && <Holders holders={view.holders} />}
          <News news={view.news} />
        </div>
        <div>
          {view.openRound !== null && <OpenRound round={view.openRound} />}
          {view.openMotions.length > 0 && <OpenMotions motions={view.openMotions} />}
          <Judgement view={view} />
          {!isPrivate && <Holders holders={view.holders} />}
        </div>
      </div>
    </>
  );
}

function Acquirer({ acquirer }: { acquirer: AcquirerView }) {
  const [before, after] = t.acquiredBy.split('{acquirer}');
  return (
    <p className="ended-acquirer">
      {before}
      {acquirer.isCompany ? (
        <Link to="company" params={{ companyId: acquirer.id }}>
          {acquirer.name}
        </Link>
      ) : (
        acquirer.name
      )}
      {after}
    </p>
  );
}

function lifeOf({ foundedDay, endedDay }: Tombstone): string {
  const years = yearsBetween(foundedDay, endedDay);
  if (years === 0) return t.lifeShort;
  return years === 1 ? t.lifeYearsOne : fill(t.lifeYears, { n: fmtNumber(years) });
}

/** The final page of a company that is no more. */
function EndedCompany({ tombstone, view }: { tombstone: Tombstone; view: CompanyView }) {
  const { fate } = tombstone;
  return (
    <>
      <header className="company-head">
        <Back />
        <h1 data-testid="company-name" className="ended-name">
          {tombstone.name}
        </h1>
        <p className="company-tags">
          <SectorTag sectorId={tombstone.sectorId} />
          <span className={`tag tag-${fate}`}>{t.fate[fate]}</span>
        </p>
      </header>
      <section className={`ended ended-${fate}`}>
        {view.acquirer !== null && <Acquirer acquirer={view.acquirer} />}
        <p>{t.fateText[fate]}</p>
        <dl className="figures">
          <Fact label={t.foundedLabel}>
            <span className="num">{fmtDate(isoFromDay(tombstone.foundedDay))}</span>
          </Fact>
          <Fact label={t.end[fate]}>
            <span className="num">{fmtDate(isoFromDay(tombstone.endedDay))}</span>
          </Fact>
          <Fact label={t.life}>{lifeOf(tombstone)}</Fact>
        </dl>
      </section>
      <News news={view.news} />
    </>
  );
}

export function CompanyPage({ id }: { id: Id }) {
  const { answer, failed } = useSimQuery<CompanyView>('company', id);
  const view = answer?.value;
  return (
    <section className="screen company">
      {view === undefined && failed && (
        <>
          <Back />
          <p className="empty">{it.common.failed}</p>
        </>
      )}
      {view?.row && <LiveCompany row={view.row} view={view} />}
      {view?.tombstone && <EndedCompany tombstone={view.tombstone} view={view} />}
    </section>
  );
}
