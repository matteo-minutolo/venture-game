/** A vote of the shareholders: what is decided, what it means for the player, and their vote. */
import type { ReactNode } from 'react';
import { useEffect, useId, useRef } from 'react';
import type { Cents, Course, Estimate } from '../../engine/types';
import type { MotionView, PortfolioRow } from '../../engine/viewTypes';
import { fmtDate, fmtExactMoney, fmtMoney, fmtNumber, fmtPay, fmtPct, fmtPctWithArticle, fmtShares, fmtStake } from '../../i18n/format';
import { founding } from '../../i18n/founding';
import { holdingMotions, reshapes } from '../../i18n/group';
import { feudText } from '../../i18n/houseFeuds';
import { fill, it } from '../../i18n/it';
import { publicPage } from '../../i18n/publicPage';
import { search } from '../../i18n/search';
import { saleFigures } from '../deals';
import { useStore } from '../store';
import { ProposalButton } from './ConfirmDialog';
import type { Proposal } from './ConfirmDialog';
import { EstimateText } from './EstimateText';
import { dealDayText } from './group/dealDay';
import { MarkedLink } from './CompanyMark';
import { Link } from './Link';
import { Money } from './Money';
import { Fact } from './Panel';
import { PersonFace } from './person/Portrait';
import { Leanings, LeansSaid } from './person/PersonSaid';
import { fmtPart } from './search/words';
import { PersonLink } from './PersonLink';
import { daysLeft } from './RoundTerms';
import { costFacts, dividendFact, gainFacts } from './SaleFacts';
import { Sentence } from './Sentence';
import { middleOf, Stars } from './Stars';
import './chairDesk.css';

const t = it.decisions;
export type Vote = 'yes' | 'no';

const about = (low: number, high: number): Estimate => ({ low, high, exact: false });

/** Today's cash is known, but not what will be left of it: two digits say enough. */
const roughly = (low: Cents, high: Cents): Estimate =>
  low === high ? about(Number(low.toPrecision(2)), Number(low.toPrecision(2))) : about(low, high);

/** A part of a company that the summary has under that name, exact or by estimate; null if it is not known. */
function partOf(summary: MotionView['summary'], name: string): string | null {
  const of = (key: string) => (summary[key] === undefined ? null : fmtStake(Number(summary[key])));
  const [low, high] = [of(`${name}Low`), of(`${name}High`)];
  if (low === null || high === null) return of(name);
  return low === high ? low : fill(t.partBetween, { low, high });
}

/** Who offers to buy, with a link if it is a company. */
export function Acquirer({ summary }: Pick<MotionView, 'summary'>) {
  const { acquirerId, acquirerName, acquirerKind } = summary;
  if (acquirerName === undefined) return t.someAcquirer;
  if (acquirerKind !== 'company') return acquirerName;
  return (
    <Link to="company" params={{ companyId: Number(acquirerId) }}>
      {acquirerName}
    </Link>
  );
}

/** The name of a course, if the view gives one that the game knows. */
function courseName(course: unknown): string | null {
  return typeof course === 'string' && Object.hasOwn(it.course, course) ? it.course[course as Course] : null;
}

/** Whom a decision names, with a link to their card. */
function Named({ summary }: Pick<MotionView, 'summary'>) {
  const { personId, personName } = summary;
  if (personName === undefined) return t.somePerson;
  return <PersonLink id={Number(personId)} name={String(personName)} />;
}

/** Who would take over from the CEO, when the proposal names them. */
function Successor({ summary }: Pick<MotionView, 'summary'>) {
  return <PersonLink id={Number(summary.successorId)} name={String(summary.successorName)} />;
}

/** Who leads the company, with a link to their card. */
function Ceo({ summary: { ceoId, ceoName } }: Pick<MotionView, 'summary'>) {
  if (ceoName === undefined) return t.someCeo;
  return ceoId === undefined ? ceoName : <PersonLink id={Number(ceoId)} name={String(ceoName)} />;
}

