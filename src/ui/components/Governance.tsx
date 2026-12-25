/** Who governs a company: the course it keeps, who leads it, its first-level posts and its board. */
import { useId } from 'react';
import type { ReactNode } from 'react';
import type { ExecArea } from '../../engine/types';
import type { ExecView, GovernanceView, SeatView } from '../../engine/viewTypes';
import { fmtExactMoney, fmtMonth, fmtNumber } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { useRememberedFlag } from '../useRemembered';
import { canGrow } from './Abilities';
import { Fact, Panel } from './Panel';
import { PersonLink } from './PersonLink';
import { Stars } from './Stars';

const t = it.governance;

/** In the order shown. */
const AREAS: ExecArea[] = ['finance', 'operations', 'commercial', 'product'];

/** Fame is the same for everybody: one figure, not a range. */
export function Fame({ stars }: { stars: number }) {
  return <Stars at={stars} />;
}

/** Whoever holds a post: their name, which leads to their card, and what can be told of them. */
function Holder({ exec }: { exec: ExecView }) {
  const { person, age, ability, sinceIso, salaryM } = exec;
  return (
    <>
      <p className="gov-who">
        <PersonLink id={person.id} name={person.name} />
        <span className="quiet num">
          {fill(t.age, { n: fmtNumber(age) })}, {fill(t.since, { date: fmtMonth(sinceIso) })}
        </span>
      </p>
      <dl className="pairs">
        <Fact label={ability.ability === 'lead' ? it.career.howTheyLead : t.skill}>
          <Stars {...ability} />
        </Fact>
        <Fact label={t.fame} help={t.fameHelp}>
          <Fame stars={person.fameStars} />
        </Fact>
        {salaryM !== null && (
          <Fact label={t.pay}>
            {/* To the euro: pay follows the stars by a formula, and its cents say nothing. */}
            <span className="num">{fill(t.payM, { amount: fmtExactMoney(Math.round(salaryM / 100) * 100) })}</span>
          </Fact>
        )}
      </dl>
    </>
  );
}

/** A post and who holds it; `help` says what it moves, in a game where it moves something. */
function Post({ title, help, empty, exec, children }: {
  title: string;
  help: string | null;
  empty: string;
  exec: ExecView | null;
  children?: ReactNode;
}) {
  return (
    <li className={exec === null ? 'gov-post vacant' : 'gov-post'}>
      <h4>{title}</h4>
      {exec === null ? <p className="quiet">{empty}</p> : <Holder exec={exec} />}
      {children}
      {help !== null && <p className="quiet gov-help">{help}</p>}
    </li>
  );
}

function Team({ view, teamCounts }: { view: GovernanceView; teamCounts: boolean }) {
  const { ceo, execs } = view;
  const covers = ceo === null || ceo.emptyPosts === 0
    ? null
    : ceo.emptyPosts === 1 ? t.emptyPostsOne : fill(t.emptyPosts, { n: fmtNumber(ceo.emptyPosts) });
  const grows = canGrow([ceo, ...Object.values(execs)].flatMap((exec) => (exec === null ? [] : [exec.ability])));
  return (
    <section className="gov-part">
      <h3>{t.team}</h3>
      {(teamCounts || grows) && (
        <p className="quiet gov-lead">
          {teamCounts && t.teamLead} {grows && it.career.starsHelp}
        </p>
      )}
      <ul className="gov-posts">
        <Post title={t.ceo} help={teamCounts ? t.ceoHelp : null} empty={t.noCeo} exec={ceo}>
          {teamCounts && covers !== null && <p className="quiet gov-help">{covers}</p>}
        </Post>
        {AREAS.map((area) => (
          <Post
            key={area}
            title={it.execArea[area]}
            help={teamCounts ? t.areaHelp[area] : null}
            empty={teamCounts ? t.emptyPost : t.emptyPostPlain}
            exec={execs[area]}
          />
        ))}
      </ul>
      {teamCounts && <p className="quiet gov-lead">{t.fameCounts}</p>}
    </section>
  );
}

