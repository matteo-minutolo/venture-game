/**
 * All World types: the single source of truth.
 *
 * `World` must stay plain JSON: no Map, Set, Date, class instances,
 * undefined-valued keys, NaN or Infinity.
 */
import type { DataPack } from './datapack';
import type { Look } from './looks';

export type Id = number;
/** Day index, 0 = 2000-01-01. */
export type Day = number;
/** Integer amount of money, in cents. */
export type Cents = number;

/** The version of a saved world: raised when its shape changes, with a step for the saves of before (see save.ts). */
export const SAVE_VERSION = 18;

/** Special accounts; the first free id is 10. */
export const WORLD = 0, PUBLIC = 1, ESCROW = 2;

export type Stage = 'idea' | 'seed' | 'early' | 'growth' | 'mature' | 'decline';
export type RoleKind = 'shareholder' | 'director' | 'chair' | 'cLevel' | 'ceo';
/** What a first-level executive looks after. */
export type ExecArea = 'finance' | 'operations' | 'commercial' | 'product';
/** What a person can be good at: leading, and each of the areas of an executive. */
export type Ability = 'lead' | ExecArea;
/** In this order wherever the five are listed. */
export const ABILITIES: readonly Ability[] = ['lead', 'finance', 'operations', 'commercial', 'product'];
export type SchoolLevel = 'basic' | 'diploma' | 'degree' | 'top';
/** From the shortest studies to the longest. */
export const SCHOOL_LEVELS: readonly SchoolLevel[] = ['basic', 'diploma', 'degree', 'top'];
export interface Schooling {
  level: SchoolLevel;
  /** What they studied for; also what they know best. */
  field: Ability;
}
/** One of `World.pack.traits`: an id is never removed nor given another meaning. */
export type TraitId = string;
/** What the family the player was born in is like, from the least known. */
export type FamilyKind = 'unknown' | 'comfortable' | 'business' | 'famous';
export const FAMILY_KINDS: readonly FamilyKind[] = ['unknown', 'comfortable', 'business', 'famous'];
/** The ready starts, poorest first. */
export type StartId = 'modest' | 'medium' | 'large';
/** What a company is steered for: growing, or making money, or something of both. */
export type Course = 'growth' | 'balance' | 'profit';
/** Payloads carry the index. */
export const COURSES: readonly Course[] = ['growth', 'balance', 'profit'];
/** How somebody left a post at the top of a company. */
export type LeaveHow = 'dismissed' | 'laidOff' | 'resigned' | 'poached' | 'retired' | 'died';
/** Why a company has let the player go (`laidOff`): it was short of cash, or it is no more, and how it ended. In the news of a post lost. */
export type LostWhy = 'noCash' | 'bankrupt' | 'liquidated' | 'acquired';
/**
 * How a purchase ends that a board, or who leads the company, has decided on: done; refused by the shareholders of the
 * other company; never put to them; or come to nothing after that. With a reason for the last two, `PurchaseWhy`.
 */
export type PurchaseEnd = 'bought' | 'refused' | 'notPut' | 'fellThrough';
/**
 * Why nobody was asked, or a yes came to nothing: the other company is raising capital or deciding its own future; the
 * buyer has not the cash; the player, who asked for it, has come to have an interest in it; it is no more; it is not one that can be bought.
 */
export type PurchaseWhy = 'targetBusy' | 'noCash' | 'conflict' | 'targetGone' | 'notForSale';
/** By what right a director sits: a stake, a funding round, or the shareholders' choice. */
export type SeatKind = 'stake' | 'investor' | 'independent';
/** Who votes a motion: the shareholders by shares, or the directors by heads. */
export type MotionBody = 'assembly' | 'board';

export interface Person {
  id: Id;
  firstName: string;
  lastName: string;
  sex: 'm' | 'f';
  birthDay: Day;
  deathDay: Day | null;
  familyId: Id;
  country: string;
  currency: string;
  /** 0..1: fame in the business world, public (see fame.ts). */
  repIndustry: number;
  /** 0..1: popularity, how well everybody knows them (see publicLife.ts). In games begun before public life, 0 for all but who is played. */
  repPublic: number;
  isPlayer: boolean;
  // What follows is there only for who has it, and hidden but for the schooling. Without it
  // the abilities of a person are worked out from their id (see abilities.ts).
  /** Schooling that was chosen and not drawn: the player's. */
  schooling?: Schooling;
  /** In a game begun before abilities were five: the one value they all have, for ever. */
  flat?: number;
  /** Ten numbers 0..1 with four decimals: the five abilities of today, then how far each may go. From their first post on. */
  abilities?: number[];
  /** Results that raised how far they may go: how many, and the day of the last. */
  raises?: { n: number; day: Day };
  /** A face that was chosen, or comes from their parents'; without it, the one they were born with (`lookOf`). */
  look?: Look;
  /** Traits that were chosen, or that life has changed, in the order in which others discover them; without it, those they were born with (`traitsOf`). */
  traits?: TraitId[];
  /** Whom they come from and with whom they live, where the game knows it: the player and their parents. */
  kin?: Kin;
  /** What the player chose to come from; public, but for the points. */
  origin?: CharacterOrigin;
  /** The course they are following; one at a time (kept by study.ts). */
  study?: Study;
  /** The courses they have finished, oldest first: never those they left. */
  studied?: StudyDone[];
  /** What they have done that their posts do not tell, in the order it was written (kept by deeds.ts). */
  deeds?: Deed[];
  /**
   * Of who was born, or adopted, in the family: what they were born with for each ability, in the order of `ABILITIES`, before what studies
   * and traits add. Written once, for their parents may be forgotten (children.ts).
   */
  gifts?: number[];
  /** They came to who brought them up from another family: told of nobody, and needed to count who was born to the same two (children.ts). */
  adopted?: true;
  /** Whom they are married to today; the other has the same (kept by marriage.ts). */
  wed?: Wedding;
  /** Of who is not of age yet, or still studies at the expense of their parents (kept by schooling.ts). */
  upbringing?: Upbringing;
  /** What their health is like, where it is known: of the player and of who lives with them (kept by health.ts). */
  ills?: Ill[];
  /** Of a relative the player has put in a post too high for them: until when they learn faster there (kept by placing.ts). */
  placed?: { companyId: Id; until: Day };
  /**
   * Of a relative of who is played, by company: what the shares they were given, or have inherited, had cost whoever had them before. The gain is taxed the day they sell, as it would have been.
   * And of who they have separated from, for the shares these were given (R227). Of nobody else; who is played has all of it in `PlayerState.costBasis` (kept by basis.ts).
   */
  basis?: Record<Id, Cents>;
}

/** Of a marriage; what follows `day` only of that of the player. */
export interface Wedding {
  to: Id;
  day: Day;
  /** What the player was worth that day, for all they could tell, promised and lent money too: a quarter of what they have grown by from there is what a separation gives away. */
  ownWorth?: Cents;
  /** 0..100, hidden: how close they are. */
  warmth?: number;
  /** The days, of this month and no older, on which the player has done something for the two of them. */
  lately?: Day[];
  /** Since when it has been so little that the other thinks of leaving, and has said so. */
  coldSince?: Day;
}

/** Where a child of the player goes to school, dearest last. */
export type SchoolId = 'state' | 'private' | 'abroad';
export const SCHOOLS: readonly SchoolId[] = ['state', 'private', 'abroad'];

export interface Upbringing {
  school: SchoolId;
  /** The first day in that school; of who is not of an age for one, the day it will begin. */
  since: Day;
  /** The player has chosen their name, or they came with one. */
  named?: true;
  /** Whoever teaches them what they do, from the age for it on. */
  mentorId: Id | null;
  /** Years spent so far in each kind of school, in the order of `SCHOOLS`. */
  years: number[];
  /** Since when a choice about their school, or about what to study once they are of age, waits for the player; without an answer they go on as they are. */
  asks?: Day;
  /** Of who is of age and studies: what for, and the day they finish. */
  studies?: Schooling & { until: Day };
  /** Of a brother or sister of who is played, who go to school on what they were left: who is played has chosen to pay for what they cannot. */
  helped?: true;
}

/** From the lightest; the last is always the last. */
export type ConditionId = 'tired' | 'ailment' | 'mild' | 'serious' | 'lastStretch';
export const CONDITIONS: readonly ConditionId[] = ['tired', 'ailment', 'mild', 'serious', 'lastStretch'];
export type Care = 0 | 1 | 2;

export interface Ill {
  id: ConditionId;
  since: Day;
  /** The day it is decided how it ends, hidden; null for what stays, or lasts as long as its cause. How it ends is written nowhere. */
  until: Day | null;
  /** Of a serious illness: ordinary care, specialists, the best there is. Nothing is to be paid for the others, nor for the last stretch (R196). */
  care: Care;
  /** For how many months, so far, it has been that of specialists and the best: each of them counts, and not only that of the last day. Absent until the first. */
  cared?: [specialists: number, best: number];
  /** The player has chosen it, be it the ordinary one. */
  chosen?: true;
}

/**
 * Founded a company whose posts are remembered (`isNoted`), written when their shares no longer say it; first led a small one, whose posts are
 * not, having founded none; led one on the day it was listed.
 * Of the player alone: became an executive, with or without shares; sold the last shares they had, the first time for each company.
 */
export type DeedKind = 'founded' | 'led' | 'listed' | 'hired' | 'soldOut';
/** A save has the place of the kind here: a new one goes at the end. */
export const DEED_KINDS: readonly DeedKind[] = ['founded', 'led', 'listed', 'hired', 'soldOut'];
/** Of `led` nothing but the day: that company may be forgotten. Of `hired` the name too, for the same reason; that of the others is on the company or on its tombstone, for ever. */
export type Deed = [kind: DeedKind, day: Day, companyId?: Id, companyName?: string];

/** Ids that may be of nobody the world remembers: whoever reads them shows what there is. */
export interface Kin {
  parents: Id[];
  /** Everybody they have ever been married to, in order; who they are married to today is not said here. */
  partners: Id[];
  children: Id[];
  /** Of the partners, those they have separated from and not married again; absent for none. */
  former?: Id[];
  /** Of who was found to come from somebody very old, in a game begun before (`Dynasty.grace`): from whom, several steps up, with nobody known in between. */
  from?: Id;
}

/**
 * What somebody is to somebody else; `former` is who they were married to and are no more. By marriage: the parents of who one is married to, who has married a child or a brother
 * or sister, and the partner or the children that a parent or a partner has had with others. `ancestor` and `descendant` are further than two steps, `relative` anybody else who is kin.
 */
export type Relation =
  | 'parent' | 'child' | 'spouse' | 'former' | 'sibling' | 'grandparent' | 'grandchild' | 'uncle' | 'nephew' | 'cousin'
  | 'parentInLaw' | 'childInLaw' | 'siblingInLaw' | 'stepParent' | 'stepChild' | 'ancestor' | 'descendant' | 'relative';

export interface CharacterOrigin {
  family: FamilyKind;
  /** The ability that the trade of their family has taught them; null for none. */
  trade: Ability | null;
  /** Index into `CreationParams.places`. */
  place: number;
  /** How easy the start was: never shown as a number. */
  points: number;
}

/** A course teaches an ability, or a sector to who will found a company there: one of the two, the other is null. */
export interface Study {
  /** One of `StudyParams.courses`. */
  courseId: string;
  ability: Ability | null;
  sectorId: string | null;
  from: Day;
  /** The day the lesson comes. */
  until: Day;
}

export interface StudyDone {
  courseId: string;
  ability: Ability | null;
  sectorId: string | null;
  day: Day;
}

/** A post somebody held; the name of the company is copied, for the company may be forgotten. */
export interface PastPost {
  companyId: Id;
  companyName: string;
  kind: RoleKind;
  /** Of an executive; null otherwise. */
  area: ExecArea | null;
  from: Day;
  to: Day;
  /** Whether the company was then listed or established. */
  major: boolean;
  /**
   * Of the player: a setback waited for their choice there when they left, and its deadline. They know of it before
   * the others, and do not trade until the next quarterly accounts (`mayTrade`). Absent otherwise.
   */
  card?: { id: Id; until: Day };
  /** Of a Chair, the day they were elected: `from` is since when they sat there. Absent where it was not written down. */
  chairSince?: Day;
}

/** What stays of somebody who has died and mattered, or is still named somewhere (kept by memory.ts). */
export interface Past {
  id: Id;
  firstName: string;
  lastName: string;
  sex: 'm' | 'f';
  birthDay: Day;
  deathDay: Day;
  familyId: Id;
  /** Ids that may be of nobody the world remembers: whoever reads them shows what there is. */
  parentIds: Id[];
  spouseIds: Id[];
  childIds: Id[];
  /** The most important first (see careers.ts). */
  posts: PastPost[];
  /** What everybody could tell they were worth when they died; null if they were not in the league table, or nobody wrote it down. */
  wealth: { low: Cents; high: Cents } | null;
  /** 0..1, to the hundredth: public, like that of the living. */
  fame: number;
  /**
   * Why they are remembered: they were the player, of the player's family, had to do with
   * the player, led a listed or established company, owned a tenth or more of a listed one,
   * were famous, or among the richest who died that year, or of a great family. With no reason, the record
   * stays only while something in the world names them.
   */
  why: ('player' | 'kin' | 'met' | 'leader' | 'owner' | 'famous' | 'rich' | 'house')[];
  /** The face they had chosen or inherited; absent for the one they were born with. */
  look?: Look;
  deeds?: Deed[];
  /** The courses they had finished: of whom the player was, and of nobody else (R181). */
  studied?: StudyDone[];
  /** `Kin.former`, and `Kin.from`. */
  formerIds?: Id[];
  fromId?: Id;
  /** What they were like and what they came from: of who has been played, and of nobody else, for the story of the dynasty. */
  traits?: TraitId[];
  origin?: CharacterOrigin;
}