function wordsOf({ kind, summary }: MotionView): Record<string, ReactNode> {
  const amount = (key: string) => <strong className="num">{fmtMoney(Number(summary[key]))}</strong>;
  switch (kind) {
    case 'course':
      return { course: courseName(summary.course) ?? t.someCourse };
    case 'ceoPay':
      return {
        ceo: <Ceo summary={summary} />,
        pay: <strong className="num">{fmtPay(Number(summary.payM ?? 0))}</strong>,
      };
    case 'electChair':
    case 'appointIndependent':
    case 'revokeIndependent':
      return { person: <Named summary={summary} /> };
    case 'face':
      return { person: <Named summary={summary} />, pay: <strong className="num">{fmtPay(Number(summary.payM ?? 0))}</strong> };
    case 'acquire':
      return {
        target: summary.targetName === undefined ? t.someTarget : (
          <Link to="company" params={{ companyId: Number(summary.targetId) }}>
            {summary.targetName}
          </Link>
        ),
        premium: <strong className="num">{fmtPctWithArticle(Number(summary.premium ?? 0))}</strong>,
      };
    case 'acquisition':
      return { acquirer: <Acquirer summary={summary} />, price: amount('pricePerShare') };
    case 'capitalIncrease':
      return { target: amount('targetAmount') };
    case 'dividend':
      return { total: amount('total') };
    case 'replaceCeo':
      return { ceo: <Ceo summary={summary} /> };
    default:
      return {};
  }
}

/** What a holding is to do: a deal, with what and at what price, or a change of the group. */
function HoldingWhat({ motion: { companyId, kind, summary } }: { motion: MotionView }) {
  const link = (id: unknown, name: unknown) => (id === undefined ? <>{name === undefined ? it.common.none : String(name)}</> : <Link to="company" params={{ companyId: Number(id) }}>{String(name)}</Link>);
  const target = link(summary.targetId, summary.targetName);
  if (kind === 'reshape') {
    const change = reshapes[summary.reshape as keyof typeof reshapes] ?? reshapes.dissolve;
    return <Sentence template={fill(holdingMotions.reshape, { change })} words={{ target, to: link(summary.toId, summary.toName) }} />;
  }
  const isBuying = Number(summary.toId) === companyId, shares = Number(summary.shares), price = Number(summary.pricePerShare);
  const other = isBuying ? summary.fromName : summary.toName;
  return (
    <>
      <Sentence template={isBuying ? holdingMotions.buys : holdingMotions.sells} words={{ target, shares: <span className="num">{fmtShares(shares)}</span>, price: <strong className="num">{fmtExactMoney(price)}</strong> }} />{' '}
      {other !== undefined && other !== 'public' && `${fill(isBuying ? holdingMotions.from : holdingMotions.to, { name: String(other) })} `}
      <span className="num">{holdingMotions.total}: {fmtMoney(shares * price)}.</span>
    </>
  );
}

/** What the shares were paid, each and in all, and what selling them all at the price would leave. */
function Bargain({ holding, pricePerShare }: { holding: PortfolioRow; pricePerShare: Cents }) {
  const figures = saleFigures({ ...holding, lossCarry: 0 }, holding.shares, pricePerShare, { taxRate: 0, dealingCost: 0 });
  const [each] = costFacts(figures);
  return (
    <>
      <Fact label={t.paid}>
        <Money value={holding.cost} />
      </Fact>
      {[each!, ...gainFacts(figures, holding.costDays, t), ...dividendFact(holding.dividends)].map(({ label, value, help }) => (
        <Fact key={label} label={label} help={help}>
          <span className="num">{value}</span>
        </Fact>
      ))}
    </>
  );
}

