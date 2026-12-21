/**
 * All World types: the single source of truth.
 *
 * `World` must stay plain JSON: no Map, Set, Date, class instances,
 * undefined-valued keys, NaN or Infinity.
 */
import type { DataPack } from './datapack';

export type Id = number;
/** Day index, 0 = 2000-01-01. */
export type Day = number;
/** Integer amount of money, in cents. */
export type Cents = number;

/** Special accounts; the first free id is 10. */
export const WORLD = 0, PUBLIC = 1, ESCROW = 2;

export type Stage = 'idea' | 'seed' | 'early' | 'growth' | 'mature' | 'decline';
export type RoleKind = 'shareholder' | 'director' | 'chair' | 'cLevel' | 'ceo';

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
  /** 0..1, hidden. */
  skill: number;
  /** 0..1, stored, unused in this layer. */
  repIndustry: number;
  /** 0..1, stored, unused in this layer. */
  repPublic: number;
  isPlayer: boolean;
}

export interface Family {
  id: Id;
  name: string;
}

export interface Role {
  personId: Id;
  companyId: Id;
  kind: RoleKind;
  sinceDay: Day;
}

export interface Company {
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
  marketShare: number;
  ceoId: Id;
  shares: Record<Id, number>;
  sharesOutstanding: number;
  listed: boolean;
  /** Per share, listed only. */
  price: Cents | null;
  distressMonths: number;
  /** Yearly checks in a row with revenue well below the year before (see financials.ts). */
  badYears: number;
  seekingSaleUntil: Day | null;
  /** Last 120 months. */
  history: MonthPoint[];
}

export interface MonthPoint {
  day: Day;
  revenue: Cents;
  profit: Cents;
  cash: Cents;
  valuation: Cents;
}

export type MotionKind =
  | 'acquisition' | 'capitalIncrease' | 'ipo' | 'liquidation' | 'seekSale'
  | 'dividend' | 'replaceCeo';

/** A shareholders' vote (kept by governance.ts). */
export interface Motion {
  id: Id;
  companyId: Id;
  kind: MotionKind;
  /** Null when the company itself proposes. */
  proposerId: Id | null;
  openedDay: Day;
  deadlineDay: Day;
  threshold: 'simple' | 'twoThirds';
  /** Holder -> vote; weighted by the shares held when counting. */
  votes: Record<Id, 'yes' | 'no'>;
  /** Terms of the decision, by kind. */
  payload: Record<string, number>;
  status: 'open' | 'passed' | 'rejected' | 'void';
  /** True once `stepMotionsDay` has returned it, so its outcome is applied only once. */
  reported: boolean;
}

export interface Tombstone {
  id: Id;
  name: string;
  sectorId: string;
  foundedDay: Day;
  endedDay: Day;
  fate: 'bankrupt' | 'acquired' | 'liquidated';
  acquirerId?: Id;
}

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

export interface World {
  version: number;
  seed: number;
  /** World content and tunable parameters, fixed at creation. */
  pack: DataPack;
  day: Day;
  startDay: Day;
  rng: Rng;
  nextId: Id;
  cash: Record<Id, Cents>;
  persons: Record<Id, Person>;
  families: Record<Id, Family>;
  roles: Role[];
  companies: Record<Id, Company>;
  tombstones: Record<Id, Tombstone>;
  /** Holder -> company ids (kept by captable.ts). */
  holdings: Record<Id, Id[]>;
  playerId: Id | null;
  motions: Record<Id, Motion>;
  macro: Macro;
}
