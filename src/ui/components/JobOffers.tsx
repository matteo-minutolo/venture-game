/** The posts the player is offered: what each gives, what it asks for, and until when they can answer. */
import type { ReactNode } from 'react';
import { dayFromIso, isoFromDay } from '../../engine/calendar';
import type { CareerView, JobOfferView, JobPreviewView, MoneyView, PostView } from '../../engine/viewTypes';
import { fmtDate, fmtNumber, fmtPay, fmtPctWithArticle, fmtStake,  } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { ProposalButton } from './ConfirmDialog';
import type { Proposal } from './ConfirmDialog';
import { MarkedLink } from './CompanyMark';
import { Fact } from './Panel';
import { roleText } from './RoleList';
import { ListedTag, SectorTag, StageTag } from './Tags';
import './jobOffers.css';

const t = it.career.jobs;

/** How a post is taken: at once where they work, by a vote where others elect them. */
export const takenBy = (kind: PostView['kind']) => (kind === 'ceo' || kind === 'cLevel' ? 'works' : kind);

/** What a button does, for who cannot see which post it stands beside. */
export const named = (act: string, post: Pick<PostView, 'kind' | 'area' | 'companyName'>) =>
  fill(t.named, { act, role: roleText(post), company: post.companyName });

const effortText = ({ after, limit, focus, focusAfter }: JobPreviewView) =>
  (after <= limit ? t.within : fill(t.beyond, { part: fmtPctWithArticle(focusAfter / focus) }));

/** How much of what a person can follow the post would take: what is used today, what comes on top of it, and the limit. */
export function AttentionChange({ preview, now }: { preview: JobPreviewView; now: number }) {
  const { attention, after, limit } = preview;
  const isOver = after > limit;
  const whole = Math.max(after, limit, 1);
  const of = (n: number) => fill(t.of, { n: fmtNumber(n), limit: fmtNumber(limit) });
  const width = (points: number) => ({ width: `${(points / whole) * 100}%` });
  return (
    <div className="attention-change">
      <dl className="pairs">
        <Fact label={t.takes} help={it.person.attentionHelp}>
          <span className="num">{fmtNumber(attention)}</span>
        </Fact>
        <Fact label={t.now}>
          <span className="num">{of(now)}</span>
        </Fact>
        <Fact label={t.then}>
          <strong className={isOver ? 'num loss' : 'num'}>{of(after)}</strong>
        </Fact>
      </dl>
      <div className="attention-bar" aria-hidden="true">
        {now > 0 && <i className="had" style={width(Math.min(now, after))} />}
        {after > now && <i className={isOver ? 'over' : undefined} style={width(after - now)} />}
        {isOver && <b style={{ left: `${(limit / whole) * 100}%` }} />}
      </div>
      <p className={isOver ? 'loss' : 'quiet'}>{effortText(preview)}</p>
    </div>
  );
}

/** What a post would keep them from; `isInside`: they have another one there already. */
export const limitsText = (limits: JobOfferView['limits'], isInside: boolean): string =>
  (isInside ? t.limits.already : t.limits[limits ?? 'private']);

/** How many others are in the running, for who may know: nothing for the others. */
export function rivalsText(rivals: number | null): string | null {
  if (rivals === null) return null;
  return rivals === 0 ? t.rivals.none : rivals === 1 ? t.rivals.one : fill(t.rivals.many, { n: fmtNumber(rivals) });
}

/** That the money of the company is short, or that nobody can tell; null if it is enough. */
export function moneyText(money: MoneyView | null): string | null {
  if (money === null) return null;
  const { months, accountsIso } = money;
  if (months === null) return t.money.unknown;
  return fill(months === 0 ? t.money.none : months === 1 ? t.money.one : t.money.many, { n: fmtNumber(months), date: fmtDate(accountsIso) });
}

/** What becomes of the salary that comes without a post, and of what they are paid in all. */
export function salaryText(netM: number, { salaryLost }: JobPreviewView): string | null {
  if (salaryLost === 0) return null;
  const change = netM - salaryLost;
  const words = change === 0 ? t.same : fill(change > 0 ? t.more : t.less, { amount: fmtPay(Math.abs(change)) });
  return fill(t.stops, { amount: fmtPay(salaryLost), change: words });
}

const HOW = { works: t.starts, director: t.votedByHolders, chair: t.votedByBoard };

