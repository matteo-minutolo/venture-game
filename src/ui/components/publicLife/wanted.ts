/**
 * What the pages of public life would have from the engine beyond the contract (viewTypes.ts): each of these is read where it is there, and nothing is said of it where it is not. To be moved to viewTypes.ts as the engine comes to
 * give them (Task 4 and the wiring of the plan of layer 5): from then on no page changes.
 */
import type { Cents, Id, Presence, PublicBlock, PowerBlock } from '../../../engine/types';
import type { Belief, FaceDealView, Fit, PopularPage, PublicLifeView, SoughtView } from '../../../engine/viewTypes';

/** What moves how known who is played is: the largest company they lead, their fame among entrepreneurs, a place among the richest, the name of a great family, that they show themself. Only what may be told: `popularityGoal` has them all. */
export type MoveWhy = 'company' | 'fame' | 'rich' | 'house' | 'shown';
export interface PopularityMove { why: MoveWhy; way: 'up' | 'down'; /** Of `company`. */ companyName?: string }

/** A company that would pay who is played for their face, for so many years, at what it says today: `payM` is `theirs` of the talks, and `untilIso` null for one that has offered nothing yet. */
export interface FaceOfferView {
  companyId: Id;
  companyName: string;
  sectorId: string;
  payM: Cents;
  years: number;
  untilIso: string | null;
  /** The company of theirs of the same sector: it is a conflict, and people see it. */
  clash: { companyId: Id; companyName: string } | null;
  /** How much people would believe them once it is signed. */
  beliefAfter: Belief;
}

/** Of the query `publicLife`. */
export interface PublicLifeMore {
  /** Two at most, what counts most first; none if it stays as it is. */
  moves?: PopularityMove[];
  /** To about how many followers each presence would lead, being who they are today; 0 for who stays private. */
  towards?: Record<Presence, number>;
  /** For how many months presence is not changed again. */
  restMonths?: number;
  /** On the table; and, for whoever proposes themself, those that would listen today (`offersFor`). */
  offers?: FaceOfferView[];
  listening?: FaceOfferView[];
  /** What being known brings today to the largest company they lead that sells to the public, as a part of its sales in a year; null where there is none, or it brings nothing. */
  clients?: { companyId: Id; companyName: string; partY: number } | null;
}
export type LifeInPublic = PublicLifeView & PublicLifeMore;

/** Of the query `popular`: the place of who is played among all those with a star; null for none. */
export type PopularList = PopularPage & { mine?: number | null };

/** As `SoughtView.face.more`: what they may be expected to bring in a year, as a part of the sales of the company. */
export interface Brings { low: number; high: number }

/** The query `companyFaces` [companyId]: who lends their face to a company that the player leads; null for any other. */
export interface CompanyFacesView {
  /** How much of what its sector sells goes to the public: `little` where a face is worth next to nothing. */
  sells: Fit;
  most: number;
  years: number;
  deals: (FaceDealView & { more: Brings })[];
  /** Why no more may be looked for today; null if they may. */
  block: PublicBlock | PowerBlock | null;
  /** The player themself, who may always do it for nothing: at most what they may be paid a month, what they would bring, and whether the other shareholders vote on it if they are paid. Null while they are one of `deals`, or the company takes no more. */
  own: { most: Cents; more: Brings; isVoted: boolean } | null;
}

/** Of a row of `sought` for a face: a relative of who leads the company is voted by the other shareholders. */
export type FaceSought = SoughtView & { isVoted?: true };
