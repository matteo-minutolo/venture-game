/** What the player is told while they look at something else: it covers nothing they need and asks for no answer. */
import { useCallback, useEffect } from 'react';
import type { ReactNode } from 'react';
import type { Id } from '../../engine/types';
import type { CharacterView, PublicLifeView } from '../../engine/viewTypes';
import { fmtDate, fmtExactMoney, fmtNames, fmtNumber, fmtPay, fmtPctWithArticle } from '../../i18n/format';
import { fill, it, withAd } from '../../i18n/it';
import { said } from '../../i18n/publicLife';
import { askText } from '../../i18n/family';
import { groupPage } from '../../i18n/groupPage';
import { familyPage } from '../../i18n/familyPage';
import { housesPage } from '../../i18n/housesPage';
import { alliedText, greatDayText } from '../../i18n/greatDays';
import { lifeCard, lifeCardText } from '../../i18n/lifeEvents';
import { personCard } from '../../i18n/person';
import { publicPage } from '../../i18n/publicPage';
import { useHasPublicLife, useMySex, useTraitsReach } from '../reach';
import { isBuyoutTold, useStore } from '../store';
import type { RoundNews, Screen, WorkNews } from '../store';
import { courseEndText } from '../studyWords';
import { traitGainedText } from '../traitWords';
import { useRememberedFlag } from '../useRemembered';
import { useSimQuery } from '../useSimQuery';
import { CompanyMark } from './CompanyMark';
import { takenBy } from './JobOffers';
import { Link } from './Link';
import { NewsLine } from './NewsLine';
import { FamilyMark } from './person/FamilyMark';
import { PersonFace } from './person/Portrait';
import { TraitSaid } from './person/TraitSaid';
import { roleInText, roleText } from './RoleList';
import { cashText, failedText, lostText, purchaseText, purchaseWhy } from '../workWords';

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

/** To the page of a company: the notice goes away with whoever follows it, and the title of the page has the keyboard. */
function ToCompany({ id, onFollow, children }: { id: Id; onFollow?(): void; children: ReactNode }) {
  return <Link to="company" params={{ companyId: id }} className="control" onFollow={() => { onFollow?.(); useStore.setState({ landsOn: id }); }}>{children}</Link>;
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
      {!isThere && (isOne ? <ToCompany id={first.companyId} onFollow={dismiss}>{t.roundNotice.toCompany}</ToCompany> : <Link to="decisions" className="control" onFollow={dismiss}>{t.open}</Link>)}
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
        {isOne ? fill(first.viaName === undefined ? notice.one : notice.oneVia, { company: first.companyName, holding: first.viaName ?? '' }) : fill(bids.some(({ viaName }) => viaName !== undefined) ? notice.manyVia : notice.many, { n: fmtNumber(bids.length) })}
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
      <ToCompany id={companyId}>{t.seatNotice.toCompany}</ToCompany>
      <button type="button" className="plain" onClick={() => dismiss(companyId)}>
        {t.close}
      </button>
    </div>
  ));
}

/** That time is still because of what a notice tells; it can be kept from stopping, on the page of the decisions. */
function Stopped({ is = true }: { is?: boolean }) {
  const isStopped = useStore((s) => s.stoppedForWork && s.speed === 0);
  return is && isStopped && ` ${jobs.notice.stopped}`;
}

/** One thing that time has stopped for, in a few words, how many notices it would take, and where it is dealt with. */
interface Reason {
  text: string;
  notices: number;
  to: Screen;
}