/** The figures that help to choose; `holding` is what the player has in the company. */
function Terms({ motion, holding }: { motion: MotionView; holding: PortfolioRow | undefined }) {
  const { kind, summary } = motion;
  const of = (key: string): Cents => Number(summary[key]);
  const value = holding !== undefined && (
    <Fact label={t.holdingValue}>
      <EstimateText value={holding.value} />
    </Fact>
  );
  switch (kind) {
    case 'acquisition':
      return (
        <dl className="pairs">
          <Fact label={t.proceeds}>
            <Money value={of('myProceeds')} />
          </Fact>
          {holding !== undefined && <Bargain holding={holding} pricePerShare={of('pricePerShare')} />}
          {value}
          {summary.premiumLow !== undefined && (
            <Fact label={t.premium}>
              <EstimateText kind="gain" value={about(of('premiumLow'), of('premiumHigh'))} />
            </Fact>
          )}
        </dl>
      );
    case 'dividend':
      return (
        <dl className="pairs">
          <Fact label={t.proceeds}>
            <Money value={of('myGross')} />
          </Fact>
          <Fact label={t.perShare}>
            <Money value={of('perShare')} />
          </Fact>
        </dl>
      );
    case 'replaceCeo': {
      const ceoStars = { low: of('ceoStarsLow'), high: of('ceoStarsHigh') };
      // The terms are for who is in the room, or among the shareholders, while the vote is open.
      return summary.ceoStarsLow === undefined ? null : (
        <dl className="pairs">
          <Fact label={t.ceoSkill}>
            <Stars at={middleOf(ceoStars)} range={ceoStars} />
          </Fact>
        </dl>
      );
    }
    case 'course': {
      const current = courseName(summary.currentCourse);
      return current === null ? null : (
        <dl className="pairs">
          <Fact label={t.currentCourse}>{current}</Fact>
        </dl>
      );
    }
    case 'ceoPay':
      return summary.currentPayM === undefined ? null : (
        <dl className="pairs">
          <Fact label={t.currentPay}>
            <span className="num">{fill(t.payM, { amount: fmtPay(of('currentPayM')) })}</span>
          </Fact>
        </dl>
      );
    case 'capitalIncrease': {
      const [newPart, stakeAfter] = [partOf(summary, 'newPart'), partOf(summary, 'stakeAfter')];
      if (summary.pricePerShare === undefined && newPart === null) return null;
      return (
        <>
          <dl className="pairs">
            {summary.pricePerShare !== undefined && (
              <Fact label={t.sharePrice}>
                <span className="num">{fmtExactMoney(of('pricePerShare'))}</span>
              </Fact>
            )}
            {newPart !== null && (
              <Fact label={t.newPart}>
                <span className="num">{newPart}</span>
              </Fact>
            )}
            {stakeAfter !== null && (
              <Fact label={t.myPartAfter}>
                <span className="num">{fill(t.fromTo, { now: fmtStake(motion.myStake), after: stakeAfter })}</span>
              </Fact>
            )}
          </dl>
          {summary.losesHalf !== undefined && (
            <p className="majority-lost">{summary.founder === 1 ? founding.loseMajority : t.loseMajority}</p>
          )}
          {summary.onlyMyPart !== undefined && <p className="quiet">{t.onlyMyPartHere}</p>}
        </>
      );
    }
    case 'liquidation': {
      const [low, high] = [of('cashPerShareLow'), of('cashPerShareHigh')];
      return (
        <dl className="pairs">
          {holding !== undefined && (
            <Fact label={t.proceeds}>
              <EstimateText value={roughly(low * holding.shares, high * holding.shares)} />
            </Fact>
          )}
          {value}
          <Fact label={t.cashPerShare}>
            <EstimateText value={roughly(low, high)} />
          </Fact>
          {motion.payers?.map(({ holderId, name, paid, back }) => (
            <Fact key={holderId} label={name}>
              <span className="payer">
                <Sentence template={founding.payerBack} words={{ paid: <Money value={paid} />, back: <EstimateText value={roughly(back.low, back.high)} /> }} />
              </span>
            </Fact>
          ))}
        </dl>
      );
    }
    default:
      return null;
  }
}

/** Yes grows from the left and no from the right: what is between them has not voted. */
function VotesSoFar({ yesShare, noShare, myStake }: MotionView) {
  return (
    <div className="votes">
      <p className="votes-title">{t.votes}</p>
      {yesShare + noShare === 0 ? (
        <p className="quiet">{myStake === 1 ? t.noVotesAlone : t.noVotes}</p>
      ) : (
        <p className="votes-shares num">
          <span className="gain">{fill(t.yes, { share: fmtPct(yesShare) })}</span>
          <span className="loss">{fill(t.no, { share: fmtPct(noShare) })}</span>
        </p>
      )}
      <div className="votes-bar" aria-hidden="true">
        <i className="votes-yes" style={{ width: `${yesShare * 100}%` }} />
        <i className="votes-no" style={{ width: `${noShare * 100}%` }} />
      </div>
      <p className="quiet">{t.abstentions}</p>
    </div>
  );
}

