/** The working life of the player: their posts, what they can do, how famous they are, and how it all went. */
import type { CareerView, ResignView, RulesView } from '../../engine/viewTypes';
import { career as careerText } from '../../i18n/career';
import { estatePage } from '../../i18n/estatePage';
import { fmtDate, fmtExactMoney, fmtNumber, fmtPay, fmtPctWithArticle, fmtStars } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { lifeCardText, pointsText } from '../../i18n/lifeEvents';
import { busy as busyWords, owes } from '../../i18n/relations';
import { Abilities } from '../components/Abilities';
import { Applications, JobSearch } from '../components/Applications';
import { CareerHistory } from '../components/CareerHistory';
import { MarkedLink } from '../components/CompanyMark';
import { ProposalButton } from '../components/ConfirmDialog';
import type { Proposal } from '../components/ConfirmDialog';
import { useTooYoung } from '../components/estate/TooYoung';
import { FoundLink } from '../components/founding/FoundLink';
import { Fame } from '../components/Governance';
import { JobOffers, named } from '../components/JobOffers';
import { Fact, Panel } from '../components/Panel';
import { FacedLink } from '../components/PersonLink';
import { PastRoles, roleText } from '../components/RoleList';
import { TraitYear } from '../components/person/TraitSaid';
import { Said } from '../components/Said';
import { Studies } from '../components/Studies';
import { schoolingText } from '../schooling';
import { useStore } from '../store';
import { tradesOnceLeft } from '../tradesOnceLeft';
import { useSaidToday } from '../useSaidToday';
import { useSimQuery } from '../useSimQuery';
import './career.css';

const t = it.career;
type Post = CareerView['posts'][number];

/** Whether they work there: only these posts are paid in place of the salary they have without one. */
const isOperative = ({ kind }: Post) => kind === 'ceo' || kind === 'cLevel';

/** How much of what a person can follow is taken: each post its own piece, and the limit marked once it is passed. */
function Attention({ posts, study, busy, attention, attentionLimit, focus }: CareerView) {
  const isOver = attention > attentionLimit;
  const whole = Math.max(attention, attentionLimit, 1);
  return (
    <div className="attention" data-testid="career-attention">
      <p>
        <span className="helped" title={it.person.attentionHelp}>{it.person.attention}</span>
        <strong className={isOver ? 'num loss' : 'num'}>
          {fill(t.attentionOf, { used: fmtNumber(attention), limit: fmtNumber(attentionLimit) })}
        </strong>
      </p>
      <div className="attention-bar" aria-hidden="true">
        {study !== null && <i className={isOver ? 'studying over' : 'studying'} style={{ width: `${(study.attention / whole) * 100}%` }} />}
        {posts.map((post) => (
          <i
            key={`${post.companyId} ${post.kind} ${post.area}`}
            className={isOver ? 'over' : undefined}
            style={{ width: `${(post.attention / whole) * 100}%` }}
          />
        ))}
        {busy.map(({ points, defId, untilIso }, i) => (
          <i key={`${defId} ${untilIso} ${i}`} className={isOver ? 'living over' : 'living'} style={{ width: `${(points / whole) * 100}%` }} />
        ))}
        {isOver && <b style={{ left: `${(attentionLimit / whole) * 100}%` }} />}
      </div>
      {busy.length > 0 && (
        <ul className="career-busy" data-testid="career-busy">
          {busy.map(({ points, untilIso, defId, person }, i) => {
            const title = defId === null ? null : lifeCardText(defId, { person, company: null })?.title ?? null;
            const words = { points: pointsText(points), date: fmtDate(untilIso), title: title ?? '', name: person === null ? '' : `${person.firstName} ${person.lastName}` };
            return <li key={i} className="num">{fill(title !== null ? busyWords.card : person !== null ? busyWords.person : busyWords.plain, words)}</li>;
          })}
        </ul>
      )}
      {/* Without any post there is nothing to follow well. */}
      {attention > 0 && (
        <p className={isOver ? 'loss' : 'quiet'}>
          {isOver ? fill(t.overLimit, { part: fmtPctWithArticle(focus) }) : t.withinLimit}
        </p>
      )}
    </div>
  );
}

/** What they earn: from the posts, and the salary that comes only without a paid one. */
function Pay({ salaryM: { gross, net, generic } }: CareerView) {
  const { pay } = t.jobs;
  if (gross === 0 && (generic ?? 0) === 0) return null;
  const money = (amount: number) => <span className="num">{fmtPay(amount)}</span>;
  return (
    <div className="career-pay-box" data-testid="career-pay">
      <h3>{pay.title}</h3>
      <dl className="pairs">
        {gross > 0 && (
          <>
            <Fact label={pay.net}>{money(net)}</Fact>
            <Fact label={pay.gross}>{money(gross)}</Fact>
          </>
        )}
        {generic !== null && generic > 0 && <Fact label={pay.generic}>{money(generic)}</Fact>}
      </dl>
      {generic !== 0 && <p className="quiet">{generic === null ? pay.genericStopped : pay.genericStops}</p>}
    </div>
  );
}

/** What it costs them in fame, and why. */
function fameText({ fameLost, leftEarly, inCrisis }: ResignView): string {
  const { fame, fameWhy, noFame } = t.jobs.resign;
  // To the hundredth: less than a tenth of a star is common.
  const stars = Math.round(fameLost * 100) / 100;
  return stars === 0 ? noFame : fill(fame, { stars: fmtStars(stars), why: fameWhy[leftEarly && inCrisis ? 'both' : inCrisis ? 'inCrisis' : 'leftEarly'] });
}

