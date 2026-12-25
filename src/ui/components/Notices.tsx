/** What the player is told while they look at something else: it covers nothing they need and asks for no answer. */
import { fmtDate, fmtNumber, fmtPctWithArticle } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { useStore } from '../store';
import type { RoundNews, WorkNews } from '../store';
import { CompanyMark } from './CompanyMark';
import { takenBy } from './JobOffers';
import { Link } from './Link';
import { roleText } from './RoleList';

const t = it.decisions;
const { jobs } = it.career;

/** Says why time has stopped by itself. */
function DecisionNotice() {
  const isThere = useStore((s) => s.screen === 'decisions');
  const dismiss = useStore((s) => s.dismissNotice);
  return (
    <div className="notice" data-testid="decision-notice">
      <p>{t.paused}</p>
      {!isThere && (
        <Link to="decisions" className="control" onFollow={dismiss}>
          {t.open}
        </Link>
      )}
      <button type="button" className="plain" onClick={dismiss}>
        {t.close}
      </button>
    </div>
  );
}

type Stage = RoundNews['stage'] | 'closed';

/** Tells of the rounds just opened, about to close or just closed in the player's companies. */
function RoundNotice({ stage, rounds }: { stage: Stage; rounds: RoundNews[] }) {
  const screen = useStore((s) => s.screen);
  const { companyId } = useStore((s) => s.params);
  const dismissRounds = useStore((s) => s.dismissRounds);
  const dismiss = () => dismissRounds(rounds.map((r) => r.roundId));
  const [first] = [...rounds].sort((a, b) => a.closesIso.localeCompare(b.closesIso));
  if (first === undefined) return null;
  const isOne = rounds.length === 1;
  const words = { company: first.companyName, n: fmtNumber(rounds.length), date: fmtDate(first.closesIso) };
  const isThere = isOne ? screen === 'company' && companyId === first.companyId : screen === 'decisions';
  return (
    <div className="notice" data-testid="round-notice">
      <p>
        {isOne && <CompanyMark id={first.companyId} name={first.companyName} size="text" />}
        {fill(t.roundNotice[stage][isOne ? 'one' : 'many'], words)}
      </p>
      {!isThere && (
        <Link
          to={isOne ? 'company' : 'decisions'}
          params={isOne ? { companyId: first.companyId } : undefined}
          className="control"
          onFollow={dismiss}
        >
          {isOne ? t.roundNotice.toCompany : t.open}
        </Link>
      )}
      <button type="button" className="plain" onClick={dismiss}>
        {t.close}
      </button>
    </div>
  );
}

/** Tells of the bids just received for shares of the player. */
function BidNotice() {
  const bids = useStore((s) => s.bidNews);
  const dismiss = useStore((s) => s.dismissBids);
  const setDealsTab = useStore((s) => s.setDealsTab);
  const [first] = bids;
  if (first === undefined) return null;
  const isOne = bids.length === 1;
  const { notice } = it.deals.bid;
  return (
    <div className="notice" data-testid="bid-notice">
      <p>
        {isOne && <CompanyMark id={first.companyId} name={first.companyName} size="text" />}
        {isOne ? fill(notice.one, { company: first.companyName }) : fill(notice.many, { n: fmtNumber(bids.length) })}
      </p>
      {/* Going there takes the notice away. */}
      <Link to="deals" className="control" onFollow={() => setDealsTab('received')}>
        {isOne ? notice.open : notice.openMany}
      </Link>
      <button type="button" className="plain" onClick={dismiss}>
        {t.close}
      </button>
    </div>
  );
}

/** Tells of a seat on a board just won or lost: news, not a question. */
function SeatNotices() {
  const seats = useStore((s) => s.seatNews);
  const dismiss = useStore((s) => s.dismissSeat);
  // The first seat and the last are said plainly; one more, or one fewer of several, with how many there are now.
  const text = (change: 'gained' | 'lost', left: number) =>
    change === 'gained' ? (left > 1 ? t.seatNotice.more : t.seatNotice.gained) : left > 0 ? t.seatNotice.fewer : t.seatNotice.lost;
  return seats.map(({ companyId, companyName, change, seats: left }) => (
    <div className="notice" data-testid="seat-notice" key={companyId}>
      <p>
        <CompanyMark id={companyId} name={companyName} size="text" />
        {fill(text(change, left), { company: companyName, seats: fmtNumber(left) })}
      </p>
      {/* Going there takes the notice away. */}
      <Link to="company" params={{ companyId }} className="control">
        {t.seatNotice.toCompany}
      </Link>
      <button type="button" className="plain" onClick={() => dismiss(companyId)}>
        {t.close}
      </button>
    </div>
  ));
}

/** That time is still because of what a notice tells; it can be kept from stopping, on the page of the decisions. */
function Stopped() {
  const isStopped = useStore((s) => s.stoppedForWork && s.speed === 0);
  return isStopped && ` ${jobs.notice.stopped}`;
}