/** One head one vote: how many said yes and no, and who, with the Chair named. */
function HeadsSoFar({ motion }: { motion: MotionView }) {
  const { heads, seats, boardVotes, myVotes } = motion;
  const hasChair = boardVotes?.some((v) => v.isChair) ?? true;
  return (
    <div className="votes">
      <p className="votes-title">{t.votes}</p>
      {heads !== null && seats !== null && (
        <>
          <p className="num" title={t.headsHelp}>
            {fill(t.heads, { yes: fmtNumber(heads.yes), no: fmtNumber(heads.no), seats: fmtNumber(seats) })}
          </p>
          <div className="votes-bar" aria-hidden="true">
            <i className="votes-yes" style={{ width: `${(heads.yes / Math.max(1, seats)) * 100}%` }} />
            <i className="votes-no" style={{ width: `${(heads.no / Math.max(1, seats)) * 100}%` }} />
          </div>
        </>
      )}
      {boardVotes !== null && (
        <ul className="directors" aria-label={t.directors}>
          {boardVotes.map(({ person, vote, isChair, mine }, i) => (
            <li key={`${person.id} ${i}`} className={mine ? 'mine' : undefined}>
              <PersonFace id={person.id} name={person.name} size="row" />
              <span className="director-who">
                <PersonLink id={person.id} name={person.name} />
                {(isChair || mine) && (
                  <span className="director-tags">
                    {isChair && <span className="tag tag-chair">{t.chair}</span>}
                    {mine && <span className="tag tag-mine">{t.mineSeat}</span>}
                  </span>
                )}
              </span>
              <span className={vote === null ? 'quiet' : vote === 'yes' ? 'gain' : 'loss'}>{t.directorVote[vote ?? 'none']}</span>
            </li>
          ))}
        </ul>
      )}
      {myVotes > 1 && <p>{fill(t.myVotes, { n: fmtNumber(myVotes) })}</p>}
      <p className="quiet">{hasChair ? t.tie : t.tieNoChair}</p>
    </div>
  );
}

/** For the Chair alone: puts the item off by one meeting, or says why it cannot be. */
function Deferral({ motion, deferral }: { motion: MotionView; deferral: NonNullable<MotionView['deferral']> }) {
  const id = useId();
  const words = { name: t.motion[motion.kind].title, company: motion.companyName };
  const { defer } = it.chair;
  const proposal: Proposal = {
    title: defer.confirm,
    text: fill(defer.text, words),
    facts: [],
    note: defer.note,
    command: { c: 'deferItem', motionId: motion.id },
    quiet: true,
    done: defer.done,
  };
  const why = deferral.available ? null : it.errors[deferral.reason ?? 'notAllowed'];
  return (
    <div className="defer">
      <ProposalButton
        label={defer.button}
        name={fill(defer.name, words)}
        describedBy={why === null ? undefined : id}
        disabled={why !== null}
        proposal={proposal}
      />
      {why !== null && (
        <p className="quiet" id={id}>
          {why}
        </p>
      )}
    </div>
  );
}

interface Props {
  motion: MotionView;
  holding: PortfolioRow | undefined;
  /** False on the page of the company itself. */
  showCompany: boolean;
  onVote(vote: Vote): void;
}

