import { useEffect, useRef, useState } from 'react';
import { isoFromDay, yearsBetween } from '../../engine/calendar';
import { isHoldingId } from '../../engine/holdingIds';
import type { Estimate, Id, Tombstone } from '../../engine/types';
import type {
  AcquirerView, CharacterView, CompanyRow, CompanyView, HoldingView, LifePerson, NewsView, PactView, RoundView, RulesView, Sureness,
} from '../../engine/viewTypes';
import { estatePage } from '../../i18n/estatePage';
import { fmtDate, fmtExactMoney, fmtNames, fmtNumber, fmtPct, fmtPctWithArticle } from '../../i18n/format';
import { founding } from '../../i18n/founding';
import { fill, it } from '../../i18n/it';
import { groupPage } from '../../i18n/groupPage';
import { mandate } from '../../i18n/mandate';
import { ActionPanel } from '../components/ActionPanel';
import { ChairDesk } from '../components/ChairDesk';
import { CompanyMark } from '../components/CompanyMark';
import { CourseControl } from '../components/CourseControl';
import { partText } from '../components/estate/words';
import { EstimateText } from '../components/EstimateText';
import { Governance } from '../components/Governance';
import { Blocked, ChangeGroup, Discount, HoldingFigures, HoldingMoney, Owned, ShortOfMoney, Whose } from '../components/group/HoldingPage';
import { LineChart } from '../components/LineChart';
import { Link } from '../components/Link';
import { hasOperativePost, isLeader, Mandate } from '../components/Mandate';
import { NewsList } from '../components/NewsList';
import { InsidePicture } from '../components/InsidePicture';
import { OpenMotions } from '../components/OpenMotions';
import { ChangeLogo, FounderDesk } from '../components/FounderDesk';
import { Fact, Panel } from '../components/Panel';
import { FacedLink, HolderName, HolderNames } from '../components/PersonLink';
import { Profile } from '../components/Profile';
import { CompanyFaces } from '../components/publicLife/CompanyFaces';
import { CompanySaid } from '../components/publicLife/CompanySaid';
import { ProposeVote } from '../components/ProposeVote';
import { RealCompanyNote } from '../components/RealNames';
import { RoundTerms } from '../components/RoundTerms';
import { Segmented } from '../components/Segmented';
import { Sentence } from '../components/Sentence';
import { CompanySetbacks } from '../components/SetbackCard';
import { middleOf, Stars } from '../components/Stars';
import { ListedTag, PhaseTag, SectorTag, StageTag, TrendTag } from '../components/Tags';
import { useStore } from '../store';
import { useSimQuery } from '../useSimQuery';
import { Whole } from '../whole';

const t = it.company;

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
      <NewsList news={news} empty={t.noNews} />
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
          <span className="num">{fmtExactMoney(view.price)}</span>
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

function History({ history, listed }: { history: CompanyView['history']; listed: boolean }) {
  const [series, setSeries] = useState<Series>('valuation');
  if (history === null || history.length < 2) {
    return (
      <Panel title={t.chart}>
        <p className="quiet chart-empty">{history === null ? t.noHistory : t.emptyHistory}</p>
      </Panel>
    );
  }
  const points = history.flatMap((p) => {
    const value = p[series];
    return value === null ? [] : [{ dateIso: p.dateIso, value }];
  });
  return (
    <Panel
      title={t.chart}
      side={<Segmented<Series> label={t.chartKind} options={SERIES} value={series} onChange={setSeries} />}
    >
      {points.length < 2 ? (
        <p className="quiet chart-empty">{t.newOnMarket}</p>
      ) : (
        <LineChart
          label={t.series[series]}
          // Only the market says exactly what a company is worth.
          estimated={series === 'valuation' && !listed}
          points={points}
        />
      )}
    </Panel>
  );
}

/** How sure the stars of a company are: by how closely the player looks at it, never by the figures. */
const surenessOf = (access: CompanyView['access']): Sureness =>
  (access === 'insider' ? 'well' : access === 'holder' ? 'good' : 'uncertain');