function Seat({ seat }: { seat: SeatView }) {
  const { person, kind, principal, isChair, isMe } = seat;
  return (
    <li>
      <div>
        <span className="gov-seat-who">
          <PersonLink id={person.id} name={person.name} />
          {isChair && <span className="tag tag-chair">{t.chair}</span>}
          {isMe && <span className="tag tag-mine">{t.mySeat}</span>}
        </span>
        <span className="quiet gov-seat-right">
          {it.seatKind[kind]}
          {principal !== null && `, ${fill(t.delegate, { name: principal.name })}`}
        </span>
      </div>
      <span className="gov-seat-fame" title={t.fameHelp}>
        <span className="quiet">{t.fame}</span>
        <Fame stars={person.fameStars} />
      </span>
    </li>
  );
}

function Board({ board }: { board: NonNullable<GovernanceView['board']> }) {
  const { seats, blocs, size, mine } = board;
  const words = { f: fmtNumber(blocs.founders), i: fmtNumber(blocs.investors), n: fmtNumber(blocs.independent) };
  return (
    <>
      <p className="gov-blocs">
        <span>{fill(t.blocs, words)}</span>
        {blocs.vacant > 0 && (
          <span>{blocs.vacant === 1 ? t.vacantOne : fill(t.vacant, { n: fmtNumber(blocs.vacant) })}</span>
        )}
        <strong>{fill(t.majority, { who: t.majorityWho[blocs.majority] })}</strong>
      </p>
      <p className="quiet gov-lead">
        {fill(t.boardLead, { size: fmtNumber(size) })}
        {mine > 0 && ` ${mine === 1 ? t.mineOne : fill(t.mine, { n: fmtNumber(mine) })}`}
      </p>
      {seats.length === 0 ? (
        <p className="quiet">{t.noSeats}</p>
      ) : (
        <ul className="gov-seats" data-testid="board-seats">
          {seats.map((seat, i) => (
            <Seat key={`${seat.person.id} ${i}`} seat={seat} />
          ))}
        </ul>
      )}
      {seats.length > 0 && !seats.some((seat) => seat.isChair) && <p className="quiet gov-lead">{t.noChair}</p>}
    </>
  );
}

interface Props {
  view: GovernanceView;
  /** False in a game begun before teams: nothing is then said to move the accounts. */
  teamCounts: boolean;
  /** What the observer may do about the course, under it. */
  courseControl?: ReactNode;
}

/**
 * On the page of a live company. It closes down to its title, and stays as the player
 * left it, for every company and the next time they play.
 */
export function Governance({ view, teamCounts, courseControl }: Props) {
  const [open, setOpen] = useRememberedFlag('governanceOpen', true);
  const bodyId = useId();
  const toggle = (
    <button
      type="button"
      className="fold"
      aria-expanded={open}
      aria-controls={bodyId}
      aria-label={open ? t.hide : t.show}
      title={open ? t.hide : t.show}
      onClick={() => setOpen(!open)}
    >
      <svg width="12" height="8" viewBox="0 0 12 8" aria-hidden="true">
        <path d="M1 1.5l5 5 5-5" />
      </svg>
    </button>
  );
  return (
    <Panel title={t.title} side={toggle} className={open ? 'governance' : 'governance closed'} testId="governance">
      <div className="governance-body" id={bodyId} hidden={!open}>
        {open && (
          <>
            {!teamCounts && <p className="quiet gov-old">{t.oldGame}</p>}
            <section className="gov-part">
              <h3>{t.course}</h3>
              <p className="gov-course">
                <strong>{it.course[view.course]}</strong>
                <span className="quiet num">{fill(t.since, { date: fmtMonth(view.courseSinceIso) })}</span>
              </p>
              {teamCounts && <p className="quiet gov-lead">{it.courseHelp[view.course]}</p>}
              {/* Where the course changes nothing there is nothing to ask for. */}
              {teamCounts && courseControl}
            </section>
            <Team view={view} teamCounts={teamCounts} />
            <section className="gov-part">
              <h3>{t.board}</h3>
              {view.board === null ? <p className="quiet">{t.noBoard}</p> : <Board board={view.board} />}
            </section>
          </>
        )}
      </div>
    </Panel>
  );
}