/** All that time has stopped for and that the player has not looked at yet. */
function useReasons(opened: RoundNews[]): Reason[] {
  const { speed, stoppedToDecide, stoppedForRound, stoppedForBid, stoppedForWork, bidNews, offerNews, setbackNews, cardNews, familyNews, greatNews, workNews } = useStore();
  if (speed !== 0) return [];
  const { reasons } = t;
  const about = (words: { one: string; many: string }, list: readonly { companyName: string }[], to: Screen, notices = 1): Reason[] => {
    const [first] = list;
    if (first === undefined) return [];
    const text = list.length === 1 ? fill(words.one, { company: first.companyName }) : fill(words.many, { n: fmtNumber(list.length) });
    return [{ text, notices, to }];
  };
  const lost = workNews.flatMap((n) => (n.kind === 'postLost' && n.stopped ? [n] : []));
  const hired = workNews.flatMap((n) => (n.kind === 'answer' && n.stopped ? [n] : []));
  const failed = workNews.flatMap((n) => (n.kind === 'failed' && n.stopped ? [n] : []));
  const sum = failed.reduce((total, n) => total + n.lost, 0);
  const cash = workNews.flatMap((n) => (n.kind === 'shortOfCash' && n.stopped ? [n] : []));
  const red = cash.filter((n) => n.red !== undefined);
  const short = cash.filter((n) => n.red === undefined);
  return [
    ...(stoppedToDecide ? [{ text: reasons.decision, notices: 1, to: 'decisions' as const }] : []),
    ...(stoppedForWork ? about(reasons.life, cardNews.filter((card) => card.stopped).map(() => ({ companyName: '' })), 'decisions') : []),
    ...(stoppedForWork ? about(reasons.family, familyNews.filter((ask) => ask.stopped).map(() => ({ companyName: '' })), 'family') : []),
    ...(stoppedForWork ? about(reasons.great, greatNews.filter((day) => day.stopped).map(() => ({ companyName: '' })), 'family') : []),
    ...(stoppedForWork ? about(reasons.setback, setbackNews, 'decisions') : []),
    ...(stoppedForRound ? about(reasons.round, opened, 'decisions') : []),
    ...(stoppedForWork ? about(reasons.lost, lost, 'career', lost.length) : []),
    ...(stoppedForWork ? about(reasons.hired, hired, 'career', hired.length) : []),
    ...(stoppedForWork ? about(reasons.failed, failed, 'portfolio', failed.length).map((r) => (sum > 0 ? { ...r, text: r.text + fill(reasons.sumLost, { amount: fmtExactMoney(sum) }) } : r)) : []),
    ...(stoppedForWork ? about(reasons.red, red, 'portfolio', red.length) : []),
    ...(stoppedForWork ? about(reasons.cash, short, 'portfolio', short.length) : []),
    ...(stoppedForWork ? about(reasons.offer, offerNews.filter((offer) => offer.stopped), 'career') : []),
    ...(stoppedForBid ? about(bidNews.some(({ viaName }) => viaName !== undefined) ? reasons.bidVia : reasons.bid, bidNews, 'deals') : []),
  ];
}

/** One line for all of them, in place of a notice each that says that time is still. */
function PauseNotice({ reasons, opened }: { reasons: Reason[]; opened: RoundNews[] }) {
  const screen = useStore((s) => s.screen);
  const { dismissNotice, dismissRounds, dismissBids, dismissOffers, dismissSetbacks, dismissCards, dismissFamily, dismissGreat, dismissWork, setDealsTab } = useStore.getState();
  const names: Partial<Record<Screen, string>> = { decisions: t.open, family: familyPage.toFamily, career: jobs.toCareer, portfolio: t.toPortfolio, deals: it.deals.bid.notice.openMany };
  const follow: Partial<Record<Screen, () => void>> = { decisions: dismissNotice, deals: () => setDealsTab('received') };
  const dismissAll = () => {
    dismissNotice();
    dismissRounds(opened.map((r) => r.roundId));
    dismissBids();
    dismissOffers();
    dismissSetbacks();
    dismissCards();
    dismissFamily();
    dismissGreat();
    for (const news of useStore.getState().workNews) if (news.stopped) dismissWork(news.key);
  };
  return (
    <div className="notice" data-testid="pause-notice">
      <p>{fill(t.pausedFor, { reasons: fmtNames(reasons.map((r) => r.text)) })}</p>
      {[...new Set(reasons.map((r) => r.to))].filter((to) => to !== screen).map((to) => (
        <Link key={to} to={to} className="control" onFollow={follow[to]}>
          {names[to]}
        </Link>
      ))}
      <button type="button" className="plain" onClick={dismissAll}>
        {t.close}
      </button>
    </div>
  );
}

