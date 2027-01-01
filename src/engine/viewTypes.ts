/**
 * The plain data the interface reads: answers of the queries in views.ts.
 * Types only, so that the interface can import them without any engine code.
 */
import type { AddMoneyTerms } from './founding';
import type { Interest } from './ideaWorth';
import type { InsidePicture } from './inside';
import type { JobPreview, MoneySeen } from './jobs';
import type { AbilityView } from './knowledge';
import type { Friendship, Gesture } from './gestures';
import type { LifeTheme } from './lifeCatalogue';
import type { GreatDayKind } from './greatDays';
import type { WeddingTie } from './houseTies';
import type { FamilyAskKind } from './household';
import type { Look } from './looks';
import type { BargainWhys } from './bargain';
import type { PersonMark, TraitLine, TraitMark } from './marks';
import type { MoneyMonths } from './moneyAhead';
import type { RedNeeds } from './red';
import type { PriceByAmount } from './roundPrice';
import type { RiskWord } from './setbacks';
import type { CourseEnd, CourseOffer } from './study';
import type {
  HouseReason, HouseTie,
  Ability, Access, Bloc, BoardBlocs, BoardSketch, Care, Cents, ConditionId, Course, CourseBlock, CourtGesture, Day, Delegation, ErrorCode, EstateBlock, Estimate, ExecArea, FamilyBlock, FamilyKind, Head, HoldingDeed,
  Id, JobOffer, MilestoneKind, Motion, MotionBody, MotionKind, NewsKind, NoteKind, PartnerCommand, PostRef, Power, PowerBlock, PublicBlock, PublicFactKind, ProposableKind, ProposalBlock, RefusalWhy,
  Relation, ReshapeCommand, RoleKind, Round, SavedShape, SchoolId, SchoolLevel, Schooling, SeatKind, SectorPhase, Stage, StandingBlock, StoryKind, Tie, Tombstone, TradingBlock, TraitId,
  AnswerHow, SoughtPost, Trend, VoidWhy, WhyNot, Will, Presence, ProfileCare, AskTerms,
} from './types';

export type { BargainWhy, BargainWhys } from './bargain';
export type { InsidePicture } from './inside';
export type { TraitLine, TraitMark, TraitWhat } from './marks';
export type { RiskWord } from './setbacks';
export type { AbilityView, StarRange, Sureness } from './knowledge';

export interface Header {
  dateIso: string;
  day: Day;
  cash: Cents;
  netWorth: Estimate;
  /** All that waits for an answer of the player's: votes and funding rounds in their companies, posts offered, setbacks, life cards, the family. Not bids. */
  pendingDecisions: number;
  /** Those that are rounds, soonest to close first. */
  pendingRoundIds: Id[];
  /** Bids for the player's private shares that await an answer, ascending. */
  pendingBidIds: Id[];
  /** Posts offered to the player, and setbacks that wait for their choice, ascending. */
  pendingOfferIds: Id[];
  pendingSetbackIds: Id[];
  /** What has happened in their life and waits for their choice. */
  pendingLifeIds: Id[];
  /** How many things of their family wait for one: they are in `pendingDecisions` too. */
  pendingFamily: number;
  gameOver: boolean;
  /** Who was played has died, and it waits for the player to say as whom they go on: nothing else may be asked. */
  choosing?: true;
  /** The game is over because there is nobody left to go on as: their story is there to be read. */
  ended?: true;
  /**
   * In the month in which the rules that keep the economy within bounds begin to come into a
   * game begun without them (see longRun.ts): on opening an old one, or later, in its
   * thirtieth year. The player is told once. Absent otherwise.
   */
  newRules?: true;
}

export interface CompanyRow {
  id: Id;
  name: string;
  sectorId: string;
  stage: Stage;
  foundedIso: string;
  listed: boolean;
  revenueY: Estimate;
  valuation: Estimate;
  myStake: number;
  /** Of its open round; null without one. */
  offer: RoundOffer | null;
  /**
   * How revenue is going year on year, as far as the observer can tell: from the
   * accounts for a shareholder or a listed company, an impression that may be
   * wrong otherwise. Null without two years of sales to compare.
   */
  growthTrend: Trend | null;
  /** Of its sector, which everybody knows; null in games without cycles. */
  sectorPhase: SectorPhase | null;
}

/** A company that the one the player leads could be asked to buy. */
export interface PurchaseTarget {
  row: CompanyRow;
  /** Whether its cash can pay the offer at that premium, on what the player thinks it goes for, and keep its reserve. */
  canPay: boolean;
  /** Why this one cannot be bought today; null if it can. The same as the command answers. */
  block: ErrorCode | null;
  /** If they took it against the vote of a great family (`feudsIfTaken`). Absent where none has a part of it that counts. */
  feud?: FeudAheadView;
}

/** How a sector is going: all of it is public. */
export interface SectorView {
  id: string;
  phase: SectorPhase;
  sinceIso: string;
  /** How business and the mood of investors have gone, month by month up to now, from 100; not the value of its companies. */
  index: number[];
  /** Companies in it. */
  companies: number;
}

/**
 * What an open round says the whole company is worth, before the new shares, next to
 * what the observer thinks it is.
 */
export interface RoundOffer {
  agreed: Cents;
  estimate: Estimate;
  verdict: 'below' | 'within' | 'above';
  /** Grows from the cheapest price to the dearest: only to put offers in order. */
  dearness: number;
}

export interface CompanyFilter {
  text?: string;
  sectorIds?: string[];
  stages?: Stage[];
  listed?: boolean;
  onlyMine?: boolean;
  openRound?: boolean;
  /** As the observer sees them; companies whose trend cannot be told match none. */
  trends?: Trend[];
  sectorPhases?: SectorPhase[];
}

export type CompanySort = {
  by: 'name' | 'sector' | 'stage' | 'founded' | 'revenueY' | 'valuation' | 'myStake' | 'agreed' | 'offer'
    | 'trend';
  dir: 'asc' | 'desc';
};

/** Who bought a company: another company, dead or alive, or else a fund. */
export interface AcquirerView {
  id: Id;
  name: string;
  isCompany: boolean;
}

export interface CompanyView {
  status: 'live' | 'ended';
  /** There if it is a holding: what follows about sales, product and executives says nothing of it. */
  holding?: HoldingView;
  /** Who has it through holdings, largest part first; absent if nobody does. */
  owners?: OwnerPath[];
  row: CompanyRow | null;
  tombstone: Tombstone | null;
  /** Of an ended company that was acquired. */
  acquirer: AcquirerView | null;
  ceo: { id: Id; name: string; age: number } | null;
  qualityStars: { low: number; high: number } | null;
  /** Whether its name still counts in the price of its shares, besides the accounts. */
  nameCounts: boolean;
  /** The part of it from which a shareholder sees the stars better; 0 if any share is enough. */
  insiderStake: number;
  /** The same as in `row`; null for a company that has ended. */
  growthTrend: Trend | null;
  access: Access;
  profitY: Estimate | null;
  cash: Estimate | null;
  employees: number;
  /** False for a rough count, as whoever holds no shares of a private company has. */
  employeesExact: boolean;
  price: Cents | null;
  /** Holders and listed companies only. The valuation is null for the months in which a listed company had no price. */
  history: { dateIso: string; revenue: Cents; profit: Cents; valuation: Cents | null }[] | null;
  holders: { holderId: Id; name: string; kind: string; stake: number }[];
  /** The persons who have held shares since it was founded, largest holding first. */
  founders: HolderRef[];
  /** The relatives with whom the player votes there as one; absent if there is no such pact. */
  pact?: PactView;
  openRound: RoundView | null;
  openMotions: MotionView[];
  /** What its board has on the agenda in the matters of the observer's post, where they have no vote; none of `asked`. */
  agenda: AgendaView[];
  /**
   * True while the shareholders decide on a sale or a listing, or have approved one
   * not carried out yet: the player's private purchases and sales are suspended.
   */
  dealFrozen: boolean;
  /** Whether the observer's stake lets them put motions on the agenda. */
  canPropose: boolean;
  /** For each kind they could propose, whether they can now and, if not, why. */
  proposals: Record<ProposableKind, ProposalOption>;
  news: NewsView[];
  sharesOutstanding: number;
  /** Null for whoever is not a player still in the game, and for an ended company. */
  position: PositionView | null;
  /** Who runs it and who sits on its board; null for an ended company. */
  governance: GovernanceView | null;
  /** What the observer knows of it for having a post there; null without one. */
  inside: InsidePicture | null;
  /**
   * That the observer, for the post they have there or have just left, may not trade its shares
   * now, why, and what can be said of when they may. Null if they may.
   */
  tradingBlock: TradingBlockView | null;
  /**
   * For who sits there: what would become of their trades if they left the seat today. Null for anybody else.
   */
  ifSeatLeft: TradesOnceLeftView | null;
  /**
   * What the observer has asked its board to discuss, as a shareholder who does not
   * sit there, and that still waits: "already asked". Soonest meeting first.
   */
  asked: AskedView[];
  /** What the player may do there for the post they have, and why not the rest; null without a post there. */
  mandate: Record<Power, PowerBlock | null> | null;
  /** Who has the last word on each, if the player asks for it; null where `mandate` is. */
  deciders: Record<Power, PowerDecider> | null;
  /** The figures within which they may ask for new capital; null for who may never ask for it there. */
  roundTerms: RoundTermsView | null;
  /** The same for their own pay a month, with or without a board: null unless they lead the company. */
  payTerms: { usual: Cents; min: Cents; max: Cents } | null;
  /** What it does by itself while the player leads it; null if they do not. */
  delegation: Delegation | null;
  /**
   * If everybody can see that it may be overtaken, and the player leads it: how much it spends against
   * that, and how it looks as far as they can tell. Null otherwise.
   */
  challengeAnswer: ChallengeAnswer | null;
  /**
   * For who has somebody sitting on its board in their right and does not sit there: the first day on
   * which they may take that seat back in person, null if they may today. Null for anybody else.
   */
  seatBack: { fromIso: string | null } | null;
  /** What only its founder reads; null for a company the player has not founded, and for an ended one. Until when they may not sell is in `position.locked`. */
  founded: FoundedView | null;
  /** Of a small company that the player founded or leads: whoever is sought by name asks for a part of it to lead it, also once they are one of its executives. Absent otherwise. */
  leadAsksPart?: true;
  /** If who leads it were sent away, the feud that would begin with their family (`feudIfDismissed`). Absent where there would be none. */
  dismissFeud?: FeudAheadView;
  /** Of the same: the part of it that the player has through holdings that are all theirs, 0..1, which may be given too. Absent if there is none. */
  partThrough?: number;
  /** And some of its executives today are such: the company itself puts none of these at its head. */
  someAskPart?: true;
  /**
   * Only if its cash is below zero, or will be again when the month closes, and the player leads it, founded it or has more than half of it.
   */
  red?: RedView;
}

/** What it takes to save a company below zero (`Red`), before which day, and the day on which it fails otherwise. */
export interface RedView {
  needs: RedNeeds | null;
  dueIso: string;
  failsIso: string;
}

export interface FoundedView {
  /** How they may close it: `now` with `closeCompany`, `vote` by asking the shareholders for `liquidation`; null if they may not. */
  close: 'now' | 'vote' | null;
  /** Why not, if it is because a round is open: a vote on one is none. */
  closeBlock?: 'raising';
  mayChangeLogo: boolean;
  /** While it is judged for its idea: in all the player owns it counts for what that makes it worth, and the page says so. Absent otherwise. */
  byIdea?: true;
  /** How many are likely to ask for its shares, and why nobody does now; absent where the usual rules hold. */
  interest?: Interest;
  /**
   * On what terms they may put more money of their own in it (`addOwnMoney`), and why not now; absent once it is a seed no more. Less than
   * the price of a share buys nothing, and the cents left over are not taken.
   */
  addMoney?: AddMoneyTerms & {
    /** What it seems to lose a month, as far as the player can tell, or is about to before its first month; 0 if nothing. */
    burnM: Cents;
    /** What it will have spent in all at the end of each of the next months, and what it has, below zero for a debt: for `monthsAdded` (moneyAhead.ts). */
    costsAhead: Cents[];
    cash: Cents;
  };
  /** Who else has paid for their shares, and the least each would take for one: they may want more. Absent if nobody, or once it is a seed no more. */
  paidBy?: { holderId: Id; pricePerShare: Cents }[];
  /** Who else would have to agree to close it; absent once it is listed. */
  closeAsks?: ClosingAsks;
  /**
   * What an executive hired today has of the company: always shares, of the founder's alone; sometimes, new ones; or none. And whether a
   * board is born with them, as they are the first to have some besides who founded it.
   */
  hire: { gives: 'pool' | 'maybe' | 'nothing'; startsBoard: boolean };
  /** Shares still kept for executives, and the part of the company they are. */
  pool: { shares: number; stake: number };
}

/** What it takes to found a company today. Of how good the idea would be nothing is said. */
export interface FoundingView {
  cash: Cents;
  /** The part of what is put in that founding costs, 0..1: the company gets the rest. */
  cost: number;
  /** What leading it themself would change. */
  lead: JobPreviewView;
  /** In the order of the data pack. */
  sectors: FoundingSector[];
  /** For how many months at most they could not sell; 0 if they may at once. */
  lockMonths: number;
  /** The most that may be kept for executives, in thousandths of the company. */
  poolMostPermille: number;
}

export interface FoundingSector {
  id: string;
  minCapital: Cents;
  /** What the company would spend a month at first, without the pay of who leads it: to say how long the money lasts. */
  costsM: Cents;
  /** The same if the player leads it: less, while it is an idea and nobody else has put money in it. */
  leanCostsM: Cents;
  phase: SectorPhase | null;
  /** Years of the player's posts in companies of the sector, with their fractions. */
  experienceYears: number;
}

/** For how many whole months the money put in would last (`moneyMonths` [sectorId, capital, payM], where `payM` is null if the player leads it); `orMore`: at least, for the game looks no further ahead. */
export type MoneyMonthsView = MoneyMonths;

