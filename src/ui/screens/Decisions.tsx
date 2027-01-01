import type { ReactNode } from 'react';
import type { Id } from '../../engine/types';
import type { AgendaView, AskedView, DecisionsView, MotionView, RoundView } from '../../engine/viewTypes';
import { fmtDate, fmtExactMoney, fmtMoney, fmtNumber, fmtPct } from '../../i18n/format';
import { groupPage } from '../../i18n/groupPage';
import { fill, it } from '../../i18n/it';
import { Agenda, boardItems, canOrder } from '../components/Agenda';
import { CompanyMark, MarkedLink } from '../components/CompanyMark';
import { DividendVotes } from '../components/DividendVotes';
import { dealDayText } from '../components/group/dealDay';
import { FamilyWaits } from '../components/family/FamilyWaits';
import { LifeCards } from '../components/LifeCard';
import { Link } from '../components/Link';
import { Acquirer } from '../components/MotionCard';
import { OpenMotions } from '../components/OpenMotions';
import { Panel } from '../components/Panel';
import { LeansSaid } from '../components/person/PersonSaid';
import { daysLeft } from '../components/RoundTerms';
import { Segmented } from '../components/Segmented';
import { Sentence } from '../components/Sentence';
import { Challenges, Setbacks } from '../components/SetbackCard';
import { agendaTerms, agendaWhen } from '../agenda';
import { useStore } from '../store';
import { useSimQuery } from '../useSimQuery';

const t = it.decisions;

/** The terms that were voted, if they are more than the kind itself says. */
function termsOf({ summary }: MotionView): ReactNode {
  const { pricePerShare, targetAmount, total } = summary;
  // New capital may have a price too, asked for by whoever leads the company: nobody makes an offer there.
  if (pricePerShare !== undefined && targetAmount === undefined) {
    const words = { acquirer: <Acquirer summary={summary} />, price: fmtMoney(Number(pricePerShare)) };
    return <Sentence template={t.offered} words={words} />;
  }
  const amount = targetAmount ?? total;
  return amount === undefined ? null : fmtMoney(Number(amount));
}

/** What closed lately, with how many times the same was asked of the same company in these days. */
interface Recent {
  motion: MotionView;
  times: number;
}

/**
 * One line for each refusal of the same question: a company asked the same thing again and
 * again (a sale turned down every quarter) is told once, by the latest, with how many times it
 * was refused. Only refusals, and only of the very same terms: two rises of pay, two courses or
 * two candidates are two decisions, and what was approved always has its own line.
 * `recent` is newest first, and stays so.
 */
function grouped(recent: MotionView[]): Recent[] {
  const byQuestion = new Map<string, Recent>();
  for (const motion of recent) {
    if (motion.status === 'open') continue;
    const same = `${motion.companyId} ${motion.body} ${motion.kind} ${JSON.stringify(motion.summary)}`;
    const key = motion.status === 'rejected' ? same : `${motion.id}`;
    const first = byQuestion.get(key);
    if (first === undefined) byQuestion.set(key, { motion, times: 1 });
    else first.times += 1;
  }
  return [...byQuestion.values()];
}

/** How a closed vote went, as far as the player may know. */
function countOf(m: MotionView): ReactNode {
  if (m.body === 'board' && (m.heads === null || m.seats === null)) {
    // Of a board where the player had no seat they are told how it ended, not how it went;
    // what came to nothing nobody decided.
    return m.status === 'void' ? t.boardVoid : t.boardDecided;
  }
  const mine = `${t.myVote[m.myVote ?? 'none']}.`;
  if (m.body === 'board' && m.heads !== null && m.seats !== null) {
    const words = { yes: fmtNumber(m.heads.yes), no: fmtNumber(m.heads.no), seats: fmtNumber(m.seats) };
    return `${fill(t.headsClosed, words)}. ${mine}`;
  }
  return `${fill(t.yes, { share: fmtPct(m.yesShare) })}, ${fill(t.no, { share: fmtPct(m.noShare) }).toLowerCase()}. ${mine}`;
}