export function MotionCard({ motion, holding, showCompany, onVote }: Props) {
  const { id, kind, myVote, myVoteDecides, decidedWithoutMe, proposer, proposerId, body, waitsForMeeting } = motion;
  const isBoard = body === 'board';
  const toVote = motion.waitsForMe ? t.waits : t.mayClose;
  const deadline = myVote === null ? toVote : t.deadline;
  // Asked for by whoever would be paid: of the player nothing is said as of somebody else.
  const isMine = kind === 'face' && proposerId !== null && proposerId === motion.summary.personId;
  const text = isMine ? { ...t.motion[kind], ...publicPage.company.vote } : t.motion[kind];
  const ofHolding = kind === 'related' || kind === 'reshape' ? kind : null;
  /** Their vote weighs nothing, because the deal is theirs too, or they have no shares there: the others vote, and there is nothing to press. */
  const isOutOfIt = !isBoard && myVote === null && motion.myStake === 0, isTheirDeal = ofHolding !== null || kind === 'face';
  const card = useRef<HTMLLIElement>(null);
  const isSought = useStore((s) => s.params.motionId === id);
  useEffect(() => {
    if (isSought) card.current?.scrollIntoView({ block: 'start' });
  }, [isSought]);

  const button = (vote: Vote, label: string) => (
    <button
      type="button"
      className={`control vote-${vote}`}
      aria-pressed={myVote === vote}
      onClick={() => onVote(vote)}
    >
      {label}
    </button>
  );
  return (
    <li ref={card} className="motion" data-testid="motion-card" data-kind={kind} data-body={body}>
      <div>
        <h3 className="motion-title">
          <span className={`tag tag-${body}`} title={t.tagHelp[body]}>
            {t.tag[body]}
          </span>
          {showCompany && (
            <>
              <MarkedLink id={motion.companyId} name={motion.companyName} className="company-link" />{' '}
            </>
          )}
          <span>{text.title}</span>
        </h3>
        <p className="motion-what">
          {ofHolding === null ? <Sentence template={text.what} words={wordsOf(motion)} /> : <HoldingWhat motion={motion} />}
        </p>
        <Terms motion={motion} holding={holding} />
        <p>
          {kind === 'replaceCeo' && motion.summary.successorName !== undefined ? (
            <Sentence template={t.successor} words={{ successor: <Successor summary={motion.summary} /> }} />
          ) : text.then}{' '}
          {kind === 'replaceCeo' && motion.summary.payM !== undefined && fill(motion.summary.sharesPermille === undefined ? search.motion.pay : search.motion.payPart, { pay: fmtPay(Number(motion.summary.payM)), part: fmtPart(Number(motion.summary.sharesPermille ?? 0)) })}
          {kind === 'dividend' && holding?.listed && t.dividendListed}
        </p>
        {motion.dealDay !== undefined && <p className="deal-day">{dealDayText(motion.dealDay, true)}</p>}
        {motion.feud !== undefined && <p className="weak">{feudText(motion.feud.what, motion.feud)}</p>}
        <LeansSaid leans={motion.leans} which={id} />
        <Leanings leanings={motion.leanings} which={id} />
        <p className="quiet motion-rules">
          {proposer === null ? t.byCompany : (
            <Sentence template={t.by} words={{ name: proposerId === null ? proposer : <PersonLink id={proposerId} name={proposer} /> }} />
          )}. {t[motion.threshold]}{kind === 'liquidation' && proposer !== null && ` ${motion.closeAsks === undefined ? t.othersToo : founding.closingAsks[motion.closeAsks]}`}
        </p>
      </div>
      <div className="ballot">
        {!isBoard && !isOutOfIt && <p className="num">{fill(t.weight, { stake: fmtStake(motion.myStake) })}</p>}
        {motion.deferred && <p className="decides">{fill(t.deferredTo, { date: fmtDate(motion.votingFromIso) })}</p>}
        {waitsForMeeting && !motion.deferred && <p className="decides">{fill(t.atMeeting, { date: fmtDate(motion.votingFromIso) })}</p>}
        {motion.askedByMost && !motion.deferred && <p className="quiet">{t.cannotPutOff}</p>}
        {isBoard ? <HeadsSoFar motion={motion} /> : <VotesSoFar {...motion} />}
        {waitsForMeeting ? (
          // Nobody votes before the meeting.
          <p className="quiet">{t.notYetMeeting}</p>
        ) : isOutOfIt ? (
          <p className="quiet num">{isTheirDeal ? holdingMotions.notYou : holdingMotions.noVote} {fill(isTheirDeal ? holdingMotions.wait : holdingMotions.by, { date: fmtDate(motion.deadlineIso) })}</p>
        ) : (
          <>
            <div className="ballot-buttons" role="group" aria-label={t.vote}>
              {button('yes', t.inFavour)}
              {button('no', t.against)}
            </div>
            {myVoteDecides !== null && <p className="decides">{t.decides[myVoteDecides]}</p>}
            {decidedWithoutMe !== null && (
              <p className="decides">{(isBoard ? t.decidedWithoutMeBoard : t.decidedWithoutMe)[decidedWithoutMe]}</p>
            )}
            {/* Alone, it has been said above. */}
            {!(myVote === null && !isBoard && motion.myStake === 1) && <p className="quiet">{myVote === null ? t.notYet : t.canChange}</p>}
            <p className="quiet num">
              {fill(deadline, { date: fmtDate(motion.deadlineIso), left: daysLeft(motion.daysLeft) })}
            </p>
          </>
        )}
        {motion.deferral !== null && <Deferral motion={motion} deferral={motion.deferral} />}
      </div>
    </li>
  );
}