export type Tie = 'friend' | 'rival' | 'mentor' | 'pupil';
export const TIES: readonly Tie[] = ['friend', 'rival', 'mentor', 'pupil'];

/** What somebody may keep in mind of somebody else. */
export type NoteKind =
  /** They have known the family of the other since before the game began. */
  | 'familyFriend'
  /** On something they cared about, the other voted as they did, or against. */
  | 'votedWith' | 'votedAgainst'
  /** The other put money in their company when it was short of it; gave them a post, or took it away; gave them shares. */
  | 'savedCompany' | 'hired' | 'dismissed' | 'gaveShares'
  /** The other dealt with them near what the shares were worth, or far from it; put them out of what was theirs. */
  | 'fairDeal' | 'hardDeal' | 'pushedOut'
  /** What the other did made them a lot of money, or lost it. */
  | 'madeRich' | 'lostMoney'
  | 'keptWord' | 'brokeWord' | 'timeTogether'
  /** The other asked them to put an end to a quarrel, and they did. */
  | 'madePeace'
  /** Something that happened in their lives. */
  | 'event'
  /** Of who is of a family: the other has married one of theirs, or has left them; has gone against what they wanted for their life, or helped it. */
  | 'marriedIn' | 'left' | 'wishDenied' | 'wishHelped'
  /** Of who works in a company: the other has put a relative above them who was not up to it. */
  | 'passedOver'
  /** Of who is in a holding with the other: a deal of the other with it has cost them money. */
  | 'ownDeal'
  /** Of who is among the heirs of somebody: the other has had much more than they have; and of who knew somebody well, that the other comes after them. */
  | 'slighted' | 'heirOf';

export const NOTE_KINDS: readonly NoteKind[] = [
  'familyFriend', 'votedWith', 'votedAgainst', 'savedCompany', 'hired', 'dismissed', 'gaveShares', 'fairDeal', 'hardDeal', 'pushedOut', 'madeRich', 'lostMoney',
  'keptWord', 'brokeWord', 'timeTogether', 'madePeace', 'event', 'marriedIn', 'left', 'wishDenied', 'wishHelped', 'passedOver', 'ownDeal',
  'slighted', 'heirOf',
];

/**
 * `weight`: how much it counts on the day, from -100 to 100; `companyId`: where it happened, if anywhere, though it may be no more; `cardId`: of an
 * `event`, the life card it comes from (`LifeCardDef.id`), whose title says what it was.
 */
export type Note = [kind: NoteKind, day: Day, weight: number, companyId: Id | null, cardId?: string];

/** What somebody thinks of somebody else, as far as it comes from what has happened between them (kept by bonds.ts). */
export interface Bond {
  to: Id;
  /** The day of the first note, or of the tie if it came before. */
  since: Day;
  /** What who has the bond is to `to`: on that of a person about the player, `mentor` is the mentor of the player. Written only there (see `setTie`). */
  tie?: Tie;
  /** There with the tie, and only then. */
  tieSince?: Day;
  /** Of a mentor and of a pupil, what the one teaches the other; and only of them. */
  teaches?: Ability;
  /** Of a mentor and of a pupil who is a friend too, since when: what they are to each other again once the lessons are over. */
  friendSince?: Day;
  /** Oldest first, never more than `MOST_NOTES`. */
  notes: Note[];
}

export interface Family {
  id: Id;
  name: string;
  /** Living members, ascending (kept by people.ts). */
  memberIds: Id[];
}

/**
 * A post a person holds in a company (kept by roles.ts). `shareholder` is never
 * stored: the cap table says it. `area` is non-null only for `cLevel`.
 */
export interface Role {
  personId: Id;
  companyId: Id;
  kind: RoleKind;
  area: ExecArea | null;
  sinceDay: Day;
}

/** Who holds a first-level post, and what the company pays them a month. */
export interface Exec {
  personId: Id;
  sinceDay: Day;
  salaryM: Cents;
  /** The player, who led the company, chose them. */
  chosen?: true;
  /** The player had sought them by name, among everybody: they were not one of the month's few, and to lead a small company they ask for what they would from outside. */
  sought?: true;
}

/** A seat on a board, and who sits there. */
export interface Seat {
  personId: Id;
  kind: SeatKind;
  /** Whose right the seat is (the holder itself may sit, or a delegate); null for an independent. */
  holderId: Id | null;
  sinceDay: Day;
}

/** A seat won as a condition of a round; it stands while the holder keeps at least half of `shares`. */
export interface InvestorRight {
  holderId: Id;
  roundId: Id;
  shares: number;
  sinceDay: Day;
}

export interface Board {
  size: number;
  seats: Seat[];
  chairId: Id | null;
  /** The day they became Chair, which may come long after that of their seat; null without one. */
  chairSinceDay: Day | null;
  investorRights: InvestorRight[];
}

/** Whose right a seat is: a founder's, another holder's, nobody's. */
export type Bloc = 'founders' | 'investors' | 'independent';

/** A seat as a sketch of a board shows it; `name` is null for a vacant seat and for a delegate still to be named. */
export interface SeatSketch {
  name: string | null;
  kind: SeatKind | 'vacant';
  bloc: Bloc;
  /** Whether it is, or would be, a seat of the holder the sketch was made for: their own or a delegate's. */
  mine: boolean;
}

/** A board in a few lines, as it is or as it would be; `mine` counts the seats of the holder it was made for. */
export interface BoardSketch {
  size: number;
  seats: SeatSketch[];
  blocs: BoardBlocs;
  mine: number;
}

/** How the seats of a board are shared out; a majority is more than half of `size`. */
export interface BoardBlocs {
  size: number;
  founders: number;
  investors: number;
  independent: number;
  vacant: number;
  majority: 'founders' | 'investors' | 'none';
}

/** The sector a holding is said to be of, which no pack has: it is in none. */
export const HOLDING_SECTOR = 'holding';

/** What somebody has paid for what they still hold: the player (`PlayerState`) and each holding have such books, nobody else. */
export interface Books {
  /** By company held: what the shares still held were paid; and the day on which that money was spent, on average by amount. */
  costBasis: Record<Id, Cents>;
  costDay: Record<Id, Day>;
  /** Past losses not yet set against a gain. */
  lossCarry: Cents;
}

/**
 * What a company has for being a holding: its business is to own others, holdings included. Its shares, board, Chair, rounds, listing and dividends are those of any
 * company, by the same code; it has no sales, sector (`HOLDING_SECTOR`), product, course, setbacks or executives.
 */
export interface Holding {
  books: Books;
  /** What its holders have put in and not yet had back, in cash and in shares at what these had cost: it returns after the profits, and untaxed up to what it cost each of them. */
  paidIn: Cents;
  /** What it has paid in tax so far. */
  taxPaid: Cents;
  /** What its companies have paid it, and what it has gained by selling, since the last month was closed, tax taken: it becomes the `revenue` of the month (holdingMonth.ts). */
  earnedM: Cents;
  /** The last day a company of its own paid it a dividend, and the last it paid one. */
  lastReceived: Day | null;
  lastPaidOut: Day | null;
  /** Since when its holders disagree and nobody decides for it: it does not vote, buy or pay; null if somebody does. */
  blockedSince: Day | null;
  /** Of its holders one has named a price, and the other has until that day, not included, to say whether to buy or to sell at it; and the last day one did. */
  buyout: Buyout | null;
  lastBuyout: Day | null;
  /** By company, the last day on which shares of it came in from who decides for the holding, and that on which they went out to them; absent if none ever did. */
  dealt?: Record<Id, { in?: Day; out?: Day }>;
  /** Those of the last five years, by the day, where there were others in it: a few, the worst among them (`MOST_DEALS`, ownDeals.ts). Whoever has lost by one says no to the next (R223); absent for none. */
  deals?: OwnDeal[];
  /** Who leads it, if they have been voted in, or kept there by a vote: they decide for it also where somebody else has more than they have (R211); absent if not. */
  votedIn?: Id;
  /** The day it was listed; absent if it is not. */
  listedOn?: Day;
  /** The logo that who founded it has given it; absent for the automatic one. */
  logo?: SavedShape;
}

/** Shares of a company that went into a holding from the side of who decides for it (`withId`), or out of it to them; `value`, what they were counted for. `who`: the others who had a part of it then, there or in one above, ascending; and the holdings in which they had it. `felt`: whoever lost by it thinks the worse of the player already. */
export interface OwnDeal { companyId: Id; way: 'in' | 'out'; shares: number; value: Cents; day: Day; withId: Id; who: Id[]; felt?: true }

export interface Buyout { byId: Id; toId: Id; pricePerShare: Cents; openedDay: Day; until: Day }

export interface Company {
  /** There if the company is a holding, and then `sectorId` is `HOLDING_SECTOR`; absent for one that works. */
  holding?: Holding;
  id: Id;
  name: string;
  sectorId: string;
  country: string;
  currency: string;
  stage: Stage;
  foundedDay: Day;
  employees: number;
  /** Last month. */
  revenueM: Cents;
  /** Last month. */
  costsM: Cents;
  debt: Cents;
  /** 0..1, hidden. */
  quality: number;
  /** The part of `quality` that is the work of whoever has looked after the product, above zero or below; hidden. */
  polish: number;
  /**
   * What the market makes of the business for the name the company has, times what
   * its accounts say: 1 is neutral. It moves slowly (see `stepNameFactor`).
   */
  nameFactor: number;
  /** The same for what the stock market thinks of it beyond its accounts; hidden, and 1 while private. */
  marketView: number;
  /**
   * How far it has come from being priced for its sales to being priced for its profits,
   * 0..1: it starts to grow when the company becomes mature.
   */
  maturity: number;
  marketShare: number;
  ceoId: Id;
  ceoSinceDay: Day;
  /** Monthly, paid by the company; decided by the board where there is one. */
  ceoPayM: Cents;
  /**
   * What who leads it was promised to come, a month, where it was more than the post pays: found among everybody (sought.ts). They are paid no less until another
   * pay is voted, and it goes with them. Of the player who leads it, in a holding too, what they have asked for and were granted (`agreedPayM`). Absent if nothing was.
   */
  ceoAsked?: Cents;
  course: Course;
  /** The day it took that course: it may not take another too soon (`team.courseCooldownQuarters`). */
  courseSinceDay: Day;
  /**
   * Shares given to executives with their posts in the last twelve months, oldest first (`team.grantYearlyCap`).
   * `to` is there only for the player, who gives them back if they leave too soon by choice, and may not sell them
   * before: theirs are kept as long as they have them, and are only those they still have.
   */
  grants: { day: Day; shares: number; to?: Id }[];
  /** Who holds each first-level post; null while it is empty and the CEO covers it. */
  execs: Record<ExecArea, Exec | null>;
  /** Null until the company has a shareholder who is not a founder; then for life. */
  board: Board | null;
  shares: Record<Id, number>;
  sharesOutstanding: number;
  listed: boolean;
  /** Per share, listed only. */
  price: Cents | null;
  distressMonths: number;
  /** Yearly checks in a row with revenue well below the year before (see financials.ts). */
  badYears: number;
  /** Funding rounds closed successfully so far. */
  roundsClosed: number;
  /** When its latest funding round failed. */
  lastFailedRoundDay: Day | null;
  /** When an increase was last voted down, or came to nothing: only of the companies held to it (`isPlayersCare`). */
  lastRefusedRoundDay?: Day;
  /** While it is below zero, the vote on new capital that has already kept it from failing: there is one. */
  savedByVote?: Id;
  seekingSaleUntil: Day | null;
  /** Its motions still awaiting an outcome, ascending (kept by governance.ts). */
  pendingMotionIds: Id[];
  /** Its latest funding round, as long as `world.rounds` remembers it (kept by rounds.ts). */
  lastRoundId: Id | null;
  /** Something new is coming for its customers, or has overtaken it; absent otherwise (kept by longRun.ts). */
  challenge?: Challenge;
  /** What setbacks have left behind and is still felt; absent until the first of them, then empty if nothing (kept by setbacks.ts). */
  effects?: LastingEffect[];
  /** Who lends their face to it, by the day they began; absent until the first, then empty if nobody (kept by faces.ts). */
  faces?: FaceDeal[];
  /** The customers it has because they know its faces, or who is played and leads it: the growth of its sales that brought them, month upon month; absent for none (kept by faces.ts). */
  drawn?: number;
  /** Last 120 months. */
  history: MonthPoint[];
}

/** How a long established company is overtaken: signs that everybody sees, then the fall. */
export interface Challenge {
  /** Since when everybody can see it coming. */
  sinceDay: Day;
  /** From when its product is worth less and customers leave: hidden until then, like all that follows; then the day it was told. */
  fallsOn: Day;
  endsOn: Day;
  /** What is left of the idea it was founded on, 0..1. */
  keep: number;
  fallen: boolean;
  /** How well the company has answered, 0..1: 0 it does nothing, 1 the fall never comes. */
  answer: number;
  /**
   * The same as far as the player can tell, or everybody in a world without one: month by month, from the stars
   * of who was at the head of the product. Absent if nothing was done (kept by setbacks.ts).
   */
  seen?: number;
  /** How much it spends on answering, of the two that are possible; absent if nothing (kept by setbacks.ts). */
  effort?: 1 | 2;
}