function Judgement({ view }: { view: CompanyView }) {
  const { ceo, qualityStars, row, insiderStake } = view;
  const leads = view.governance?.ceo?.ability;
  // Whoever sees it from within already, or a company that everybody sees well, needs no advice.
  const canSeeBetter = row !== null && !row.listed && view.access !== 'insider' && insiderStake > 0 && row.myStake < insiderStake;
  return (
    <Panel title={t.judgement}>
      <dl className="pairs">
        {/* Who has a post there reads it with the rest of what they know. */}
        {qualityStars !== null && view.inside === null && (
          <Fact label={t.quality}>
            <Stars at={middleOf(qualityStars)} range={qualityStars} sureness={surenessOf(view.access)} />
          </Fact>
        )}
        <Fact label={t.ceo}>
          {ceo === null ? t.noCeo : (
            <>
              <FacedLink id={ceo.id} name={ceo.name} />, {fill(t.age, { n: String(ceo.age) })}
            </>
          )}
        </Fact>
        {leads !== undefined && (
          <Fact label={it.career.howTheyLead}>
            <Stars {...leads} />
          </Fact>
        )}
        {view.growthTrend !== null && (
          <Fact label={t.trend}>
            <TrendTag trend={view.growthTrend} fromAccounts={view.access !== 'outsider'} />
          </Fact>
        )}
      </dl>
      {view.nameCounts && <p className="quiet judgement-note">{t.reputation}</p>}
      {canSeeBetter && (
        <p className="quiet judgement-note">{fill(t.sharper, { stake: fmtPctWithArticle(view.insiderStake) })}</p>
      )}
    </Panel>
  );
}

function employeesText({ employees, employeesExact }: CompanyView): string {
  if (!employeesExact) return fill(t.employeesAbout, { n: fmtNumber(employees) });
  return employees === 1 ? t.employeesOne : fill(t.employees, { n: fmtNumber(employees) });
}

/** Holders shown at first: enough to see who decides, without pushing the rest off the page. */
const MAIN_HOLDERS = 5;

/** With whom the player votes as one, and as who says. */
function pactText({ lead, members, part }: PactView, meId: Id | null): string {
  const names = (some: LifePerson[]) => fmtNames(some.map(({ firstName, lastName }) => `${firstName} ${lastName}`)), t = estatePage.pacts;
  return fill(lead.id === meId ? t.led : t.bound, { names: names(members.filter(({ id }) => id !== meId)), lead: names([lead]), part: partText(part) });
}

function Holders({ holders, founders, pact }: Pick<CompanyView, 'holders' | 'founders' | 'pact'>) {
  const meId = useSimQuery<CharacterView | null>('character').answer?.value?.id ?? null;
  const [all, setAll] = useState(false);
  const shown = all ? holders : holders.slice(0, MAIN_HOLDERS);
  return (
    <Panel title={t.holders}>
      {founders.length > 0 && <p className="quiet"><Sentence template={t.founders} words={{ names: <HolderNames people={founders} /> }} /></p>}
      {pact !== undefined && <p data-testid="pact">{pactText(pact, meId)}</p>}
      <ul className="holders">
        {shown.map((h) => (
          <li key={h.holderId}>
            {h.kind === 'person' ? <FacedLink id={h.holderId} name={h.name} /> : (
              <span className="faceless"><HolderName id={h.holderId} name={h.kind === 'public' ? t.publicHolder : h.name} kind={h.kind} /></span>
            )}
            <span className="num">{fmtPct(h.stake)}</span>
            <i aria-hidden="true" style={{ width: `${h.stake * 100}%` }} />
          </li>
        ))}
      </ul>
      {holders.length > MAIN_HOLDERS && (
        <button type="button" className="plain more" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? t.fewHolders : fill(t.allHolders, { n: fmtNumber(holders.length) })}
        </button>
      )}
    </Panel>
  );
}

function OpenRound({ round }: { round: RoundView }) {
  return (
    <Panel title={t.round}>
      <RoundTerms round={round} before={<Fact label={t.roundLabel}>{it.roundNumber[round.label]}</Fact>} />
    </Panel>
  );
}

/** For the title of the page: it takes the keyboard where what has led here is gone (`landsOn`). */
function useLanding(id: Id) {
  const title = useRef<HTMLHeadingElement>(null), isAwaited = useStore((s) => s.landsOn === id);
  useEffect(() => {
    if (!isAwaited) return;
    title.current?.focus();
    useStore.setState({ landsOn: null });
  }, [isAwaited]);
  return title;
}

/** The halves of the page of a company the player leads: what they do there, and what the company is. */
type Half = 'lead' | 'company';
const HALVES = (['lead', 'company'] as const).map((value) => ({ value, label: mandate.halves[value] }));

