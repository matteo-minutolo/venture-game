/** The working life of the player: their posts, what they can do, how famous they are, and how it all went. */
import type { CareerView, RulesView } from '../../engine/viewTypes';
import { fmtDate, fmtExactMoney, fmtNumber, fmtPctWithArticle } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { Abilities } from '../components/Abilities';
import { CareerHistory } from '../components/CareerHistory';
import { Fame } from '../components/Governance';
import { Link } from '../components/Link';
import { Fact, Panel } from '../components/Panel';
import { PastRoles, roleText } from '../components/RoleList';
import { schoolingText } from '../schooling';
import { useSimQuery } from '../useSimQuery';
import './career.css';

const t = it.career;

/** How much of what a person can follow is taken: each post its own piece, and the limit marked once it is passed. */
function Attention({ posts, attention, attentionLimit, focus }: CareerView) {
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
        {posts.map((post) => (
          <i
            key={`${post.companyId} ${post.kind} ${post.area}`}
            className={isOver ? 'over' : undefined}
            style={{ width: `${(post.attention / whole) * 100}%` }}
          />
        ))}
        {isOver && <b style={{ left: `${(attentionLimit / whole) * 100}%` }} />}
      </div>
      {/* Without any post there is nothing to follow well. */}
      {attention > 0 && (
        <p className={isOver ? 'loss' : 'quiet'}>
          {isOver ? fill(t.overLimit, { part: fmtPctWithArticle(focus) }) : t.withinLimit}
        </p>
      )}
    </div>
  );
}

function Posts({ career }: { career: CareerView }) {
  return (
    <Panel title={it.person.roles} testId="career-posts">
      {career.posts.length === 0 ? (
        <p className="quiet">{it.person.noRolesMine}</p>
      ) : (
        <ul className="career-posts">
          {career.posts.map((post) => (
            <li key={`${post.companyId} ${post.kind} ${post.area}`}>
              <strong>{roleText(post)}</strong>
              <Link to="company" params={{ companyId: post.companyId }} className="company-link">
                {post.companyName}
              </Link>
              <span className="quiet num">{fill(it.person.since, { date: fmtDate(post.sinceIso) })}</span>
              <span className="quiet num">{fill(t.takes, { n: fmtNumber(post.attention) })}</span>
              {post.payM > 0 && (
                <span className="quiet num career-pay">{fill(it.governance.payM, { amount: fmtExactMoney(post.payM) })}</span>
              )}
            </li>
          ))}
        </ul>
      )}
      <Attention {...career} />
    </Panel>
  );
}

export function Career() {
  const { answer, failed } = useSimQuery<CareerView | null>('career');
  const career = answer?.value;
  const isStill = useSimQuery<RulesView>('rules').answer?.value.stillAbilities === true;
  return (
    <section className="screen page">
      <header className="company-head" data-testid="career-head">
        <h1>{t.title}</h1>
        <p className="quiet">{t.lead}</p>
        {career && (
          <>
            {career.schooling !== null && <p className="career-studies">{schoolingText(career.schooling)}</p>}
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
      {career && (
        <div className="company-grid">
          <div>
            <Abilities views={career.abilities} isMine note={isStill ? t.still : undefined} />
            <CareerHistory history={career.history} grows={!isStill} />
          </div>
          <div>
            <Posts career={career} />
            <PastRoles roles={career.pastPosts} testId="career-past" />
          </div>
        </div>
      )}
      {!career && (failed || career === null) && <p className="empty">{failed ? it.common.failed : t.noCareer}</p>}
    </section>
  );
}
