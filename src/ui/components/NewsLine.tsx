import { Fragment } from 'react';
import type { ReactNode } from 'react';
import { isoFromDay } from '../../engine/calendar';
import type { JobOffer, LeaveHow, LostWhy, MotionKind, NotOpened, RoundOver, PurchaseEnd, PurchaseWhy, Round } from '../../engine/types';
import type { SectorPhase } from '../../engine/types';
import type { GainWhy } from '../../engine/traits';
import type { CourseEnd, NewsView } from '../../engine/viewTypes';
import { fmtMoney, fmtNames, fmtNumber, fmtPay, fmtShares, fmtStake, fmtStars } from '../../i18n/format';
import { estateLineOf } from '../../i18n/estateNews';
import { familyNewsText } from '../../i18n/family';
import { houseLineOf } from '../../i18n/houseNews';
import { useMySex } from '../reach';
import { founding } from '../../i18n/founding';
import { holdingTold } from '../../i18n/group';
import { it, withAd } from '../../i18n/it';
import { lifeCardText, lifeNewsText } from '../../i18n/lifeEvents';
import { approachText, tieText } from '../../i18n/relations';
import { setbackText } from '../../i18n/setbacks';
import { prizeText, publicNews, said, saidOfOther, saidOfOthers, saidText } from '../../i18n/publicLife';
import { gainWhy, traitText } from '../../i18n/traits';
import { useFace } from '../faces';
import { courseEndText } from '../studyWords';
import { NewsFace, NewsMark } from './CompanyMark';
import { Met } from './LifeEnds';
import { Link } from './Link';
import { HolderName, HolderNames, PersonLink } from './PersonLink';
import { roleInText } from './RoleList';
import { TraitHint, TraitSaid } from './person/TraitSaid';
import { FamilyMark } from './person/FamilyMark';
import { cashText, failedText, holdingCashText, lostText, purchaseText, purchaseWhy } from '../workWords';

/** The amount that sums up the event, if it is known. */
function amountOf({ kind, data }: NewsView): string | null {
  const amount = kind === 'acquired' ? data.price : (data.raised ?? data.targetAmount ?? data.total ?? data.amount);
  return typeof amount === 'number' && amount > 0 ? fmtMoney(amount) : null;
}

/** A price between two who have a holding together: named, or what has come of it. */
function buyoutText({ how, mine }: NewsView['data']): string | undefined {
  const h = holdingTold;
  if (how === 'named' || how === 'asked') return h[how];
  return how === 'late' && mine !== 1 ? h.buyout.lateYours : Object.hasOwn(h.buyout, String(how)) ? h.buyout[how as keyof typeof h.buyout] : undefined;
}

/** What happens to a holding, where it is known. */
function holdingTemplateOf({ kind, data }: NewsView): string | undefined {
  const h = holdingTold;
  switch (kind) {
    case 'holdingEnded': return data.how === 'merge' && data.intoName !== undefined ? h.ended.merge : data.how === 'dissolve' ? h.ended.dissolve : undefined;
    case 'groupChanged': {
      const text = Object.hasOwn(h.changed, String(data.what)) ? h.changed[data.what as keyof typeof h.changed] : undefined;
      return text === undefined || (text.includes('{to}') && data.toName === undefined) || (text.includes('{from}') && data.fromName === undefined) ? undefined : text;
    }
    case 'holdingBlocked': return data.on === 0 ? h.unblocked : h.blocked;
    case 'othersJoined': {
      if (data.names === undefined || data.theirs === undefined) return undefined;
      const j = h.joined, hasSome = Number(data.mine ?? 0) > 0;
      return [hasSome ? j.some : j.none, ...(data.leads === 1 ? [j.leads] : []), hasSome ? j.can : j.canLead].join(' ');
    }
    case 'buyoutNamed': return data.otherName === undefined || data.pricePerShare === undefined ? undefined : buyoutText(data);
    case 'holdingDividend': return data.net === undefined || data.fromName === undefined ? undefined : h.paid;
    default: return undefined;
  }
}

/** What was said of the player, whole. */
const saidOfMe = (data: NewsView['data']): string => [saidText({ kind: String(data.fact), name: String(data.name), ...(data.company !== undefined && { companyName: String(data.company) }) }), data.beyond === 1 && said.beyond].filter(Boolean).join(' ');