function RecentMotion({ motion: m, times }: Recent) {
  const terms = termsOf(m);
  if (m.status === 'open') return null;
  return (
    <li data-testid="recent-motion">
      <div>
        <MarkedLink id={m.companyId} name={m.companyName} className="company-link" />{' '}
        {t.motion[m.kind].title}
        {terms !== null && <span className="quiet num"> ({terms})</span>}
        <span className={`tag tag-${m.body}`} title={t.tagHelp[m.body]}>
          {t.tag[m.body]}
        </span>
      </div>
      <span className={`tag tag-${m.status}`}>{t.status[m.status]}</span>
      <p className="quiet num">
        {m.resolvedIso !== null && `${fill(t.closedOn, { date: fmtDate(m.resolvedIso) })}. `}
        {countOf(m)}
        {times > 1 && (
          <span className="times" title={t.timesHelp}>
            {' '}
            {fill(t.times, { n: fmtNumber(times) })}
          </span>
        )}
      </p>
      <LeansSaid leans={m.leans} which={m.id} />
      {m.dealDay !== undefined && <p className="quiet">{dealDayText(m.dealDay, true)}</p>}
      {m.heldForBoardVote && <p className="quiet">{t.heldForBoardVote}</p>}
      {m.voidWhy !== null && <p className="motion-void">{t.voidWhy[m.voidWhy]}</p>}
    </li>
  );
}