export interface MonthPoint {
  day: Day;
  revenue: Cents;
  profit: Cents;
  cash: Cents;
  /**
   * What the whole company went for: if private its true value, which nobody sees; if
   * listed what it cost on the market, and 0 for the months before it was listed.
   */
  valuation: Cents;
}

export type MotionKind =
  | 'acquisition' | 'capitalIncrease' | 'ipo' | 'liquidation' | 'seekSale'
  | 'dividend' | 'replaceCeo'
  | 'course' | 'ceoPay' | 'electChair' | 'acquire' | 'appointIndependent' | 'revokeIndependent'
  /** Of a holding: a deal with who decides for it, or who is in their hands (`RelatedDeal`), on which the others vote; and a change of the group (`Reshape`). */
  | 'related' | 'reshape'
  /** Who leads the company, or a relative of theirs, is to be paid to lend it their face (`FaceDeal`): `personId`, `feeM`. The other shareholders vote. */
  | 'face';

/** What `Motion.payload` holds of a `related` deal: which shares, from whom to whom (one of the two is the holding), at what price each. */
export type RelatedDeal = {
  companyId: Id; fromId: Id; toId: Id; shares: number; pricePerShare: Cents;
  /** Which command it is, by its place in `THROUGH`; what is put in a round, and whether with a seat; the round, or the bid that is accepted; and who has agreed, as in `Reshape`. */
  how?: number; amount?: Cents; seat?: number; refId?: Id;
  agreed?: number;
};
/** The changes of a group, in the order in which `payload.what` counts them from 0. */
export type ReshapeWhat = 'contribute' | 'handUp' | 'merge' | 'dissolve' | 'branch';
export const RESHAPES: readonly ReshapeWhat[] = ['contribute', 'handUp', 'merge', 'dissolve', 'branch'];
/**
 * What `Motion.payload` holds of a change: `companyId` is the company moved, the holding that is merged or dissolved, or the branch; `otherId` the holding it goes under or is
 * merged into, or who leaves with the branch; 0 for what there is none of. `newShares`, the most that is given for `shares`: of the holding, or of the branch.
 */
export type Reshape = {
  what: number; companyId: Id; otherId: Id; shares: number; newShares: number;
  /** The most that is paid in cash besides: to who leaves with a branch, or, to close one below zero, by who asks for it into the holding right above. */
  cash?: Cents;
  /** Who gives: whoever brings a company in, the holding that hands up or loses a branch, the one that is merged. */
  fromId?: Id;
  /** Of the holdings that must agree, in the order in which they are asked, a bit for each that has. */
  agreed?: number;
};

/** One post in one company; `area` is non-null only for `cLevel`. */
export interface PostRef {
  companyId: Id;
  kind: 'ceo' | 'cLevel' | 'chair' | 'director';
  area: ExecArea | null;
}

/** A post the player is offered (kept by jobs.ts); nobody else is given it until they answer or the offer expires. */
export interface JobOffer extends PostRef {
  id: Id;
  /** Monthly, before tax. */
  payM: Cents;
  /** The part of the company, after the issue, that comes with it; 0 for none. */
  sharesPart: number;
  openedDay: Day;
  /** The first day on which it is no longer there. */
  expiresDay: Day;
  /** Why the post is free. With anything but `vacant`, whoever leads the company stays until the answer. */
  why: 'vacant' | LeaveHow;
}

/** Why a company says no to an application, as it may be told: somebody else looked better, or it takes nobody now. */
export type RefusalWhy = 'betterCandidate' | 'notHiring';

/** A post the player has asked for (kept by jobs.ts). */
export interface Application extends PostRef {
  id: Id;
  sinceDay: Day;
  /** The day of the answer; for the head of a company that has one, the last on which it still waits for them to go. */
  answersDay: Day;
  /** The company has said no, or the player has taken it back, and when: it stays here until it may be asked again. Absent while it waits. */
  refused?: { day: Day; why: RefusalWhy | 'withdrawn' };
}

/** What a company led by the player goes on doing by itself. */
export interface Delegation {
  hiring: boolean;
  funding: boolean;
}

/** Something that has happened in a company of the player's and waits for their choice (kept by setbacks.ts). */
export interface Setback {
  id: Id;
  companyId: Id;
  /** Which one: `SetbackDef.id` in the data pack. */
  def: string;
  openedDay: Day;
  /** The first day on which the prudent option is taken for them. */
  deadlineDay: Day;
}

/** What a setback has left behind in the company, for some months. */
export interface LastingEffect {
  from: Day;
  /** The first day on which it no longer counts. */
  until: Day;
  /** Added to the monthly growth of sales. */
  growthM?: number;
  /** What all its costs are multiplied by. */
  costs?: number;
  /** Of what comes of something that is said (talk.ts, worldPublic.ts): of whom it is said, the player or who is in its advertising. Absent for all the rest. */
  saidOf?: Id;
}

/**
 * Somebody known by everybody lends their face to a company, and its till pays them: one a person for each company. It is the one contract of public life, whoever has asked for it: a sponsor of who is played is a company
 * that has them here, and a testimonial of theirs is whoever is here in a company of their own.
 */
export interface FaceDeal {
  personId: Id;
  feeM: Cents;
  since: Day;
  until: Day;
  /** So far, before tax. */
  paid: Cents;
  /** What is paid today in place of `feeM`, by a company of the player's to them or to a relative: no more than it is worth to it (faces.ts). As much as `feeM` once it is worth that again; absent if it has never been less. */
  nowM?: Cents;
  /** It goes on for another year when it is over, if both still want it. */
  renews?: true;
}

/** What somebody may do in a company for the post they have there (see mandate.ts). */
export type Power =
  | 'hire' | 'dismiss' | 'course' | 'round' | 'dividend' | 'purchase' | 'seekSale' | 'listing' | 'ownPay' | 'delegate';
/** In the order in which the interface shows them. */
export const POWERS: readonly Power[] = [
  'hire', 'dismiss', 'course', 'round', 'dividend', 'purchase', 'seekSale', 'listing', 'ownPay', 'delegate',
];

/**
 * Why they may not: no post there, or one of another area; the board decides it and they are not
 * the one to ask; it waits for an answer already; the last one was too lately; the company has not the
 * cash, or no profit; they would deal with themself; the company is not ready for it; the figure is
 * beyond what is allowed; the company is in decline, and buys nobody; it is still an idea, and its money lasts too long for investors to listen.
 */
export type PowerBlock =
  | 'noPost' | 'otherArea' | 'boardDecides' | 'pending' | 'cooldown' | 'noCash' | 'noProfit' | 'conflict' | 'notReady' | 'outOfRange'
  | 'inDecline' | 'hireMonths' | 'idea' | 'closing';

/**
 * Why a motion came to nothing: the company was sold or ended, or changed hands; the
 * CEO it was about had gone; whoever it named for a seat or for the chair could not
 * take it; nobody sat on the board any more.
 */
export type VoidWhy = 'companyEnded' | 'ceoChanged' | 'candidateGone' | 'boardEmpty' | 'notNeeded' | 'raising' | 'cashChanged' | 'termsChanged' | 'priceChanged' | 'notInTime' | 'partGone';

/** Why a round that was decided does not open: nobody would come, they would put in less, they would not pay that price, the shares are no longer as many, or closing the company is being voted on. */
export type NotOpened = 'nobody' | 'less' | 'price' | 'shares' | 'closing';

/** A vote of the shareholders or of the board (kept by governance.ts). */
export interface Motion {
  id: Id;
  companyId: Id;
  kind: MotionKind;
  /** Null when the company itself proposes. */
  proposerId: Id | null;
  body: MotionBody;
  openedDay: Day;
  /** Nobody votes before this day; equal to openedDay unless the item waits for a meeting or was deferred. */
  votingFromDay: Day;
  deadlineDay: Day;
  deferredOnce: boolean;
  /** Directors run by the game who asked for the item when its Chair would have put it off, ascending; not who put it on the table (see `isAskedByMost`). */
  backers: Id[];
  /** Position among the board items of the same company applied on the same day; 0 for the assembly. */
  order: number;
  threshold: 'simple' | 'twoThirds';
  /** Holder -> vote; weighted by the shares held when counting. */
  votes: Record<Id, 'yes' | 'no'>;
  /** Terms of the decision, by kind. */
  payload: Record<string, number>;
  status: 'open' | 'passed' | 'rejected' | 'void';
  /** True once `stepMotionsDay` has returned it, so its outcome is applied only once. */
  reported: boolean;
  /** How the vote ended; kept only in a world with a player, absent while open. */
  result?: MotionResult;
  /** Why it is void; absent otherwise, and on motions cancelled before reasons were kept. */
  voidWhy?: VoidWhy;
  /** Of a deal of a holding, or a change of a group, that has passed: since when it has waited for the day on which those shares may be traded (`settleReshape`); absent if it never had to. */
  waitsSince?: Day;
  /**
   * That the player, as a shareholder, has asked the board for this item, and the day
   * they did; for a change of course, the one they asked for (an index of `COURSES`),
   * which may not be the one the board is discussing. Absent otherwise: nobody else needs it.
   */
  asked?: { day: Day; course?: number };
  /**
   * On an item about buying another company: the player has sat on the board, in person, or led
   * the company while it was on the table, and so knows of it until
   * it is carried out, whatever they have sold since. Absent otherwise.
   */
  playerKnows?: true;
  /**
   * On an item of a board: it was on the table when the player left their seat there. While it is
   * pending it still keeps them from trading, as it does who has stayed. Absent otherwise.
   */
  playerSaw?: true;
  /** On what the player asked for: how many of the votes each of their traits has moved, for it above zero and against it below. Absent if none. */
  swayed?: Record<TraitId, number>;
  /** On what the player asked for, or on the player: who has voted otherwise than they would have, for what they think of them; and on what another asked for, in a company where the player hears of it, for what there is between their families. Absent if nobody. */
  leans?: Lean[];
}

/** That somebody was inclined towards the player, or against them, enough to change something (see sways.ts); `who` may be a fund or a company. */
export interface Lean {
  who: Id;
  way: 'helped' | 'hurt';
  /** What they think of the player, how much more famous the player is, or what there is between their families. */
  why: 'opinion' | 'awe' | 'house';
  /** Not towards the player but towards this person of the world, whose family and theirs are allies or at feud. */
  towards?: Id;
}

/** The count on the day a motion closed, which later trades do not change; in shares. */
export interface MotionResult {
  day: Day;
  yes: number;
  no: number;
  outstanding: number;
  /** Held by the player. */
  playerShares: number;
}

/** The motions a shareholder may put on the agenda. */
export type ProposableKind = Extract<
  MotionKind, 'replaceCeo' | 'dividend' | 'seekSale' | 'liquidation' | 'appointIndependent' | 'revokeIndependent'
>;

/**
 * Why a motion cannot be proposed now: the company is gone, the stake is too
 * small, one of that kind awaits its outcome, the holder has already asked the board for
 * it and it waits for a meeting, one was rejected, the CEO changed
 * or a dividend was approved too recently, there is no profit to pay out, there is one but
 * paying it would leave less cash than the reserve, or the company is being sold, listed or
 * financed at a price that counts on the cash it has; or it is still an idea, which nobody buys whole; or, to close a listed holding, it has shares that are not listed; or, to close any holding, it is below zero
 * and who asks could not pay what is missing.
 */
export type ProposalBlock =
  | 'ended' | 'belowThreshold' | 'alreadyOpen' | 'alreadyAsked' | 'cooldown' | 'noProfit' | 'cashBelowReserve'
  | 'dealPending' | 'idea' | 'hasPrivate' | 'belowZero';

/**
 * Why a shareholder may not ask the board for a course now: the stake is too small, no
 * board decides the course, it is the course the company has, the board is already
 * discussing one (as far as they can see), they have asked already, or that course was
 * rejected, or the one in force taken, too lately.
 */
export type CourseBlock = 'belowThreshold' | 'noBoard' | 'current' | 'alreadyOpen' | 'alreadyAsked' | 'cooldown';

/** An investment vehicle run by the game; it holds cash and shares under its own id. */
export interface Fund {
  id: Id;
  name: string;
  kind: 'vc' | 'pe' | 'familyHolding';
  familyId: Id | null;
  country: string;
  currency: string;
}

/** What an AI investor looks for; the holder is a person (angel) or a fund. */
export interface InvestorProfile {
  holderId: Id;
  kind: 'angel' | Fund['kind'];
  stages: Stage[];
  /** Null for any sector. */
  sectors: string[] | null;
  ticketMin: Cents;
  ticketMax: Cents;
}

/** A capital increase open to subscription (kept by rounds.ts). */
export interface Round {
  id: Id;
  companyId: Id;
  label: 'pre-seed' | 'seed' | 'A' | 'B' | 'C' | 'D+';
  targetAmount: Cents;
  pricePerShare: Cents;
  minTicket: Cents;
  openedDay: Day;
  closesDay: Day;
  /** Holder -> amount asked for; held in escrow while the round is open, then kept as a record. */
  commitments: Record<Id, Cents>;
  status: 'open' | 'closed' | 'failed' | 'void';
  /** Paid for the shares issued; 0 until closed. */
  raised: Cents;
  /** Whether whoever leads the round may have a seat on the board. */
  seatOffered: boolean;
  /** Subscribers who ask for a board seat if they lead the round, ascending. */
  seatRequests: Id[];
  /**
   * Who asked for that price, if it was below their own estimate of a share on the day they asked or on the day the
   * round opened, or if by then they had left the post they asked with (see `noteAsked`): neither they nor a company in which they hold shares, directly or through others, may put in more than their part.
   * Absent otherwise. Who asked is in `payload.askedBy` of the motion, if others had to vote.
   */
  askedBelow?: Id;
  /** Asked for by who leads the company though investors would not hear of it, and none will come. Absent otherwise: also where it was, and somebody will. */
  unheard?: true;
  /** Asked by the player for more money than such a company usually asks for, at a price above all their estimate, or both, by what they knew that day. Absent otherwise. */
  over?: RoundOver;
}