/** Somebody who would lead the company to be founded; `payM` is what they ask for, like the shares. */
export interface LeaderView extends CandidateView {
  sharesPermille: number;
}

/** Who decides something in a company: whoever leads it, alone; its board; or its shareholders. */
export type PowerDecider = 'leader' | 'board' | 'shareholders';

/** What a round may ask for, as the command has it. A price below `estimate`, what they think a share goes for, binds them to their part. */
export interface RoundTermsView {
  estimate: Cents;
  /** Whether its cash ends so soon that a board votes on it at once, and not at its next meeting. */
  isUrgent: boolean;
  /** For any amount; where there is `byAmount`, for the most money, and `priceLimits` (roundPrice.ts) says them for less. */
  minPrice: Cents;
  maxPrice: Cents;
  byAmount?: PriceByAmount;
  minTarget: Cents;
  maxTarget: Cents;
  /** What it would ask for by itself, at a price near `estimate`: money for about so many months; and for how many days it may not ask again after a no. Absent of an idea. */
  usual?: { target: Cents; months: number; restDays: number };
  /**
   * Only if investors would not hear of it today: why, and the chance that somebody comes all the same before the price counts (`boldChance`). `lasts`, if its money still does: for how many whole
   * months, null if it loses nothing, and below how many investors listen.
   */
  bold?: { base: number; why: 'lasts' | 'nobody'; lasts?: { months: number | null; below: number } };
}

export interface ChallengeAnswer {
  effort: 0 | 1 | 2;
  outlook: 'poor' | 'good' | 'nearSure';
}

/** A person as a name to show and to follow. */
export interface PersonName {
  id: Id;
  name: string;
}

/** With their fame, which is public. */
export interface PersonRef extends PersonName {
  /** 1 to 5 by halves, the same for everybody. */
  fameStars: number;
}

/** Whoever leads a company or holds one of its first-level posts. */
export interface ExecView {
  person: PersonRef;
  age: number;
  /** The one their post asks for, as far as the observer can tell. */
  ability: AbilityView;
  /** Null for who has the name of a real person and had the post before the game began: that is not told. */
  sinceIso: string | null;
  /** What the company pays them a month: for shareholders and listed companies; null otherwise, and in a game that pays nobody. */
  salaryM: Cents | null;
  /** As in `CandidateView`. */
  traits?: TraitId[];
  /** Said only to who leads the company, of its executives: they do their work well enough that sending them away would be without cause, and could make a rival of them: never of a parent of theirs, or of who they are married to. */
  noCause?: true;
}

/** A seat on a board and who sits there: all of it is public. */
export interface SeatView {
  person: PersonRef;
  kind: SeatKind;
  /** Whose right the seat is, when somebody else sits there for them; null if they sit themself, or by nobody's right. */
  principal: { id: Id; name: string } | null;
  bloc: Bloc;
  isChair: boolean;
  /** The observer sits there in person. */
  isMe: boolean;
  /** The seat votes in the observer's right: their own, or that of somebody who sits for them. */
  mine: boolean;
  /** Null as in `ExecView`. */
  sinceIso: string | null;
  /** As in `CandidateView`. */
  traits?: TraitId[];
}

/** Whether the observer may ask the board for a course now and, if not, why. */
export type CourseAsk = { available: true; reason: null } | { available: false; reason: CourseBlock };

/**
 * Whether there is room for the player on the board as an independent and, if not, why: there is no board; they sit there;
 * somebody sits there in their right, as for who has just left the room; every seat is taken.
 */
export type IndependentAsk =
  | { available: true; reason: null }
  | { available: false; reason: 'noBoard' | 'seated' | 'delegateSits' | 'noFreeSeat' };

/** Whether the observer, who sits on the board, may stand for its Chair now and, if not, why. */
export type ChairStanding = { available: true; reason: null } | { available: false; reason: StandingBlock };

/** Whether the observer, who sits on the board, may name for it who should lead the company now and, if not, why. */
export type SuccessorAsk = { available: true; reason: null } | { available: false; reason: Exclude<ProposalBlock, 'cashBelowReserve'> };

/** Who governs a company: its course, who leads it, its first-level posts and its board. */
export interface GovernanceView {
  course: Course;
  /** Since when it has kept that course. */
  courseSinceIso: string;
  /** For each course, whether the observer may ask the board for it, as a shareholder: the board decides, at its next meeting. */
  courseAsk: Record<Course, CourseAsk>;
  /** `emptyPosts`: first-level posts that nobody holds, which the CEO covers. */
  ceo: (ExecView & { emptyPosts: number }) | null;
  execs: Record<ExecArea, ExecView | null>;
  /** Null while the company has none; `mine` counts the seats that vote in the observer's right. */
  board: { size: number; seats: SeatView[]; blocs: BoardBlocs; mine: number } | null;
  /** Null for whoever does not sit on the board in person, or chairs it already. */
  standing: ChairStanding | null;
  /** Null for who only watches. */
  independentAsk: IndependentAsk | null;
  /** Null for whoever does not sit on the board in person. Not what a shareholder may ask it, which takes a tenth of the shares. */
  successor: SuccessorAsk | null;
}

/**
 * A request of the observer to a board they do not sit on, still waiting. Nothing of
 * what the board is doing with it: only that they asked, what, and when it comes up.
 */
export interface AskedView {
  companyId: Id;
  companyName: string;
  kind: MotionKind;
  /** The course they asked for; null for any other kind. */
  course: Course | null;
  askedIso: string;
  /**
   * The meeting it waits for: the first after they asked (a board may already have had
   * the matter on its table, sooner or later than that: they are not told). Null once
   * that day has come and the request is with the board.
   */
  meetingIso: string | null;
}

/**
 * An item of a board that the observer is told of for the post they have in the company, and has no vote
 * on: they do not sit there, or it is a deal of theirs. What it is and when it comes up, nothing of the
 * room: no heads, no names, not who asked for it.
 */
export interface AgendaView {
  motionId: Id;
  companyId: Id;
  companyName: string;
  kind: MotionKind;
  /** The terms, by kind, as in `MotionView`. */
  summary: Record<string, number | string>;
  /** The meeting it waits for; null while the board votes on it. */
  meetingIso: string | null;
}

/** The card of a person: what everybody knows of them, and their skill as far as the observer can tell. */
export interface PersonView {
  id: Id;
  name: string;
  /** Of somebody dead, the age they died at. */
  age: number;
  /** Null for who has the name of a real person: see `toldFrom`. */
  bornIso: string | null;
  alive: boolean;
  /** Null for the living. */
  diedIso: string | null;
  isPlayer: boolean;
  fameStars: number;
  /** The five, in the order of `ABILITIES`, as far as the observer can tell; empty for the dead. */
  abilities: AbilityView[];
  /** Null in a game begun before studies, for the dead, and for whoever has the name of a real person. */
  schooling: Schooling | null;
  /** What everybody could tell they were worth when they died; null for the living, or if nobody wrote it down. */
  wealthAtDeath: Estimate | null;
  /** Points of attention their posts take, and the limit beyond which their operative posts are worth less. */
  attention: number;
  attentionLimit: number;
  /** Their posts in live companies: by ascending company, then post. */
  roles: { companyId: Id; companyName: string; kind: RoleKind; area: ExecArea | null; sinceIso: string | null }[];
  /** Whether the name is that of a real person, or only the surname, of a relative the game has made up. */
  realName: 'whole' | 'surname' | null;
  /** The year the game began, for who has the name of a real person: nothing before it is told, and the dates that would are null. Null for the others. */
  toldFrom: number | null;
  /**
   * Posts they held and that are worth telling, the latest first; `companyId` is null for a
   * company of which nothing is left but the name, `fromIso` where nobody wrote down the day (of a Chair), or it is not told.
   */
  pastRoles: { companyId: Id | null; companyName: string; kind: RoleKind; area: ExecArea | null; fromIso: string | null; toIso: string }[];
  /** Whom they come from. None of their relatives are told of who has the name of a real person, nor are they told as anybody's: the game invents no kin for them. */
  /** What they are to the player, who is the one looking; left out for who is nothing to them. */
  relation?: Relation;
  /** The great family they are of, if any; left out for that of the player, who has a page of it, and for almost everybody. */
  house?: { familyId: Id; name: string; prestige: number; /** From what part of a company in which they have one they introduce their own to who has one too. */ part: number };
  family: { id: Id; name: string; relatives: { id: Id; name: string; sex: 'm' | 'f'; tie: Relation; isDead?: true }[] };
  /** Their parts of live companies, as the page of each company tells them; the largest first, none for the dead. */
  owns: { companyId: Id; companyName: string; stake: Estimate | number }[];
  /** Of who is in the league table, what it says; of the others only what their shares are worth (`wealthOf`), null if they have none; of who the player is married to all they have, for the two live in one house; the player's own as they know it. Null for the dead. */
  wealth: Estimate | null;
  wealthOf: 'all' | 'shares' | 'spouse';
  life: LifeLine[];
  /** The traits whoever looks has discovered, in the order they came to know them; all of them for the player's own. None for the dead and for who has the name of a real person. */
  traits: TraitId[];
  /** Whether there is more of their character to discover. */
  moreTraits: boolean;
  /** Where the player comes from, by the name of the place; null for the others, and for a player who has never chosen. */
  origin: { family: FamilyKind; trade: Ability | null; place: string } | null;
  /** They have known the family of the player for years, who is the one looking: see `CharacterView.contacts`. */
  familyFriend?: true;
  /** What they think of the player, who is the one looking; null for who does not know them, for the dead, for the player, and where relations do not count yet. */
  opinion: OpinionView | null;
  /** What the player may ask of them, or why not; empty where `opinion` would never be told. */
  gestures: GestureView[];
  /** What the player, who is the one looking, and they have lived together, the oldest first: what counted most, even if nothing of it weighs any more. */
  moments: MomentView[];
  /** What they owe the player; absent if nothing. */
  owes?: LoanView[];
}


/** A life card about somebody, long over: its words are those of the card. `result` says which of the two endings it had; `mine`: the player chose it, or else nobody did in time. */
export interface CardMomentView { year: number; dateIso: string; cardId: string; option: number; result: 'good' | 'bad'; mine: boolean; /** Of the company it was about, if anything is left of it. */ companyName: string | null }
/** A day of a child of the player's that came without a card: what it says of itself is that of `DayMoment`. `bad`: studies against their wish. `other`: the teacher, the spouse or the child, if the world still knows them. */
export interface DayMomentView { year: number; dateIso: string; day: MilestoneKind; detail: string; result: 'good' | 'bad'; mine: boolean; other: LifePerson | null; companyName: string | null }
export type MomentView = CardMomentView | DayMomentView;

/**
 * What happened in a life. Of the others only what everybody could see and the world will remember for as long as it remembers them:
 * `born`, `founded`, `ceo`, `led`, `chair`, `exec`, `listed`, `left`, `bankrupt`, `died`. The rest is of the player alone, and told to nobody else.
 * `led` is the first company, a small one, that somebody led who had founded none: which it was is never told. `listed`: a company they led;
 * of the player, any that concerned them. `bought` and `sold` are the first purchase and the first sale of a company, `soldOut` the first time they were left
 * with none, `takenOver` and `closed` how one that concerned them ended.
 */
export type LifeKind =
  | 'born' | 'ceo' | 'led' | 'chair' | 'director' | 'exec' | 'founded' | 'left' | 'leftSeat' | 'listed' | 'sold' | 'soldOut' | 'bought' | 'takenOver' | 'closed'
  | 'bankrupt' | 'fame' | 'friend' | 'rival' | 'peace' | 'mentor' | 'pupil' | 'died'
  /** Of the player alone: they founded it and led it from the first day; a course finished; a trait that life has given. */
  | 'foundedLed' | 'studied' | 'trait'
  /** The same: something that comes once in a life. */
  | 'event'
  /** Of anybody who is told of: a wedding, the end of it, a child, a serious illness; the last of the player alone. */
  | 'wed' | 'parted' | 'child' | 'ill'
  /** Of the player alone, of the days of their family: somebody near has died; a child of theirs has married; a grandchild was born. */
  | 'lost' | 'childWed' | 'grandchild'
  /** The same: their family has become a great one; and husband or wife has inherited much, which in the life of these is `heir`. */
  | 'greatHouse' | 'spouseHeir' | 'heir';

/** A fact of a life. The oldest first; once told it stays as it is. */
export interface LifeLine {
  year: number;
  kind: LifeKind;
  /** The company it is about, only if its page can still be opened. */
  companyId: Id | null;
  /** The name of that company, or of that person; null if it is about none, or if not even the name is left. */
  name: string | null;
  /** Of a tie of the player's: with whom, if their card can still be opened. */
  personId?: Id;
  /** Of an `event`, one of those that come once in a life: the life card, whose title says what it was. */
  cardId?: string;
  /** The age of who dies, or the stars of fame. */
  n?: number;
  /** Of `left`: which post, where it is known. */
  post?: 'ceo' | 'cLevel';
  course?: { courseId: string; ability: Ability | null; sectorId: string | null };
  trait?: TraitId;
  /** Of `lost`, `childWed` and `grandchild`: what `personId` was to the player that day, and their sex, for the words. */
  relation?: Relation;
  sex?: 'm' | 'f';
  /** Of `heir` and `spouseHeir`: how much, as it was told that day. */
  sum?: Cents;
}

/**
 * What it takes to draw faces, of as many people as `MAX_FACES` at a time; nothing for an id that is nobody's. No look for who
 * has the name of a real person: the game does not invent their face.
 */
export type FacesView = [id: Id, look: Look | null, sex: 'm' | 'f', birthDay: Day, deathDay: Day | null][];

export interface FameRow {
  rank: number;
  id: Id;
  name: string;
  fameStars: number;
  /** Their first operative post, or else their first seat; null without any. */
  post: { kind: RoleKind; companyId: Id; companyName: string } | null;
  isPlayer: boolean;
}

/** The living by fame in stars, most first, equals by ascending id; `me` is the player's row wherever it stands. */
export interface FameRankingView {
  rows: FameRow[];
  me: FameRow | null;
  total: number;
}