function resignation(post: Post, resign: ResignView, posts: Post[]): Proposal {
  const { confirm, text, pay, genericBack, shares, sharesOne, gone, done } = t.jobs.resign;
  const words = { role: roleText(post), company: post.companyName };
  const isLastPaid = post.payM > 0 && !posts.some((other) => other !== post && isOperative(other) && other.payM > 0);
  return {
    title: confirm,
    text: fill(text, words),
    facts: [],
    note: [
      post.payM > 0 && fill(pay, { amount: fmtPay(post.payM) }), isLastPaid && genericBack, fameText(resign),
      resign.sharesBack > 0 && (resign.sharesBack === 1 ? sharesOne : fill(shares, { n: fmtNumber(resign.sharesBack) })), tradesOnceLeft(resign.trades),
    ].filter(Boolean).join(' '),
    command: { c: 'resign', post: { companyId: post.companyId, kind: post.kind as 'ceo' | 'cLevel', area: post.area } },
    refusals: { noPost: gone, notFound: gone },
    done: fill(done, words),
  };
}

/** Money lent, with whom to. */
function Loans({ loans }: Pick<CareerView, 'loans'>) {
  if (loans.length === 0) return null;
  return (
    <Panel title={owes.title} testId="career-loans">
      <ul className="career-loans">
        {loans.map(({ person, sum, endIso, defId, option }, i) => {
          const until = fill(owes.sum, { sum: fmtExactMoney(sum), date: fmtDate(endIso) });
          return (
            <li key={`${defId} ${option} ${endIso} ${i}`}>
              {person === null ? <span>{lifeCardText(defId, { person: null, company: null })?.title ?? owes.somebody}</span> : <FacedLink id={person.id} name={`${person.firstName} ${person.lastName}`} />}
              <span className="num">{until}</span>
            </li>
          );
        })}
      </ul>
      <p className="quiet">{owes.help}</p>
    </Panel>
  );
}

function Posts({ career, onDone }: { career: CareerView; onDone(done: string): void }) {
  return (
    <Panel title={it.person.roles} testId="career-posts">
      {career.posts.length === 0 ? (
        <p className="quiet">{it.person.noRolesMine}</p>
      ) : (
        <ul className="career-posts">
          {career.posts.map((post) => (
            <li key={`${post.companyId} ${post.kind} ${post.area}`}>
              <strong>{roleText(post)}</strong>
              <MarkedLink id={post.companyId} name={post.companyName} className="company-link" />
              <span className="quiet num">{fill(it.person.since, { date: fmtDate(post.sinceIso) })}</span>
              <span className="quiet num">{fill(t.takes, { n: fmtNumber(post.attention) })}</span>
              {post.payM > 0 && (
                <span className="quiet num career-pay">{fill(it.governance.payM, { amount: fmtPay(post.payM) })}</span>
              )}
              {isOperative(post) && post.resign !== null && (
                <ProposalButton
                  label={t.jobs.resign.button} name={named(t.jobs.resign.button, { ...post, kind: post.kind as 'ceo' | 'cLevel' })}
                  className="plain career-leave" proposal={resignation(post, post.resign, career.posts)} onDone={onDone}
                />
              )}
            </li>
          ))}
        </ul>
      )}
      {career.posts.some((post) => !isOperative(post)) && <p className="quiet career-seats">{t.jobs.resign.seats}</p>}
      <Attention {...career} />
      <Pay {...career} />
    </Panel>
  );
}

export function Career() {
  const { answer, failed } = useSimQuery<CareerView | null>('career');
  const career = answer?.value;
  const [done, setDone] = useSaidToday();
  const rules = useSimQuery<RulesView>('rules').answer?.value;
  const isTooYoung = useTooYoung();
  const isStill = rules?.stillAbilities === true;
  const todayIso = useStore((s) => s.header?.dateIso ?? null);
  return (
    <section className="screen page">
      <header className="company-head" data-testid="career-head">
        {career && !isTooYoung && <FoundLink />}
        <h1>{t.title}</h1>
        <p className="quiet">{t.lead}</p>
        {career && (
          <>
            <p className="career-me">
              <FacedLink id={career.me.id} name={career.me.name} />
              {career.schooling !== null && <span className="career-studies">{schoolingText(career.schooling)}</span>}
            </p>
            <dl className="figures person-figures">
              <Fact label={t.fame} help={it.person.fameHelp}>
                <Fame stars={career.fameStars} />
              </Fact>
              <Fact label={t.fameRank}>
                <span className="num">{fill(t.rankOf, { rank: fmtNumber(career.fameRank), total: fmtNumber(career.fameTotal) })}</span>
              </Fact>
            </dl>
          </>
        )}
      </header>
      {done !== null && <Said text={done} />}
      {career && <JobOffers career={career} onDone={setDone} />}
      {career && (
        <div className="company-grid">
          <div>
            {isTooYoung ? <Panel title={careerText.jobs.search.title} testId="career-too-young"><p className="quiet">{estatePage.tooYoungToWork}</p></Panel> : <JobSearch career={career} onDone={setDone} />}
            {(!isTooYoung || career.abilities.length > 0) && <Abilities views={career.abilities} isMine note={isStill ? t.still : undefined} />}
            {!isTooYoung && <Studies career={career} rules={rules} todayIso={todayIso} onDone={setDone} />}
            <CareerHistory history={career.history} grows={!isStill} />
          </div>
          <div>
            <TraitYear year={career.traitYear} />
            <Posts career={career} onDone={setDone} />
            <Loans loans={career.loans} />
            <Applications applications={career.applications} onDone={setDone} />
            <PastRoles roles={career.pastPosts} testId="career-past" />
          </div>
        </div>
      )}
      {!career && (failed || career === null) && <p className="empty">{failed ? it.common.failed : t.noCareer}</p>}
    </section>
  );
}
