import type { Id } from '../../engine/types';
import type {
  CharacterView, DealsView, DecisionsView, LifeCardView, MotionView, OverviewView, PortfolioRow, RoundView, RulesView, SetbackView,
} from '../../engine/viewTypes';
import { estatePage } from '../../i18n/estatePage';
import { fmtDate } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { lifeCard } from '../../i18n/lifeEvents';
import { setback } from '../../i18n/mandate';
import { personCard } from '../../i18n/person';
import { CashWarning } from '../components/CashWarning';
import { MarkedLink } from '../components/CompanyMark';
import { EstimateText } from '../components/EstimateText';
import { LineChart } from '../components/LineChart';
import { Link } from '../components/Link';
import { Money } from '../components/Money';
import { NewsList } from '../components/NewsList';
import { Fact, Panel } from '../components/Panel';
import { byLifeDeadline, lifeTitle } from '../components/LifeCard';
import { lastsText, owedOf } from '../components/estate/Due';
import { FacedLink } from '../components/PersonLink';
import { bySetbackDeadline, setbackTitle } from '../components/SetbackCard';
import { sumOf } from '../deals';
import { useHasPublicLife } from '../reach';
import { useRememberedFlag } from '../useRemembered';
import { useSimQuery } from '../useSimQuery';

const t = it.overview;

/** The player's money that is waiting for an answer. */
function setAside({ mySubscriptions, myOffers }: DealsView): number {
  const inRounds = mySubscriptions.reduce((sum, r) => sum + r.myCommitment, 0);
  return myOffers.reduce((sum, o) => sum + o.shares * o.pricePerShare, inRounds);
}

function Ongoing({ deals }: { deals: DealsView }) {
  const { mySubscriptions, myOffers, myListings } = deals;
  const isEmpty = mySubscriptions.length + myOffers.length + myListings.length === 0;
  const group = (title: string, lines: { id: number; companyId: number; name: string; amount: number; when?: string }[]) =>
    lines.length > 0 && (
      <>
        <h3>{title}</h3>
        <ul className="ongoing">
          {lines.map((l) => (
            <li key={l.id}>
              <MarkedLink id={l.companyId} name={l.name} />
              <Money value={l.amount} />
              {l.when !== undefined && <span className="quiet num">{l.when}</span>}
            </li>
          ))}
        </ul>
      </>
    );
  return (
    <Panel title={t.ongoing} side={!isEmpty && <Link to="deals">{t.toDeals}</Link>}>
      {isEmpty && <p className="quiet">{t.noOngoing}</p>}
      {group(t.subscriptions, mySubscriptions.map((r) => ({
        id: r.id, companyId: r.companyId, name: r.companyName,
        amount: r.myCommitment, when: fill(t.closesOn, { date: fmtDate(r.closesIso) }),
      })))}
      {group(t.offers, myOffers.map((o) => ({
        id: o.id, companyId: o.companyId, name: o.companyName,
        amount: o.shares * o.pricePerShare, when: fill(t.answersBy, { date: fmtDate(o.decidesIso) }),
      })))}
      {group(t.listings, myListings.map((l) => ({
        id: l.id, companyId: l.companyId, name: l.companyName,
        amount: l.shares * l.pricePerShare,
      })))}
    </Panel>
  );
}

