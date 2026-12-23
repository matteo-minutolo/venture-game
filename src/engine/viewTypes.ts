/**
 * The plain data the interface reads: answers of the queries in views.ts.
 * Types only, so that the interface can import them without any engine code.
 */
import type {
  Access, Cents, Day, Estimate, Id, Motion, MotionKind, NewsKind, ProposableKind, ProposalBlock,
  Round, SectorPhase, Stage, StoryKind, Tombstone, Trend,
} from './types';

export interface Header {
  dateIso: string;
  day: Day;
  cash: Cents;
  netWorth: Estimate;
  /** Votes and funding rounds in the player's companies that wait for them. */
  pendingDecisions: number;
  /** Those that are rounds, soonest to close first. */
  pendingRoundIds: Id[];
  /** Bids for the player's private shares that await an answer, ascending. */
  pendingBidIds: Id[];
  gameOver: boolean;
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
  row: CompanyRow | null;
  tombstone: Tombstone | null;
  /** Of an ended company that was acquired. */
  acquirer: AcquirerView | null;
  ceo: { id: Id; name: string; age: number; stars: { low: number; high: number } } | null;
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
  /** Names of the persons who have held shares since it was founded, largest holding first. */
  founders: string[];
  openRound: RoundView | null;
  openMotions: MotionView[];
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
  /** Where it has its seat: always the same for a company. */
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
  /** Past losses that reduce the tax on a gain. */
  lossCarry: Cents;
  /** Shares of a private company already listed for sale. */
  forSale: number;
  /** Of a listed company; 0 if private. */
  buyableToday: number;
  sellableToday: number;
  /** Who can be made an offer for private shares, largest first; empty if listed. */
  sellers: { holderId: Id; name: string; shares: number }[];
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
}

/** Demand from others is not shown; `myPreemption` may be asked for even below `minTicket`. */
export interface RoundView {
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
  myShares: number;
  /** Before the round. */
  sharesOutstanding: number;
  offer: RoundOffer;
}

export interface NewsView {
  id: Id;
  dateIso: string;
  kind: NewsKind;
  companyId: Id | null;
  companyName: string | null;
  personName: string | null;
  /** Of a company just born, those who still hold it. */
  founders: string[];
  /** Of an acquisition. */
  acquirer: AcquirerView | null;
  data: Record<string, number | string>;
  concernsPlayer: boolean;
}

export interface OfferView {
  id: Id;
  companyId: Id;
  companyName: string;
  sellerId: Id;
  sellerName: string;
  shares: number;
  pricePerShare: Cents;
  decidesIso: string;
}

export interface ListingView {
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
export interface BidView {
  id: Id;
  companyId: Id;
  companyName: string;
  buyerId: Id;
  buyerName: string;
  /** The most the buyer takes. */
  shares: number;
  /** How many of them the player can sell now: those they hold and have not put up for sale. */
  free: number;
  /** What the player holds of the company, what it cost, and their past losses: a sale is taxed on these. */
  held: number;
  cost: Cents;
  lossCarry: Cents;
  /** As in `PositionView`. */
  heldSinceIso: string | null;
  heldDays: number | null;
  dividends: Cents;
  costDays: number | null;
  /** All the shares of the company, to say what part of it stays with the player. */
  sharesOutstanding: number;
  pricePerShare: Cents;
  /** What the player thinks one share is worth, to compare the price with. */
  estimate: Estimate;
  /** The price next to that estimate. */
  verdict: RoundOffer['verdict'];
  expiresIso: string;
  daysLeft: number;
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
  value: Estimate;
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
  name: string;
  age: number;
  sex: 'm' | 'f';
  cash: Cents;
  netWorth: Estimate;
  lifestyle: 0 | 1 | 2;
  salaryM: Cents;
  livingM: Cents;
  lossCarry: Cents;
  taxPaidTotal: Cents;
  negativeMonths: number;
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

export interface MotionView {
  id: Id;
  companyId: Id;
  companyName: string;
  kind: MotionKind;
  /** Null when the company itself proposes. */
  proposer: string | null;
  deadlineIso: string;
  /** 0 once closed. */
  daysLeft: number;
  /** When it closed; null while open. */
  resolvedIso: string | null;
  threshold: Motion['threshold'];
  /** Now, or when the vote closed. */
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
  /** Part of all the shares that voted yes, and no: so far, or when the vote closed. */
  yesShare: number;
  noShare: number;
  /** The terms, by kind, with what they mean to the observer while the vote is open. */
  summary: Record<string, number | string>;
  status: Motion['status'];
  /** Why it no longer counts, if void: the company was sold or closed, or the CEO it was about has gone. */
  voidWhy: 'companyEnded' | 'ceoChanged' | null;
}

export interface DecisionsView {
  /** In the player's companies, voted or not; soonest deadline first. */
  open: MotionView[];
  /** Closed in the last 90 days, newest first. */
  recent: MotionView[];
  /** Open rounds in the player's companies to which they have not subscribed, soonest to close first. */
  rounds: RoundView[];
  /** Whether time stops when a decision reaches the player, and from which stake. */
  autoPauseOnDecision: boolean;
  pauseThreshold: number;
}
