import { Fragment } from 'react';
import type { ReactNode } from 'react';
import type { MotionKind, Round } from '../../engine/types';
import type { SectorPhase } from '../../engine/types';
import type { NewsView } from '../../engine/viewTypes';
import { fmtMoney, fmtNames, fmtNumber, fmtShares } from '../../i18n/format';
import { it } from '../../i18n/it';
import { Link } from './Link';

/** The amount that sums up the event, if it is known. */
function amountOf({ kind, data }: NewsView): string | null {
  const amount = kind === 'acquired' ? data.price : (data.raised ?? data.targetAmount ?? data.total ?? data.amount);
  return typeof amount === 'number' && amount > 0 ? fmtMoney(amount) : null;
}

/** The sentence for something the player did or was waiting for, if its details are there. */
function ownTemplateOf({ kind, data }: NewsView): string | undefined {
  if (kind === 'playerTrade' && data.shares !== undefined) {
    return data.side === 'buy' ? it.news.bought : it.news.sold;
  }
  if (kind === 'playerAllotment' && data.shares !== undefined) {
    if (data.shares === 0) return it.news.notAllotted;
    return data.refunded === 0 ? it.news.allotted : it.news.allottedInPart;
  }
  if (kind === 'playerDividend' && data.net !== undefined) return it.news.dividendReceived;
  if (kind === 'playerForcedSale' && data.shares !== undefined) {
    const covers: Record<string, string> = it.news.forcedSaleCovers;
    // A game saved before this was noted does not say.
    const end = covers[data.covers as string];
    return end === undefined ? it.news.forcedSale : `${it.news.forcedSale} ${end}`;
  }
  if (kind === 'bidReceived' && data.shares !== undefined) return it.news.bidReceived;
  if (kind === 'pendingCancelled') {
    const byReason: Record<string, Record<string, string>> = it.news.cancelled;
    return byReason[data.what as string]?.[data.reason as string];
  }
  return undefined;
}

/** The sentence for an event, with words in {braces} still to be filled in. */
function templateOf(n: NewsView): string {
  if (n.kind === 'acquired' && n.acquirer === null) return it.news.acquiredByUnknown;
  if (n.kind === 'motionResolved') {
    if (n.data.outcome === 'passed') return it.news.motionPassed;
    if (n.data.outcome === 'rejected') return it.news.motionRejected;
    if (n.data.outcome === 'void') return it.news.motionVoid;
  }
  if (n.kind === 'seatChanged' && n.data.change !== undefined) {
    const { seat } = it.news;
    if (n.data.change === 'gained') return n.data.seats === 1 ? seat.joined : seat.gained;
    return n.data.seats === 0 ? seat.left : seat.lost;
  }
  if (n.kind === 'founded' && n.founders.length > 0) return it.news.bornOf;
  const own = ownTemplateOf(n);
  if (own !== undefined) return own;
  const { plain, withAmount } = it.news.text[n.kind] as { plain: string; withAmount?: string };
  return withAmount !== undefined && amountOf(n) !== null ? withAmount : plain;
}

function companyLink(id: number | null, name: string | null): ReactNode {
  if (id === null || name === null) return name ?? it.common.none;
  return (
    <Link to="company" params={{ companyId: id }}>
      {name}
    </Link>
  );
}

function wordOf(n: NewsView, key: string): ReactNode {
  switch (key) {
    case 'company':
      return companyLink(n.companyId, n.companyName);
    case 'acquirer':
      if (n.acquirer === null) return it.common.none;
      return companyLink(n.acquirer.isCompany ? n.acquirer.id : null, n.acquirer.name);
    case 'person':
      return n.personName ?? n.data.name ?? it.common.none;
    case 'founders':
      return fmtNames(n.founders);
    case 'amount':
      return <strong className="num">{amountOf(n)}</strong>;
    case 'shares':
      return <span className="num">{fmtShares(Number(n.data.shares))}</span>;
    case 'price':
      return <span className="num">{fmtMoney(Number(n.data.pricePerShare))}</span>;
    case 'paid':
    case 'refunded':
    case 'net':
      return <span className="num">{fmtMoney(Number(n.data[key]))}</span>;
    case 'seats':
      return <span className="num">{fmtNumber(Number(n.data.seats))}</span>;
    case 'round':
      return it.roundInText[n.data.label as Round['label']] ?? it.someRound;
    case 'sector':
      return it.sector[n.data.sectorId as string] ?? it.common.none;
    case 'phase':
      return it.sectorNews[n.data.phase as SectorPhase] ?? it.common.none;
    case 'motion':
      return it.motion[n.data.motion as MotionKind] ?? it.common.none;
    default:
      return null;
  }
}

/** An event told in a sentence, with links to the companies in it. */
export function NewsLine({ news }: { news: NewsView }) {
  // Splitting on a group keeps it: odd parts are the words in braces.
  const parts = templateOf(news).split(/\{(\w+)\}/);
  return (
    <span className="news-line">
      {parts.map((part, i) => (
        <Fragment key={i}>{i % 2 === 1 ? wordOf(news, part) : part}</Fragment>
      ))}
    </span>
  );
}