export type RoundOver = 'amount' | 'price' | 'both';

export interface Tombstone {
  id: Id;
  name: string;
  sectorId: string;
  foundedDay: Day;
  endedDay: Day;
  fate: 'bankrupt' | 'acquired' | 'liquidated';
  acquirerId?: Id;
  /** It was listed or established when it ended, or may have been in a game that did not write it down: remembered for ever, like one the player has held. */
  major?: true;
}

export type NewsKind =
  | 'founded' | 'roundOpened' | 'roundClosed' | 'roundFailed' | 'acquired' | 'ipo' | 'dividend'
  | 'bankrupt' | 'liquidated' | 'ceoChanged' | 'motionOpened' | 'motionResolved' | 'death'
  | 'playerTrade' | 'playerForcedSale' | 'pendingCancelled' | 'playerAllotment' | 'playerDividend'
  | 'bidReceived' | 'doubled' | 'sectorPhase'
  | 'execHired' | 'execLeft' | 'courseChanged' | 'chairElected' | 'seatChanged'
  | 'playerYear' | 'split' | 'challenged' | 'overtaken' | 'heldOff'
  /** New capital that was being decided on is withdrawn, as the money is enough again. */
  | 'capitalNotNeeded'
  /**
   * About the working life of the player, and of nobody else; the last two are of a company they lead: that it has cash
   * for less than six months, and how a purchase ended that they had asked for or knew of (also from its board).
   */
  | 'jobOffered' | 'jobOfferClosed' | 'applicationAnswered' | 'postLost' | 'shortOfCash' | 'purchaseEnded'
  /** Of any company: told to whoever holds shares or a post there, and to everybody if it is listed. */
  | 'setbackOpened' | 'setbackSettled'
  /**
   * Of the life of the player, and told to nobody else: how a choice ended, or that it was taken back; that money lent is over; what somebody
   * has become to them, or is no more, which marks their life while the rest passes; what came of something they asked.
   */
  | 'lifeSettled' | 'lifeClosed' | 'loanEnded' | 'tieChanged' | 'approached'
  /**
   * Of the family of the player, and told to nobody else: whom it is about is `personId`, who is the player only for their own health; whoever else there is in it is
   * `data.otherId`, with their name in `data.other`, for they may be forgotten. Written by household.ts (`tellFamily`), which says what each has.
   */
  | FamilyNews
  /** Of a holding: see `HoldingNews`. */
  | HoldingNews
  /** Of what somebody leaves: see `EstateNews`. */
  | EstateNews
  /** Of the great families: see `HouseNews`. */
  | HouseNews
  /** Of public life: see `PublicNews`. */
  | PublicNews
  /** The player and `personId` have talked about what it takes to have them, or to be had, in a company, and it came to nothing (`data.how`). */
  | 'talksOver'
  /** Of the player alone: a course finished or left, which passes (`studied` keeps it); and a trait that life has given them, which marks it. */
  | 'courseEnded' | 'traitGained';

/**
 * Somebody the player was courting is no more so; has asked them to marry; a wedding; an end to a marriage; that the other thinks of leaving; a child born or adopted;
 * one come of age; what a relative feels, or feels no more; a relative who has died; one who has finished studying; a trait that has formed in a child of the player's.
 */
export type FamilyNews =
  | 'courtshipEnded' | 'proposalReceived' | 'married' | 'parted' | 'marriageCold' | 'childCame' | 'cameOfAge' | 'healthChanged' | 'relativeDied' | 'studiesOver' | 'traitFormed';
export const FAMILY_NEWS: readonly FamilyNews[] = [
  'courtshipEnded', 'proposalReceived', 'married', 'parted', 'marriageCold', 'childCame', 'cameOfAge', 'healthChanged', 'relativeDied', 'studiesOver', 'traitFormed',
];

/**
 * A holding founded, by whom (`personId`); one dissolved, merged into another or left with nothing, and how (`data.how`: `dissolved`, `merged`, `emptied`); a company moved
 * within a group (`data.fromId`, `data.toId`), or a branch that left it (`data.toId`); nobody decides for one any more, or somebody does again (`data.on`: 1 or 0); a price named by one half to the
 * other, and how it ended (`data.how`: `asked`, `bought`, `sold`); what a holding of the player's has been paid by a company of its own (`gross`, `tax`, `net`).
 */
export type HoldingNews = 'holdingFounded' | 'holdingEnded' | 'groupChanged' | 'holdingBlocked' | 'buyoutNamed' | 'holdingDividend' | 'othersJoined';
export const HOLDING_NEWS: readonly HoldingNews[] = ['holdingFounded', 'holdingEnded', 'groupChanged', 'holdingBlocked', 'buyoutNamed', 'holdingDividend', 'othersJoined'];

/**
 * Of what one leaves, and told to the player alone; `personId` is whom it is about, `companyId` the company. Written by estateNews.ts (`tellEstate`), which says what each has: a will written, or
 * mended as it was carried out; a gift made, or asked back for debts; who was played has died or retired, and what the player has had; who holds it against them, and no more; what goes with it
 * (seats, companies left without who led them, what waited for an answer, shares promised, contacts); the tax; pacts; and, of old games, the years that are certain, who has come, and the end.
 */
export type EstateNews =
  | 'willWritten' | 'willMended' | 'giftMade' | 'giftAnswers' | 'headDied' | 'headRetired' | 'inherited' | 'spouseInherited' | 'slighted' | 'reconciled'
  | 'seatsPassed' | 'seatsLeft' | 'leaderless' | 'affairsClosed' | 'promiseCut' | 'contactsPassed' | 'estateTax' | 'taxShort' | 'taxPart' | 'taxOver' | 'taxWaits' | 'taxSale' | 'estateSold'
  | 'pactMade' | 'pactRenewed' | 'pactLeft' | 'pactLed' | 'pactOver' | 'yearsAhead' | 'lineEnds' | 'descendantsCame' | 'dynastyEnded';
export const ESTATE_NEWS: readonly EstateNews[] = [
  'willWritten', 'willMended', 'giftMade', 'giftAnswers', 'headDied', 'headRetired', 'inherited', 'spouseInherited', 'slighted', 'reconciled',
  'seatsPassed', 'seatsLeft', 'leaderless', 'affairsClosed', 'promiseCut', 'contactsPassed', 'estateTax', 'taxShort', 'taxPart', 'taxOver', 'taxWaits', 'taxSale', 'estateSold',
  'pactMade', 'pactRenewed', 'pactLeft', 'pactLed', 'pactOver', 'yearsAhead', 'lineEnds', 'descendantsCame', 'dynastyEnded',
];

/**
 * A life card about somebody, once it is over: the day; `LifeCardDef.id`; the option taken; whether it ended well; whether the player chose it, or nobody did in time; how much it counted between
 * the two (lifeEvents.ts); and the company it was about, which may be no more.
 */
export type CardMoment = [day: Day, defId: string, option: number, isGood: 0 | 1, isMine: 0 | 1, counts: number, companyId: Id | null];
/** What may come to a child of the player's without a card, and is remembered all the same (moments.ts). */
export type MilestoneKind = 'school' | 'studies' | 'teacher' | 'studiesOver' | 'firstJob' | 'ownHome' | 'wedding' | 'firstChild';
export const MILESTONES: readonly MilestoneKind[] = ['school', 'studies', 'teacher', 'studiesOver', 'firstJob', 'ownHome', 'wedding', 'firstChild'];
/**
 * One of those days. The detail: of a school `first` or `next` and which; of studies, chosen or finished, how far and in what; of a teacher what they teach; of a job the area, or `ceo`; else nothing.
 * `isGood` is 0 for studies against their wish. Last who else it was, or the company of the job: they may be no more.
 */
export type DayMoment = [day: Day, kind: MilestoneKind, detail: string, isGood: 0 | 1, isMine: 0 | 1, counts: number, otherId: Id | null];
export type Moment = CardMoment | DayMoment;

/**
 * Of the great families, written by greatHouses.ts (`tellHouse`), which says what each has; `data.houseId` and `data.house` are the family and its name, `data.withId` and `data.with` the other: one has become
 * great, or is no more; two are joined by a wedding; one has another head; what one had is divided; an alliance, a feud, an alliance that a market has worn, and the end of either; and, of that of the player alone, a star more or less of prestige.
 */
export type HouseNews = 'houseRose' | 'houseFell' | 'houseWedding' | 'houseHead' | 'houseDivided' | 'allianceMade' | 'feudBegun' | 'houseTieOver' | 'prestigeChanged' | 'allianceWorn' | 'mayAlly';
export const HOUSE_NEWS: readonly HouseNews[] = ['houseRose', 'houseFell', 'houseWedding', 'houseHead', 'houseDivided', 'allianceMade', 'feudBegun', 'houseTieOver', 'prestigeChanged', 'allianceWorn', 'mayAlly'];

/**
 * Of public life (publicLife.ts, `tellPublic`, which says what each has); `personId` is whom it is about. How popular somebody is has changed by a star; somebody lends their face to a company, or does no more;
 * what they have done is talked about, by a fact of the game (`PublicFact`); what they have answered; a prize. Of who has a real name only that they lend their face to a company, and that they do no more.
 */
export type PublicNews = 'popularityChanged' | 'faceSigned' | 'faceCut' | 'faceOver' | 'publicTalk' | 'publicAnswer' | 'publicPrize';
export const PUBLIC_NEWS: readonly PublicNews[] = ['popularityChanged', 'faceSigned', 'faceCut', 'faceOver', 'publicTalk', 'publicAnswer', 'publicPrize'];

/** An entry of the event log (kept by news.ts). */
export interface News {
  id: Id;
  day: Day;
  kind: NewsKind;
  companyId: Id | null;
  personId: Id | null;
  /** Details by kind; the text itself is written by the UI. */
  data: Record<string, number | string>;
  /**
   * About the player or a company they held then: kept whole for ten years; after that what
   * marked their life stays, and the rest becomes one entry a year for each company.
   */
  concernsPlayer: boolean;
}

/** What a company's story tells of. */
export type StoryKind =
  | 'round' | 'roundFailed' | 'ceo' | 'ipo' | 'takenOver' | 'bought' | 'doubled' | 'challenged' | 'overtaken' | 'heldOff';

/** Something everybody could see happen to a company (kept by story.ts): never an amount. */
export interface StoryEvent {
  day: Day;
  kind: StoryKind;
  /** The new CEO, the fund that took the company over, or the company it bought; null otherwise. */
  ref: Id | null;
  /** Of a funding round; null otherwise. */
  label: Round['label'] | null;
}

/** What an observer knows of a figure (see knowledge.ts); `low` equals `high` when exact. */
export interface Estimate {
  low: Cents;
  high: Cents;
  exact: boolean;
}

export type Field = 'revenueY' | 'profitY' | 'cash' | 'valuation';

/** How the revenue of a company is going, year on year, as far as an observer can tell. */
export type Trend = 'boom' | 'growing' | 'flat' | 'shrinking';

/** How close the observer is to a company; `insider` is who has a post there, with or without shares. */
export type Access = 'holder' | 'insider' | 'listed' | 'outsider';

/** State of the sfc32 generator: four unsigned 32-bit integers. */
export interface Rng {
  a: number;
  b: number;
  c: number;
  d: number;
}

/** State of the economic cycle, updated monthly by macro.ts. */
export interface Macro {
  /** Market mood, -1..1. */
  sentiment: number;
  /** Monthly revenue growth added to a fully cyclical company; centred on 0. */
  growth: number;
  /** Yearly interest rate, 0..0.12. */
  rate: number;
}

/** What everybody says of a sector: phases last for years (see cycles.ts). */
export type SectorPhase = 'boom' | 'expansion' | 'normal' | 'slowdown' | 'crisis';

/** The market of a sector, updated monthly by macro.ts and cycles.ts. */
export interface SectorMarket {
  /** Yearly revenue of the whole market. */
  size: Cents;
  /** Yearly, as a fraction. */
  growth: number;
  phase: SectorPhase;
  phaseSince: Day;
  /** How business is going, -1..1: follows the phase in a few months. */
  heat: number;
  /** How keen investors are, -1..1: follows the heat late. */
  mood: number;
  /** The part of it that the companies of the sector sell for, all together, noted each month; absent in the first decades (see longRun.ts). */
  sold?: number;
  /** How business and the mood of investors have gone, month by month, from 100: a sign of the trend, not the value of anything. */
  index: number[];
}

/** Shares of a private company the player offers to whoever wants the whole lot. */
export interface Listing {
  id: Id;
  companyId: Id;
  /** The holding whose shares they are; absent if they are the player's own. */
  via?: Id;
  shares: number;
  pricePerShare: Cents;
  openedDay: Day;
}

/** The player's bid for part of someone's private stake; its cash waits in escrow. */
export interface BuyOffer {
  id: Id;
  companyId: Id;
  sellerId: Id;
  /** The holding that buys, with its cash; absent if it is the player. */
  via?: Id;
  shares: number;
  pricePerShare: Cents;
  openedDay: Day;
  decidesDay: Day;
}