/** What happens in public life, where it is known of whom. */
function publicTemplateOf({ id, kind, data, talk, personName, companyName, isReal }: NewsView): string | undefined {
  const isNamed = (personName !== null || data.name !== undefined) && companyName !== null;
  if (kind === 'popularityChanged' && data.stars !== undefined) return publicNews.popularityChanged[data.way === 'down' ? 'down' : 'up'];
  if (kind === 'faceSigned' && isNamed) return Number(data.feeM ?? 0) > 0 ? publicNews.faceSigned.withFee : publicNews.faceSigned.plain;
  if (kind === 'publicTalk' && data.who !== undefined) return saidOfOther({ id, data }, setbackOf(data) !== null);
  if (kind === 'publicPrize' && isNamed) return prizeText(id);
  if (kind === 'publicTalk' && data.name !== undefined) return saidOfMe(data) || undefined;
  if (kind === 'publicAnswer') {
    const answer = (publicNews.publicAnswer as Record<string, Record<string, string>>)[String(data.how)]?.[String(data.went)];
    // How it went first: in a list there is one line for it, and what was said may be long.
    return talk === undefined || answer === undefined ? answer : `${answer} ${saidOfMe(talk)}`;
  }
  const { faceCut, faceOver } = isReal === true ? { faceCut: publicNews.real.faceCut, faceOver: { ...publicNews.faceOver, ...publicNews.real.faceOver } } : publicNews;
  if (kind === 'faceCut' && isNamed && data.feeM !== undefined) return Number(data.feeM) > 0 ? faceCut.less : faceCut.nothing;
  if (kind === 'faceOver' && isNamed) return (faceOver as Record<string, string>)[String(data.how)];
  return undefined;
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
  if (kind === 'playerDividend' && data.net !== undefined) return data.forced === 1 ? it.news.dividendForNeed : it.news.dividendReceived;
  if (kind === 'playerForcedSale' && data.shares !== undefined) {
    const covers: Record<string, string> = it.news.forcedSaleCovers;
    // A game saved before this was noted does not say.
    const end = covers[data.covers as string];
    return end === undefined ? it.news.forcedSale : `${it.news.forcedSale} ${end}`;
  }
  if (kind === 'playerYear' && data.year !== undefined) {
    const { start, ...parts } = it.news.year;
    const told = (['net', 'bought', 'sold', 'forced'] as const).filter((part) => Number(data[part] ?? 0) > 0).map((part) => parts[part]);
    return `${start} ${told.join(', ')}.`;
  }
  if (kind === 'bankrupt' && data.mine !== undefined) return failedText({ founded: data.mine === 'founded', lost: Number(data.lost ?? 0) });
  if (kind === 'liquidated' && data.alone === 1) return it.news.closedByYou;
  // Not even opened, after it had been decided: nobody has been asked.
  if (kind === 'roundFailed' && data.why !== undefined) return it.news.notOpened[data.why as NotOpened];
  if (kind === 'shortOfCash' && data.holding !== undefined) return holdingCashText({ how: data.holding as 'sells' | 'fails', dayIso: isoFromDay(Number(data.until)), isBelow: data.belowZero === 1 });
  if (kind === 'shortOfCash' && data.belowZero === 1) return founding.shortOfCash.red;
  if (kind === 'shortOfCash') {
    const [founder, yourVote, nobody] = [data.founder, data.yourVote, data.nobody].map((is) => (is === 1 ? true as const : undefined));
    return cashText({ delegated: data.delegated === 1, founder, yourVote, nobody }, { alone: it.news.shortOfCashAlone, notAlone: it.news.text.shortOfCash.plain });
  }
  if (kind === 'purchaseEnded' && data.outcome !== undefined) return purchaseText(data.outcome as PurchaseEnd);
  if (data.kind !== undefined) {
    if (kind === 'jobOffered') return it.news.jobOffered;
    if (kind === 'postLost') return lostText(data.how as LeaveHow, (data.why ?? null) as LostWhy | null);
    if (kind === 'applicationAnswered') {
      const { accepted, refused, companyEnded } = it.news.applicationAnswered;
      return data.outcome === 'accepted' ? accepted : data.reason === 'companyEnded' ? companyEnded : refused;
    }
  }
  if (kind === 'courseEnded' && data.courseId !== undefined) return courseEndText(data as unknown as CourseEnd);
  if (kind === 'traitGained' && Object.hasOwn(gainWhy, String(data.why)) && traitText(String(data.trait), 'm') !== null) return it.news.traitGained.inNews;
  if (kind === 'bidReceived' && data.shares !== undefined) return data.viaName === undefined ? it.news.bidReceived : it.news.bidReceivedVia.replace('{holding}', String(data.viaName));
  if (kind === 'pendingCancelled') {
    const byReason: Record<string, Record<string, string>> = it.news.cancelled;
    return byReason[data.what as string]?.[data.reason as string];
  }
  return undefined;
}