/**
 * A board as it is and as a deal would leave it. `limits`: that the deal would have the
 * observer sit there, who has no post in it now, and what that would keep them from today
 * (see `limitsOfPost`); null otherwise. For an observer who sits on it: `afterVote` says whether the board is voting on something
 * now, and so keeps its seats until that vote closes and only then becomes what `after`
 * shows; `atOnce` is what changes right away even so (the seats the observer loses by
 * selling go at once), null when nothing does before `after`. Whether a board is voting
 * is the business of who sits on it: for everybody else `afterVote` is null and `atOnce`
 * is null, always, and the answer is the same whether it votes or not.
 */
export interface BoardPreviewView {
  before: BoardSketch | null;
  after: BoardSketch | null;
  changed: boolean;
  afterVote: boolean | null;
  atOnce: BoardSketch | null;
  limits: 'window' | 'atRisk' | null;
}

/**
 * The deal a board preview is asked for. `sharesDelta`: shares the observer would have
 * more, or fewer below zero; `otherId`: who sells them or buys them (the public for a
 * listed company), null only for a sale whose buyer is not known yet. Or, with
 * `viaRoundId`, the `amount` they would put in that round and whether they ask for its
 * seat: the rest is not read then. A deal that cannot be made (more shares than the
 * seller has, or than the observer has to sell; a purchase from nobody) has no preview.
 */
export interface BoardPreviewChange {
  sharesDelta: number;
  viaRoundId: Id | null;
  amount: Cents;
  wantsSeat: boolean;
  otherId: Id | null;
}

/** How large a company is, in words: by the staff the observer can count. */
export type SizeClass = 'tiny' | 'small' | 'medium' | 'large' | 'group';

/** Something that happened to a company in public; never with an amount. */
export interface StoryItem {
  dateIso: string;
  /** Its foundation, what its story holds, or how it ended. */
  kind: 'founded' | StoryKind | Tombstone['fate'];
  /** Of a funding round; null otherwise. */
  label: Round['label'] | null;
  /** Which one a funding round is among those of the company, from 1; null otherwise, or if it cannot be told. */
  ordinal: number | null;
  /** The new CEO, the fund or company that bought it, or the company it bought; null otherwise. */
  name: string | null;
  /** Of that company, if it has a page to go to. */
  companyId: Id | null;
}

/**
 * Who a company is, for the interface to put into words: nothing here that an
 * observer without shares could not know, and no figure of its accounts.
 */
export interface ProfileView {
  id: Id;
  status: 'live' | 'ended';
  name: string;
  sectorId: string;
  foundedYear: number;
  /** Where it has its seat: always the same for a company; empty if not known of a real one. */
  town: string;
  /** The persons who have held shares since it was founded; none for an ended company. */
  founders: string[];
  /** What it does, always the same for a company; null if the pack says nothing of its sector. */
  line: { does: string; did: string; clients: string; from: string } | null;
  /**
   * True while it is still setting out to do that: an idea, a company that sells
   * nothing yet as far as anybody can tell, or a handful of people in a business that takes much more.
   */
  starting: boolean;
  /** Null for an ended company, as its size is. */
  stage: Stage | null;
  listed: boolean;
  /** Null if not listed, or if nobody remembers since when. */
  listedYear: number | null;
  size: SizeClass | null;
  /** Whole years since it was founded, up to today or to its end. */
  ageYears: number;
  /** Of an ended company; null otherwise. */
  fate: Tombstone['fate'] | null;
  endedYear: number | null;
  acquirer: AcquirerView | null;
  /** Always the same for a company: for the interface to choose among ways of saying the same thing. */
  variant: number;
  /** In order of time, from the foundation. */
  story: StoryItem[];
}

/** `threshold` is the majority a motion of that kind needs. */
export type ProposalOption = { threshold: Motion['threshold'] } & (
  | { available: true; reason: null }
  | { available: false; reason: Exclude<ProposalBlock, 'cashBelowReserve'> }
  /** `months` of costs must stay in the company; `missing` is the cash it lacks for that, for who sees its accounts. */
  | { available: false; reason: 'cashBelowReserve'; reserve: { months: number; missing: Cents | null } }
);

/**
 * Shares that may not be sold or offered yet: how many, and from which day all of them may. `why`: they came with a
 * post; or the player has founded the company, and then that day is the latest, for it comes sooner if the company grows.
 */
export interface LockedSharesView {
  why: 'post' | 'founder';
  shares: number;
  untilIso: string;
}

/** What the player has in a company, and how far they can go in trading its shares now. */
export interface PositionView {
  /** The player's cash; money set aside is not in it. */
  cash: Cents;
  shares: number;
  /** What those shares were paid, with what it cost to buy them. */
  cost: Cents;
  /** Since when they have held shares of it without a break, and for how many days; null without any. */
  heldSinceIso: string | null;
  heldDays: number | null;
  /** Dividends those shares have paid since then, after tax: not part of what a sale gains. */
  dividends: Cents;
  /**
   * How many days ago that money was spent, on average by amount; null without shares,
   * and for shares bought before the game kept the day: nothing is made up for them.
   */
  costDays: number | null;
  /** Of those shares, the ones that may not be sold yet; null if they all may. */
  locked: LockedSharesView | null;
  /** Past losses that reduce the tax on a gain. */
  lossCarry: Cents;
  /** Shares of a private company already listed for sale. */
  forSale: number;
  /** Of a listed company; 0 if private. */
  buyableToday: number;
  sellableToday: number;
  /** Who can be made an offer for private shares, largest first; empty if listed. */
  /** `isPerson`: who keeps in mind what is done to them. `isNear`: who is in the player's hands, and with whom a holding deals only if the others in it agree. `even`: of these, the least and the most that a share may go for, and what they paid for each where they do not sell for less. */
  sellers: { holderId: Id; name: string; shares: number; isPerson?: boolean; isNear?: true; even?: { low: Cents; high: Cents; paid?: Cents } }[];
  offers: OfferView[];
  listings: ListingView[];
}

/** The rules of this game that the interface has to explain. */
export interface RulesView {
  /** The number of the world: the same number makes the same world. */
  seed: number;
  taxRate: number;
  /** What a trade of listed shares costs, as a part of its amount. */
  dealingCost: number;
  /** Monthly cost of each lifestyle. */
  lifestyles: [Cents, Cents, Cents];
  /** Month ends in a row with negative cash that lead to a forced sale, and to the end. */
  forcedSaleMonths: number;
  lastMonth: number;
  /** The part of its target below which a round fails. */
  roundMinFill: number;
  /** The part of a company that gives a seat on its board, and each further seat. */
  stakePerSeat: number;
  /** The part of the new shares of a round that whoever leads it must take to win the seat it offers. */
  seatRoundMinPart: number;
  /** The part of a company from which a shareholder may put something on the agenda. */
  agendaThreshold: number;
  /** Points of attention beyond which a person's operative posts are worth less. */
  attentionLimit: number;
  /** False in a game begun before teams, where executives, pay and course do not move the accounts. */
  teamCounts: boolean;
  /** Only in a game begun before abilities could change: there each person has one figure for all five, for ever. */
  stillAbilities?: true;
  /** False in a game begun when gains of fame did not shrink towards the top. */
  fameGetsHarder: boolean;
  /** Sales a young company makes more in a year for being led by somebody of 1 to 5 stars of fame, against one star. */
  fameSalesY: number[];
  /**
   * Where traits count: for everybody (`world`), or, in a game begun before them, only for the player and the companies they lead (`player`): there nothing may be
   * said of what they do to abilities or to the rest of the world.
   */
  traits: 'world' | 'player';
  /** How many times in a life how far somebody may go can be raised, by a success or a course; and the years after each in which nothing raises it. */
  raises: { most: number; restYears: number };
  /** Months of expenses a company must have in its cash to hire an executive. */
  hireMonths: number;
}

/** `TradingBlock` as the interface has it. */
export interface TradingBlockView extends Pick<TradingBlock, 'why' | 'left' | 'dayIs' | 'said'> {
  dayIso: string | null;
}

/** Demand from others is not shown; `myPreemption` may be asked for even below `minTicket`. */
export interface RoundView extends ThroughView {
  id: Id;
  companyId: Id;
  companyName: string;
  sectorId: string;
  stage: Stage;
  label: Round['label'];
  targetAmount: Cents;
  pricePerShare: Cents;
  minTicket: Cents;
  closesIso: string;
  daysLeft: number;
  status: Round['status'];
  myCommitment: Cents;
  myPreemption: Cents;
  /**
   * The most the observer may put in while a post they have or have just left there keeps them
   * from trading: what keeps their stake as it is. What they have put in already they can then
   * raise up to it, and neither lower nor take back. Null if nothing limits them.
   */
  most: Cents | null;
  myShares: number;
  /** Before the round. */
  sharesOutstanding: number;
  offer: RoundOffer;
  /**
   * The seat on the board for whoever leads the round: whether the round offers one,
   * whether the observer has asked for it, and the part of the new shares they must take.
   */
  seat: { offered: boolean; asked: boolean; minPart: number };
}

export interface NewsView {
  id: Id;
  dateIso: string;
  kind: NewsKind;
  companyId: Id | null;
  companyName: string | null;
  /** Of public life and of the cards of a life: the company has a real name, and no reason of its is given. */
  isReal?: true;
  /** Whom it is about, if a person: to follow to their card. */
  personId: Id | null;
  personName: string | null;
  /** Of a company just born, those who still hold it. */
  founders: HolderRef[];
  /** Of an acquisition. */
  acquirer: AcquirerView | null;
  data: Record<string, number | string>;
  /** Of what is about the life of the player, whom it is about, as its words need them (`lifeCardText`); null for nobody. Absent for the rest. */
  about?: LifePerson | null;
  /** Whom it has brought into the life of the player; `id` null if they are no longer remembered. */
  met?: { id: Id | null; name: string };
  /** Of an answer given on the very day something was said of them: what was said, which is no entry of its own. */
  talk?: Record<string, number | string>;
  /** What a choice in their life has changed, if anything. */
  changed?: LifeChange[];
  concernsPlayer: boolean;
  /** Of what there is between that of the player and another great family: the other, by family. */
  otherHouse?: Id;
  /** What of it has gone so for a trait of the player, the strongest first, or for what somebody thinks of them (see marks.ts); only if any has. */
  marks?: MarkView[];
}

/** Somebody as the words of a life card need them. */
/** Somebody whose liking for the player, or awe of them, counts: a person, a fund or a company. `helped`: in favour of the player. */
export interface LeanView {
  /** `sex` of a person alone, as the words need it. */
  who: { id: Id; name: string; isPerson: boolean; sex?: 'm' | 'f' };
  way: 'helped' | 'hurt'; why: 'opinion' | 'awe' | 'house';
  /** The weightiest of what they have in mind that pulls that way, as far as the player may know; absent if there is none left, for awe, and for a fund or a company. */
  reason?: OpinionView['reasons'][number]['kind'];
  /** Of their families: since when they are allies or at feud; absent if they are so no more. */
  sinceIso?: string;
  /** Whom it is about, where it is not the player: the two are of families with something between them. */
  towards?: { id: Id; name: string };
}

/** What has really counted, by a trait of the player or by what somebody thinks of them (see marks.ts): `'who' in mark` tells the two apart. */
export type MarkView = TraitMark | (LeanView & Pick<PersonMark, 'what'>);

export interface LifePerson { id: Id; firstName: string; lastName: string; sex: 'm' | 'f' }

/** The holding of the player's through which something is done, with its cash and its shares; absent where it is they themselves. */
export interface ThroughView { via?: { id: Id; name: string } }

export interface OfferView extends ThroughView {
  id: Id;
  companyId: Id;
  companyName: string;
  sellerId: Id;
  sellerName: string;
  /** As the `kind` of a holder. */
  sellerKind: string;
  shares: number;
  pricePerShare: Cents;
  decidesIso: string;
  /** Of the player's traits, those for which the seller takes longer to answer, or less. */
  marks?: TraitMark[];
}

export interface ListingView extends ThroughView {
  id: Id;
  companyId: Id;
  companyName: string;
  shares: number;
  pricePerShare: Cents;
  openedIso: string;
  /** It asks more than the most the player thinks the shares are worth. */
  isAboveEstimate: boolean;
  /** For sale for more than a year. */
  isOld: boolean;
}

/** An investor's bid for some of the player's shares of a private company. */
export interface BidView extends ThroughView {
  id: Id;
  companyId: Id;
  companyName: string;
  buyerId: Id;
  buyerName: string;
  /** As the `kind` of a holder. */
  buyerKind: string;
  /** The most the buyer takes. */
  shares: number;
  /** How many of them the player can sell now: those they hold, have not put up for sale and may sell (`locked`). */
  free: number;
  /** What the player holds of the company, what it cost, and their past losses: a sale is taxed on these, at that rate. The same of the holding, if it is its shares that they want. */
  taxRate: number;
  /** Why so much; only of a holding, for a person pays always the same. */
  saleTax?: SaleTaxView;
  held: number;
  cost: Cents;
  lossCarry: Cents;
  /** As in `PositionView`. */
  heldSinceIso: string | null;
  heldDays: number | null;
  dividends: Cents;
  costDays: number | null;
  locked: LockedSharesView | null;
  /** All the shares of the company, to say what part of it stays with the player. */
  sharesOutstanding: number;
  pricePerShare: Cents;
  /** What the player thinks one share is worth, to compare the price with. */
  estimate: Estimate;
  /** The price next to that estimate. */
  verdict: RoundOffer['verdict'];
  expiresIso: string;
  daysLeft: number;
  /** Of the player's traits, those that have made the price better or worse, or for which it has come at all. */
  marks?: MarkView[];
}

/** One of the player's holdings; cost, shares and stake are exact. */
export interface PortfolioRow {
  companyId: Id;
  name: string;
  sectorId: string;
  stage: Stage;
  listed: boolean;
  stake: number;
  shares: number;
  cost: Cents;
  /** As in `PositionView`. */
  heldSinceIso: string | null;
  heldDays: number | null;
  dividends: Cents;
  costDays: number | null;
  locked: LockedSharesView | null;
  value: Estimate;
  /** `value` comes from what others make of its idea: they founded the company and it is still at the beginning. Absent otherwise. */
  byIdea?: true;
  /** Gain on the cost, as a fraction: 0.25 is 25% more. */
  gainPct: Estimate;
}