/**
 * An investor's unasked bid for some of the player's shares of a private company.
 * Nothing is set aside for it: it stands as long as the buyer can pay.
 */
export interface Bid {
  id: Id;
  companyId: Id;
  buyerId: Id;
  /** The holding whose shares are asked for; absent if they are the player's own. */
  via?: Id;
  /** The most the buyer takes; the player may sell fewer. */
  shares: number;
  pricePerShare: Cents;
  openedDay: Day;
  /** The first day on which it is no longer there. */
  expiresDay: Day;
}

/**
 * A logo as a save holds it: short lists (see `src/logos/v2/save.ts`, which writes them and reads them back).
 * The engine knows no drawing: it only keeps what has this shape (see logoShape.ts).
 */
export type SavedShape = [version: number, style: string, width: number, colours: string, elements: unknown[][]];

/** A company founded by the player, alive or not, and all that is kept of it for that reason (see founding.ts). */
export interface FoundedCompany {
  /** What founding it cost, gone at once and no part of what the shares were paid. Absent in games of before. */
  cost?: Cents;
  id: Id;
  day: Day;
  sectorId: string;
  /** The logo they have given it; absent for the automatic one. It outlives the company, as its mark does. */
  logo?: SavedShape;
  /** Shares of theirs that they keep for the executives still to come; absent if none. */
  pool?: number;
  /**
   * Whom they chose to lead it and what they promised, absent if they led it themself. The pay holds as long as that
   * person leads the company; `sharesDue` are theirs from the day after the founding, and gone from here once given.
   */
  lead?: { personId: Id; payM: Cents; sharesDue?: number };
  /** What shareholders have paid into it, less the costs of founding it: see `putIn` in ideaWorth.ts. */
  paidIn: Cents;
  /** How much of that was the player's, and what they have had from who bought their shares while it was valued for its idea. */
  own: Cents;
  taken: Cents;
  /** How much of what was paid in has been spent on the work: see `noteWork` there. */
  worked: Cents;
  /**
   * Who else has paid for shares of it, in a round or to the player, and still has them: how many and what for. What they were given, or
   * have from who was given it, is not here. Absent if nobody.
   */
  payers?: Record<Id, { shares: number; paid: Cents }>;
  /** The player, who does not lead it, has been told that its money is about to end, and it still is. */
  toldOfCash?: true;
  /**
   * The player has led it since they founded it, it is still an idea, and nobody else has put money in it: it spends less (`leanPart`).
   * Once gone it never comes back.
   */
  lean?: true;
  /** What a share cost in the last round it closed; absent if none, and once it has grown. */
  roundPrice?: Cents;
  /** It has been more than a seed: whatever became of it then, it was not left small. */
  grown?: true;
}

/** What only the player has; their cash and shares are kept like everyone's. */
export interface PlayerState {
  /**
   * The stretches of days in which they led a company, or an area of one, in posts that have ended: in order, and apart. Not of their own
   * that have not grown. Absent if there are none, and in games of before until a post ends: their career says it (`daysWorked`).
   */
  worked?: [Day, Day][];
  /** Index into `Params.lifestyles`. */
  lifestyle: 0 | 1 | 2;
  salaryM: Cents;
  /** By company held: what the shares still held were paid. */
  costBasis: Record<Id, Cents>;
  /**
   * By company held: the day on which that money was spent, on average by amount.
   * Missing for shares bought before the game kept it: nothing is made up for them.
   */
  costDay: Record<Id, Day>;
  /** Past losses not yet set against a gain. */
  lossCarry: Cents;
  taxPaidTotal: Cents;
  /** Month ends in a row with cash below zero. */
  negativeMonths: number;
  gameOver: boolean;
  listings: Record<Id, Listing>;
  offers: Record<Id, BuyOffer>;
  /** What investors have offered for the player's private shares and still stands. */
  bids: Record<Id, Bid>;
  /** By company, the day from which the stake has been enough to see it from within. */
  insiderSince: Record<Id, Day>;
  /** Whoever the player has had to do with and is alive, and since when (kept by careers.ts). */
  met: Record<Id, Day>;
  /** Every company the player has ever held shares of, gone or not, and the day they first did. */
  everHeld: Record<Id, Day>;
  /** By company held: what its dividends have brought since the holding began, after tax, and the tax. */
  received: Record<Id, { net: Cents; tax: Cents }>;
  /** Monthly, as far as the player can tell what they own is worth; the last 600. */
  netWorthHistory: { day: Day; value: Cents }[];
  /** The same each 1 January, for ever. */
  longWorth: { day: Day; value: Cents }[];
  /** One point each 1 January, for ever, and whom it is about: a dynasty is played by several people. `abilities`: the five of that day. */
  careerHistory: { day: Day; personId: Id; fame: number; abilities: number[] }[];
  /** What the player has been offered and what they have asked for, by the id of each (kept by jobs.ts); ids of `World.nextWorkId`. */
  jobOffers: Record<Id, JobOffer>;
  applications: Record<Id, Application>;
  /** By company led: what it still does by itself. With no entry, everything (kept by mandate.ts). */
  delegated: Record<Id, Delegation>;
  /** Those of their companies that were below zero when the day ended, ascending, and of which they have been told (red.ts); absent if none. */
  inRed?: Id[];
  /** The companies they have founded, by id; absent until the first (kept by founding.ts). */
  founded?: Record<Id, FoundedCompany>;
  /** Who has bought, in that year, shares of a company of theirs still valued for its idea; see ideaWorth.ts. */
  earlyBuyers?: { year: number; ids: Id[] };
  /** By living person, how many of their traits the player has discovered, in the order of `traitsOf`; nobody of whom they know none. Their own are not here. */
  knownTraits: Record<Id, number>;
  /** What has happened in their life and waits for their choice: one at a time (kept by lifeEvents.ts, as the four that follow). */
  lifeCards: Record<Id, LifeCard>;
  /** The day from which life may bring them something: when they came into the world, or chose their character; absent until then. */
  lifeSince?: Day;
  /** The last day each card came: by `LifeCardDef.id`, and by that, a colon and the id of whom it was about, as long as they live. */
  lifeLast: Record<string, Day>;
  /** By person, living or remembered, what the player and they have lived together, the oldest first: of all there has been, what counted most. Absent until the first. */
  moments?: Record<Id, Moment[]>;
  /** By person, the day they last asked something of them (`approach`), as long as it keeps them from asking again. */
  favours: Record<Id, Day>;
  /** Money they have lent, which is not theirs until it comes back: it counts in nothing they are worth. */
  lifeLoans: Record<Id, LifeLoan>;
  /** What life takes of their attention, the oldest first. */
  lifeBusy: LifeBusy[];
  /**
   * What the traits of the player have moved this year and the last in which they did, by `trait.what.way` (see marks.ts, in its units). Absent
   * until one has.
   */
  traitYears?: { year: number; personId: Id; sums: Record<string, number> }[];
  /** Whom they are courting: one at a time, and nobody while they are married (kept by marriage.ts). */
  courtship: Courtship | null;
  /** Since when they have wanted a child with who they are married to; absent if they do not. */
  wantsChild?: Day;
  /** By person, the day they separated from them, as long as it keeps the two from trying again. */
  parted?: Record<Id, Day>;
  /** Those with whom they were in a pact that one of the two has left, or ended, and since when: for a while there is not another with them. Absent for none (kept by pacts.ts). */
  pactsLeft?: Record<Id, Day>;
  /**
   * The posts of who was played before that still keep who is played now from trading, as if they had been theirs (R225): what was known there does not go with who retires or dies. Each until its own rule lets
   * go of it (`boundUntil`, careers.ts). Absent for none.
   */
  bound?: PastPost[];
  /** Months above the limit of attention: how many in a row until now, and in their whole life (kept by health.ts). Absent until the first. */
  strain?: { inARow: number; inAll: number };
  /** What they are for everybody (kept by publicLife.ts). */
  publicLife: PublicLife;
  /** What the player has bargained about, by the day it began (kept by bargain.ts). Absent if there is nothing. */
  talks?: Talks[];
}

/** What somebody is to be paid a month, before tax, and the part of the company they are to have, in thousandths. */
export interface AskTerms { payM: Cents; sharesPermille: number }

/**
 * What the player and somebody else are agreeing on: the pay and the part of who is to lead a company, or one of its areas, and what a face is lent for, whichever of the two is paid. The other has in mind how much they would give up, which is never told: it comes from who they are and the
 * season, and not from when, or how often, one asks, so that naming a price again and again finds out nothing (bargain.ts).
 */
export interface Talks {
  /** What it is for. Of a face, `personId` is the player where it is they who are paid. */
  post: SoughtPost;
  personId: Id;
  /** What they asked before anything was said; what they say they would do it for, today; and what the player has last named. */
  first: AskTerms;
  theirs: AskTerms;
  mine?: AskTerms;
  /** How many times the player has named their terms: after `BargainParams.rounds` they take it or leave it. */
  rounds: number;
  since: Day;
  /** The last day on which it may be signed; or, once it is over, on which they will hear nothing of it. */
  until: Day;
  /** They have been asked for more than they had in mind to give, and are still there. */
  isPushed?: true;
  /** It came to nothing; or it was signed, and what was agreed holds as long as they lead the company. Absent while they talk. */
  how?: 'over' | 'signed';
}

/** How much one shows oneself: hardly ever, as anybody known does, as much as one can. */
export type Presence = 'reserved' | 'normal' | 'bold';
export const PRESENCES: readonly Presence[] = ['reserved', 'normal', 'bold'];
/** Who sees to the profile: they themself, with some of their attention, or somebody paid. */
export type ProfileCare = 'self' | 'paid';
export const PROFILE_CARES: readonly ProfileCare[] = ['self', 'paid'];

/** Of who is played. How popular they are is `Person.repPublic`, as of anybody; who follows them, and what was said of them are only here. Reserved until they say otherwise. */
export interface PublicLife {
  presence: Presence;
  care: ProfileCare;
  /** The day they last changed presence; absent until they do. */
  since?: Day;
  /** The one they had before, which still counts for what is said until that day; absent where it does not. */
  before?: { presence: Presence; until: Day };
  followers: number;
  /** 0..1: how much people believe them; told in words. */
  credit: number;
  /** What all this has brought them, before tax, ever. */
  earned: Cents;
  /** One point each 1 January, for ever. */
  years: PublicYear[];
  /** By kind of fact and whom or what it is about, `kind:id`, the day it was talked about: the same is not talked about twice, for as long as it is kept. */
  told: Record<string, Day>;
}

/** Whom it is about, for a dynasty is played by several people; `popularity` 0..1. */
export interface PublicYear { day: Day; personId: Id; popularity: number; followers: number }

/** What happens to who is played and makes them known, if they show themself: a company they lead or chair is listed; they marry; theirs has come to be a great family; and, of the others, a prize. */
export type PublicEventKind = 'listing' | 'wedding' | 'greatHouse' | 'prize';
/** What may be said of the others (worldPublic.ts): a company they led has failed; their family has come to be at feud; the company they lead has come badly out of a setback, or has begun to sell much less. */
export type OtherFactKind = 'bankruptcy' | 'feud' | 'badChoice' | 'fallingSales';
export const OTHER_FACTS: readonly OtherFactKind[] = ['bankruptcy', 'feud', 'badChoice', 'fallingSales'];

/**
 * What may be talked about: only what has happened in the game, and is in the log. Who worked for them was sent away; a company they led failed; who had put money in it lost it; they were paid well by a company that
 * lost money; a feud of their family; a marriage that ended; one of their family put too high.
 */
export type PublicFactKind = 'dismissal' | 'bankruptcy' | 'ruinedPartners' | 'highPay' | 'feud' | 'separation' | 'tooHigh';
export const PUBLIC_FACTS: readonly PublicFactKind[] = ['dismissal', 'bankruptcy', 'ruinedPartners', 'highPay', 'feud', 'separation', 'tooHigh'];
/**
 * The day it happened; who or what it is about (somebody, a company, a family), with their name, for they may be forgotten, and the company where it was. `isBeyond`: more is said than what is true, about something that is.
 */
export interface PublicFact { kind: PublicFactKind; day: Day; aboutId: Id; name: string; company?: string; isBeyond?: true }
/** What whoever is talked about may say to it. */
export type AnswerHow = 'sorry' | 'explains' | 'denies' | 'silent';
export const ANSWERS: readonly AnswerHow[] = ['sorry', 'explains', 'denies', 'silent'];

export interface Courtship {
  withId: Id;
  since: Day;
  /** 0..100, hidden, as `Wedding.warmth`. */
  warmth: number;
  lately: Day[];
  /** The day the other has asked the player to marry them, if they have. */
  proposed?: Day;
}

/** The family that is played, from who began it: made with the player, and there as long as the world is. */
export interface Dynasty {
  /** The family the first of them was of, and gives their name to it. */
  familyId: Id;
  founderId: Id;
  /** Next id for who comes into the world for the family: a range of its own, which takes none of the world's (see kinIds.ts). */
  nextKinId: Id;
  /** Who has been played, the first first; the last is who is played now, or was until the day it ended. */
  heads: Head[];
  /** There was nobody left to go on as: the last of them is dead, the game is over, and the world goes on for who watches. */
  ended?: Day;
  /** The last day the player was told that nobody would go on after them, where there is nobody to be found either (kept by arrivals.ts); it goes with who is played. */
  alone?: Day;
  /**
   * Of a game begun before anybody played could die, with somebody already old: until that day, not included, they do not (said from the month in which their family begins to count, see
   * `familyGoesOn`); and descendants of theirs may be found, once: `came` if they have been; `told`, the last day the player was told that without them nobody would go on. Gone with the first of those played who dies or retires (kept by arrivals.ts).
   */
  grace?: { until?: Day; came?: true; told?: Day };
}