/** What a setback is called; null for one without words, and for any other news. */
const setbackOf = ({ def }: NewsView['data'], company = ''): string | null =>
  (def === undefined ? null : (setbackText(String(def), { company })?.title ?? null));

/** The sentence for somebody who comes to a post or leaves one, or for a new course, if its details are there. */
function teamTemplateOf({ kind, data, personName }: NewsView): string | undefined {
  const named = personName !== null || data.name !== undefined;
  const area = (it.news.area as Record<string, string>)[data.area as string];
  if (kind === 'ceoChanged' && data.how === 'dismissed' && data.proposed !== undefined) return it.news.ceoInstead;
  if (kind === 'ceoChanged' && data.leftName !== undefined && data.toName !== undefined) return it.news.ceoGoesTo;
  if (kind === 'ceoChanged') return (it.news.ceoChanged as Record<string, string>)[data.how as string];
  if (kind === 'execLeft' && named && area !== undefined) {
    const byReason: Record<string, string> = it.news.execLeft;
    if (data.how === 'poached' && data.toName !== undefined) return byReason.poachedBy;
    return byReason[data.how as string] ?? byReason.unknown;
  }
  if (kind === 'execHired' && named && area !== undefined) return it.news.execHired;
  if (kind === 'courseChanged' && (it.news.course as Record<string, string>)[data.course as string] !== undefined) {
    return it.news.courseChanged;
  }
  if (kind === 'chairElected' && named) return it.news.chairElected;
  if (setbackOf(data) !== null) {
    if (kind === 'setbackOpened') return it.news.setbackOpened;
    if (kind === 'setbackSettled') return (it.news.setbackEnded as Record<string, string>)[data.result as string];
  }
  return undefined;
}

/** The sentence for an event, with words in {braces} still to be filled in. */
function templateOf(n: NewsView): string {
  if (n.kind === 'acquired' && n.acquirer === null) return it.news.acquiredByUnknown;
  if (n.kind === 'motionResolved') {
    const deal = n.data.dealName === undefined ? undefined : it.news.holdingDeal[n.data.isNew === 1 ? 'newShares' : 'shares'];
    if (deal !== undefined && (n.data.outcome === 'passed' || n.data.outcome === 'rejected')) return deal[n.data.outcome];
    if (n.data.outcome === 'passed') return it.news.motionPassed;
    if (n.data.outcome === 'waits') return it.news.motionWaits;
    if (n.data.outcome === 'rejected') return it.news.motionRejected;
    if (n.data.outcome === 'void') return n.data.body === 'board' ? it.news.motionVoidBoard : it.news.motionVoid;
  }
  if (n.kind === 'seatChanged' && n.data.change !== undefined) {
    const { seat } = it.news;
    if (n.data.change === 'gained') return n.data.seats === 1 ? seat.joined : seat.gained;
    return n.data.seats === 0 ? seat.left : seat.lost;
  }
  const told = teamTemplateOf(n);
  if (told !== undefined) return told;
  if (n.kind === 'founded' && n.founders.length > 0) return it.news.bornOf;
  const own = holdingTemplateOf(n) ?? publicTemplateOf(n) ?? ownTemplateOf(n);
  if (own !== undefined) return own;
  const { plain, withAmount } = it.news.text[n.kind] as { plain: string; withAmount?: string };
  const text = withAmount !== undefined && amountOf(n) !== null ? withAmount : plain;
  return n.kind === 'roundFailed' && n.data.over !== undefined ? `${text} ${it.news.roundOver[n.data.over as RoundOver]}` : text;
}