export interface DealsView {
  /** Soonest to close first. */
  openRounds: RoundView[];
  mySubscriptions: RoundView[];
  myOffers: OfferView[];
  /** Received and still standing, soonest to lapse first. */
  bids: BidView[];
  myListings: ListingView[];
}

export interface CharacterView {
  id: Id;
  name: string;
  age: number;
  sex: 'm' | 'f';
  cash: Cents;
  netWorth: Estimate;
  lifestyle: 0 | 1 | 2;
  /** What comes in each month, after tax: from their posts, or the salary they have without one that pays. */
  salaryM: Cents;
  livingM: Cents;
  /** The same with each way of life, the family included. */
  livingAtM: [Cents, Cents, Cents];
  lossCarry: Cents;
  taxPaidTotal: Cents;
  /** What they still owe of the tax on what others have left them; absent if nothing. */
  taxDue?: TaxDueView[];
  /** For how many whole months the cash lasts, by what comes in and goes out today and with every part of those taxes on its day; null if it lasts for as far as one can see. `tax`: the part it is not enough for, if that is what ends it. */
  cashLasts: { months: number; tax?: { part: Cents; dayIso: string } } | null;
  negativeMonths: number;
  /** Only in a game begun before characters, until they choose (`chooseCharacter`): the traits, two by two, and how many at least and at most. */
  choose: { pairs: [TraitId, TraitId][]; howMany: [number, number] } | null;
  /** Who has known their family for years, by name; nothing of what they think. Whoever dies is no longer among them. */
  contacts: Pick<CandidateView, 'person' | 'post' | 'traits'>[];
}

/**
 * For the interface to translate: cash is below zero; the next month end below
 * zero forces a sale.
 */
export type PlayerWarning = 'negativeCash' | 'forcedSaleNext';

export interface OverviewView {
  /** Monthly: the middle of what the player could tell at the time. */
  netWorthSeries: { dateIso: string; value: Cents }[];
  /** Open votes in the player's companies on which they have not voted. */
  pending: MotionView[];
  /** Open rounds in the player's companies to which they have not subscribed. */
  pendingRounds: RoundView[];
  /** The latest about the player. */
  news: NewsView[];
  warnings: PlayerWarning[];
  /** The family of the player, for the way to its page among the great ones; absent where there are none, as in a game begun before them. */
  houseId?: Id;
}

export interface RankRow {
  rank: number;
  id: Id;
  name: string;
  value: Estimate;
  isPlayer: boolean;
}

/** The first of a league table, and where the player stands even if they are not among them. */
export interface RankingView {
  rows: RankRow[];
  /** Null among companies, and for whoever only watches. */
  me: RankRow | null;
  /** How many there are in all. */
  total: number;
}

/**
 * Whose yes it takes to close a company the player founded, besides two thirds of the votes: `nobody`, all the others were given
 * their shares; `payers`, those who have paid for theirs, who look at what they get back; `bought`, the same once it is a seed no more.
 */
export type ClosingAsks = 'nobody' | 'payers' | 'bought';

export interface MotionView {
  id: Id;
  companyId: Id;
  companyName: string;
  kind: MotionKind;
  /** Null when the company itself proposes. */
  proposer: string | null;
  /** Of a person, to follow to their card. */
  proposerId: Id | null;
  deadlineIso: string;
  /** 0 once closed. */
  daysLeft: number;
  /** When it closed; null while open. */
  resolvedIso: string | null;
  threshold: Motion['threshold'];
  /** Of an open vote to close a company they founded. */
  closeAsks?: ClosingAsks;
  /** With `closeAsks` at `payers`: who has paid for their shares, how much, and what would come back to them, as far as the player can tell. */
  payers?: { holderId: Id; name: string; kind: string; paid: Cents; back: { low: Cents; high: Cents } }[];
  /** The observer's part of the shares: now, or when a vote of the shareholders closed. */
  myStake: number;
  myVote: 'yes' | 'no' | null;
  /** Which vote of the player would settle the motion at once, by their shares and the votes so far. */
  myVoteDecides: 'yes' | 'no' | 'both' | null;
  /**
   * How an open motion ends whatever the player votes, because the others have
   * already settled it; it closes when they vote, or at the deadline.
   */
  decidedWithoutMe: 'passes' | 'fails' | null;
  /** Whether it stays open for the player until the deadline, whatever the others have decided. */
  waitsForMe: boolean;
  /**
   * Part of all the shares that voted yes, and no: so far, or when the vote closed. For
   * an item of a board, heads over the directors who sit; 0 for who has no seat there.
   */
  yesShare: number;
  noShare: number;
  /** The terms, by kind, with what they mean to the observer while the vote is open. */
  summary: Record<string, number | string>;
  status: Motion['status'];
  /** Why it no longer counts, if void: the company was sold or closed, or the CEO it was about has gone. */
  voidWhy: VoidWhy | null;
  /** Who votes it: the shareholders by shares, or the directors by heads. */
  body: MotionBody;
  /** The day its voting begins: the day it was opened, or the meeting an item of a board waits for. */
  votingFromIso: string;
  /** Whether nobody votes yet: an item of a board that waits for that meeting. */
  waitsForMeeting: boolean;
  /** Whether the Chair has put it off by one meeting: it cannot be put off again. */
  deferred: boolean;
  /** For who sits on the board, of an item that waits for its meeting: most directors already ask for it, so the Chair may not put it off. */
  askedByMost: boolean;
  /** Directors who sit, for an item of a board the observer sits on (or sat on when it closed); null otherwise. */
  seats: number | null;
  /** Heads for and against among them, so far or when it closed; null where `seats` is. */
  heads: { yes: number; no: number } | null;
  /** Seats that vote in the observer's right, their own and those of whoever sits for them; 0 in the assembly. */
  myVotes: number;
  /**
   * Who is likely to be led by what they think of the player, or by how famous the player is, for or against them, as far as the player can tell: while it is open, of
   * those who have not voted, the most inclined first. Only of what the player asks for or is about.
   */
  leanings?: LeanView[];
  /** While it is open, the feud that may come of it for the family of who asks: if who leads the company is sent away; if one is taken against the vote of others; if they vote against, and it is sold all the same. */
  feud?: FeudAheadView & { what: 'dismissal' | 'takeover' | 'against' };
  /** Who has voted otherwise than they would have, for the same reasons. Only if there is somebody. */
  leans?: LeanView[];
  /**
   * How each director has voted so far, in the order of the seats: only while the item
   * is open and only for an observer with a seat there; null otherwise.
   */
  boardVotes: { person: PersonRef; vote: 'yes' | 'no' | null; isChair: boolean; mine: boolean }[] | null;
  /**
   * Approved by the shareholders but not carried out yet: a decision on an independent
   * director takes effect when the vote the board is holding has closed. Only for an
   * observer with a seat on that board: to anybody else it would say that the board votes.
   */
  heldForBoardVote: boolean;
  /**
   * Of a deal of a holding, or a change of a group, that cannot be carried out on every day, since who makes it may not always trade those shares: from when, null if nobody can say;
   * if it may now, until when; and, once it has passed and waits, on which day it lapses. Absent if there is nothing to say.
   */
  dealDay?: { fromIso: string | null; fromIs: 'exact' | 'earliest' | 'latest' | null; lastIso: string | null; untilIso: string | null };
  /** Whether the observer may put the item off now and, if not, why; null unless they chair that board. */
  deferral: { available: boolean; reason: ErrorCode | null } | null;
}

/** The working life of the player, as the player reads it. */
export interface CareerView {
  /** The player. */
  me: PersonName;
  posts: {
    companyId: Id; companyName: string; kind: RoleKind; area: ExecArea | null; sinceIso: string; attention: number; payM: Cents;
    /** What leaving it today would cost them; null for shares, which are not a post. */
    resign: ResignView | null;
  }[];
  attention: number;
  attentionLimit: number;
  /** 1 within the limit; what the player's operative posts are worth beyond it. */
  focus: number;
  /** The five, in the order of `ABILITIES`. */
  abilities: AbilityView[];
  fameStars: number;
  fameRank: number;
  fameTotal: number;
  /** In half stars, year by year; only of the person who is the player now. `abilities` holds the five of that day. */
  history: { dateIso: string; fameStars: number; abilities: number[] }[];
  schooling: Schooling | null;
  /** The course they are following: what they may start instead is the query `courses`. */
  study: StudyView | null;
  /** The courses they have finished, the latest first; never those they left. */
  studied: { courseId: string; ability: Ability | null; sectorId: string | null; dateIso: string }[];
  /** How many times a success or a course has raised how far they may go, out of `RulesView.raises`, and when the last did; null for never. */
  raised: { times: number; lastIso: string } | null;
  /** What their character has done in the last year, or in this one while there is nothing to say of the last: three things at most; null if nothing. */
  traitYear: { year: number; isOver: boolean; lines: TraitLine[] } | null;
  /** Posts that ended and are worth telling, the latest first. */
  pastPosts: PersonView['pastRoles'];
  /** What the player is offered, soonest to expire first. */
  offers: JobOfferView[];
  /** All they have ever led are companies of their own that have not grown: why nobody offers them the lead of another. */
  ledOnlyNewborn: boolean;
  /** They have not led a company, or an area of one, for a year in all: nobody comes to offer them the lead of theirs. */
  offeredNoLead: boolean;
  /** What they have asked for and what they were told, the latest first. */
  applications: ApplicationView[];
  /**
   * What the posts pay a month, before and after tax. `generic`: the salary of the game that comes
   * without a paid post; null while a post pays in its place.
   */
  salaryM: { gross: Cents; net: Cents; generic: Cents | null };
  /** The money they have lent, the first to come back first; and what takes their attention besides posts and studies. */
  loans: LoanView[];
  busy: BusyView[];
  warnings: CareerWarning[];
}

/** A course being followed: leaving it loses `cost` and the lesson. One of `ability` and `sectorId` is null. */
export interface StudyView {
  courseId: string;
  ability: Ability | null;
  sectorId: string | null;
  fromIso: string;
  untilIso: string;
  attention: number;
  cost: Cents;
}

export type { CourseEnd, CourseOffer };

/** With no `block`, `open` says until when they could go on trading and from when they could again; null if nothing would stop them. */
export interface TradesOnceLeftView {
  block: TradingBlockView | null;
  open: { untilIso: string; againIso: string } | null;
}

/** What leaving a post by choice costs. */
export interface ResignView {
  /** Stars of fame, a fraction of one; 0 if nothing. */
  fameLost: number;
  /** Why: they have just come; the company is in trouble. */
  leftEarly: boolean;
  inCrisis: boolean;
  /** Of the shares that came with the post, those they give back. */
  sharesBack: number;
  /** What would become of their trades in its shares; null for a seat, which the page of the company tells. */
  trades: TradesOnceLeftView | null;
}

/** That the player has more to do than anybody can, or an offer about to expire. */
export type CareerWarning = 'overloaded' | 'offerExpiring';

/** Which post, for the interface. */
export interface PostView {
  companyId: Id;
  companyName: string;
  kind: PostRef['kind'];
  area: ExecArea | null;
}

/** What taking a post would change, as `jobPreview` says, and the limit of attention. */
export interface JobPreviewView extends JobPreview {
  limit: number;
}

/** The answer to `jobPreview`: also what the post would pay, whether it may be asked for, and what is known of the race. */
export interface PostPreviewView extends JobPreviewView {
  payM: Cents;
  netM: Cents;
  /** Why they may not ask for it now; null if they may. */
  block: ErrorCode | null;
  /** As in `JobOfferView`. */
  limits: 'window' | 'atRisk' | null;
  rivals: number | null;
  /** How the money of the company looks to them; null if it seems enough for a year. */
  money: MoneySeen | null;
}

export interface JobOfferView extends PostView {
  id: Id;
  /** A month, before and after tax. */
  payM: Cents;
  netM: Cents;
  /** The part of the company that comes with it; 0 for none. */
  sharesPart: number;
  /** The first day on which those shares might be sold if they said yes today; null if there are none. */
  sharesLockedUntilIso: string | null;
  why: JobOffer['why'];
  expiresIso: string;
  daysLeft: number;
  preview: JobPreviewView;
  sectorId: string;
  stage: Stage;
  listed: boolean;
  /** What a post there keeps them from (see `BoardPreviewView`). */
  limits: 'window' | 'atRisk' | null;
  /** How many others would come to it: only for who sits on that board, and so would hear of them; null for the others. */
  rivals: number | null;
  /** How the money of the company looks to them; null if it seems enough for a year. */
  money: MoneySeen | null;
}

export interface ApplicationView extends PostView {
  id: Id;
  sinceIso: string;
  /** The day of the answer; null while the company waits for whoever leads it to go. */
  answersIso: string | null;
  /** If the company has said no, or they have taken it back (`withdrawn`): why, and from when it may be asked again. */
  refused: { why: RefusalWhy | 'withdrawn'; againIso: string } | null;
  /** As in `JobOfferView`; null too for a post that is not free yet, and once refused. */
  rivals: number | null;
  /** As it looks today, which may not be as it did when they asked; null too once refused. */
  money: MoneySeen | null;
}

/** A post a company is known to be looking for somebody for. */
export interface OpenPostView extends PostView {
  sectorId: string;
  stage: Stage;
  listed: boolean;
  /** What it would pay the player a month, before and after tax. */
  payM: Cents;
  netM: Cents;
  /** Why they may not ask for it now; null if they may. */
  block: ErrorCode | null;
  /** As in `JobOfferView`. */
  rivals: number | null;
  /** How the money of the company looks to them; null if it seems enough for a year. */
  money: MoneySeen | null;
}

/** Which posts to list; all of them without it. */
export type OpenPostFilter = PostRef['kind'] | null;