/** What has happened in their life and in their companies and waits for the player, what the shareholders are voting and they have not voted yet, and the rounds they may subscribe to. */
function Pending({ life, setbacks, motions, rounds }: { life: LifeCardView[]; setbacks: SetbackView[]; motions: MotionView[]; rounds: RoundView[] }) {
  return (
    <Panel title={t.pending} testId="pending">
      <ul className="ongoing votes-due">
        {[...life].sort(byLifeDeadline).map((card) => (
          <li key={card.id} data-testid="pending-life">
            {card.person === null ? <span>{lifeCard.title}</span> : <FacedLink id={card.person.id} name={`${card.person.firstName} ${card.person.lastName}`} />}
            <Link to="decisions">{setback.toAnswer}</Link>
            <span>{lifeTitle(card)}</span>
            <span className="quiet num">{fill(setback.answerBy, { date: fmtDate(card.deadlineIso) })}</span>
          </li>
        ))}
        {[...setbacks].sort(bySetbackDeadline).map((s) => (
          <li key={s.id}>
            <MarkedLink id={s.companyId} name={s.companyName} />
            <Link to="decisions">{setback.toAnswer}</Link>
            <span>{setbackTitle(s)}</span>
            <span className="quiet num">{fill(setback.answerBy, { date: fmtDate(s.deadlineIso) })}</span>
          </li>
        ))}
        {motions.map((m) => (
          <li key={m.id}>
            <MarkedLink id={m.companyId} name={m.companyName} />
            <Link to="decisions" params={{ motionId: m.id }}>
              {t.toDecisions}
            </Link>
            <span>{it.decisions.motion[m.kind].title}</span>
            <span className="quiet num">{fill(t.votesBy, { date: fmtDate(m.deadlineIso) })}</span>
          </li>
        ))}
        {rounds.map((r) => (
          <li key={r.id}>
            <MarkedLink id={r.companyId} name={r.companyName} />
            <Link to="company" params={{ companyId: r.companyId }}>
              {t.toRound}
            </Link>
            <span>{t.round}</span>
            <span className="quiet num">{fill(t.closesOn, { date: fmtDate(r.closesIso) })}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** Said once to who began the game before characters: the choice stays on the page of the character for ever. */
function CanChoose() {
  const words = personCard.choose;
  const [isHidden, setHidden] = useRememberedFlag('choose-character-hidden', false);
  if (isHidden) return null;
  return (
    <div className="can-choose" data-testid="can-choose">
      <p>{words.short}</p>
      <Link to="character" className="control">{words.toCharacter}</Link>
      <button type="button" className="plain" onClick={() => setHidden(true)}>{words.hide}</button>
    </div>
  );
}

/** The first steps, until the player has taken one. */
function Begin({ houseId }: { houseId: Id | undefined }) {
  const hasPublicLife = useHasPublicLife();
  return (
    <Panel title={t.begin}>
      <ol className="steps">
        <li>
          {t.beginSteps.deals} <Link to="deals">{t.beginLinks.deals}</Link>
        </li>
        <li>
          {t.beginSteps.market} <Link to="market">{t.beginLinks.market}</Link>
        </li>
        {houseId !== undefined && <li>{t.beginSteps.houses} <Link to="family" params={{ houseId }}>{t.beginLinks.houses}</Link></li>}
        {hasPublicLife && <li>{t.beginSteps.publicLife} <Link to="publicLife">{t.beginLinks.publicLife}</Link></li>}
        <li>{t.beginSteps.time}</li>
      </ol>
    </Panel>
  );
}

function Figures({ character, deals, holdings }: {
  character: CharacterView;
  deals: DealsView;
  holdings: PortfolioRow[];
}) {
  const monthly = character.salaryM - character.livingM, owed = character.taxDue === undefined ? null : owedOf(character.taxDue);
  return (
    <dl className="figures">
      <Fact label={t.netWorth} help={t.netWorthHelp}>
        <EstimateText value={character.netWorth} />
      </Fact>
      {owed !== null && (
        <Fact label={estatePage.due.owed} help={fill(estatePage.due.owedHelp, owed.words)}>
          <Money value={owed.left} /><small className="quiet figure-note">{fill(estatePage.due.owedLine, owed.words)}</small>
        </Fact>
      )}
      <Fact label={t.cash}>
        <span className={character.cash < 0 ? 'loss' : undefined}>
          <Money value={character.cash} />
        </span>
      </Fact>
      <Fact label={t.setAside} help={t.setAsideHelp}>
        <Money value={setAside(deals)} />
      </Fact>
      <Fact label={t.holdings}>
        <EstimateText value={sumOf(holdings.map((h) => h.value))} />
      </Fact>
      <Fact label={t.monthly} help={t.monthlyHelp}>
        <span className={monthly < 0 ? 'loss' : undefined}>
          <Money value={monthly} />
        </span>
      </Fact>
    </dl>
  );
}

function Wealth({ series, estimated }: { series: OverviewView['netWorthSeries']; estimated: boolean }) {
  return (
    <Panel title={t.chart}>
      {series.length < 2 ? (
        <p className="quiet chart-empty">{t.chartEmpty}</p>
      ) : (
        <>
          <LineChart label={t.netWorth} points={series} estimated={estimated} />
          <p className="quiet chart-note">{t.chartNote}</p>
        </>
      )}
    </Panel>
  );
}

/** The first screen of the game: how the player is doing, and what they are waiting for. */
export function Overview() {
  const character = useSimQuery<CharacterView | null>('character');
  const overview = useSimQuery<OverviewView>('overview');
  const deals = useSimQuery<DealsView>('deals');
  const portfolio = useSimQuery<PortfolioRow[]>('portfolio');
  const rules = useSimQuery<RulesView>('rules');
  // Only for these: the page does not wait for it.
  const { setbacks = [], life = [] } = useSimQuery<DecisionsView>('decisions').answer?.value ?? {};
  const failed = [character, overview, deals, portfolio, rules].some((q) => q.failed);

  const me = character.answer?.value;
  const isReady = me && overview.answer && deals.answer && portfolio.answer && rules.answer;
  if (!isReady) {
    return <section className="screen page"><header className="company-head"><h1>{t.title}</h1></header>{failed && <p className="empty">{it.common.failed}</p>}</section>;
  }
  const holdings = portfolio.answer!.value;
  const { pending, pendingRounds } = overview.answer!.value;
  const going = deals.answer!.value;
  const isNew = holdings.length + going.mySubscriptions.length + going.myOffers.length === 0
    && overview.answer!.value.news.length === 0;
  const runway = lastsText(me);
  return (
    <section className="screen page">
      <header className="company-head">
        <h1>{t.title}</h1>
        <p className="quiet">
          {me.name}, {fill(it.character.age, { n: String(me.age) })}. {runway}
        </p>
      </header>
      {me.choose !== null && <CanChoose />}
      <CashWarning character={me} rules={rules.answer!.value} hasHoldings={holdings.length > 0} />
      <Figures character={me} deals={going} holdings={holdings} />
      <div className="company-grid">
        <div>
          <Wealth series={overview.answer!.value.netWorthSeries} estimated={!me.netWorth.exact} />
          <Panel title={t.news}>
            <NewsList news={overview.answer!.value.news} empty={t.noNews} />
          </Panel>
        </div>
        <div>
          {life.length + setbacks.length + pending.length + pendingRounds.length > 0 && <Pending life={life} setbacks={setbacks} motions={pending} rounds={pendingRounds} />}
          {isNew ? <Begin houseId={overview.answer!.value.houseId} /> : <Ongoing deals={going} />}
        </div>
      </div>
    </section>
  );
}