function answerTo(offer: JobOfferView, accept: boolean): Proposal {
  const words = { role: roleText(offer), company: offer.companyName };
  const how = takenBy(offer.kind);
  const isOver = offer.preview.after > offer.preview.limit;
  return {
    title: accept ? t.acceptConfirm : t.refuseConfirm,
    text: fill(accept ? t.acceptText[how] : t.refuseText, words),
    facts: accept && offer.payM > 0 ? [{ label: t.net, value: <span className="num">{fmtPay(offer.netM)}</span> }] : [],
    note: accept && isOver ? effortText(offer.preview) : undefined,
    command: { c: 'answerJobOffer', offerId: offer.id, accept },
    refusals: { notFound: t.gone, postTaken: t.gone, notAllowed: t.gone },
    done: fill(accept ? t.accepted[how] : t.refused, words),
  };
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h4>{title}</h4>
      {children}
    </section>
  );
}

function OfferCard({ offer, career, isUrgent, onDone }: {
  offer: JobOfferView; career: CareerView; isUrgent: boolean; onDone(done: string): void;
}) {
  const { companyId, companyName, kind, payM, netM, sharesPart, daysLeft, expiresIso, preview } = offer;
  const salary = salaryText(netM, preview);
  const rivals = rivalsText(offer.rivals);
  const short = moneyText(offer.money);
  const money = (amount: number) => <span className="num">{fmtPay(amount)}</span>;
  // On the day of `expiresIso` it is no longer there.
  const lastDay = fmtDate(isoFromDay(dayFromIso(expiresIso) - 1));
  return (
    <article className="bid-card offer-card" data-testid="job-offer" aria-label={`${roleText(offer)}, ${companyName}`}>
      <header>
        <h3>{roleText(offer)}</h3>
        <MarkedLink id={companyId} name={companyName} className="company-link" />
        <span className="open-post-tags">
          <SectorTag sectorId={offer.sectorId} />
          <StageTag stage={offer.stage} />
          {offer.listed && <ListedTag />}
        </span>
        <strong className={isUrgent ? 'offer-until num loss' : 'offer-until num'}>
          {daysLeft <= 1 ? t.lastDay : fill(t.days, { n: fmtNumber(daysLeft), date: lastDay })}
        </strong>
      </header>
      <div className="bid-figures">
        <Part title={t.gives}>
          <dl className="pairs">
            {payM === 0 ? (
              <Fact label={t.gross}>{t.unpaid}</Fact>
            ) : (
              <>
                <Fact label={t.gross}>{money(payM)}</Fact>
                <Fact label={t.net}>{money(netM)}</Fact>
              </>
            )}
            {sharesPart > 0 && (
              <Fact label={t.shares}>
                <span className="num">{fill(t.sharesPart, { part: fmtStake(sharesPart) })}</span>
              </Fact>
            )}
          </dl>
          {offer.sharesLockedUntilIso !== null && (
            <p className="quiet">{fill(t.sharesLocked, { date: fmtDate(offer.sharesLockedUntilIso) })}</p>
          )}
          {salary !== null && <p className="quiet">{salary}</p>}
        </Part>
        <Part title={t.attention}>
          <AttentionChange preview={preview} now={career.attention} />
        </Part>
        <Part title={t.changes}>
          <p>{HOW[takenBy(kind)]}</p>
          {short !== null && <p>{short}</p>}
          <p className="quiet">{limitsText(offer.limits, career.posts.some((post) => post.companyId === companyId))}</p>
        </Part>
      </div>
      <footer>
        <p className="quiet">
          <span>
            {t.whyFree[offer.why]} {fill(t.kept, { date: lastDay })}
            {rivals !== null && ` ${rivals}`}
          </span>
        </p>
        <div className="offer-buttons">
          <ProposalButton label={t.refuse} name={named(t.refuse, offer)} proposal={answerTo(offer, false)} onDone={onDone} />
          <ProposalButton label={t.accept} name={named(t.accept, offer)} className="primary" proposal={answerTo(offer, true)} onDone={onDone} />
        </div>
      </footer>
    </article>
  );
}

/** Nothing while there are none: they come by themselves. */
export function JobOffers({ career, onDone }: { career: CareerView; onDone(done: string): void }) {
  const { offers, warnings } = career;
  if (offers.length === 0) return null;
  return (
    <section className="job-offers" data-testid="job-offers">
      <header>
        <h2>{t.offers}</h2>
        <p className="quiet">{t.offersLead}</p>
      </header>
      {/* The soonest to expire is the first. */}
      {offers.map((offer, i) => (
        <OfferCard key={offer.id} offer={offer} career={career} isUrgent={i === 0 && warnings.includes('offerExpiring')} onDone={onDone} />
      ))}
    </section>
  );
}