function companyLink(id: number | null, name: string | null): ReactNode {
  if (id === null || name === null) return name ?? it.common.none;
  return (
    <Link to="company" params={{ companyId: id }}>
      {name}
    </Link>
  );
}

/** What a trait is called changes with who has it. */
function TraitWord({ id, trait }: { id: number | null; trait: string }) {
  const sex = useFace(id ?? NOBODY)?.sex;
  return <strong>{traitText(trait, sex ?? 'm')?.name}</strong>;
}
const NOBODY = 0;

function wordOf(n: NewsView, key: string): ReactNode {
  switch (key) {
    case 'company':
      return companyLink(n.companyId, n.companyName);
    case 'to':
    case 'from':
    case 'into':
    case 'deal':
    case 'other': {
      const [id, name] = [Number(n.data[`${key}Id`]), String(n.data[`${key}Name`] ?? it.common.none)];
      return key === 'other' ? <HolderName id={id} name={name} kind={String(n.data.otherKind)} /> : companyLink(id, name);
    }
    case 'who':
      return fmtNames(String(n.data.names).split(', '));
    case 'holding':
      return companyLink(Number(n.data.holdingId), String(n.data.name ?? it.common.none));
    case 'theirs':
    case 'mine':
      return <strong className="num">{fmtStake(Number(n.data[key]) / 1000)}</strong>;
    case 'acquirer':
      if (n.acquirer === null) return it.common.none;
      return companyLink(n.acquirer.isCompany ? n.acquirer.id : null, n.acquirer.name);
    case 'person': {
      const name = n.personName ?? n.data.who ?? n.data.name ?? it.common.none;
      // Whoever is still known by id has a card to go to.
      return n.personId === null ? name : <PersonLink id={n.personId} name={String(name)} />;
    }
    case 'setback':
      // Of who is in the advertising of a company of the player's: it was in the one they lead.
      return setbackOf(n.data, (n.data.face === 1 ? String(n.data.company ?? '') : n.companyName) ?? it.common.none);
    case 'proposed':
      return n.data.proposed ?? it.common.none;
    case 'left':
      return <PersonLink id={Number(n.data.leftId)} name={String(n.data.leftName)} />;
    case 'founders':
      return <HolderNames people={n.founders} />;
    case 'amount':
      return <strong className="num">{amountOf(n)}</strong>;
    case 'shares':
      return <span className="num">{fmtShares(Number(n.data.shares))}</span>;
    case 'price':
      return <span className="num">{fmtMoney(Number(n.data.pricePerShare))}</span>;
    case 'paid':
    case 'refunded':
    case 'net':
    case 'tax':
    case 'bought':
    case 'sold':
    case 'forced':
      return <span className="num">{fmtMoney(Number(n.data[key]))}</span>;
    case 'ratio':
      return <span className="num">{fmtNumber(Number(n.data.ratio))}</span>;
    case 'year':
      return <span className="num">{n.data.year}</span>;
    case 'seats':
      return <span className="num">{fmtNumber(Number(n.data.seats))}</span>;
    case 'fee':
      return <span className="num">{fmtPay(Number(n.data.feeM))}</span>;
    case 'stars': {
      const { none, one, many } = publicNews.stars, stars = Number(n.data.stars);
      return stars === 0 ? none : stars === 1 ? one : many.replace('{n}', fmtStars(stars));
    }
    case 'round':
      return it.roundInText[n.data.label as Round['label']] ?? it.someRound;
    case 'sector':
      return it.sector[n.data.sectorId as string] ?? it.common.none;
    case 'phase':
      return it.sectorNews[n.data.phase as SectorPhase] ?? it.common.none;
    case 'motion':
      return it.motion[n.data.motion as MotionKind] ?? it.common.none;
    case 'target':
      return n.data.target ?? it.common.none;
    case 'why':
      return purchaseWhy((n.data.reason ?? null) as PurchaseWhy | null);
    case 'role':
      return roleInText({ kind: n.data.kind as JobOffer['kind'], area: (n.data.area ?? null) as JobOffer['area'] });
    case 'area':
      return (it.news.area as Record<string, string>)[n.data.area as string] ?? it.common.none;
    case 'trait':
      return <TraitWord id={n.personId} trait={String(n.data.trait)} />;
    case 'traitWhy':
      return gainWhy[n.data.why as GainWhy];
    case 'course':
      return (it.news.course as Record<string, string>)[n.data.course as string] ?? it.common.none;
    default:
      return null;
  }
}