/** To whom, and which part of the whole, in thousandths. */
export type Bequest = [to: Id, part: number];

/** What somebody wants done with what they leave (kept by will.ts). Whoever, or whatever, is no more by then is left out: that part goes as if there were no will. */
export interface Will {
  /** When it was written. */
  day: Day;
  /** Who is offered first, of those to go on as; and has what no whole number of shares can divide. */
  heirId: Id | null;
  /** By company, or holding; the parts of each come to 1000. */
  shares: Record<Id, Bequest[]>;
  cash: Bequest[];
  /** All that is not named above, and what will be bought after it was written; empty: as if there were no will. */
  rest: Bequest[];
}

/** Shares, or cash if there is no company, given by who is played to a relative; those of a day to the same person are one (kept by gifts.ts). */
export interface Gift {
  from: Id;
  to: Id;
  day: Day;
  companyId: Id | null;
  /** 0 for cash. */
  shares: number;
  /** What they were worth for the tax, on that day; and the tax that was paid. */
  value: Cents;
  tax: Cents;
}

/** What is still to be paid of the tax on what somebody has inherited, once a year in equal parts (kept by estateTax.ts). */
export interface TaxDue {
  personId: Id;
  fromId: Id;
  left: Cents;
  parts: number;
  nextDay: Day;
}

/** Relatives with shares of a company, or of a holding, who all vote as one of them says (kept by pacts.ts). */
export interface Pact {
  /** Of `World.nextWorkId`. */
  id: Id;
  companyId: Id;
  leadId: Id;
  /** Ascending, who leads it included; two at least. */
  memberIds: Id[];
  since: Day;
  /** Then it goes on for as long again. */
  until: Day;
}

/** What one of the heirs has had. */
export interface EstatePart {
  personId: Id;
  /** Before the tax. */
  cash: Cents;
  shares: [companyId: Id, shares: number][];
  /** What all of it was worth for the tax, less what the dead owed; and the tax. */
  value: Cents;
  tax: Cents;
  /** What the dead owed that is now theirs to pay, their other taxes included: no more than what they have had is worth. Absent for nothing. */
  debt?: Cents;
}

/** Who was played has died today, and what they had is divided: the player says as whom they go on. Gone when they have, or when the next day begins, as the first of `playable` (kept by succession.ts). */
export interface Passing {
  deadId: Id;
  day: Day;
  parts: EstatePart[];
  /** Who may be chosen, in the order in which they are offered: never empty, for with nobody the dynasty has ended. */
  playable: Id[];
}

export interface Head {
  personId: Id;
  from: Day;
  /** Null for who is played now, though their game may be over. */
  to: Day | null;
  /** How they came to be: the first, or as the heir of who died or retired, or as somebody chosen where there was no heir. */
  why: 'founded' | 'inherited' | 'retired' | 'chosen';
  /** Who else had something of what the one before left, cash included; absent for nobody. Some may be forgotten since. */
  heirs?: Id[];
  /** Of who is played no more, what they had lived with others that counted most, by person (`PlayerState.moments`): it is of their story, and not of who comes after them. Absent for nothing. */
  moments?: Record<Id, Moment[]>;
}
export const HEAD_WHYS: readonly Head['why'][] = ['founded', 'inherited', 'retired', 'chosen'];

/** A larger world would take minutes for a day; those of the game are of 1, and the tests go up to 25. */
export const MAX_SCALE = 100;

/**
 * A great family of the world, in games begun with them; or the family of who is played, which has ties and a name from the first day but is a great one only once it deserves it (`isGreat`; kept by houses.ts). Who is of it is not written: its living members (`Family.memberIds`), and who these have married
 * (`membersOf`). All of it is public.
 */
export interface House {
  /** Who decides for it: alive; of the player's, who is played. */
  headId: Id;
  /** The day it became one; of the player's, the day it began, great or not. */
  since: Day;
  /** 0..1, shown as fame is, from one star to five (kept by prestige.ts). */
  prestige: number;
  /** Since when nothing holds it up any more: there is no grown company in which they count for more than anybody, whatever they have and are known for; after some years it is a family as any other (`HouseParams.fall`). Of the player's only while it is a great one. */
  fadingSince?: Day;
  /** Of the player's alone: since when it is a great one by the measure of the others, and until when it was. Absent until it has been one; `until` while it is one no more. */
  great?: { since: Day; until?: Day };
}

/** Between two great families: one a pair, with a reason, a day and an end. Public from the first day, for so is what it comes from (kept by houseTies.ts). */
export interface HouseTie {
  /** By family; `a` is the lesser id. */
  a: Id;
  b: Id;
  kind: 'alliance' | 'feud';
  since: Day;
  /** Then it is over, unless something has kept it alive. */
  until: Day;
  why: HouseReason;
  /** Who it began with: they may be no more, and nobody is remembered for this. */
  personIds: Id[];
  /** Of a feud over a market, which; of an alliance, the last that has worn it. */
  market?: HouseMarket;
  /** Of an alliance: how many of its years such fights have taken from it, for good. */
  worn?: number;
}
/** A market for which two of them have fought: `companyId`, of the one, has taken from `lostId`, of the other, the first place (`isFirst`), or much of what it sold. Either may be no more. */
export interface HouseMarket { sectorId: string; companyId: Id; lostId: Id; isFirst: boolean }

/**
 * A wedding between the two; years as partners without a quarrel; something the player asked for; a life card. And: a company taken against the votes of the other; the head of one sent away by the other; a
 * separation; an heir who felt left out for one of the other; a market that one has taken from the other.
 */
export type HouseReason = 'wedding' | 'partners' | 'asked' | 'card' | 'takeover' | 'dismissal' | 'separation' | 'slight' | 'market';
export const ALLIANCE_REASONS: readonly HouseReason[] = ['wedding', 'partners', 'asked', 'card'];
export const FEUD_REASONS: readonly HouseReason[] = ['takeover', 'dismissal', 'separation', 'slight', 'card', 'market'];

export interface World {
  version: number;
  seed: number;
  /** Size of the world relative to that of the data pack, up to `MAX_SCALE`: as many companies are born each year in proportion. */
  scale: number;
  /** World content and tunable parameters, fixed at creation. */
  pack: DataPack;
  day: Day;
  startDay: Day;
  rng: Rng;
  nextId: Id;
  /** By whoever has any; of holdings, and of who has come into the world for a family, in `holdingCash`. Read and written by ledger.ts alone. */
  cash: Record<Id, Cents>;
  /**
   * The same of holdings and of who has come into the world for a family (`isFarId`), while a game is played: a save has them all in `cash` (columns.ts). Their ids are so far above the others that one alone makes a table with all of them
   * several times slower to read, for every company and person of the world. There also where nobody has any: a world that comes to have one field more, or one less, has all
   * the code that reads worlds compiled anew.
   */
  holdingCash: Record<Id, Cents>;
  persons: Record<Id, Person>;
  families: Record<Id, Family>;
  /** The dead who are remembered; none of them is in `persons` (kept by memory.ts). */
  past: Record<Id, Past>;
  /** By living person, the posts that ended and are worth telling (kept by careers.ts). */
  careers: Record<Id, PastPost[]>;
  /**
   * By person, the posts they hold (kept by roles.ts): each list by ascending company,
   * then kind, then area; nobody without a post is listed.
   */
  roles: Record<Id, Role[]>;
  /** Living people of the world open to a post, ascending. */
  talent: Id[];
  companies: Record<Id, Company>;
  /** Keys of `companies` but for the holdings, ascending: listing those of a large record is slow. Whoever goes through it means the companies that work; all of them are `everyCompany` (holdings.ts). */
  companyIds: Id[];
  tombstones: Record<Id, Tombstone>;
  /** Holder -> company ids (kept by captable.ts). */
  holdings: Record<Id, Id[]>;
  playerId: Id | null;
  /** Null in a world without a player. */
  player: PlayerState | null;
  motions: Record<Id, Motion>;
  /** Keys of `motions`, ascending. */
  motionIds: Id[];
  funds: Record<Id, Fund>;
  /** By holder id. */
  investorProfiles: Record<Id, InvestorProfile>;
  rounds: Record<Id, Round>;
  /** Keys of `rounds`, ascending. */
  roundIds: Id[];
  /** Oldest first. */
  news: News[];
  /**
   * By living company, what has happened to it in public, oldest first and never
   * more than `MAX_STORY` (kept by story.ts). Like the log, nothing in the world reads it.
   */
  stories: Record<Id, StoryEvent[]>;
  /** How many entries of `news` concern the player (kept by news.ts). */
  playerNewsCount: number;
  /** "holderId:companyId" -> day the holding last started (kept by captable.ts). */
  heldSince: Record<string, Day>;
  /** "holderId:companyId" -> listed shares bought and sold today (kept by listed.ts). */
  tradedToday: Record<string, number>;
  macro: Macro;
  /** By sector id; each starts from the figures of the data pack. */
  markets: Record<string, SectorMarket>;
  settings: Settings;
  attention: Attention;
  /** Next id for what comes to the player for their work, which takes none of the world's (see workIds.ts). */
  nextWorkId: Id;
  /** The setbacks that wait for the player, with ids of `nextWorkId`: those of the others are settled the day they come (kept by setbacks.ts). */
  setbacks: Record<Id, Setback>;
  /** By living person, what they think of others who are alive: never more than `MOST_BONDS` each; nobody who thinks nothing (kept by bonds.ts). */
  bonds: Record<Id, Bond[]>;
  /** Null in a world without a player. */
  dynasty: Dynasty | null;
  /** The holdings among `companies`, ascending; and the id of the next, from a range of their own (see holdings.ts). */
  holdingIds: Id[];
  nextHoldingId: Id;
  /** By who has written it, and is alive. */
  wills: Record<Id, Will>;
  /** Oldest first, those of the years in which they still count (`EstateParams.gifts`). */
  gifts: Gift[];
  /** By day, then person. */
  taxDue: TaxDue[];
  pacts: Record<Id, Pact>;
  /** Null but for the hours between the death of who was played and the choice of who goes on. */
  passing: Passing | null;
  /** The great families, by the id of the family; that of the dynasty is one for as long as it goes on. In a game begun before them there is no other. */
  houses: Record<Id, House>;
  /** By `a`, then `b`. */
  houseTies: HouseTie[];
  /** What the log told of the great families and has let go of since, by day (kept by news.ts). */
  houseNews: News[];
  /** Next id for who comes into the world for the great families of the world (see kinIds.ts). */
  nextHouseKinId: Id;
  /** Who is real, in a world begun with a file of real names; absent in all the others. */
  identities?: Identities;
}

/** What a world keeps of the file its real names come from: neither the file nor its logos (see identities.ts). */
export interface Identities {
  packId: string;
  /** Of the file, to name it to the player. */
  title: string;
  /** Companies with a real name, those that are no more included; `logo` is a key into the file. */
  companies: Record<Id, { city: string | null; logo: string | null }>;
  /** Characters with the name of a real person, ascending. */
  personIds: Id[];
  /** Of those, whom the file gives as head of the company they lead and not as its owner or founder, ascending: whatever shares the world has given them, they are a hired manager there. Absent in games begun before. */
  hired?: Id[];
  /** The families with their surname, relatives made up by the game included. */
  familyIds: Id[];
  /** By company called otherwise, ended ones included, the name the game drew for it. */
  drawnNames: Record<Id, string>;
  /** Names the game might draw, of companies or their first words and of people, that are somebody's. */
  taken: { companies: string[]; people: string[] };
}

/** What the player has chosen about how the game runs; the engine itself does not use it. */
export interface Settings {
  /** Whether time stops for a vote, a funding round, a bid, a setback or a post lost. */
  autoPauseOnDecision: boolean;
  /**
   * The part of a company, 0..1, from which it does. What ends or transforms a
   * holding stops time whatever its size.
   */
  pauseThreshold: number;
  /** The same for offers of work; as long as the player has not said, it is so while they have no post (see `pausesForOffers`). */
  pauseOnOffers?: boolean;
  /** The same for what happens in their life; it is so until the player says otherwise. */
  pauseOnLife?: boolean;
}

/** The threshold of a new game. */
export const DEFAULT_PAUSE_THRESHOLD = 0.01;

/** What has come up for the player to decide (kept by governance.ts). */
export interface Attention {
  /**
   * Open motions, ascending, of the companies the player holds, whoever proposed
   * them, on which the player has not voted yet.
   */
  motionIds: Id[];
  /** Bids for the player's shares still awaiting an answer, ascending. */
  bidIds: Id[];
}

/** Who the player is and how rich they start. */
export interface PlayerSetup {
  firstName: string;
  lastName: string;
  sex: 'm' | 'f';
  age: number;
  /** The ready start: the character written for it (`CreationParams.ready`). With a `character` of their own it counts for nothing. */
  start: StartId;
  /** Checked by `checkCharacter` (creation.ts). */
  character?: CharacterChoice;
}

/** Everything about a character that is chosen in the five steps, but for name, sex and age. */
export interface CharacterChoice {
  /** Index into `CreationParams.places`. */
  place: number;
  look: Look;
  family: FamilyKind;
  /** Only of a family with a trade to teach (`FamilyParams.tradeStars`); null for the others. */
  trade: Ability | null;
  schooling: Schooling;
  traits: TraitId[];
}