/** A setback that waits for the player: ids and words, never figures. Its texts are in `src/i18n/setbacks.ts`. */
export interface SetbackView {
  id: Id;
  companyId: Id;
  companyName: string;
  def: string;
  area: Ability;
  openedIso: string;
  deadlineIso: string;
  daysLeft: number;
  /** Whom it is about, if it is about one of the executives. */
  executive: PersonRef | null;
  /** In the order in which they are shown, which says nothing of them: `option` is the number to answer with, and that of its words. */
  options: SetbackOptionView[];
  /** The `option` taken for who does not answer. */
  prudent: number;
}

export interface SetbackOptionView {
  option: number;
  /** The trait of the player that opens it to them; left out for a choice that everybody would have. */
  trait?: TraitId;
  risk: RiskWord;
  cost: SureCost;
}

/**
 * The money an option takes however it ends, at the costs of today: at once, and a month for so many
 * months (null: as long as that executive stays). Of what depends on how it ends nothing is said here.
 */
export interface SureCost {
  once: Cents;
  monthly: { amount: Cents; months: number | null }[];
}

/** A company the player leads, and that everybody can see may be overtaken. */
export interface ChallengeView extends ChallengeAnswer {
  companyId: Id;
  companyName: string;
}

/** Somebody who would come to a post, for who has a say in filling it. */
export interface CandidateView {
  person: PersonRef;
  age: number;
  /** The one that post asks for. */
  ability: AbilityView;
  payM: Cents;
  /** The part they ask for besides, out of the player's own: there only for an executive of a small company of the player's who is to lead it, and to be said by the command as `payM` is. */
  sharesPermille?: number;
  /** The player has bargained with them, and this is what they have come to: it holds until `TalksView.untilIso`. */
  isAgreed?: true;
  /** Where they work now, if anywhere. */
  post: { kind: RoleKind; companyId: Id; companyName: string } | null;
  /** What the player knows of their character; left out if nothing. */
  traits?: TraitId[];
}

/** Among whom the player looks: those they know, or all who work or look for a post. */
export type SoughtAmong = 'known' | 'market';
/** Best first by what they can do, as the player sees it; least first by what they ask; and most first by what they think of the player. */
export type SoughtSort = 'ability' | 'pay' | 'opinion';

export interface SoughtQuery {
  post: SoughtPost;
  among: SoughtAmong;
  /** Part of a name, whatever its capitals and accents; empty for everybody. */
  name: string;
  sort: SoughtSort;
  onlyComing: boolean;
  offset: number;
  limit: number;
}

/** What would change their mind, each by itself: a friend they are not yet, or a player with so many stars of fame. Neither if nothing the player does would. */
export interface WhatWouldDo { friend?: true; fameStars?: number; /** The two together, with those stars: there only if neither alone would do. */ together?: number; /** But for how the two are, as far as the player knows, a friendship between them is rare. */ isRare?: true }

export type SoughtAnswerView =
  /** `leaves`: the post they would leave that day, to come; `seats`: on how many boards they would give up their place, for want of time. `isEarly`: a relative for whom it is too high. */
  | { comes: true; leaves: CandidateView['post']; seats: number; isEarly?: true; /** They wished for another life, and will keep it in mind. */ isUnwanted?: true }
  /** `house`: theirs, where it is that which is at feud with that of the player. */
  | { comes: false; why: WhyNot; unless: WhatWouldDo; house?: { familyId: Id; name: string } };

/** Somebody the player has found: what they ask is what the command has to say, also of who says no. */
export interface SoughtView extends CandidateView {
  /** Of a company to be founded, or out of the player's own part of one that is still small, which they are to lead; 0 for any other post. */
  sharesPermille: number;
  /** As far as the player may know; null for who has never met them. */
  opinion: number | null;
  tie: Tie | 'relative' | null;
  answer: SoughtAnswerView;
  /** The great family they are of, for whoever has its surname and is not of it stands beside them. Not that of the player. */
  house?: { familyId: Id; name: string };
  /** They would come for nothing, neither pay nor shares: a relative, to lead what is still an idea. */
  asksNothing?: true;
  /** Of who is to lend their face to a company: how known they are and by how many followed, how much they are believed, how well they go with it, and what they may be expected to bring in a year. */
  face?: { popularity: number; followers: number; belief: Belief; fit: Fit; more: Brings; /** What would be left of that to the company, in cents, before they are paid. */ left: Brings };
  /** Of a relative who would be in the advertising of a company of the player's: the other shareholders vote on it. */
  isVoted?: true;
}

/** `total`: how many there are for what was asked; `coming`: how many of them would come. */
export interface SoughtPage {
  total: number;
  coming: number;
  /** How they come to the post: from that very day, or if the board or the shareholders vote for them. */
  road: 'atOnce' | 'vote';
  rows: SoughtView[];
}

export interface DecisionsView {
  /** Votes of the shareholders in the player's companies, voted or not; soonest deadline first. */
  open: MotionView[];
  /** Items of the boards where the player has a seat, being voted or waiting for a meeting; soonest voting first. */
  board: MotionView[];
  /** What the player has asked boards they do not sit on to discuss, still waiting; soonest meeting first. */
  asked: AskedView[];
  /** What the boards of the companies where they have a post have on the agenda and they have no vote on, soonest first; none of `asked`. */
  agenda: AgendaView[];
  /** Closed in the last 90 days, of both bodies, newest first. */
  recent: MotionView[];
  /** Open rounds in the player's companies to which they have not subscribed, soonest to close first. */
  rounds: RoundView[];
  /** What has happened in the companies they lead or work in and waits for their choice, soonest deadline first. */
  setbacks: SetbackView[];
  /** The companies they lead that may be overtaken, by ascending id: how much to spend against it. */
  challenges: ChallengeView[];
  /** The prices that the other half of a holding has named to them, soonest to end first: they buy or sell. Absent if there are none. */
  buyouts?: { companyId: Id; companyName: string; by: HolderRef; pricePerShare: Cents; untilIso: string; daysLeft: number }[];
  /** What has happened in their life and waits for their choice. */
  life: LifeCardView[];
  /** Whether time stops when a decision reaches the player, and from which stake. */
  autoPauseOnDecision: boolean;
  /** Whether it does for an offer of work. */
  pauseOnOffers: boolean;
  /** Whether it does for what happens in their life. */
  pauseOnLife: boolean;
  pauseThreshold: number;
}

export interface LifeCardView {
  id: Id;
  /** `LifeCardDef.id`: its words are `lifeCardText(defId, { person, company: company?.name ?? null })`. */
  defId: string;
  /** What part of life it is about. */
  theme: LifeTheme;
  person: LifePerson | null;
  /** What that person is to the player; null for nothing of these, and for a card about nobody. */
  tie: Tie | 'parent' | 'courted' | 'spouse' | 'child' | 'relative' | null;
  /** Which relative, where they are one. */
  relation: Relation | null;
  /** `isReal`: it has a real name, and nothing may be said of what it wants or thinks (R324). */
  company: { id: Id; name: string; isReal?: true } | null;
  /** Of a company that would pay for the player's face: what it offers, until when, and what it would do to how much they are believed. */
  offer?: FaceOfferView;
  /** Of what is said of the player: what it is about, how much it takes from them, in a word, and whether more is said than what is true. */
  fact?: SaidView;
  openedIso: string;
  deadlineIso: string;
  daysLeft: number;
  /** In the order in which they are shown, which says nothing of them; only those open to the player. */
  options: LifeOptionView[];
  /** The option taken for who does not answer in time: always among those open. */
  prudent: number;
}

/** What it is that people talk about: `about`, where one may go and see, of whom or what it names; absent for who is not known any more. */
export interface SaidAbout { kind: PublicFactKind; name: string; companyName?: string; about?: { kind: 'person' | 'company' | 'house'; id: Id }; isBeyond?: true }
/** Before it is answered: when it happened, how much it weighs in a word, and what it takes from who says nothing. */
export interface SaidView extends SaidAbout { dateIso: string; weight: 'little' | 'some' | 'much'; cost: SaidCost }
/** `followers`: so many leave; `companies`: those that lose customers for so many `months`; `mayLeave`: how many of others that pay for their face may let them go, if it is answered badly. */
export interface SaidCost { followers: number; companies: { id: Id; name: string }[]; months: number; mayLeave: number }
/** Customers that a company loses for what is said of somebody: that part of its sales, more each month, until that day. */
export interface SaidLoss { lostM: number; untilIso: string }
/** What is said of who is played (of `PublicLifeView`): since when; the card it is answered on (of `DecisionsView.life`), while it waits; how it was answered; and what it does to companies today, however it was answered. */
export interface TalkView {
  what: SaidAbout;
  sinceIso: string;
  cardId: Id | null;
  answered: { how: AnswerHow; went: 'good' | 'bad'; dateIso: string; /** Followers who left for it. */ lost: number; /** The companies that have ended their contract for it. */ ended: { id: Id; name: string; isReal?: true }[] } | null;
  companies: (SaidLoss & { id: Id; name: string })[];
}
/** What is said of somebody that weighs on a company of the player's: of the player themself (`who` null), or of who is in its advertising, whose contract there still is or not (`isThere`), and then what the entry of the log says of it (`told`). `loss` null where it has none, or it is not known yet: of the player there is one only where it loses, or may. */
export interface CompanySaidView { who: PersonRef | null; sinceIso: string; loss: SaidLoss | null; isThere: boolean; told?: NewsView['data']; /** From when its shares may be traded again, for all that is known of this; null if they may, or where it has no day of its own. */ tradesIso: string | null; /** Of the player, who has not answered yet: until then they may not be traded. */ waits?: true; /** `who` null: of who was played before the player, and not of them. */ isBefore?: true }

export interface LifeOptionView {
  /** The number to answer with, and that of its words. */
  option: number;
  /** The trait of the player that opens it; null for one that is open to all. */
  trait: TraitId | null;
  risk: RiskWord | 'sure';
  /** What it costs however it ends, or what is lent and for how many months: what is shown is what is paid. */
  money: { how: 'spend' | 'lend'; amount: Cents; months: number | null } | null;
  attention: { points: number; months: number } | null;
  /** Of an answer to what is said of them: which, and so many times what silence takes, if it goes well and if it goes badly; `bad` null where it can go in one way alone. */
  answer?: { how: AnswerHow; good: number; bad: number | null };
  /** What else it surely does, however it ends, that has a price or cannot be taken back; how much is never told. */
  stakes: LifeStake[];
  /** They have not that much. */
  block: 'insufficientCash' | null;
}

/** Money the player has lent: not among what they are worth. `person` is null if the world does not know who has it. */
export interface LoanView { defId: string; option: number; person: LifePerson | null; companyName: string | null; sum: Cents; sinceIso: string; endIso: string }

/** What takes their attention besides posts and studies, and until when; `defId` is null for something they have asked of `person`. */
export interface BusyView { points: number; untilIso: string; defId: string | null; person: LifePerson | null }

/** What somebody thinks of the player; the reasons add up to `value`, the weightiest first. A reason without a date is no fact, but who the two are. */
export interface OpinionView {
  value: number;
  tie: { tie: Tie; sinceIso: string; teaches: Ability | null } | null;
  reasons: { kind: NoteKind | 'character' | 'fame' | 'kin'; value: number; dateIso: string | null; companyName: string | null; /** Of an `event`, whose title says what it was. */ cardId: string | null }[];
}

/** As in `Gesture` (gestures.ts), with the name of who would introduce the player. */
export interface GestureView extends Omit<Gesture, 'via'> {
  via: PersonName | null;
  /** With `askedLately`: from which day on they may be asked again. */
  againIso?: string;
  /** Of lessons, what they have to think of the player at least, where they do not as far as the player can tell. */
  needs?: number;
  /** Of time together: how near it is to make a friend of them; left out of who is one already or can be none. */
  friendship?: Friendship;
}
/** `esteem`: they will think worse of the player; `talk`: it moves the fame of the player; `trait`: it changes their character for good; `ends`: what the two are to each other is over. */
export type LifeStake = 'esteem' | 'fame' | 'talk' | 'trait' | 'ends' | 'rival' | 'mayRival' | 'mayFeud' | 'mayAlly' | 'mayPeace';
/** What something in their life has really changed: `by` above zero for more; `close`: between them and who they court or are married to. In points of opinion, and in hundredths of a star of fame or of an ability. Of public life: so many `followers`; `known`, hundredths of a star of popularity; `belief`, hundredths of how much people believe them. */
export type LifeChange = { what: 'esteem' | 'fame' | 'close' | 'followers' | 'known' | 'belief'; by: number } | { what: 'learn'; ability: Ability; by: number } | { what: 'trait'; trait: TraitId }
  /** They could not think better of the player than they did. */
  | { what: 'full' };

export type PeopleGroup = 'all' | 'friends' | 'rivals' | 'mentors' | 'colleagues' | 'contacts' | 'family';
export type PeopleSort = 'opinion' | 'name' | 'known';

/** Whom the player knows, living. */
export interface PeopleView {
  total: number;
  /** How many of each group. */
  counts: Record<PeopleGroup, number>;
  rows: {
    person: PersonRef; age: number; post: CandidateView['post'];
    /** Null for who has no opinion of the player yet. */
    opinion: number | null;
    /** The first reason, as in `OpinionView`; null without any. */
    reason: OpinionView['reasons'][number] | null;
    tie: Tie | 'relative' | 'partnerInBusiness' | null;
    /** The day they met; null for who had known their family since before the game began. */
    metIso: string | null;
  }[];
}

/** Who bears a name from a file of the player's: it never changes during a game. */
export interface IdentitiesView {
  packId: string;
  title: string;
  /** By company with a real name, alive or not, the key of its logo in the file, if it has one there. */
  logos: Record<Id, string | null>;
}

/** What draws the marks of companies: those that work with an id above the one asked for, ended ones included, by ascending id, and then every holding, whose ids are above all of them. */
export interface MarksView {
  seed: number;
  /** The ids of the sectors, and then `HOLDING_SECTOR`: `sector` below is a place in this list. */
  sectors: string[];
  /** `logo` only where the player has given it one. */
  companies: [id: Id, sector: number, name: string, logo?: SavedShape][];
}