function LiveCompany({ row, view, meId }: { row: CompanyRow; view: CompanyView; meId: Id | null }) {
  // Without a chart there is room for the holders in the wide column.
  const isPrivate = view.history === null;
  const { position, governance } = view;
  const title = useLanding(row.id);
  const board = governance?.board ?? null;
  const canWait = view.openMotions.filter((m) => m.waitsForMeeting);
  const leads = isLeader(view);
  const works = hasOperativePost(view);
  const [half, setHalf] = useState<Half>('lead');
  // Everybody else has it all in one page: they have little to do there.
  const showsLead = !leads || half === 'lead';
  const showsCompany = !leads || half === 'company';
  const cannotWait = view.openMotions.filter((m) => !m.waitsForMeeting);
  // Whether the team moves the accounts in this game: nothing is said of it before that is known.
  const rules = useSimQuery<RulesView>('rules').answer?.value;
  return (
    <>
      <header className="company-head">
        <Back />
        <div className="company-title">
          <h1 data-testid="company-name" ref={title} tabIndex={-1}>
            <CompanyMark id={row.id} name={row.name} size="page" />
            {row.name}
          </h1>
          <p className="company-tags">
            <SectorTag sectorId={row.sectorId} />
            {row.sectorPhase !== null && <PhaseTag phase={row.sectorPhase} labelled />}
            <StageTag stage={row.stage} labelled />
            {row.listed && <ListedTag />}
            <span className="quiet num">{fill(t.founded, { date: fmtDate(row.foundedIso) })}</span>
            <span className="quiet num">
              {employeesText(view)}
            </span>
            {view.founded?.mayChangeLogo && <ChangeLogo row={row} />}
          </p>
        </div>
        <RealCompanyNote id={row.id} />
      </header>
      <Figures row={row} view={view} />
      {leads && <CompanySaid company={row} />}
      {view.access === 'listed' && <p className="quiet published">{t.published}</p>}
      <div className="company-grid">
        <div>
          {/* First, for it is what cannot wait. Always there, even empty: it tells what came of the last vote. */}
          <OpenMotions title={t.motions} motions={cannotWait} />
          {/* Together they would be a page of four screens, with the desk or the accounts always out of view. */}
          {leads && (
            <div className="halves">
              <Segmented<Half> label={mandate.halves.label} options={HALVES} value={half} onChange={setHalf} />
            </div>
          )}
          <Whole of={half}>
            {works && <CompanySetbacks view={view} company={row} />}
            {/* In the wide column: above the columns it would push what the player can do out of view. */}
            {showsCompany && <Profile id={row.id} />}
            {showsLead && (
              <>
                {works && <Mandate view={view} row={row} teamCounts={rules?.teamCounts ?? true} hireMonths={rules?.hireMonths} />}
                {board !== null && <ChairDesk view={view} row={row} board={board} />}
                <OpenMotions title={it.chair.waiting} testId="waiting-motions" motions={canWait} />
                {view.inside !== null && <InsidePicture picture={view.inside} view={view} row={row} hireMonths={rules?.hireMonths} teamCounts={rules?.teamCounts ?? true} />}
                {leads && <CompanyFaces company={row} />}
              </>
            )}
            {showsCompany && (
              <>
                <History history={view.history} listed={row.listed} />
                <Judgement view={view} />
                {governance !== null && rules !== undefined && (
                  <Governance
                    view={governance}
                    teamCounts={rules.teamCounts}
                    // Whoever leads the company chooses its course from their desk.
                    courseControl={position !== null && !leads && <CourseControl company={row} view={governance} asked={view.asked} />}
                  />
                )}
                {isPrivate && <Holders holders={view.holders} founders={view.founders} pact={view.pact} />}
                <News news={view.news} />
              </>
            )}
          </Whole>
        </div>
        <div>
          {position !== null && <ActionPanel view={view} row={row} position={position} />}
          {/* The panel above has the terms of the round too. */}
          {position === null && view.openRound !== null && <OpenRound round={view.openRound} />}
          {view.founded !== null && <FounderDesk row={row} view={view} founded={view.founded} />}
          {position !== null && position.shares > 0 && <ProposeVote row={row} view={view} />}
          {!isPrivate && <Holders holders={view.holders} founders={view.founders} pact={view.pact} />}
          {view.owners !== undefined && <Whose owners={view.owners} meId={meId} id={row.id} />}
        </div>
      </div>
    </>
  );
}