/** What the player asks about the posts they have or would have (answered by jobs.ts). */
export type JobCommand =
  | { c: 'answerJobOffer'; offerId: Id; accept: boolean }
  | { c: 'applyFor'; post: PostRef }
  | { c: 'withdrawApplication'; applicationId: Id }
  | { c: 'resign'; post: PostRef };

/** What the player does for the post they have in a company (answered by mandate.ts). */
export type MandateCommand =
  /** `payM`: what they were shown to ask, for somebody found among everybody (`soughtView`): `termsChanged` if it is another by now, `candidateGone` if they would come no more. Absent for one of the month's few. */
  | { c: 'hireExec'; companyId: Id; area: ExecArea; personId: Id; payM?: Cents }
  | { c: 'dismissExec'; companyId: Id; area: ExecArea }
  | { c: 'setCourse'; companyId: Id; course: Course }
  | { c: 'askRound'; companyId: Id; targetAmount: Cents; pricePerShare: Cents }
  /** `payout`: the part of the yearly profit, 0..1. */
  | { c: 'askDividend'; companyId: Id; payout: number }
  | { c: 'askPurchase'; companyId: Id; targetId: Id; premiumPermille: number }
  | { c: 'askShareholders'; companyId: Id; kind: 'seekSale' | 'ipo' }
  | { c: 'askOwnPay'; companyId: Id; payM: Cents }
  | { c: 'setDelegation'; companyId: Id; what: keyof Delegation; on: boolean };

/** What the player chooses when something happens in a company they lead or work in (answered by setbacks.ts). */
export type SetbackCommand =
  /** `option`: which one, from 0, in the order of the definition. */
  | { c: 'answerSetback'; setbackId: Id; option: number }
  /** How much a company that may be overtaken spends against it: nothing, something, or all it can. */
  | { c: 'answerChallenge'; companyId: Id; effort: 0 | 1 | 2 };

/** What the player looks for somebody for: the head of a company to be founded in that sector, or of one there is, or one of its executives. */
export type SoughtPost =
  | { kind: 'founding'; sectorId: string }
  | { kind: 'ceo'; companyId: Id }
  | { kind: 'cLevel'; companyId: Id; area: ExecArea }
  /** Who is to lend their face to it (`FaceDeal`): among the most popular. */
  | { kind: 'face'; companyId: Id };

/**
 * Why somebody would not come: they look for no post at their age; still study; are there already; are a rival of the player's; lead or work in a company that is theirs,
 * for they founded it or have the largest part of it; are of a great family at feud with that of the player; have too much else to do; are too good for a company like that; have a post in a better one; or would come for a part of it
 * that the player has not to give; or have talked about it with the player, and not come to terms. Of who is to lend their face: they work for a company of the same sector, or lend it to one; or too many of them already. `unavailable` is of the views alone: of who has a
 * real name nothing is said of what they think, nor of what stands between them and the player (R304).
 */
export type WhyNot = 'tooOld' | 'stillStudies' | 'alreadyThere' | 'rival' | 'ownCompany' | 'noTime' | 'tooGood' | 'betterPlace' | 'wantsPart' | 'dislikes' | 'feud' | 'noDeal' | 'worksForRival' | 'faceElsewhere' | 'facesEnough' | 'unavailable';

/**
 * Bargaining (answered by bargain.ts). To name one's terms, which also begins to talk: the other says yes, comes some of the way, or leaves. What they have come to is then signed by the command of the thing itself, with those terms:
 * `foundCompany`, `proposeMotion`, `hireExec`, `signFace`. To leave it there, too, is to have talked about it.
 */
export type BargainCommand =
  | { c: 'nameTerms'; post: SoughtPost; personId: Id; payM: Cents; sharesPermille: number }
  | { c: 'leaveTalks'; post: SoughtPost; personId: Id };
/** Why not: there is nothing to bargain about; they have talked about it already, and it came to nothing; they have named their terms as many times as they may. */
export type BargainBlock = 'noTalks' | 'talksShut' | 'talksSpent';
export const BARGAIN_BLOCKS: readonly BargainBlock[] = ['noTalks', 'talksShut', 'talksSpent'];

/** Somebody who would lead a company to be founded, and what they ask for it. */
export interface LeadOffer {
  personId: Id;
  /** Monthly, before tax. */
  payM: Cents;
  sharesPermille: number;
}

/** What the player does as the founder of a company (answered by founding.ts). */
export type FoundingCommand =
  /**
   * `capital`: all that they put in, the cost of founding included. `lead`: who leads it, on the terms the player was
   * shown (`termsChanged` if they are others by now); null for the player.
   * `poolPermille`: thousandths of the company kept for its executives. `logo`: null for the automatic one.
   */
  | { c: 'foundCompany'; sectorId: string; name: string; capital: Cents; lead: LeadOffer | null; poolPermille: number; logo: SavedShape | null }
  /** Of a company that is all theirs; where others hold shares it takes a vote (`proposeMotion`, `liquidation`). */
  | { c: 'closeCompany'; companyId: Id }
  | { c: 'setLogo'; companyId: Id; logo: SavedShape | null }
  /** More money of their own in an idea or a seed they founded, or in any holding, of which they have more than half, for new shares at `addMoneyTerms`; the cents that do not make a share are not taken. */
  | { c: 'addOwnMoney'; companyId: Id; amount: Cents };

/** What the player does to learn (answered by study.ts). */
export type StudyCommand =
  /** On the terms they were shown (`cost`, `part` and `raises` of the offer): `termsChanged` if they are others by now. One of `ability` and `sectorId` is null, as in `Study`. */
  | { c: 'startCourse'; courseId: string; ability: Ability | null; sectorId: string | null; cost: Cents; part: number; raises: boolean }
  /** They lose what it cost, and learn nothing. */
  | { c: 'leaveCourse' };

/** Ways to go towards somebody without waiting for something to happen. */
export type GestureKind = 'time' | 'peace' | 'mentor' | 'introduction';
export const GESTURE_KINDS: readonly GestureKind[] = ['time', 'peace', 'mentor', 'introduction'];

/**
 * Something that has happened in the life of the player and asks for a choice. `cash`: what they had at hand that day, of which the
 * sums of its options are parts (`amountOf`): what is shown is what is paid. `theirM`: of a card in which somebody asks for money, what they earned or lived on a month.
 */
export interface LifeCard {
  id: Id; defId: string; personId: Id | null; companyId: Id | null; openedDay: Day; deadlineDay: Day; cash: Cents; theirM?: Cents;
  /** Of a company that would pay who is played, which is `companyId`: what it offers a month. */
  feeM?: Cents;
  /** Of a criticism: what it is about. */
  fact?: PublicFact;
}

/** Money the player has lent by a choice, until `endDay`: `option` is that of the card, by its place in the pack, which says how much comes back. Of nobody the world knows if `personId` is null. */
export interface LifeLoan { id: Id; defId: string; option: number; personId: Id | null; companyId: Id | null; sum: Cents; openedDay: Day; endDay: Day }

/** Points of attention taken until that day, not included: by the choice of a card, or by a gesture if `defId` is null; and with whom, if anybody. */
export interface LifeBusy { points: number; until: Day; defId: string | null; personId: Id | null }

/** The choice about a card (answered by lifeEvents.ts); `option` by its place in the pack. */
export type LifeCommand = { c: 'answerLife'; cardId: Id; option: number };

/**
 * Asks something of somebody (answered by gestures.ts), on the terms they were shown: `termsChanged` if it costs something else by now. `ability`: of
 * `mentor`, in what; null for the others. `via`: of `introduction`, who is to introduce the player to `personId`; null for the others.
 */
export type GestureCommand = { c: 'approach'; personId: Id; how: GestureKind; ability: Ability | null; via: Id | null; cost: Cents };

/**
 * Why the player may not ask that now: they asked them too little ago; they have asked enough this month; they have a mentor already; there is no
 * quarrel to end; they have nothing to learn there from them; nobody they know can introduce them, or they know them already.
 */
export type GestureBlock = 'askedLately' | 'enoughThisMonth' | 'hasMentor' | 'noQuarrel' | 'nothingToTeach' | 'noWay';

/** Where one gets to know somebody. */
export type MeetingPlace = 'friends' | 'work' | 'town' | 'charity';
export const MEETING_PLACES: readonly MeetingPlace[] = ['friends', 'work', 'town', 'charity'];
/** What the player may do for who they court, or are married to. */
export type CourtGesture = 'evening' | 'trip' | 'present' | 'relatives';
export const COURT_GESTURES: readonly CourtGesture[] = ['evening', 'trip', 'present', 'relatives'];

/** What the player asks for their own heart (answered by marriage.ts). A cost is the one they were shown: `termsChanged` if it is another by now. */
export type MarriageCommand =
  /** Who was shown there: `quarter` is the first day of that of the offer (`PartnersView`), for another brings others. `sex` is what was asked for, null for either. Takes them to court at once. */
  | { c: 'meetSomebody'; place: MeetingPlace; quarter: Day; sex: 'm' | 'f' | null; index: number; cost: Cents }
  | { c: 'court'; gesture: CourtGesture; cost: Cents }
  | { c: 'endCourtship' }
  /** Asks who they court, or says yes to who has asked. */
  | { c: 'marry'; cost: Cents }
  /** `shares`: of which companies, first to last, the shares go to the other if the cash is not enough. `cash`: how much of it they were told goes in cash. */
  | { c: 'separate'; settlement: Cents; cash?: Cents; shares: Id[] };

/** About the children of the player (answered by children.ts). */
export type ChildCommand =
  | { c: 'tryForChild'; on: boolean }
  /** Of the children shown that year. */
  | { c: 'adopt'; year: number; index: number; cost: Cents }
  /** Of who has just been born, for as long as `ChildParams.nameDays`. */
  | { c: 'nameChild'; personId: Id; firstName: string };

/** About how they grow up (answered by schooling.ts). */
export type SchoolingCommand =
  | { c: 'chooseSchool'; personId: Id; school: SchoolId; costY: Cents }
  /** Of who is about to come of age. */
  | { c: 'chooseStudies'; personId: Id; level: SchoolLevel; field: Ability; cost: Cents }
  | { c: 'chooseMentor'; personId: Id; mentorId: Id | null };

/** Puts a grown relative in a post of a company where the player may name who has it (answered by placing.ts). */
export type PlacingCommand = { c: 'putToWork'; personId: Id; post: PostRef; payM: Cents };

/** How who lives with the player, or the player, is looked after when they are seriously ill (answered by health.ts). */
export type HealthCommand = { c: 'chooseCare'; personId: Id; care: Care; costM: Cents };

export type FamilyCommand = MarriageCommand | ChildCommand | SchoolingCommand | PlacingCommand | HealthCommand;

/**
 * Why the player may not do that now. Of a wedding, or before it: one of the two is married already; they are too close relatives; they are courting nobody, or somebody already; the other
 * does not feel like it yet; they separated too little ago. Of children: they are not married to somebody they could have them with; they have as many as there may be. Of a relative: they are
 * not of age; they still study; they are none, or not one the player decides for; they already have what is asked for them.
 */
export type FamilyBlock =
  | 'alreadyWed' | 'closeKin' | 'courtsNobody' | 'courtsAlready' | 'notYet' | 'partedLately' | 'notWed' | 'onlyAdoption' | 'enoughChildren' | 'underAge' | 'notYours' | 'alreadySo' | 'stillStudies' | 'tooGood';
export const FAMILY_BLOCKS: readonly FamilyBlock[] = [
  'alreadyWed', 'closeKin', 'courtsNobody', 'courtsAlready', 'notYet', 'partedLately', 'notWed', 'onlyAdoption', 'enoughChildren', 'underAge', 'notYours', 'alreadySo', 'stillStudies', 'tooGood',
];

/** What the player does with their holdings, besides what they do through them (`via`). */
export type HoldingCommand = ReshapeCommand | PartnerCommand;

/** Founding one, and changing a group (answered by reshape.ts). */
export type ReshapeCommand =
  /**
   * With so much cash of theirs and those shares, which go into it at the middle of what anybody can tell. `under`: a holding that is all theirs, under which it is born; the
   * shares are then of what that one has, and the new one gets them from it.
   */
  | { c: 'foundHolding'; name: string; capital: Cents; shares: [companyId: Id, shares: number][]; logo: SavedShape | null; under?: Id }
  /** Shares of theirs, or of a holding they decide for (`via`), go into the holding for new shares of it: `newShares` are the terms they were shown, `termsChanged` if they are others by now. */
  | { c: 'contribute'; holdingId: Id; companyId: Id; shares: number; newShares: number; via?: Id }
  /** The holding gives its holders those shares, to each their part. */
  | { c: 'handUp'; holdingId: Id; companyId: Id; shares: number }
  | { c: 'mergeHoldings'; fromId: Id; intoId: Id }
  /** `topUp`: for one below zero, if the holding right above has not enough to pay what is missing, what the player puts in that one first, as they were shown (`previewOf`). */
  | { c: 'dissolveHolding'; holdingId: Id; topUp?: Cents }
  /** They give back so many shares of the holding, and have what they are worth of one under it. */
  | { c: 'takeBranch'; holdingId: Id; subId: Id; shares: number };

/** Between who has a holding together (answered by partners.ts). */
export type PartnerCommand =
  /** Asks somebody, a relative or whoever has a part of a company of the group, to put those shares of it in the holding, for so many of its own: the terms the player was shown. */
  | { c: 'askToJoin'; holdingId: Id; personId: Id; companyId: Id; shares: number; newShares: number }
  /** To the other half of a holding on which nobody decides: at that price they choose whether to buy or to sell. And the answer to one. */
  | { c: 'offerBuyout'; holdingId: Id; pricePerShare: Cents }
  | { c: 'answerBuyout'; holdingId: Id; how: 'buy' | 'sell' };

