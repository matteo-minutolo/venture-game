/** Messages between the interface and the worker that runs the simulation. */
import type { SaveErrorCode } from '../engine/save';
import type { Cents, Command, ExecArea, Id, LeaveHow, LostWhy, PlayerSetup, PostRef, PurchaseEnd, PurchaseWhy, RefusalWhy, TraitId, World } from '../engine/types';
import type { GainWhy } from '../engine/traits';
import type { CourseEnd, FamilyAskView, GreatDayView, Header, RedView, LifePerson, NewsView, TraitMark } from '../engine/viewTypes';
import type { NewGameOptions } from '../engine/worldgen';

/** Game days per real second; 'max' is as many as the machine can. */
export type Speed = 0 | 1 | 7 | 30 | 'max';

export type ToWorker =
  | { t: 'new'; options: NewGameOptions; player: PlayerSetup | null }
  /** A saved world, its JSON, or a file of it; checked like any save. Answered by `ready` or `loadError`. */
  | { t: 'load'; world: World | string | Blob }
  | { t: 'speed'; speed: Speed }
  | { t: 'query'; rid: number; q: string; args: unknown[] }
  | { t: 'command'; rid: number; cmd: Command }
  /** Returns a `PackedWorld`, for saving: made here, so that the page never stops for it. */
  | { t: 'pack'; rid: number }
  /** Returns a `RescueCopy`, whatever is wrong with the world: to be examined, never saved nor played. */
  | { t: 'rescue'; rid: number };

/** A funding round in a company of the player, for a notice. */
export interface RoundAlert {
  roundId: Id;
  companyId: Id;
  companyName: string;
  closesIso: string;
}

/** A bid for shares of the player, for a notice. */
export interface BidAlert {
  bidId: Id;
  companyId: Id;
  companyName: string;
  /** The holding whose shares they are, if not the player's own. */
  viaName?: string;
}

/** A seat on a board that the player has won or lost today, for a notice. */
export interface SeatAlert {
  companyId: Id;
  companyName: string;
  change: 'gained' | 'lost';
  /** The seats the player has there now: one won may not be the first, one lost may not be the last. */
  seats: number;
}

/** A post in a company, for a notice. */
export interface PostAlert {
  companyId: Id;
  companyName: string;
  post: PostRef['kind'];
  area: ExecArea | null;
}

/** A post just offered to the player. */
export interface OfferAlert extends PostAlert {
  offerId: Id;
}

/** A setback that has just come up for the player to decide. */
export interface SetbackAlert {
  setbackId: Id;
  companyId: Id;
  companyName: string;
}

/** A life card that has just come up. */
export interface LifeAlert {
  cardId: Id;
  defId: string;
  person: LifePerson | null;
  companyName: string | null;
  /** What a company offers a month to have them in its advertising, where that is what it is about. */
  payM?: Cents;
  /** The company has a real name. */
  isReal?: true;
}

/** What a company has just answered to the player, who had asked for a post; a yes has already given it to them. */
export interface AnswerAlert extends PostAlert {
  outcome: 'accepted' | 'refused';
  why: RefusalWhy | null;
}

/** How a purchase ended that a company of the player's had decided on (`PurchaseEnd`), and why it came to nothing if nobody refused it. */
export interface PurchaseAlert {
  /** Whoever was to buy. */
  companyId: Id;
  companyName: string;
  targetId: Id;
  targetName: string;
  outcome: PurchaseEnd;
  why: PurchaseWhy | null;
}

/**
 * A company of the player's with money for less than six months. `delegated`: it looks for capital by itself. The others only if so:
 * `founder`, they founded it and somebody else leads it; `yourVote`, the capital it asks for takes their yes; `nobody`, today no investor
 * would put any in; `red`, its cash is below zero: what it takes to save it, and when it fails otherwise.
 */
export interface CashAlert {
  companyId: Id;
  companyName: string;
  delegated: boolean;
  founder?: true;
  yourVote?: true;
  nobody?: true;
  red?: RedView;
  /** Of a holding: what comes of it on that day if no money does. */
  holding?: { how: 'sells' | 'fails'; dayIso: string; isBelow: boolean };
}

/** Somebody the player had chosen for a post, whom a company they lead has sent away by itself: for want of cash, or because they looked poor. */
export interface ExecLetAlert {
  companyId: Id;
  companyName: string;
  personName: string;
  area: ExecArea;
  how: 'laidOff' | 'dismissed';
}

/** Somebody in the advertising of a company that the player leads is criticised today, and it loses customers for it until that day; null if it loses none. */
export interface FaceSaidAlert { companyId: Id; companyName: string; personId: Id; personName: string; untilIso: string | null }

/** A contract for advertising that is over today because the company that pays has no money left: of a company that the player leads, or of theirs with any (`isMe`). */
export interface FaceUnpaidAlert { companyId: Id; companyName: string; personId: Id; personName: string; isMe: boolean }

/**
 * A company that paid the player has let them go today, for it has no more to gain from their face after what they have answered to a criticism. `isForAnswer`: false for one with a real name, of which no reason is given but that it is
 * over.
 */