/** Tells of the posts just offered. */
function OfferNotice({ isTogether }: { isTogether: boolean }) {
  const all = useStore((s) => s.offerNews);
  // Those that time is still for are in the line about all of it, if there is one.
  const offers = isTogether ? all.filter((offer) => !offer.stopped) : all;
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
        <Stopped is={offers.some((offer) => offer.stopped)} />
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

/** Tells of what has just happened in the life of the player, with the face of who it is about. */
function CardNotice({ isTogether }: { isTogether: boolean }) {
  const all = useStore((s) => s.cardNews);
  const dismiss = useStore((s) => s.dismissCards);
  const isThere = useStore((s) => s.screen === 'decisions');
  const [first] = isTogether ? all.filter((card) => !card.stopped) : all;
  if (first === undefined) return null;
  const { person, defId, companyName, payM, isReal, stopped } = first;
  const title = lifeCardText(defId, { person, company: companyName, isReal })?.title;
  const text = payM !== undefined && companyName !== null ? fill(isReal === true ? publicPage.real.notice : publicPage.offers.notice, { company: companyName, pay: fmtPay(payM) }) : title === undefined ? jobs.notice.card : fill(jobs.notice.cardNamed, { title });
  return (
    <div className="notice" data-testid="card-notice">
      <p>
        {person !== null && <span className="notice-face"><PersonFace id={person.id} name={`${person.firstName} ${person.lastName}`} size="row" /></span>}
        {text}
        <Stopped is={stopped} />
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

/** Tells of what waits for a choice in the family, with the face of who it is about. */
function FamilyNotice({ isTogether }: { isTogether: boolean }) {
  const all = useStore((s) => s.familyNews);
  const dismiss = useStore((s) => s.dismissFamily);
  const isThere = useStore((s) => s.screen === 'family');
  const asks = isTogether ? all.filter((ask) => !ask.stopped) : all;
  const [first] = asks;
  if (first === undefined) return null;
  const name = `${first.person.firstName} ${first.person.lastName}`;
  return (
    <div className="notice" data-testid="family-notice">
      <p>
        {asks.length === 1 && <span className="notice-face"><PersonFace id={first.person.id} name={name} size="row" /></span>}
        {asks.length === 1 ? askText(first, name) : fill(familyPage.notices, { n: fmtNumber(asks.length) })}
        <Stopped is={asks.some((ask) => ask.stopped)} />
      </p>
      {!isThere && <Link to="family" className="control">{familyPage.toFamily}</Link>}
      <button type="button" className="plain" onClick={dismiss}>{t.close}</button>
    </div>
  );
}

/** Tells of a day that one remembers, in the same words as the large card, to which it leads. */
function GreatDayNotice({ isTogether }: { isTogether: boolean }) {
  const all = useStore((s) => s.greatNews);
  const dismiss = useStore((s) => s.dismissGreat);
  const mySex = useMySex();
  const isThere = useStore((s) => s.screen === 'family');
  const days = isTogether ? all.filter((day) => !day.stopped) : all;
  // There the card itself is at the head of the page.
  if (isThere || days.length === 0) return null;
  return (
    <div className="notice" data-testid="great-notice">
      <div className="notice-lines">
        {days.map((day) => (
          <p key={day.newsId}>
            {day.kind === 'greatHouse' && day.house !== undefined ? <><FamilyMark id={day.house.familyId} name={day.house.name} size={18} /> </>
              : <span className="notice-face"><PersonFace id={day.person.id} name={`${day.person.firstName} ${day.person.lastName}`} size="row" dead={day.kind === 'death'} /></span>}
            {greatDayText(day, mySex).title}{alliedText(day) !== null && ` ${alliedText(day)}`}
          </p>
        ))}
      </div>
      <Link to="family" className="control">{familyPage.toFamily}</Link>
      <button type="button" className="plain" onClick={dismiss}>{t.close}</button>
    </div>
  );
}

/** Tells what has come of something in their life that they have not just decided. */
function ToldNotice({ news }: { news: Extract<WorkNews, { kind: 'told' }> }) {
  const dismiss = useStore((s) => s.dismissWork);
  // Half of a group has changed hands, or has not: it is said in large.
  if (isBuyoutTold(news)) {
    const { companyId, data } = news.news;
    return (
      <div className="notice notice-large" data-testid="buyout-notice">
        <p><strong>{data.how === 'asked' ? groupPage.waits.title : groupPage.waits.answered}</strong> <NewsLine news={news.news} />{news.stopped && <Stopped />}</p>
        {companyId !== null && <ToCompany id={companyId} onFollow={() => dismiss(news.key)}>{data.how === 'asked' ? groupPage.waits.go : groupPage.waits.look}</ToCompany>}
        <button type="button" className="plain" onClick={() => dismiss(news.key)}>{t.close}</button>
      </div>
    );
  }
  const { otherHouse } = news.news;
  return (
    <div className="notice" data-testid="work-notice">
      <p><NewsLine news={news.news} />{news.news.data.by === 'silence' && <span className="quiet"> {lifeCard.noAnswer}</span>}</p>
      {otherHouse !== undefined && <Link to="family" params={{ houseId: otherHouse }} className="control" onFollow={() => dismiss(news.key)}>{housesPage.see}</Link>}
      <button type="button" className="plain" onClick={() => dismiss(news.key)}>{t.close}</button>
    </div>
  );
}

type AboutPosts = Exclude<WorkNews, { kind: 'course' | 'trait' | 'told' }>;

function workText(news: AboutPosts): string {
  const { answered, execLet, overload, shortOfCash, shortOfCashAlone } = jobs.notice;
  if (news.kind === 'overload') return fill(overload, { part: fmtPctWithArticle(news.focus) });
  const company = news.companyName;
  if (news.kind === 'shortOfCash') return fill(cashText(news, { alone: shortOfCashAlone, notAlone: shortOfCash }), { company });
  if (news.kind === 'failed') return fill(failedText(news), { company });
  if (news.kind === 'execLet') return `${fill(execLet[news.how], { company, person: news.personName, area: it.news.area[news.area] })} ${execLet.keep}`;
  if (news.kind === 'faceSaid') {
    const words = { company, person: news.personName, date: news.untilIso === null ? '' : fmtDate(news.untilIso) }, { loses, saidOnly } = said.notice;
    return fill(withAd(news.untilIso === null ? saidOnly : loses, words), words);
  }
  if (news.kind === 'faceUnpaid') return fill(news.isMe ? said.notice.unpaidMe : said.notice.unpaid, { company, person: news.personName });
  if (news.kind === 'faceDropped') return fill(news.isForAnswer ? said.notice.dropped : said.notice.droppedPlain, { company });
  if (news.kind === 'purchase') return fill(purchaseText(news.outcome), { company, target: news.targetName, why: purchaseWhy(news.why) });
  const role = roleInText({ kind: news.post, area: news.area });
  if (news.kind === 'postLost') return fill(lostText(news.how, news.why), { company, role });
  if (news.outcome === 'accepted') return fill(answered[takenBy(news.post)], { company, role });
  return news.why === null ? fill(answered.refusedPlain, { company }) : fill(answered.refused, { company, why: jobs.refusedWhy[news.why] });
}

/** Tells of posts lost, of what companies have answered, and of what they do too much or too little of: nothing to answer. */
function WorkNotices({ isTogether }: { isTogether: boolean }) {
  const all = useStore((s) => s.workNews);
  const news = isTogether ? all.filter((n) => !n.stopped || isBuyoutTold(n)) : all;
  const dismiss = useStore((s) => s.dismissWork);
  const isThere = useStore((s) => s.screen === 'career');
  return news.map((one) => (one.kind === 'told' ? <ToldNotice key={one.key} news={one} /> : one.kind === 'course' || one.kind === 'trait' ? <LifeNotice key={one.key} news={one} /> : (
    <div className="notice" data-testid="work-notice" key={one.key}>
      <p>
        {one.kind !== 'overload' && <CompanyMark id={one.companyId} name={one.companyName} size="text" />}
        {workText(one)}
        {one.stopped && <Stopped />}
        {one.kind === 'failed' && <TraitSaid marks={one.marks} which={one.companyId} />}
      </p>
      {one.kind === 'shortOfCash' || one.kind === 'failed' || one.kind === 'execLet' || one.kind === 'purchase' || one.kind === 'faceSaid' || one.kind === 'faceUnpaid' || one.kind === 'faceDropped' || (one.kind === 'answer' && one.outcome === 'accepted') ? (
        <ToCompany id={one.companyId}>{t.seatNotice.toCompany}</ToCompany>
      ) : !isThere && (
        <Link to="career" className="control">
          {jobs.toCareer}
        </Link>
      )}
      <button type="button" className="plain" onClick={() => dismiss(one.key)}>
        {t.close}
      </button>
    </div>
  )));
}

/** Tells of a course just finished, and of a trait that life has given them. */
function LifeNotice({ news }: { news: Extract<WorkNews, { kind: 'course' | 'trait' }> }) {
  const dismiss = useStore((s) => s.dismissWork);
  const isThere = useStore((s) => s.screen === 'career');
  // The word for a trait changes with who has it.
  const me = useSimQuery<CharacterView | null>('character').answer?.value;
  const reach = useTraitsReach() ?? 'world';
  if (news.kind === 'trait' && !me) return null;
  return (
    <div className="notice" data-testid="work-notice">
      <p>
        {news.kind === 'course' ? courseEndText(news.end) : traitGainedText(news.trait, news.why, me!.sex, reach)}
        {news.kind === 'course' && <TraitSaid marks={news.end.marks} which={0} />}
      </p>
      {news.kind === 'trait' ? (
        <Link to="person" params={{ personId: me!.id }} className="control" onFollow={() => dismiss(news.key)}>{personCard.mine}</Link>
      ) : !isThere && (
        <Link to="career" className="control">{jobs.toCareer}</Link>
      )}
      <button type="button" className="plain" onClick={() => dismiss(news.key)}>{t.close}</button>
    </div>
  );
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

/** Tells whoever goes on with a game begun before public life that there is a page more: once, whatever they do with it, and only where the game opens, for it waits to be closed and would be over what is done elsewhere. */
function AddedPage({ onTold }: { onTold(): void }) {
  const life = useSimQuery<PublicLifeView | null>('publicLife').answer?.value, screen = useStore((s) => s.screen), isThere = screen === 'publicLife';
  const isAdded = life?.isAdded === true && life.presence === 'reserved';
  useEffect(() => { if (isAdded && isThere) onTold(); }, [isAdded, isThere, onTold]);
  if (!isAdded || screen !== 'overview') return null;
  return (
    <div className="notice" data-testid="added-notice">
      <p>{publicPage.added.text}</p>
      <Link to="publicLife" className="control" onFollow={onTold}>{publicPage.added.open}</Link>
      <button type="button" className="plain" onClick={onTold}>{t.close}</button>
    </div>
  );
}
function AddedNotice() {
  const [isTold, setTold] = useRememberedFlag('public-life-told', false), has = useHasPublicLife(), onTold = useCallback(() => setTold(true), [setTold]);
  return isTold || !has ? null : <AddedPage onTold={onTold} />;
}

export function Notices() {
  const hasDecision = useStore((s) => s.stoppedToDecide);
  const news = useStore((s) => s.roundNews);
  const today = useStore((s) => s.header?.dateIso ?? '');
  const screen = useStore((s) => s.screen);
  const stageOf = (r: RoundNews): Stage => (r.closesIso <= today ? 'closed' : r.stage);
  // What was told before and has not stopped time now keeps its own notice.
  const forBid = useStore((s) => s.stoppedForBid);
  const forWork = useStore((s) => s.stoppedForWork);
  const opened = news.filter((r) => r.stopped && stageOf(r) === 'opened');
  const reasons = useReasons(opened);
  // Each has its own notice unless there would be two or more that say that time is still.
  const isTogether = reasons.reduce((sum, r) => sum + r.notices, 0) > 1;
  return (
    <div className={`notice-place on-${screen}`} role="status">
      <RulesNotice />
      <AddedNotice />
      {isTogether && <PauseNotice reasons={reasons} opened={opened} />}
      {!isTogether && hasDecision && <DecisionNotice />}
      {!(isTogether && forBid) && <BidNotice />}
      <OfferNotice isTogether={isTogether} />
      <CardNotice isTogether={isTogether} />
      <GreatDayNotice isTogether={isTogether} />
      <FamilyNotice isTogether={isTogether} />
      {!(isTogether && forWork) && <SetbackNotice />}
      <WorkNotices isTogether={isTogether} />
      <SeatNotices />
      {(['opened', 'closing', 'closed'] as const).map((stage) => (
        <RoundNotice key={stage} stage={stage} rounds={news.filter((r) => stageOf(r) === stage && !(isTogether && opened.includes(r)))} />
      ))}
    </div>
  );
}