// ---- The family of the player (views/family.ts)

/** How close two are, for all that can be felt of it: never a number. */
export type Closeness = 'cold' | 'distant' | 'close' | 'inLove';
/** What they would say to a proposal today. */
export type WeddingAnswer = 'yes' | 'soon' | 'no';

/** Somebody the player may meet in a place this quarter. `id` is null for who the world does not know until they are chosen; then `look` and the rest are what they will be. */
export interface PartnerOffer {
  index: number;
  id: Id | null;
  firstName: string;
  lastName: string;
  sex: 'm' | 'f';
  birthDay: Day;
  look: Look;
  /** What can be seen of their character at first sight. */
  traits: TraitId[];
  cost: Cents;
}
/** Of somebody who is of another great family than the player's: which, and what a wedding does between the two, and a separation. See `weddingTieOf`. */
export interface WeddingTieView extends WeddingTie { name: string; prestige: number }
/** `quarter` goes back with the choice. */
export interface PartnersView { quarter: Day; untilIso: string; offers: (PartnerOffer & { house?: WeddingTieView; age: number; block: FamilyBlock | 'insufficientCash' | null })[] }

export interface WeddingTerms { cost: Cents; answer: WeddingAnswer; block: FamilyBlock | null }

/**
 * What the player has grown by since the wedding, for all they can tell, never below nothing; what of it goes to the other, how much of that in cash; and the shares that make up the rest,
 * in the order in which they go if the player does not say. `released`: money promised to offers and rounds that has to be taken back first; absent if none.
 */
export interface SeparationTerms {
  grown: Cents;
  settlement: Cents;
  cash: Cents;
  released?: Cents;
  shares: { companyId: Id; shares: number; value: Cents }[];
}

export interface CourtGestureView { gesture: CourtGesture; cost: Cents; attention: number; block: 'enoughThisMonth' | 'insufficientCash' | null }

/** Who the player courts, or is married to. */
export interface CoupleView {
  person: LifePerson;
  age: number;
  sinceIso: string;
  closeness: Closeness;
  gestures: CourtGestureView[];
  /** Absent for who is of no great family. */
  house?: WeddingTieView;
}
export interface CourtshipView extends CoupleView { hasProposed: boolean; wedding: WeddingTerms }
export interface SpouseView extends CoupleView {
  /** What they have, as on their card (`PersonView.wealth`). */
  worth: Estimate;
  /** They have said that they think of leaving, and when they do if nothing changes. */
  coldUntilIso: string | null;
  /** `esteem`: what being left takes from what they think of the player. */
  separation: Omit<SeparationTerms, 'shares'> & { esteem: number; /** They have children together. */ hasChildren: boolean; shares: { companyId: Id; companyName: string; shares: number; value: Cents }[] };
}

export interface ChildOffer { index: number; firstName: string; sex: 'm' | 'f'; birthDay: Day; look: Look; cost: Cents }
export interface AdoptionView { year: number; block: FamilyBlock | 'insufficientCash' | null; offers: (ChildOffer & { age: number })[] }

export interface SchoolOffer { school: SchoolId; costY: Cents }
/** `years` from the day they are of age; `cost` is all of it, paid at once. `isWished`: it is what they would like to study, and they are glad of it; of any other they are not. */
export interface StudiesOffer { level: SchoolLevel; field: Ability; years: number; cost: Cents; isWished?: true }
export interface MentorOffer { mentorId: Id; ability: Ability }

/** What a child likes to do, for all that can be seen of it: never what they are good at. The words are in the interface (src/i18n/familyPage.ts). */
export type ChildWord = 'careful' | 'sociable' | 'curious' | 'handy' | 'leader';
/** `relation`: `self` of who is played before they are grown; a brother or a sister, or whatever else they are, of who was brought up by who was played before. */
export interface ChildView {
  person: LifePerson;
  relation: Relation | 'self';
  age: number;
  /** Null where nobody else is known. */
  otherParent: LifePerson | null;
  words: ChildWord[];
  /** Whether they live with the player: until they are of age or have finished studying, and for some years more unless they marry or have gone to live by themselves. */
  isHome: boolean;
  spouse: LifePerson | null;
  /** Their first post, at the head of a company or of an area of one, or on a board. */
  post: { companyId: Id; companyName: string; kind: RoleKind; area: ExecArea | null } | null;
  /** Of their character all that has formed and shows: nobody has to discover their own children. */
  traits: TraitId[];
  /** From the age at which it can be told, as a range like anybody's; null before. */
  abilities: AbilityView[] | null;
  upbringing: {
    school: SchoolId;
    /** Null while they are of no age for one; `fromIso` is then the day on which the first begins, once it has been asked which. */
    sinceIso: string | null;
    fromIso: string | null;
    /** Whose money pays for it, or would for a dearer one: that of who is played, or what a brother or a sister was left. */
    pays: 'you' | 'them';
    mentor: LifePerson | null;
    studies: { level: SchoolLevel; field: Ability; untilIso: string } | null;
    schools: SchoolOffer[];
    studiesOffers: StudiesOffer[];
    mentors: (MentorOffer & { person: LifePerson })[];
    /** They are of an age for somebody who teaches them, be there anybody or not. */
    mayHaveMentor: boolean;
  } | null;
}

/**
 * What is felt, never how it ends nor when. `care` only of a serious illness at home, the one thing care may be paid for; it says what it buys, which is always something true (R196):
 * `time`, of the player, who heals sooner and has back part of the attention (`attention`, by level); `odds`, of anybody else, for whom every month of it counts in how it ends.
 */
export interface ConditionView {
  condition: ConditionId;
  sinceIso: string;
  attention: number;
  care: { level: Care; costsM: [Cents, Cents, Cents]; buys: 'both' | 'odds'; attention: [number, number, number] | null } | null;
  /** Of a serious illness of the player: that to have no more than so many points to do heals it sooner too, for nothing; and whether it is so today. */
  rest: { upTo: number; isResting: boolean } | null;
}

/** A post the player may put a grown relative in. `isEarly`: it is too high for them yet, with what that brings. */
export interface PlaceOffer { post: PostRef; payM: Cents; isEarly: boolean; /** The decision is not theirs alone: the shareholders vote it. */ isVoted: boolean; /** They wished for another life, and will hold it against the player. */ isUnwanted?: true }
/** `tooGoodFor`: the posts the player could name them for, in companies that are not good enough for them to come, as for anybody: the page says so. */
export interface PlacesView { person: LifePerson; block: FamilyBlock | null; offers: (PlaceOffer & { companyName: string })[]; tooGoodFor: { post: PostRef; companyName: string }[] }

/** A day of the family that one remembers. */
export interface GreatDayView {
  /** The entry of the log that tells it. */
  newsId: Id;
  kind: GreatDayKind;
  dateIso: string;
  /** Who has died, was born, or has married: the child, or who the player has married. */
  person: LifePerson;
  /** Who the child has married; the other parent of the player's child; the parent of the grandchild. Null where there is nobody, or nobody remembered. */
  other: LifePerson | null;
  /** What `person` is to the player; `courted` only of a death; `self` of the day their family has become a great one. */
  relation: Relation | 'courted' | 'self';
  /** Of a wedding that has made allies of their family and another; and of the day their own has become great, that one. */
  house?: { familyId: Id; name: string };
  /** Of a wedding that has: for how many years the alliance outlives it. */
  allianceYears?: number;
  /** What has made theirs a great one. */
  why?: 'rich' | 'name';
  /** Of a death. */
  age: number | null;
  /** Of a birth. */
  how: 'born' | 'adopted' | null;
}

/** Whether descendants may be found, how many and of what ages; and whether without them the family ends with who is played. */
export interface ArrivalsView { most: number; ages: [number, number]; wouldEnd: boolean }
/** `mine`: it is about the player. */
export interface FamilyAskView { kind: FamilyAskKind; person: LifePerson; sinceIso: string; /** Null for `heirs`. */ untilIso: string | null; mine?: true }

/** The page of the family. Null fields are of what there is not; the whole is null where family does not count: in a game begun before characters, until the player has one. */
export interface FamilyView {
  name: string;
  courtship: CourtshipView | null;
  spouse: SpouseView | null;
  /** The youngest last; those of age too, with no `upbringing` once they study no more. */
  children: ChildView[];
  /** Who else grows up in the care of who is played: themself, not of age yet, and those that who was played before brought up. */
  wards: ChildView[];
  /** Who was found to come from the player, in a game of before: grown, and on their own. */
  found: ChildView[];
  /** Whether they want a child with who they are married to, and why they may not. */
  child: { wants: boolean; /** Since when; whether one is on its way nobody can tell. */ wishedIso: string | null; block: FamilyBlock | null };
  /** The player's own health, and that of who lives with them where it is known. */
  health: { person: LifePerson; /** Null for the player. */ relation: Relation | null; conditions: ConditionView[] }[];
  /** What living costs a month, part by part. */
  costs: { own: Cents; spouse: Cents; children: Cents; schools: Cents; care: Cents; house: Cents; profile: Cents; total: Cents };
  /** What comes in each month for the work of the player, net. */
  incomeM: Cents;
  asks: FamilyAskView[];
  /** Those of the last days, the newest first. */
  greatDays: GreatDayView[];
  arrivals: ArrivalsView | null;
}

/** A node of the tree: `relation` is what they are to the player, null for a stranger; `hasMore`: there are relatives of theirs that are not in the answer. */
export interface TreeNode {
  id: Id;
  name: string;
  sex: 'm' | 'f';
  /** Null for who has the name of a real person. */
  bornYear: number | null;
  diedYear: number | null;
  relation: Relation | 'self' | null;
  /** Up from the person asked about, above zero; down, below. */
  generation: number;
  parents: Id[];
  partners: Id[];
  hasMore: boolean;
}
export interface TreeView { rootId: Id; nodes: TreeNode[] }

// ---- Groups (views/group.ts)

/** A company of a group, as the page «Gruppo» draws it. Whoever asks reads of each no more than they can tell of any company. */
export interface GroupNode {
  id: Id;
  name: string;
  isHolding: boolean;
  /** Of one that works; null for a holding. */
  sectorId: string | null;
  /** 0 for the top; the longest way down to it. */
  level: number;
  /** What part of its votes who is at the top decides on, and what part of its money comes to them, 0..1. */
  votes: number;
  money: number;
  /** What part of its money comes to whoever asks, by all the ways there are to it, those outside the group too; 0 for whoever has none. */
  mine: number;
  /** Who decides for it, a person or a fund; null if nobody has more than half, or its holders disagree. `isMine`: it is whoever asks. */
  decides: HolderRef | null;
  isMine: boolean;
  /** Who has a part of it from outside the group, largest first: who is at the top is among those of the first holding. */
  others: (HolderRef & { part: number })[];
  /** Of all of it: for a holding what it goes for, and what there is under it. */
  value: Estimate;
  through: Estimate | null;
  /** What is in its cash; null for who may not read its accounts. */
  cash: Estimate | null;
  /** What it has paid all its holders in the last twelve months; null for who may not read its accounts. */
  dividendY: Cents | null;
  /** Of a euro that it pays out, what is left to whoever asks once every level has paid its tax, and they theirs, 0..1. */
  arrives: number;
  /** What it costs a year for being a holding, by itself and for the companies under it; null for one that works. */
  costY: Cents | null;
  listed: boolean;
  /** Since when nobody decides for it; null if somebody does. */
  blockedSinceIso: string | null;
}
/** So many shares, which are that part of all. */
export interface GroupLink { ownerId: Id; companyId: Id; shares: number; part: number }
/**
 * The group a company is of: from its highest holding down, whoever has it. `voice`: who decides for all of it; null if nobody does. Nodes by level and then id, with
 * `rootId` first; links by owner and then company.
 */
export interface GroupView { voice: HolderRef | null; /** Who asks, if they play. */ meId: Id | null; rootId: Id; nodes: GroupNode[]; links: GroupLink[] }

/** Whoever may have shares; `kind`: a person, a fund, a company or the public. */
export interface HolderRef { id: Id; name: string; kind: string }
/** One way in which somebody at the top, a person, a fund or the public, has a part of a company through holdings: from them down, the company left out. */
export interface OwnerPath { path: HolderRef[]; part: number }

/** What the page of a holding has besides that of any company; amounts are null for who may not read its accounts. */
export interface HoldingView {
  /** Whether the player decides for it. */
  isMine: boolean;
  /** Nobody decides for it until its holders have voted for who leads it: none has more than half, and who leads it has neither the largest part nor their vote. */
  isHeadless: boolean;
  /** Whether nobody else has a part of it, at any level above. */
  isAlone: boolean;
  through: Estimate;
  /** What all of it is worth to the player: who could dissolve it alone has what is in it, and not what it would go for. Null if they have no shares of it. */
  worthToMe: Estimate | null;
  /** By how much it goes for less than that, 0..1, and what makes it so: parts that add up to it, but for the most it may be. */
  discount: { total: number; levels: number; minority: number; noDividend: number; base: number };
  owned: { companyId: Id; name: string; isHolding: boolean; shares: number; part: number; value: Estimate; cost: Cents | null }[];
  costY: Cents | null;
  /** What was put in and may come back untaxed, once there are no more profits. */
  paidIn: Cents | null;
  taxPaid: Cents | null;
  lastPaidOutIso: string | null;
  blockedSinceIso: string | null;
  buyout: { by: HolderRef; to: HolderRef; pricePerShare: Cents; untilIso: string; mine: 'asked' | 'answers' | null; /** How many each has. */ sharesBy: number; sharesTo: number } | null;
  /** On what terms they may put more money of their own in it; null for who has none of it. */
  addMoney: AddMoneyTerms | null;
  /** It has money for a few months only, for who has to think of it: on that day it has to sell, or fails (`sells`). What it lacks to last a year, and which of its companies the player may have pay a dividend today. */
  red: { owed: Cents; forYear: Cents; sells: boolean; dayIso: string; dividendFrom: { companyId: Id; name: string }[] } | null;
  /** From which price for a share up whoever is asked in a quarrel, and will not or cannot buy, sells. */
  sellsFrom: Cents;
  /** The holdings that have a part of it; and those with which it may be made one: not itself, nor any that is above it or under it. */
  over: { holdingId: Id; name: string }[];
  mergeWith: { holdingId: Id; name: string }[];
  /** What going public would do: the part of it that would go to the market, what part of its money would be the player's before and after, and whether they would still decide. Null if it is listed. */
  ifListed: { float: number; before: number; after: number; staysMine: boolean; hasPrivate: boolean } | null;
  /** What the player may do with it, and why not. */
  deeds: Record<HoldingDeed, ErrorCode | null>;
}

