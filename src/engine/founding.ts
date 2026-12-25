// STUB Task 4a (what is asked), Task 5 (what is done)
/* eslint-disable @typescript-eslint/no-unused-vars -- a stub answers without looking */
/**
 * Founding a company: what it costs, how good the idea is, who would lead it, how long the founder may not
 * sell, what the company counts for, and its end. All that is a founder's own is here; for the rest a founded
 * company lives by the rules of the others. Nothing here takes a number from the generator of the world.
 * In a game without `params.founder` nobody can found, and what is asked is answered as if there were nothing to choose.
 */
import type { FounderParams } from './datapack';
import type { JobPreview } from './jobs';
import type { Cents, CommandResult, Company, Day, FoundedCompany, FoundingCommand, Id, World } from './types';

/** The numbers of who founds; null in a game in which nobody can. */
export const founderRules = (w: World): FounderParams | null => w.pack.params.founder ?? null;

/** What is kept of a company for having been founded by the player; null if it was not. */
export const foundedOf = (w: World, companyId: Id): FoundedCompany | null => w.player?.founded?.[companyId] ?? null;

/** The least that may be put in to found a company of the sector. */
export function minCapital(_w: World, _sectorId: string): Cents {
  return 0;
}

/** Why a company may not be called that; null if it may. The name is taken without the spaces around it. */
export function nameProblem(_w: World, _name: string): 'invalidName' | 'nameTaken' | null {
  return null;
}

/** Years, with their fractions, of the posts the player has and had in companies of the sector that the world still knows. */
export function sectorYears(_w: World, _playerId: Id, _sectorId: string): number {
  return 0;
}

/** How good the idea of a company founded today would be, 0..1. Hidden: it reaches no view before the company is there. */
export function ideaQuality(_w: World, _playerId: Id, _sectorId: string): number {
  return 0;
}

/** What a company of the sector would spend in its first month, without the pay of who leads it. */
export function ideaCostsM(_w: World, _sectorId: string): Cents {
  return 0;
}

/** What leading a company founded today would change for the player, as `jobPreview` says it of a company there is: all its posts are empty. */
export function leadPreview(_w: World, _playerId: Id): JobPreview {
  return { attention: 0, after: 0, focus: 1, focusAfter: 1, salaryLost: 0 };
}

/** Somebody who would lead the company, and what they ask for it. */
export interface LeadOffer {
  personId: Id;
  /** Monthly, before tax. */
  payM: Cents;
  sharesPermille: number;
}

/** Who would come to lead a company of the sector founded this month, at most five, best looking first: the same all month. */
export function leadersFor(_w: World, _playerId: Id, _sectorId: string): LeadOffer[] {
  return [];
}

/**
 * Until when at the latest the player may not sell the shares of a company they founded: the first day on which they may,
 * sooner if the company leaves the stages of `founder.lock`. Null if they may already. `lockedShares` (playerBooks.ts)
 * is to ask it (Task 5): from there it reaches sales, bids and every view.
 */
export function founderLock(_w: World, _c: Company): { until: Day } | null {
  return null;
}

/** What the player's shares of a company they founded count for in what they own, or null for the usual estimate. */
export function foundedWorth(_w: World, _playerId: Id, _c: Company): Cents | null {
  return null;
}

/** How the player may end a company they founded: at once if it is all theirs, by a vote if they may ask for one; null otherwise. */
export function closingOf(_w: World, _playerId: Id, _c: Company): 'now' | 'vote' | null {
  return null;
}

/** Whether the player may change the logo of the company: they founded it, and lead it or hold more than half. */
export function mayChangeLogo(_w: World, _playerId: Id, _c: Company): boolean {
  return false;
}

/** Does what the player asks as a founder, or says why not and changes nothing. */
export function carryOutFounding(_w: World, _playerId: Id, _cmd: FoundingCommand): CommandResult {
  return { ok: false, error: 'notAllowed' };
}