/** A holding sells nothing and has no product: in their place, what it owns and how the group may be changed. */
function LiveHolding({ row, view, holding, meId }: { row: CompanyRow; view: CompanyView; holding: HoldingView; meId: Id | null }) {
  const { governance, ceo, position } = view, board = governance?.board ?? null;
  const [cannotWait, canWait] = [view.openMotions.filter((m) => !m.waitsForMeeting), view.openMotions.filter((m) => m.waitsForMeeting)];
  const rules = useSimQuery<RulesView>('rules').answer?.value;
  const all = { row, view, holding }, title = useLanding(row.id);
  return (
    <>
      <header className="company-head">
        <Back />
        <div className="company-title">
          <h1 data-testid="company-name" ref={title} tabIndex={-1}>
            <CompanyMark id={row.id} name={row.name} size="page" />
            {row.name}
          </h1>
          <p className="company-tags">
            <span className="tag tag-mine">{groupPage.page.tag}</span>
            {row.listed && <ListedTag />}
            <span className="quiet num">{fill(t.founded, { date: fmtDate(row.foundedIso) })}</span>
            {ceo !== null && <span className="quiet">{ceo.id === meId ? groupPage.page.ledByYou : <Sentence template={groupPage.page.ledBy} words={{ name: <FacedLink id={ceo.id} name={ceo.name} /> }} />}</span>}
            {holding.isMine && <ChangeLogo row={row} />}
          </p>
        </div>
      </header>
      <HoldingFigures {...all} meId={meId} />
      <Blocked {...all} />
      <ShortOfMoney {...all} />
      <div className="company-grid">
        <div>
          <OpenMotions title={t.motions} motions={cannotWait} />
          <Owned {...all} meId={meId} />
          {isLeader(view) && <Mandate view={view} row={row} teamCounts={false} hireMonths={rules?.hireMonths} />}
          {isLeader(view) && board !== null && <ChairDesk view={view} row={row} board={board} />}
          <OpenMotions title={it.chair.waiting} testId="waiting-motions" motions={canWait} />
          <Discount holding={holding} />
          <Holders holders={view.holders} founders={view.founders} pact={view.pact} />
          {view.owners !== undefined && <Whose owners={view.owners} meId={meId} id={row.id} />}
          {view.history !== null && view.history.length > 1 && <History history={view.history} listed={row.listed} />}
          {governance !== null && board !== null && rules !== undefined && <Governance view={governance} teamCounts={rules.teamCounts} courseControl={false} />}
          <News news={view.news} />
        </div>
        <div>
          <ChangeGroup {...all} />
          <HoldingMoney {...all} />
          {position !== null && <ActionPanel view={view} row={row} position={position} />}
          {position === null && view.openRound !== null && <OpenRound round={view.openRound} />}
          {/* Alone they need no vote: whatever they may do is above. */}
          {position !== null && position.shares > 0 && !holding.isAlone && <ProposeVote row={row} view={view} />}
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
  const { fate } = tombstone, title = useLanding(tombstone.id);
  // What it was to the player is in the news of its end.
  const end = view.news.find(({ kind, data }) => kind === fate && data.mine !== undefined)?.data;
  const isHolding = isHoldingId(tombstone.id);
  const costs = end === undefined ? [] : fate === 'bankrupt' ? [[founding.ended.lost, end.lost]] as const : [[isHolding ? founding.ended.holdingPaid : founding.ended.paid, end.paid], [isHolding ? founding.ended.holdingBack : founding.ended.back, end.back]] as const;
  const isAlone = fate === 'liquidated' && end?.alone === 1;
  return (
    <>
      <header className="company-head">
        <Back />
        <h1 data-testid="company-name" ref={title} tabIndex={-1} className="ended-name">
          <CompanyMark id={tombstone.id} name={tombstone.name} size="page" />
          {tombstone.name}
        </h1>
        <p className="company-tags">
          <SectorTag sectorId={tombstone.sectorId} />
          <span className={`tag tag-${fate}`}>{t.fate[fate]}</span>
        </p>
        <RealCompanyNote id={tombstone.id} />
      </header>
      <Profile id={tombstone.id} mine={{ founded: end?.mine === 'founded', closedAlone: isAlone }} />
      <section className={`ended ended-${fate}`} data-testid="company-ended">
        {view.acquirer !== null && <Acquirer acquirer={view.acquirer} />}
        <p>{isAlone ? founding.ended.liquidatedAlone : t.fateText[fate]}{end?.mine === 'founded' && ` ${founding.ended.byYou}`}</p>
        <dl className="figures">
          <Fact label={t.foundedLabel}>
            <span className="num">{fmtDate(isoFromDay(tombstone.foundedDay))}</span>
          </Fact>
          <Fact label={t.end[fate]}>
            <span className="num">{fmtDate(isoFromDay(tombstone.endedDay))}</span>
          </Fact>
          <Fact label={t.life}>{lifeOf(tombstone)}</Fact>
          {costs.map(([label, value]) => (value === undefined ? null : (
            <Fact key={label} label={label}>
              <span className="num">{fmtExactMoney(Number(value))}</span>
            </Fact>
          )))}
        </dl>
        {isHolding && fate === 'liquidated' && <p className="quiet">{founding.ended.holding}</p>}
      </section>
      <News news={view.news} />
    </>
  );
}

export function CompanyPage({ id }: { id: Id }) {
  const { answer, failed } = useSimQuery<CompanyView>('company', id);
  const view = answer?.value;
  const meId = useSimQuery<CharacterView | null>('character').answer?.value?.id ?? null;
  return (
    <section className="screen page">
      {view === undefined && failed && (
        <>
          <Back />
          <p className="empty">{it.common.failed}</p>
        </>
      )}
      {view?.row && (view.holding === undefined ? <LiveCompany row={view.row} view={view} meId={meId} /> : <LiveHolding row={view.row} view={view} holding={view.holding} meId={meId} />)}
      {view?.tombstone && <EndedCompany tombstone={view.tombstone} view={view} />}
    </section>
  );
}