/** Somebody who may be asked to put their shares of a company in a holding of the player's. */
export interface JoinerView { person: PersonName; isRelative: boolean; companyId: Id; companyName: string; shares: number; part: number; value: Estimate }

/** With whose money the player may buy and sell besides their own: the holdings they decide for, the highest first. */
export interface ViaOption { holdingId: Id; name: string; cash: Cents; /** From how much its board must say yes; null if nobody else is in it. */ boardFrom: Cents | null }

/**
 * Why a holding pays that much on what it gains by selling shares of a company: `low` where they are an owner's, at least `leastPart` of it and for a year (`lasting`), and `high`, as
 * a person, where it has less (`small`) or has not had them for so long (`young`): then from that day it will be `low`.
 */
export interface SaleTaxView { why: 'lasting' | 'small' | 'young'; fromIso: string | null; low: number; high: number; leastPart: number }

/**
 * What a holding would pay its holders today, by the very function that does: in all, and to the player and to their holdings that have it, each with the tax and what is left of it;
 * `keeps`: what stays in its cash. Null where there is nothing to pay.
 */
export interface PayOutView { total: Cents; keeps: Cents; to: { id: Id; name: string; isMe: boolean; gross: Cents; tax: Cents; net: Cents }[] }

/** What there is to know to buy and sell shares of a company with the money of a holding: in the place of what the page of the company says of the player. */
export interface ActingView {
  via: ViaOption;
  position: PositionView;
  openRound: RoundView | null;
  /** On a gain, if it sold today, and why so much. */
  taxRate: number;
  saleTax: SaleTaxView;
  /** Why it may not have shares of that company at all; null if it may. */
  block: ErrorCode | null;
  /** The first day on which the player may sell it shares of that company again, or have some from it, if they went the other way less than two years ago. */
  backIn?: string;
  backOut?: string;
  /** The others in the holding are asked for any new share of the company, however few: the player decides for it too. */
  asksForNew?: true;
}

/** What the player is shown before they found a holding. */
export interface HoldingTermsView {
  /** The holding under which it is to be born, if one was asked for: the companies are then of what it has. `isShared`: others are in it, and must say yes first; nothing can be put in till then. */
  mother: { id: Id; name: string; isShared: boolean } | null;
  cost: Cents;
  /** A year, with the companies chosen: for itself and for each. */
  costY: Cents;
  perCompanyY: Cents;
  /** With no company in it: each that goes in asks for `perCompanyY` more. */
  leastCapital: Cents;
  attention: number;
  maxLevels: number;
  /** The part that each level leaves in tax of the dividends that reach it. */
  dividendTax: number;
  /** The same of what it gains by selling, if it has at least that part of a company and has had it for a year; and what a person pays of either. */
  saleTax: number;
  leastPart: number;
  personTax: number;
  /** What the player has in cash. */
  cash: Cents;
  /** What they have and may put in it, or why not; `perShare` is the middle of what anybody can tell, `part` how much of the company the shares are and `cost` what they were paid. */
  companies: { companyId: Id; name: string; isHolding: boolean; shares: number; part: number; perShare: Cents; cost: Cents; block: ErrorCode | null }[];
  /** By how much a holding goes for less than what there is in it: with one level and nothing against it, and at the most. */
  discount: { least: number; most: number };
}

/** The commands that change a group, and may be asked about beforehand. */
export type GroupChangeCommand = ReshapeCommand | Extract<PartnerCommand, { c: 'askToJoin' }>;

/** The group before and after what the player is about to do, and what it costs: nothing is done by asking. */
export interface GroupPreview {
  refusal: ErrorCode | null;
  /** All the groups of the player, as they are and as they would be; none after if it cannot be done. */
  before: GroupView[];
  after: GroupView[] | null;
  /** The terms to be confirmed: `newShares` of `contribute` and of `askToJoin`. */
  newShares: number | null;
  /** What comes to the player in cash, or goes if below zero, before tax and fees. */
  cash: Cents;
  fees: Cents;
  /** To close one below zero that nobody above can pay for: what the player puts in the holding right above first. To be sent back with the command. */
  topUp: { holdingId: Id; name: string; amount: Cents } | null;
  /** Due now, by the player and their holdings. */
  tax: Cents;
  /** Tax put off, which stays on the shares. */
  taxPutOff: Cents;
  /** As in `MotionView`: from when it could be carried out, if not on every day until the vote is over. Also where it may not be asked for today. Absent if there is nothing to say. */
  dealDay?: NonNullable<MotionView['dealDay']>;
  /** Of `dealtLately`: the first day on which those shares may go that way. */
  backIso?: string;
  worthBefore: Estimate;
  worthAfter: Estimate;
  /** The companies of which the player comes to have more or fewer shares in person: what they give, and what they are given in their own hands. */
  hands: { companyId: Id; name: string; before: number; after: number; /** All its shares, before and after. */ whole: number; wholeAfter: number }[];
  /** The holdings that are theirs alone today, and would not be: from that day the others count. `hasBoard`: a board would decide on capital, dividends and pay. */
  opened: { holdingId: Id; name: string; hasBoard: boolean }[];
  /** The holdings whose others must say yes besides the player, in the order in which they are asked. `both`: two thirds of all, and more than half of those that are not who decides. */
  asks: { holdingId: Id; name: string; rule: 'twoThirds' | 'both' }[];
}

// ---- What one leaves (views/estate.ts)

/** A company by its name, which may be of one that is no more. */
export interface CompanyRef { id: Id; name: string }

/** What one of the heirs would have today. `part`: of all there is, before the tax, 0..1. */
export interface HeirView {
  person: LifePerson;
  relation: Relation;
  /** Not of age: they would own, and somebody they send would sit. */
  isMinor: boolean;
  part: number;
  /** Less `debt`, what is owed with it. */
  value: Cents;
  debt: Cents;
  tax: Cents;
  cash: Cents;
  shares: (CompanyRef & { shares: number; part: number })[];
  /** How they would take it, by what the player can tell of them: as much as the others, less, or so much less that they would hold it against who has more. */
  takes: 'well' | 'less' | 'badly';
}
/** Who decides in a company, or a holding, of which the player has shares: now, and once these are divided; `isMine`: by the shares of the heir who is offered first. Null for nobody: a holding would be blocked. */
export interface RuleAfter {
  company: CompanyRef;
  isHolding: boolean;
  /** What the player's shares are worth for the tax, and what part of the company they are, 0..1. */
  value: Cents;
  part: number;
  /** How many companies there are under a holding, at every level: they are not divided, for it is the holding that is. 0 for one that works. */
  inside: number;
  now: HolderRef | null;
  after: HolderRef | null;
  /** Whether they would have more than half of it, and not only lead it with as much as anybody else has. */
  isSure: boolean;
  isMine: boolean;
}

/**
 * What somebody still has to pay of the taxes on what they were left, against what there is to pay it with (`taxNeedOf`, estateTax.ts). `part`: within a year; `parts`: in how many years at most; `cash`: what is
 * there today; `earnedY`: what the shares they have paid out in the last year, after tax; `shortIso`: the first day on which the cash is not enough, null if it always is. What they live on is not counted.
 */
export interface TaxDueView { fromId: Id; from: LifePerson | null; left: Cents; parts: number; nextIso: string }
/** `dues`: one for each of those taxes, that of the day it is asked about first. */
export interface TaxNeedView { dues: TaxDueView[]; left: Cents; part: Cents; parts: number; cash: Cents; earnedY: Cents; shortIso: string | null }
/** A company or a holding for which somebody decides, and what would come to them if it paid out all it could, after tax. */
export interface CashWay { company: CompanyRef; most: Cents }

/** What retiring would come to today, who may go on, the first offered first, and what would be found by that one, or by the one asked about (query `retirement` [heirId]). */
export interface RetirementView { keeps: Cents; tax: Cents; heirs: Id[]; day: HeirDayView }

/** What there is today of what the player leaves and of what they owe, with nothing worked out (query `estateNow`). */
export interface EstateNowView {
  /** All the cash there is. */
  cash: Cents;
  /** What they have shares of; `isMine`: they decide for it. */
  held: { company: CompanyRef; isHolding: boolean; part: number; isMine: boolean }[];
  /** Whom something may be left to, or given, the nearest first; who may be the heir is among them. */
  relatives: { person: LifePerson; relation: Relation; age: number }[];
  /** That of today; null for none. */
  will: (Omit<Will, 'day'> & { writtenIso: string }) | null;
  isOfAge: boolean;
  retirement: { block: ErrorCode | null; fromAge: number };
  /** The tax on what each heir has, or is given: nothing up to `exempt`, and `rate` of what is above. */
  taxRule: { exempt: Cents; rate: number };
  /** `countYears`: for how long they count again in the tax; `answerYears`: for how long who has had them answers for the debts of the player. */
  gifts: { left: number; countYears: number; answerYears: number; made: { to: LifePerson | null; iso: string; company: CompanyRef | null; value: Cents; tax: Cents }[] };
  /** What the player has still to pay of the tax on what others have left them (`payTaxDue` [fromId]). */
  due: TaxDueView[];
  /** All of that against what they have; null if they owe nothing. */
  need: TaxNeedView | null;
  /** Where the player could have money paid to them today, the most first. */
  ways: CashWay[];
  /** With nobody to go on as: the family would end with the player. */
  isLast: boolean;
  pacts: PactView[];
  /** For how long one is made. */
  pactYears: number;
  /** Whether descendants may be found, how many and of what ages: of an old game, until they have been. */
  arrivals: ArrivalsView | null;
}
/** And what would come of it all, with the will there is or with one that is being written: it is worked out on a copy of the world (query `estate` [will], where null is with none). */
export interface EstateView extends EstateNowView {
  total: Cents;
  /** Of the whole; and in how many years, if not at once. */
  tax: Cents;
  taxYears: number;
  /** The first is who is offered first to go on as. Empty: the dynasty would end. */
  heirs: HeirView[];
  /** Who would hold it against who has more, whoever has nothing included. */
  slighted: Id[];
  rules: RuleAfter[];
  /** Why the will as asked could not be written, and then the rest is of that of today; null if it could. */
  block: ErrorCode | null;
  /** The same as `need`, of each heir who would have a part of it to pay later, as they would be that day. */
  needs: (TaxNeedView & { personId: Id })[];
  /** What a pact would do for whoever goes on first, with the relatives there would be. */
  heirPacts: PactWay[];
  /** Who has what the will does not say, where nobody has it by the rule; null if there is nothing like that. */
  omitted: LifePerson | null;
}
/** What a gift would cost, or why it may not be made (query `gift` [to, companyId, amount]). */
export interface GiftTerms { value: Cents; tax: Cents; block: ErrorCode | null }

export interface PactView {
  id: Id;
  company: CompanyRef;
  lead: LifePerson;
  members: (LifePerson & { part: number })[];
  sinceIso: string;
  untilIso: string;
  /** What part of the votes they have together, 0..1. */
  part: number;
}
/** Who could be in a pact on the company with the player, and whether they would (query `pact` [companyId]). */
export interface PactOffer { person: LifePerson; relation: Relation; part: number; block: EstateBlock | null; /** For `pactLately`: from when they may. */ againIso?: string }

/** Somebody who has been played, as the page that takes leave of them tells it. */
export interface GoneView {
  person: LifePerson;
  bornIso: string;
  dayIso: string;
  age: number;
  /** How long they were played, in whole years. */
  years: number;
  /** What there is to remember of them, as their card tells it, the oldest first. */
  life: LifeLine[];
}

/** A company or a holding of which they have a part themself. `ruler`: who decides there from that day, null for nobody; `leader`: who leads it. */
export interface HeldView { company: CompanyRef; isHolding: boolean; inside: number; part: number; ruler: HolderRef | null; leader: HolderRef | null }
/** Relatives who would vote with them in that company, and with whom they would have more than half of it. */
export interface PactWay { company: CompanyRef; people: LifePerson[] }

/**
 * What somebody finds the day they come after who is played, worked out on a world in which they have (query `heirDay` [personId]: while it is asked as whom to go on, or, on any other day, if who is played
 * retired to them). `worth` is the figure that stands at the top of every page from then on, the taxes still to pay not taken from it: they are `need`.
 */
export interface HeirDayView {
  person: LifePerson;
  relation: Relation;
  age: number;
  isMinor: boolean;
  worth: Estimate;
  cash: Cents;
  held: HeldView[];
  /** Where the seat of who has gone is theirs; under age somebody else sits there for them. */
  seats: CompanyRef[];
  need: TaxNeedView | null;
  ways: CashWay[];
  pacts: PactWay[];
  /** What the house costs a month from now on, besides what they live on. */
  houseM: Cents;
  /** They have nothing of what there was: neither by the law nor by a will is it theirs. */
  isLeftOut: boolean;
  /** What of today comes to them, as the tax counts it, and the tax on that; 0 for nothing. */
  value: Cents;
  tax: Cents;
  /** What comes in and goes out in a month, where their cash does not cover the first one; null where it does. */
  firstMonth: { comesIn: Cents; goesOut: Cents } | null;
  /** What the others have had, before the tax on it. */
  others: { person: LifePerson; value: Cents; tax: Cents }[];
  /** Alliances and feuds of the family, which go on with them; absent where there is none. */
  ties?: HouseTieView[];
  /** What was led, chaired or answered for until that day by who has gone. */
  posts: { companyId: Id; companyName: string; kind: RoleKind; area: ExecArea | null }[];
  /** By how many the one before was followed, and how many of them follow who goes on: none if they are under age. And in whose advertising they were: that is over with who has died, and goes on for who has retired. Absent where there was nothing of it. */
  known?: { had: number; followers: number; faceOf: CompanyRef[] };
  gone: GoneView;
}