export interface FaceDroppedAlert { companyId: Id; companyName: string; isForAnswer: boolean }

/** A company the player founded, or has more than half of, that has failed today, and what their shares had cost them. */
export interface FailedAlert {
  companyId: Id;
  companyName: string;
  founded: boolean;
  lost: Cents;
  /** What the character of the player had to do with what they lost of their fame. */
  marks?: TraitMark[];
}

/**
 * What a day has brought that the player is told at once: a decision to take,
 * rounds to which they may subscribe, just opened or about to close, bids for
 * their shares, just received, or seats on a board won or lost; posts they are offered,
 * have lost, or had asked for; setbacks to decide; and that they have come to have more to
 * do than anybody can, with what their operative posts are worth from now on, 0..1; companies they
 * lead that have cash for less than six months, and whether they look for capital by themselves (`delegated`); how a purchase ended.
 * Setbacks, posts lost, a yes to what they had asked for, a company short of cash, one of theirs that has failed and a price named in a holding of theirs stop time as decisions do (`Settings.autoPauseOnDecision`); offers have
 * a choice of their own (`pausesForOffers`).
 */
/** A course finished, with what the character of the player has made of the lesson. */
export type CourseAlert = CourseEnd & { marks?: TraitMark[] };

export type TickNotice =
  | { kind: 'decision' }
  | { kind: 'round'; stage: 'opened' | 'closing'; rounds: RoundAlert[] }
  | { kind: 'bid'; bids: BidAlert[] }
  | { kind: 'seat'; changes: SeatAlert[] }
  /** `stops`: whether they do, by the choice of the player: what stopped time may be something else. */
  | { kind: 'jobOffer'; offers: OfferAlert[]; stops: boolean }
  | { kind: 'setback'; setbacks: SetbackAlert[] }
  /** Something has happened in the life of the player, and waits for their choice; `stops`: as for offers. */
  | { kind: 'life'; cards: LifeAlert[]; stops: boolean }
  /** What has come of a choice, of one nobody made, of money lent and of something asked, as the news tell it. Never stops time; a tie made or ended is only in the news. */
  | { kind: 'lifeNews'; rows: NewsView[] }
  /** Something of their family has come up today and waits for their choice; `stops`: as for `life`. What else has happened there is in `lifeNews`. */
  | { kind: 'family'; asks: FamilyAskView[]; stops: boolean }
  /** Who was played has died today: time stops, whatever has been chosen, until it is said as whom to go on (`Header.choosing`, query `passing`). */
  | { kind: 'passing' }
  /** What one remembers of a family: a death near the player, a wedding, a birth. Not in `lifeNews`; `stops`: as for `life`. `rows` are the same days as the news tell them. */
  | { kind: 'greatDay'; days: GreatDayView[]; rows: NewsView[]; stops: boolean }
  | { kind: 'postLost'; posts: (PostAlert & { how: LeaveHow; why: LostWhy | null })[] }
  | { kind: 'applicationAnswered'; answers: AnswerAlert[] }
  | { kind: 'overload'; focus: number }
  | { kind: 'shortOfCash'; companies: CashAlert[] }
  | { kind: 'failed'; companies: FailedAlert[] }
  | { kind: 'execLet'; people: ExecLetAlert[] }
  | { kind: 'purchaseEnded'; purchases: PurchaseAlert[] }
  /** Never stops time: there is nothing to answer, and the contract may be ended on the page of the company. */
  | { kind: 'faceSaid'; faces: FaceSaidAlert[] }
  /** Nor does this: it is done. */
  | { kind: 'faceUnpaid'; faces: FaceUnpaidAlert[] }
  | { kind: 'faceDropped'; faces: FaceDroppedAlert[] }
  /** A price named between two who have a holding together: to the player, who is to choose, or what has come of it. */
  | { kind: 'buyout'; rows: NewsView[] }
  /** Never stops time: a course finished today, with what it has taught; and a trait that life has given the player. */
  | { kind: 'courseEnded'; course: CourseAlert }
  | { kind: 'traitGained'; trait: TraitId; why: GainWhy };

/**
 * Why a world is not fit for a save: it would not open as the same world, its save would be too
 * long to be opened, or the save could not be made though nothing is wrong with the world.
 */
export type Unfit = 'damaged' | 'tooLarge' | 'failed';

export type FromWorker =
  | { t: 'ready' }
  /** The save was refused, or `failed` for a reason of the browser's; the game under way, if any, is as it was. */
  | { t: 'loadError'; code: SaveErrorCode | 'failed'; details?: string[] }
  /** `autoPaused` if time has stopped by itself; `notices`, if there are any, say why or what else is new. */
  | { t: 'tick'; header: Header; autoPaused: boolean; notices?: TickNotice[] }
  | { t: 'reply'; rid: number; ok: true; value: unknown }
  | { t: 'reply'; rid: number; ok: false; error: string }
  /** To `pack` only; `problems` are for a report. */
  | { t: 'reply'; rid: number; ok: false; error: string; unfit: Unfit; problems: string[] };