/** What the player has asked boards where they do not sit, and that still waits: only that they asked. */
function Asked({ asked }: { asked: AskedView[] }) {
  return (
    <div className="asked" data-testid="asked-board">
      <h3>{t.asked}</h3>
      <ul className="recent">
        {asked.map((a) => (
          <li key={`${a.companyId} ${a.kind}`}>
            <div>
              <MarkedLink id={a.companyId} name={a.companyName} className="company-link" />{' '}
              {a.course === null ? t.motion[a.kind].title : fill(t.askedCourse, { course: it.course[a.course] })}
            </div>
            <p className="quiet num">
              {a.meetingIso === null ? t.askedDiscussing : fill(t.askedWaiting, { date: fmtDate(a.meetingIso) })}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** What boards have on the table in the matters of a post of the player, who has no vote on it. */
function OnTheAgenda({ agenda }: { agenda: AgendaView[] }) {
  return (
    <div className="asked" data-testid="told-agenda">
      <h3>{t.agenda}</h3>
      <ul className="recent">
        {agenda.map((item) => {
          const terms = agendaTerms(item);
          return (
            <li key={item.motionId}>
              <div>
                <MarkedLink id={item.companyId} name={item.companyName} className="company-link" /> {t.motion[item.kind].title}
                {terms !== null && <span className="quiet num"> ({terms})</span>}
              </div>
              <p className="quiet num">{agendaWhen(item)}</p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** The prices that the other half of a holding has named: they answer on its page. */
function Buyouts({ buyouts }: { buyouts: NonNullable<DecisionsView['buyouts']> }) {
  return (
    <Panel title={groupPage.waits.title} testId="buyouts">
      <ul className="recent">
        {buyouts.map(({ companyId, companyName, by, pricePerShare, untilIso, daysLeft: left }) => (
          <li key={companyId}>
            <div><MarkedLink id={companyId} name={companyName} className="company-link" /></div>
            <Link to="company" params={{ companyId }}>{groupPage.waits.go}</Link>
            <p>{fill(groupPage.waits.text, { name: by.name, price: fmtExactMoney(pricePerShare) })} <span className="quiet num">{fill(groupPage.waits.until, { date: fmtDate(untilIso), left: daysLeft(left) })}</span></p>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** Open rounds of the player's companies that wait for them. */
function OpenRounds({ rounds }: { rounds: RoundView[] }) {
  return (
    <Panel title={t.rounds} testId="open-rounds">
      <p className="quiet">{t.roundsLead}</p>
      <ul className="recent">
        {rounds.map((r) => (
          <li key={r.id}>
            <div>
              <MarkedLink id={r.companyId} name={r.companyName} className="company-link" />
              {r.via !== undefined && <span className="quiet"> {fill(groupPage.via.by, { name: r.via.name })}</span>}
            </div>
            <Link to="company" params={{ companyId: r.companyId }}>
              {t.toRound}
            </Link>
            <p className="quiet num">
              {fill(t.myPart, { amount: fmtMoney(r.myPreemption) })},{' '}
              {fill(t.closesOn, { date: fmtDate(r.closesIso), left: daysLeft(r.daysLeft) })}
              {r.most !== null && `. ${t.onlyMyPart}`}
            </p>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** The items of each board the player chairs, where there is an order to choose. */
function chairedAgendas(board: MotionView[]): [Id, MotionView[]][] {
  const chaired = [...new Set(board.filter((m) => m.deferral !== null).map((m) => m.companyId))];
  return chaired.map((id): [Id, MotionView[]] => [id, boardItems(board, id)]).filter(([, items]) => canOrder(items));
}

const THRESHOLDS = Object.entries(t.thresholds).map(([value, label]) => ({ value, label }));

/** When time stops by itself. */
function PauseSettings({ on, threshold, onOffers, onLife }: { on: boolean; threshold: number; onOffers: boolean; onLife: boolean }) {
  const run = useStore((s) => s.run);
  return (
    <div className="pause-settings">
      <label className="check">
        <input
          type="checkbox"
          checked={on}
          onChange={(e) => void run({ c: 'setAutoPause', on: e.target.checked })}
          // After a click of the mouse Space must start time again, not untick the box unseen.
          onClick={(e) => e.detail > 0 && e.currentTarget.blur()}
        />
        {t.autoPause}
      </label>
      {on && (
        <div className="pause-threshold" title={t.thresholdHelp}>
          <span className="helped">{t.threshold}</span>
          <Segmented
            label={t.threshold}
            options={THRESHOLDS}
            value={String(threshold)}
            onChange={(value) => void run({ c: 'setPauseThreshold', stake: Number(value) })}
          />
        </div>
      )}
      <label className="check" title={t.pauseOnOffersHelp}>
        <input
          type="checkbox"
          checked={onOffers}
          onChange={(e) => void run({ c: 'setOfferPause', on: e.target.checked })}
          onClick={(e) => e.detail > 0 && e.currentTarget.blur()}
        />
        {t.pauseOnOffers}
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={onLife}
          onChange={(e) => void run({ c: 'setLifePause', on: e.target.checked })}
          onClick={(e) => e.detail > 0 && e.currentTarget.blur()}
        />
        {t.pauseOnLife}
      </label>
    </div>
  );
}

/** The votes of the shareholders in the player's companies: those to come and those just closed. */
export function Decisions() {
  const { answer, failed } = useSimQuery<DecisionsView>('decisions');
  if (answer === null) {
    return (
      <section className="screen page">
        <header className="company-head decisions-head"><div><h1>{t.title}</h1></div></header>
        {failed && <p className="empty">{it.common.failed}</p>}
      </section>
    );
  }
  const { open, board, asked, agenda, rounds, setbacks, challenges, life, autoPauseOnDecision, pauseThreshold, pauseOnOffers, pauseOnLife } = answer.value;
  const recent = grouped(answer.value.recent);
  // A dividend the board has not met about yet cannot be voted: it is not among those voted together.
  const votable = [...board, ...open].filter((m) => !m.waitsForMeeting);
  return (
    <section className="screen page">
      <header className="company-head decisions-head">
        <div>
          <h1>{t.title}</h1>
          <p className="quiet">{t.lead}</p>
        </div>
        <PauseSettings on={autoPauseOnDecision} threshold={pauseThreshold} onOffers={pauseOnOffers} onLife={pauseOnLife} />
      </header>
      {/* First what nobody else can answer, and that does not wait long: their life, then what happens in their companies. */}
      <LifeCards cards={life} />
      <FamilyWaits />
      <Setbacks cards={setbacks}>{challenges.length > 0 && <Challenges challenges={challenges} />}</Setbacks>
      {answer.value.buyouts !== undefined && <Buyouts buyouts={answer.value.buyouts} />}
      {rounds.length > 0 && <OpenRounds rounds={rounds} />}
      <DividendVotes motions={votable} />
      {/* First the boards where the player sits: there they are one head among a few. Nothing for who sits nowhere. */}
      {(board.length > 0 || asked.length > 0 || agenda.length > 0) && (
        <OpenMotions title={t.boardMeetings} testId="board-meetings" motions={board} showCompany lead={t.boardLead}>
          {chairedAgendas(board).map(([companyId, items]) => (
            <div className="board-agenda" data-testid="agenda" key={companyId}>
              <h3>
                <CompanyMark id={companyId} name={items[0]!.companyName} size="row" />
                {it.chair.agenda.title}: {items[0]!.companyName}
              </h3>
              <Agenda companyId={companyId} items={items} />
            </div>
          ))}
          {agenda.length > 0 && <OnTheAgenda agenda={agenda} />}
          {asked.length > 0 && <Asked asked={asked} />}
        </OpenMotions>
      )}
      <OpenMotions title={t.toDecide} motions={open} empty={t.noneOpen} />
      <Panel title={t.recent} testId="recent-motions">
        {recent.length === 0 ? (
          <p className="quiet">{t.noneRecent}</p>
        ) : (
          <ul className="recent">
            {recent.map((r) => (
              <RecentMotion key={r.motion.id} {...r} />
            ))}
          </ul>
        )}
      </Panel>
    </section>
  );
}