/** Tells of the posts just offered. */
function OfferNotice() {
  const offers = useStore((s) => s.offerNews);
  const dismiss = useStore((s) => s.dismissOffers);
  const isThere = useStore((s) => s.screen === 'career');
  const [first] = offers;
  if (first === undefined) return null;
  const isOne = offers.length === 1;
  return (
    <div className="notice" data-testid="offer-notice">
      <p>
        {isOne && <CompanyMark id={first.companyId} name={first.companyName} size="text" />}
        {isOne
          ? fill(jobs.notice.offer, { company: first.companyName, role: roleText({ kind: first.post, area: first.area }) })
          : fill(jobs.notice.offers, { n: fmtNumber(offers.length) })}
        <Stopped />
      </p>
      {/* Going there takes the notice away. */}
      {!isThere && (
        <Link to="career" className="control">
          {isOne ? jobs.toOffer : jobs.toOffers}
        </Link>
      )}
      <button type="button" className="plain" onClick={dismiss}>
        {t.close}
      </button>
    </div>
  );
}

/** Tells of what has just happened in a company where the player decides. */
function SetbackNotice() {
  const setbacks = useStore((s) => s.setbackNews);
  const dismiss = useStore((s) => s.dismissSetbacks);
  const isThere = useStore((s) => s.screen === 'decisions');
  const [first] = setbacks;
  if (first === undefined) return null;
  const isOne = setbacks.length === 1;
  return (
    <div className="notice" data-testid="setback-notice">
      <p>
        {isOne && <CompanyMark id={first.companyId} name={first.companyName} size="text" />}
        {isOne ? fill(jobs.notice.setback, { company: first.companyName }) : fill(jobs.notice.setbacks, { n: fmtNumber(setbacks.length) })}
        <Stopped />
      </p>
      {!isThere && (
        <Link to="decisions" className="control">
          {t.open}
        </Link>
      )}
      <button type="button" className="plain" onClick={dismiss}>
        {t.close}
      </button>
    </div>
  );
}

function workText(news: WorkNews): string {
  const { lost, answered, overload, shortOfCash } = jobs.notice;
  if (news.kind === 'overload') return fill(overload, { part: fmtPctWithArticle(news.focus) });
  const company = news.companyName;
  if (news.kind === 'shortOfCash') return fill(shortOfCash, { company });
  const role = roleText({ kind: news.post, area: news.area });
  if (news.kind === 'postLost') return fill(lost[news.how] ?? lost.other, { company, role });
  if (news.outcome === 'accepted') return fill(answered[takenBy(news.post)], { company, role });
  return news.why === null ? fill(answered.refusedPlain, { company }) : fill(answered.refused, { company, why: jobs.refusedWhy[news.why] });
}

/** Tells of posts lost, of what companies have answered, and of what they do too much or too little of: nothing to answer. */
function WorkNotices() {
  const news = useStore((s) => s.workNews);
  const dismiss = useStore((s) => s.dismissWork);
  const isThere = useStore((s) => s.screen === 'career');
  return news.map((one) => (
    <div className="notice" data-testid="work-notice" key={one.key}>
      <p>
        {one.kind !== 'overload' && <CompanyMark id={one.companyId} name={one.companyName} size="text" />}
        {workText(one)}
        {one.stopped && <Stopped />}
      </p>
      {one.kind === 'shortOfCash' || (one.kind === 'answer' && one.outcome === 'accepted') ? (
        <Link to="company" params={{ companyId: one.companyId }} className="control">
          {t.seatNotice.toCompany}
        </Link>
      ) : !isThere && (
        <Link to="career" className="control">
          {jobs.toCareer}
        </Link>
      )}
      <button type="button" className="plain" onClick={() => dismiss(one.key)}>
        {t.close}
      </button>
    </div>
  ));
}

/** Tells whoever opens a game begun before them of the rules that come into it, once. */
function RulesNotice() {
  const isNews = useStore((s) => s.rulesNews);
  const dismiss = useStore((s) => s.dismissRules);
  if (!isNews) return null;
  return (
    <div className="notice" data-testid="rules-notice">
      <p>{t.newRules}</p>
      <button type="button" className="plain" onClick={dismiss}>
        {t.close}
      </button>
    </div>
  );
}

export function Notices() {
  const hasDecision = useStore((s) => s.stoppedToDecide);
  const news = useStore((s) => s.roundNews);
  const today = useStore((s) => s.header?.dateIso ?? '');
  const screen = useStore((s) => s.screen);
  const stageOf = (r: RoundNews): Stage => (r.closesIso <= today ? 'closed' : r.stage);
  return (
    <div className={`notice-place on-${screen}`} role="status">
      <RulesNotice />
      {hasDecision && <DecisionNotice />}
      <BidNotice />
      <OfferNotice />
      <SetbackNotice />
      <WorkNotices />
      <SeatNotices />
      {(['opened', 'closing', 'closed'] as const).map((stage) => (
        <RoundNotice key={stage} stage={stage} rounds={news.filter((r) => stageOf(r) === stage)} />
      ))}
    </div>
  );
}