/** The face of the person a sentence begins with, in place of the mark of a company; null if it begins with no person that is known. */
function headOf({ personId, personName, kind, data }: NewsView, parts: readonly string[]): ReactNode {
  if (parts[1] !== 'person' || personId === null || personName === null) return null;
  return <NewsFace id={personId} name={personName} dead={kind === 'death' || data.how === 'died'} />;
}

/** What is about the life of the player, whole in the words of its card or of a relation; null for the rest, and for what has no words left. */
function LifeLine({ news }: { news: NewsView }) {
  const { about, data, kind, companyName, isReal } = news;
  const said = wordsOf(news, useMySex());
  if (said === null) return null;
  // What came of a choice says little without what it was about; the others name it by themselves.
  const title = kind === 'lifeSettled' || kind === 'loanEnded' ? lifeCardText(String(data.def), { person: about ?? null, company: companyName, isReal })?.title : undefined;
  const name = about == null ? null : `${about.firstName} ${about.lastName}`;
  const at = name === null ? -1 : said.indexOf(name);
  return (
    <span className="news-line">
      {name === null ? (data.houseId === undefined ? <NewsMark id={news.companyId} name={companyName} /> : <><FamilyMark id={Number(data.houseId)} name={String(data.house)} size={16} /> </>) : <NewsFace id={about!.id} name={name} dead={data.why === 'died' || kind === 'relativeDied' || kind === 'headDied'} />}
      {title !== undefined && <strong>{/[.?!]$/.test(title) ? title : `${title}.`} </strong>}
      {at < 0 ? said : <>{said.slice(0, at)}<PersonLink id={about!.id} name={name!} />{said.slice(at + name!.length)}</>}
      {news.met !== undefined && <> <Met met={news.met} /></>}
    </span>
  );
}
const wordsOf = (news: NewsView, mySex: 'm' | 'f' | null = null): string | null => lifeNewsText(news) ?? tieText(news) ?? approachText(news) ?? familyNewsText(news, mySex) ?? estateLineOf(news) ?? houseLineOf(news);
/** Only of what is about the life of the player and their family, and of the great families, there are words of that kind. */
const hasWords = (news: NewsView) => news.about !== undefined && wordsOf(news) !== null;

/** An event told in a sentence, with links to the companies in it. `isBrief`: on one line, where there is no room for what the character of the player had to do with it. */
export function NewsLine({ news, isBrief = false }: { news: NewsView; isBrief?: boolean }) {
  return hasWords(news) ? <LifeLine news={news} /> : <PlainLine news={news} isBrief={isBrief} />;
}

function PlainLine({ news, isBrief }: { news: NewsView; isBrief: boolean }) {
  // Splitting on a group keeps it: odd parts are the words in braces.
  const names = { company: news.companyName ?? '', person: String(news.personName ?? news.data.who ?? news.data.name ?? '') };
  const parts = withAd(isBrief && news.kind === 'publicTalk' && news.data.face === 1 ? saidOfOthers.brief : templateOf(news), names).split(/\{(\w+)\}/);
  // Of what was asked for and did not come, the other side said no.
  const around = { isRefusal: news.kind === 'pendingCancelled', isBid: news.kind === 'bidReceived', ...(news.kind === 'setbackSettled' && { ended: news.data.result === 'good' ? 'good' as const : 'bad' as const }) };
  const said = { marks: news.marks, which: news.id, around };
  return (
    <span className="news-line">
      {headOf(news, parts) ?? <NewsMark id={news.companyId} name={news.companyName} />}
      {parts.map((part, i) => (
        <Fragment key={i}>{i % 2 === 1 ? wordOf(news, part) : part}</Fragment>
      ))}
      {isBrief ? <TraitHint {...said} /> : <TraitSaid {...said} />}
    </span>
  );
}