/** Who was played has died today: what each has had, and as whom the player may go on, who is offered first at the top. */
export interface PassingView {
  dead: LifePerson;
  bornIso: string;
  dayIso: string;
  age: number;
  /** How long they were played, in whole years. */
  years: number;
  /** What there is to remember of them, as their card tells it, the oldest first. */
  life: LifeLine[];
  /** What each has had, before the tax on it: what they will find is `HeirDayView`. */
  parts: { person: LifePerson; value: Cents; tax: Cents }[];
  /** Whom they leave: who they were married to, their children, who was found to come from them, and whoever else has had something. */
  leaves: LifePerson[];
  choices: { person: LifePerson; relation: Relation; age: number; isMinor: boolean }[];
}

export interface StoryView {
  familyId: Id;
  family: string;
  /** The day there was nobody left; null while it goes on. */
  endedIso: string | null;
  /** The first of them first; null of what nobody wrote down. */
  chapters: {
    person: LifePerson;
    /** What they were to who was played before them; null for the first. */
    relation: Relation | null;
    bornIso: string;
    diedIso: string | null;
    why: Head['why'];
    fromIso: string;
    toIso: string | null;
    age: { from: number; to: number };
    worth: { first: Cents | null; last: Cents | null };
    founded: CompanyRef[];
    led: CompanyRef[];
    lost: CompanyRef[];
    /** What there is to remember, as their card tells it, the oldest first; and what they were like. */
    life: LifeLine[];
    traits: TraitId[];
    children: LifePerson[];
    /** What they lived with others, what counted most first: a dozen at most. */
    lived: { person: LifePerson; moment: MomentView }[];
  }[];
}

// ---- Great families (views/houses.ts)

export type HouseSort = 'prestige' | 'worth' | 'companies' | 'name';

/** What there is between a great family and another; `isMine`: the other is that of who asks. */
export interface HouseTieView { familyId: Id; name: string; kind: HouseTie['kind']; why: HouseReason; sinceIso: string; untilIso: string; isMine: boolean; /** Over which market, or which has worn it; a company that nobody remembers has no name. */ market?: { sectorId: string; taker: string | null; loser: string | null; isFirst: boolean } }

/** A feud that something would begin, before it is done (`FeudAhead`): with whom, by name; and for how many years at most. */
export interface FeudAheadView { names: string[]; isSure: boolean; tie: HouseTie['kind'] | null; years: number }

/** A great family as the list shows it: all of it is public, and what it is worth is what anybody could tell. */
export interface HouseRow {
  familyId: Id;
  name: string;
  isMine: boolean;
  /** Since when it is a great family; of one that is not, since when it is played. */
  sinceIso: string;
  /** False only for that of the player, until it deserves it as the others do, or once it does no more: then it is in no list. */
  isGreat: boolean;
  /** From one star to five, by halves. */
  prestige: number;
  /** Nothing holds it up any more, for now. */
  isFading: boolean;
  head: { person: LifePerson; age: number; fame: number };
  members: number;
  worth: { low: Cents; high: Cents };
  /** In how many companies that work nobody has more votes than they have together, and theirs are enough to count (`HouseView.countsFrom`). */
  companies: number;
  /** With that of the player; null for none. */
  tie: HouseTieView | null;
  /** They have been partners of the player's for as long as it takes, and an alliance has only to be asked for. */
  mayAlly?: true;
  /** Of the player's: what of `worth` is of who is played. */
  own?: { low: Cents; high: Cents };
}

/** `rows`: the great ones, and `total` how many they are; `mine`: that of the player, great or not. `areThereOthers`: false in a game begun before them, where the only one is that of the player. */
export interface HousesView { total: number; areThereOthers: boolean; mine: HouseRow | null; rows: HouseRow[] }

/** A company in which a great family has a part, and what a part that counts would cost. `isYoung`: it is still small, and may fail or have others put money in. `hasFree`: whether the player could meet and marry somebody of theirs today; absent for who may not marry anybody. */
export interface DoorView { familyId: Id; name: string; company: CompanyRef; cost: Cents; isListed: boolean; isYoung?: true; hasFree?: boolean }

export interface HouseView extends HouseRow {
  ties: HouseTieView[];
  /** Those of `companies`, and the holdings of theirs. */
  led: (CompanyRef & { isHolding: boolean; /** Of the player's: it weighs too little in its sector to make a family great, or to hold it up. */ isLight?: true })[];
  /** With what part of the votes one counts in a company where nobody has more, 0..1. */
  countsFrom: number;
  /** What each is to the head. */
  people: { person: LifePerson; age: number; relation: Relation | 'self'; isMinor: boolean; isHead: boolean; /** Born to it, and gone by a wedding into another: no company of theirs will come to them (`carriesOn`). Not said of the player's own, who divide as they say. */ hasLeft?: true }[];
  /** Of a family led by somebody under age: who answers for it, whoever looks after them; null if there is nobody, and then nobody hears. Absent where who leads it answers. */
  speaker?: LifePerson | null;
  /** Of the player's, in a game with great families: what it takes to be one, and which of it there is. `weight`: what part of its sector the company has to have, 0..1; `lost`: it has been one. */
  rise?: { votes: number; weight: number; richest: number; stars: number; counts: boolean; known: boolean; fame: number; lost: boolean; /** Of all the companies that would do, that where it costs least today: with what part, and for about how much; absent if there is none. */ nearest?: { company: CompanyRef; part: number; cost: Cents; isListed: boolean } };
  /** The same, of how one begins with the others: from what part of a company in which they have one, and after how many years as partners there may be an alliance. */
  begin?: { part: number; years: number; /** Of all the others with which there is nothing, that whose door costs least today; absent if there is none. And if it is that of a company still small, the cheapest of one that has grown. */ nearest?: DoorView; grown?: DoorView; /** Where neither of the two is of a family with somebody to marry, the cheapest that is. */ free?: DoorView };
  /** Of the player's: up to how many stars the companies of today can take its name, if they do well; null if there is none that counts. */
  nameLimit?: number | null;
  /** Of another with which there is nothing: how one comes to know them without a wedding. A part of so much of a company in which they have one; in which, and for about how much, on the exchange or from a holder; or the one that both have, since when, and from when it is a reason for an alliance. */
  way?: { part: number; years: number; companies: (CompanyRef & { cost: Cents; isListed: boolean })[]; partner: (CompanyRef & { sinceIso: string; allyFromIso: string }) | null };
  /** Of another with which there is nothing today: what there was last, and how it ended. */
  past?: { kind: HouseTie['kind']; how: 'time' | 'peace' | 'gone' | 'worn'; dateIso: string };
  /** What the player may ask of them: why not, or null if they may; and what peace would cost, null where there is no feud. */
  may: { alliance: ErrorCode | null; peace: { cost: Cents; block: ErrorCode | null; /** While the feud is too fresh: from when. */ fromIso?: string } | null };
}

/** What is being bargained about (`Talks`), whatever it is for: what the other says, what the player has last named, how many more times they may, and until when it may be signed. Never how much the other has in mind to give. */
export interface TalksView { post: SoughtPost; companyName: string | null; person: PersonRef; theirs: AskTerms; mine: AskTerms | null; roundsLeft: number; untilIso: string }
/** Who has left the table (query `talksShut`): of anything of that company, or of founding one where `companyName` is null, they hear no more until the day after `untilIso`. */
export interface TalksShutView { post: SoughtPost; companyName: string | null; person: PersonRef; untilIso: string }
/**
 * Before the player names their terms (query `bargain` [post, personId, terms]). Null for who is not there. The same whenever it is asked in a day, and however often.
 */
export interface BargainView {
  /** What they asked before anything was said, and what they say today: the same, as long as the player has named nothing. */
  first: AskTerms;
  theirs: AskTerms;
  /** What the player has last named; null for nothing. It is what they say today, if they have said yes to it. */
  mine: AskTerms | null;
  /** How far one may go: no less than `least` of either of the two, which is less than anybody comes for, and no more than `most` of either. */
  least: AskTerms;
  most: AskTerms;
  /** How a yes to those terms looks, if any are asked about and may be named; null otherwise. */
  likely: RiskWord | null;
  roundsLeft: number;
  /** Until when what they say today holds, or they will hear nothing more of it; null if nothing has been said. */
  untilIso: string | null;
  /** Why no terms may be named today; null if they may. */
  block: ErrorCode | null;
  /** What makes them give up more, and what makes them hold on, as far as the player can tell: what counts most first. */
  why: BargainWhys;
  /** They have been asked for more than they had in mind to give, and are still there: if it is signed, they keep it in mind. */
  isPushed?: true;
}
/** A contract by which somebody lends their face to a company (`FaceDeal`), as either of the two reads it. */
export interface FaceDealView { companyId: Id; companyName: string; /** As in `FaceOfferView`. */ isReal?: true; sectorId: string; person: PersonRef; feeM: Cents; /** What was agreed, where the company pays less today: it is worth no more to it. */ agreedM?: Cents; paid: Cents; sinceIso: string; untilIso: string; renews: boolean; /** If it goes on for another year, it is at what the company would offer then. */ isRepriced?: true; /** Of a contract of the player's: what would become of their trades in its shares if they ended it, where they know something that would go on binding them. */ trades?: TradesOnceLeftView }
/** How much people believe somebody who has a profile, how well they go with the companies of a sector, in a word. */
export type Belief = 'high' | 'fair' | 'low';
export type Fit = 'good' | 'fair' | 'little';
/** What somebody may be expected to bring in a year to a company whose face they are, as a part of its sales: nearly always between the two. */
export interface Brings { low: number; high: number }

/** What moves how known who is played is: the largest company they lead, their fame among entrepreneurs, a place among the richest, the name of a great family, that they show themself; and time, by which who was better known is forgotten. */
export type MoveWhy = 'company' | 'fame' | 'rich' | 'house' | 'shown' | 'time';
export interface PopularityMove { why: MoveWhy; way: 'up' | 'down'; /** Of `company`. */ companyName?: string }

/** A company that would pay who is played for their face, for so many years, at what it says today: `payM` is `theirs` of the talks, and `untilIso` null for one that has offered nothing yet. */
export interface FaceOfferView {
  companyId: Id;
  companyName: string;
  /** It has a real name: nothing is said of what it wants or thinks. */
  isReal?: true;
  sectorId: string;
  payM: Cents;
  years: number;
  untilIso: string | null;
  /** The company of theirs of the same sector: it is a conflict, and people see it. */
  clash: { companyId: Id; companyName: string } | null;
  /** How much people would believe them once it is signed. */
  beliefAfter: Belief;
}

/** Who lends their face to a company that the player leads (query `companyFaces` [companyId]); null for any other. */
export interface CompanyFacesView {
  /** How much of what its sector sells goes to the public: `little` where a face is worth next to nothing. */
  sells: Fit;
  most: number;
  years: number;
  deals: (FaceDealView & { more: Brings })[];
  /** The part of what it sells today that comes of those people know, the player who leads it among them; 0 for none. */
  drawn: number;
  /** What is being said that weighs on it, the latest first. */
  said: CompanySaidView[];
  /** Why no more may be looked for today; null if they may. */
  block: PublicBlock | PowerBlock | null;
  /** The player themself, who may always do it for nothing: at most what they may be paid a month, what they would bring, and whether the other shareholders vote on it if they are paid. Null while they are one of `deals`, stay private, or may not. */
  own: { most: Cents; more: Brings; /** What would be left of that to the company, in cents. */ left: Brings; isVoted: boolean } | null;
  /** It sells nothing yet, so nobody could bring it customers. */
  isUnsold?: true;
}

/** The page «Vita pubblica» (query `publicLife`). `isOpen`: false in a game where there is none, and then nothing else says anything. */
export interface PublicLifeView {
  isOpen: boolean;
  /** Stars, from none to five by halves; and followers. One point a year, the oldest first. */
  popularity: number;
  followers: number;
  years: { iso: string; popularity: number; followers: number }[];
  presence: Presence;
  care: ProfileCare;
  /** From when they may change presence again; null if today. */
  changesIso: string | null;
  /** What each would take of their attention if they saw to it themself, and if somebody paid does, who costs so much a month. */
  choices: { presence: Presence; attention: number; attentionPaid: number; costM: Cents }[];
  belief: Belief;
  /** The companies to which they lend their face, and what all of it has brought them, ever. */
  deals: FaceDealView[];
  earned: Cents;
  /** Two at most, what counts most first; none if it stays as it is. */
  moves: PopularityMove[];
  /** To about how many followers each presence would lead, being who they are today; 0 for who stays private. */
  towards: Record<Presence, number>;
  /** For how many months presence is not changed again. */
  restMonths: number;
  /** Whether a company has ever made them an offer, or taken theirs. */
  hasHadOffers: boolean;
  /** Of a game begun before there was any public life, where it is of who is played alone. */
  isAdded?: true;
  /** Those that wait: on the table, or as a card of their life (`cardId`), which is answered as such; and, for whoever proposes themself, those that would listen today, the most first. */
  offers: (FaceOfferView & { cardId?: Id })[];
  listening: FaceOfferView[];
  /** From when somebody would again, for whoever has signed too little ago; null if today. */
  listensIso: string | null;
  /** What being known brings today to the largest company they lead that sells to the public, as a part of its sales in a year; null where there is none, or it brings nothing. */
  clients: { companyId: Id; companyName: string; partY: number } | null;
  /** Null while nothing is said of them, and once it is over. */
  talk: TalkView | null;
}

/** Who is known by everybody, the most first (query `popular` [offset, limit]); `followers` as anybody could count them. */
export interface PopularRow { person: PersonRef; popularity: number; followers: number; post: CandidateView['post'] }
/** `mine`: the place of who is played among all those with a star, from 1; null for none. */
export interface PopularPage { total: number; rows: PopularRow[]; mine: number | null }