/**
 * Why the player may not do that with a holding, or through one: they do not decide for it; its holders disagree; it would own itself, or be more levels than there may be; a company that works buys no holding, but what is under it; the company is still
 * valued for its idea, or its shares are locked, and only a person holds it; it is no holding, or there it would have to be a company that works; it has paid a dividend, or named a price, too little ago; its board, or its other holders, must say yes and have been
 * asked; there is nobody else in it; and what there is to be listed: too young, with too few companies, too small, too many listed in line.
 */
export type OwnBlock = 'circle' | 'tooManyLevels' | 'stillAnIdea' | 'ownShares' | 'worksItself';
export type ListBlock = 'tooYoung' | 'tooFewCompanies' | 'tooSmall' | 'tooManyListed' | 'listedLately';
export type HoldingBlock = OwnBlock | ListBlock | 'notInCharge' | 'groupBlocked' | 'notAHolding' | 'isHolding' | 'paidLately' | 'namedLately' | 'nobodyElse' | 'unfairPrice' | 'hasPrivate' | 'wontJoin' | 'dealtLately' | 'nothingInside' | 'inAgreement' | 'partnerBarred';
export const HOLDING_BLOCKS: readonly HoldingBlock[] = [
  'circle', 'tooManyLevels', 'stillAnIdea', 'ownShares', 'worksItself', 'tooYoung', 'tooFewCompanies', 'tooSmall', 'tooManyListed', 'listedLately', 'notInCharge', 'groupBlocked', 'notAHolding', 'isHolding', 'paidLately',
  'namedLately', 'nobodyElse', 'unfairPrice', 'hasPrivate', 'wontJoin', 'dealtLately', 'nothingInside', 'inAgreement', 'partnerBarred',
];

/** What there is to do with a holding, on its page: `list` is to propose its listing. */
export type HoldingDeed = 'contribute' | 'handUp' | 'merge' | 'dissolve' | 'branch' | 'buyout' | 'list';
export const HOLDING_DEEDS: readonly HoldingDeed[] = ['contribute', 'handUp', 'merge', 'dissolve', 'branch', 'buyout', 'list'];

/** What the player decides of what they leave, and with whom they vote; and as whom they go on (see estate.ts, which says who answers each). */
export type EstateCommand = WillCommand | GiftCommand | TaxCommand | PactCommand | PassageCommand;

/** The will, whole each time; null for none (answered by will.ts). */
export type WillCommand = { c: 'writeWill'; will: Omit<Will, 'day'> | null };
/** So many shares of the company, or so many cents if it is null, to a relative; `tax`: as they were shown (answered by gifts.ts). */
export type GiftCommand = { c: 'give'; to: Id; companyId: Id | null; amount: number; tax: Cents };
/** All that is still due of the tax on what that person left, at once (answered by estateTax.ts). */
export type TaxCommand = { c: 'payTaxDue'; fromId: Id };
/** A pact on the company with those relatives, led by the player: whoever does not want to is told apart by `EstateBlock`; and the way out of one, or the end of one they lead (answered by pacts.ts). */
export type PactCommand = { c: 'offerPact'; companyId: Id; memberIds: Id[] } | { c: 'leavePact'; pactId: Id };
/** To leave everything, alive, to an heir who is of age, and go on as them; `tax`: as they were shown. As whom to go on after a death. Who comes from somebody very old, in a game begun before (answered by succession.ts, and the last by arrivals.ts). */
export type PassageCommand =
  | { c: 'retire'; heirId: Id; tax: Cents }
  | { c: 'chooseHeir'; personId: Id }
  | { c: 'recogniseHeirs'; names: { firstName: string; sex: 'm' | 'f' }[] };

/**
 * Why not. Who is played is not of age for it; somebody has died, and first it is to be said as whom to go on; the other is no relative to whom something may be left, or nobody to go on as; the parts of
 * a will do not come to the whole; as many gifts have been made this year as there may be; it is too early to retire; there is a pact already for one of them, or one of them does not
 * want it; no descendants are to be found.
 */
export type EstateBlock = 'notOfAge' | 'mustChoose' | 'notAnHeir' | 'willParts' | 'enoughGifts' | 'notOldEnough' | 'hasPact' | 'pactLately' | 'notMet' | 'wontAgree' | 'nobodyToFind';
export const ESTATE_BLOCKS: readonly EstateBlock[] = ['notOfAge', 'mustChoose', 'notAnHeir', 'willParts', 'enoughGifts', 'notOldEnough', 'hasPact', 'pactLately', 'notMet', 'wontAgree', 'nobodyToFind'];

/** Between the family of who is played and another great one: to be allies, where something already joins the two; and to end a feud, with money, `cost` as it was shown (answered by houseTies.ts). */
export type HouseCommand = { c: 'proposeAlliance'; familyId: Id } | { c: 'offerPeace'; familyId: Id; cost: Cents };

/** Why not: it is no great family, or their own; there is something between the two already; nothing joins them that an alliance could stand on; there is no feud; they do not want to hear of it, for now. */
export type HouseBlock = 'notAHouse' | 'houseTied' | 'nothingInCommon' | 'noFeud' | 'houseUnsure' | 'alliesFull' | 'feudFresh' | 'houseBitter' | 'nobodyAnswers';
export const HOUSE_BLOCKS: readonly HouseBlock[] = ['notAHouse', 'houseTied', 'nothingInCommon', 'noFeud', 'houseUnsure', 'alliesFull', 'feudFresh', 'houseBitter', 'nobodyAnswers'];

/** Public life (answered by publicLife.ts and faces.ts): what presence to have, and who sees to it; to sign a `FaceDeal` at what the other says today, or has said yes to; whether it goes on after its year; and to end it today. */
export type PublicCommand =
  | { c: 'setProfile'; presence: Presence; care: ProfileCare }
  | { c: 'signFace'; companyId: Id; personId: Id; feeM: Cents }
  | { c: 'keepFace'; companyId: Id; personId: Id; renews: boolean }
  | { c: 'leaveFace'; companyId: Id; personId: Id };

/**
 * Why not: there is no public life in this game; they have changed presence too little ago; the company has as many faces as there may be; that person lends theirs to another company of the sector, or to this one
 * already, or to enough of them; nobody has any interest in it; who leads a company is paid less than anybody else for lending it their own (`PublicParams.faces.own`).
 */
export type PublicBlock = 'noPublicLife' | 'presenceFresh' | 'facesFull' | 'faceTaken' | 'noInterest' | 'ownTooDear';
export const PUBLIC_BLOCKS: readonly PublicBlock[] = ['noPublicLife', 'presenceFresh', 'facesFull', 'faceTaken', 'noInterest', 'ownTooDear'];

/** Once, in a game begun before characters: a face and some traits, which change nothing of what they can do (answered by creation.ts). */
export type CharacterCommand = { c: 'chooseCharacter'; look: Look; traits: TraitId[] };

/** What the player asks the engine to do (see commands.ts). `via`: the holding they do it through, with its cash and its shares; absent for their own. */
export type Command =
  | { c: 'subscribeRound'; roundId: Id; amount: Cents; wantsSeat?: boolean; via?: Id }
  | { c: 'cancelSubscription'; roundId: Id; via?: Id }
  | { c: 'tradeListed'; companyId: Id; side: 'buy' | 'sell'; shares: number; via?: Id }
  | { c: 'offerBuyPrivate'; companyId: Id; sellerId: Id; shares: number; pricePerShare: Cents; via?: Id }
  | { c: 'cancelOffer'; offerId: Id }
  | { c: 'listForSale'; companyId: Id; shares: number; pricePerShare: Cents; via?: Id }
  | { c: 'cancelListing'; listingId: Id }
  | { c: 'acceptBid'; bidId: Id; shares: number; via?: Id }
  | { c: 'refuseBid'; bidId: Id }
  | { c: 'setLifestyle'; level: 0 | 1 | 2 }
  | { c: 'castVote'; motionId: Id; vote: 'yes' | 'no'; via?: Id }
  /** `personId`: the independent to remove; whom to appoint as CEO; and, from a Chair, whom to appoint as independent. */
  /**
   * With `payM`, of who is to be CEO: found among everybody, on the terms shown, as for `hireExec`; `sharesPermille` if they ask for a part of the company too, which is given out of the
   * player's own. Where there is nobody to ask they lead from today, and it opens no motion.
   */
  | { c: 'proposeMotion'; companyId: Id; kind: ProposableKind; personId?: Id; payM?: Cents; sharesPermille?: number; via?: Id }
  | { c: 'proposeCourse'; companyId: Id; course: Course }
  | { c: 'standForChair'; companyId: Id }
  | { c: 'leaveSeat'; companyId: Id; what: 'chair' | 'seat' }
  /** Sits again in person where somebody they have sent sits in their right. */
  | { c: 'retakeSeat'; companyId: Id }
  | { c: 'deferItem'; motionId: Id }
  /** All the open items of the board, in the order in which the Chair wants them carried out. */
  | { c: 'orderItems'; companyId: Id; motionIds: Id[] }
  | JobCommand
  | MandateCommand
  | SetbackCommand
  | FoundingCommand
  | StudyCommand
  | CharacterCommand
  | LifeCommand
  | GestureCommand
  | FamilyCommand
  | HoldingCommand
  | EstateCommand
  | HouseCommand
  | PublicCommand
  | BargainCommand
  /** Whether time stops for what happens in their life, their family included. */
  | { c: 'setLifePause'; on: boolean }
  | { c: 'setAutoPause'; on: boolean }
  | { c: 'setOfferPause'; on: boolean }
  | { c: 'setPauseThreshold'; stake: number };

/** Why a founder may not put more money of their own in a company: they do not have more than half of it, it is a seed no more, or its other shareholders are voting. */
export type AddMoneyBlock = 'notMajority' | 'hasGrown' | 'voteOpen';

/**
 * Why the player may not start a course now, besides the money: they are following one; they have done it about that as many
 * times as it teaches something; it leads to a level of studies they have already.
 */
export type StudyBlock = 'alreadyStudying' | 'nothingToLearn' | 'levelReached';

export type ErrorCode =
  | 'gameOver' | 'invalidAmount' | 'insufficientCash' | 'insufficientShares' | 'belowMinTicket'
  | 'roundClosed' | 'notListed' | 'volumeCap' | 'notFound' | 'notAllowed' | 'alreadyOpen'
  | 'buyerShort' | 'insiderPeriod' | 'tooLate' | 'alreadyDeferred' | 'protected'
  /** The post asked for is somebody's, or kept for somebody. */
  | 'postTaken'
  /** Shares that may not be sold yet: they came with a post, or are of a company just founded. */
  | 'sharesLocked'
  /** A company that they know somebody is about to offer to buy: nobody trades its shares on that. */
  | 'purchaseKnown'
  /** Of founding: the name cannot be one, or is somebody's; too little money put in; who was to lead it would no longer come, or asks for something else. */
  | 'invalidName' | 'nameTaken' | 'belowMinCapital' | 'candidateGone' | 'termsChanged'
  | 'invalidLogo'
  /** A company that raises capital, or decides on it, is not to be closed before that is over. */
  | 'raising'
  /** New shares of a company they founded, for less than they think a share is worth: they may take their own part, and no more. */
  | 'cheapForFounder'
  /** A face that cannot be drawn, or traits that do not go together; and a character already chosen. */
  | 'invalidCharacter' | 'alreadyChosen'
  | StudyBlock
  | GestureBlock
  | FamilyBlock
  | HoldingBlock
  | EstateBlock
  | HouseBlock
  | PublicBlock
  | BargainBlock
  | AddMoneyBlock
  | PowerBlock;

/**
 * Why whoever has a post in a company may not trade its shares now: a listed company in the days of
 * the quarter in which they know what the others do not, an item that waits for their decision, a
 * company that may be overtaken, listed or not, a setback there that waits for their choice, or one
 * of a listed company that is settled and not yet in the accounts everybody reads; or the offer to lead
 * a listed company, or to work there, which tells them alone what is about to change. `purchase`, for whoever knows, from the
 * company that means to buy, that a private one is about to be offered for: they need have no post in it. `talk`: something is said of them that takes customers from it, and its accounts do not say so yet.
 */
export type TradeBlock = 'quarter' | 'item' | 'atRisk' | 'setback' | 'setbackSettled' | 'jobOffer' | 'purchase' | 'talk';

/**
 * That somebody may not trade the shares of a company now, and why. `left`: they have no post
 * there any more. `day` is only what can be said for sure of when they may: `exact`, that very
 * day; `earliest`, not before it; `latest`, by then in any case and maybe sooner. Both null if nothing can.
 */
export interface TradingBlock {
  why: TradeBlock;
  left: boolean;
  day: Day | null;
  dayIs: 'exact' | 'earliest' | 'latest' | null;
  /** Of `talk`: they have not answered yet, and it may lose nothing (`waits`); or what is said is of who was played before them (`before`), or of somebody in its advertising (`face`), and not of them. */
  said?: 'waits' | 'before' | 'face';
}

/** Why a director may not stand for Chair now: an election already waits for the board, or it refused them lately. */
export type StandingBlock = 'alreadyOpen' | 'cooldown';

/** `companyId`: the company just born, of `foundCompany` alone. */
export type CommandResult = { ok: true; companyId?: Id } | { ok: false; error: ErrorCode };
