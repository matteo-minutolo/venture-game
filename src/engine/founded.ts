/**
 * What the world remembers of the companies the player has founded. Apart from founding.ts, which builds on how companies
 * hire and spend: whoever says what somebody is worth asks here, and must not depend on all that.
 */
import { addMonths } from './calendar';
import type { Cents, Company, Day, FoundedCompany, Id, World } from './types';
import { isInHand } from './kin';
import { rolesOf } from './roles';
import { mulDiv } from './util';

/** What is kept of a company for having been founded by the player; null if it was not. */
export const foundedOf = (w: World, companyId: Id): FoundedCompany | null => w.player?.founded?.[companyId] ?? null;

/** The most that anybody asks a month to lead a company, whoever they are and whatever they leave: for a save to be believed. */
export function mostAsked({ pack: { params: { team, founder } } }: World): Cents {
  return 50 * Math.max(founder.leaders.payM[1], ...Object.values(team.ceoPayM));
}

/**
 * Whoever is played asks nothing of themself to lead a company (sought.ts): neither as an executive of theirs who had been sought by name, nor in a vote open on them. To be told when somebody comes to be
 * played; and of a game saved before that was done, on opening it.
 */
export function asksOfThemself(w: World): void {
  const { playerId } = w;
  if (playerId === null) return;
  for (const { companyId, kind, area } of rolesOf(w, playerId)) {
    const exec = kind === 'cLevel' ? w.companies[companyId]?.execs[area!] : null;
    if (exec?.personId === playerId) delete exec.sought;
  }
  for (const { id, companyId, kind, payload } of Object.values(w.motions)) {
    if (kind !== 'replaceCeo' || payload.successorId !== playerId || w.companies[companyId]?.pendingMotionIds.includes(id) !== true) continue;
    delete payload.payM;
    delete payload.sharesPermille;
  }
}

/**
 * What whoever leads the company is paid a month, given what such a post pays (`usual`): that, or what they were promised if it is more. With whoever has settled for less than they had asked, when they came, the post is paid less
 * by as much for as long as they lead it, also as the company grows: that is what was agreed (`Talks`, signed).
 */
export function duePayM(w: World, c: Company, usual: Cents): Cents {
  const agreed = w.player?.talks?.find(({ how, post, personId }) => how === 'signed' && post.kind === 'ceo' && post.companyId === c.id && personId === c.ceoId);
  return Math.max(agreed === undefined ? usual : Math.round(usual * (agreed.theirs.payM / agreed.first.payM)), promisedPayM(w, c));
}

/** What the player promised a month to whom they chose to lead the company, when they founded it or later (`Company.ceoAsked`), as long as that person does; 0 otherwise. It is paid also where the post pays less. */
export function promisedPayM(w: World, c: Company): Cents {
  const lead = foundedOf(w, c.id)?.lead;
  return Math.max(c.ceoAsked ?? 0, lead !== undefined && lead.personId === c.ceoId ? lead.payM : 0);
}

/**
 * Of the shares the player still has of a company they founded, no more can be promised to who leads it, nor kept for its executives
 * besides. To be told whenever the player's are fewer: `captable.ts` does.
 */
export function trimPool(w: World, companyId: Id, held: number): void {
  const founded = foundedOf(w, companyId);
  // Of a founder who has died what they had promised is for their heir to keep, as far as the shares go (`takeUpFounded`).
  if (founded === null || (w.playerId !== null && w.persons[w.playerId]?.deathDay != null)) return;
  const { lead } = founded;
  if (lead?.sharesDue !== undefined && lead.sharesDue > held) {
    if (held > 0) lead.sharesDue = held;
    else delete lead.sharesDue;
  }
  if (founded.pool === undefined) return;
  founded.pool = Math.min(founded.pool, held - (lead?.sharesDue ?? 0));
  if (founded.pool <= 0) delete founded.pool;
}

/** What is kept and promised of each company they founded, for a founder who hands their shares on and has sold nothing. */
export const promisesOf = (w: World): { id: Id; pool: number | undefined; due: number | undefined }[] =>
  Object.values(w.player?.founded ?? {}).map(({ id, pool, lead }) => ({ id, pool, due: lead?.sharesDue }));
export function promiseAgain(w: World, promises: ReturnType<typeof promisesOf>): void {
  for (const { id, pool, due } of promises) {
    const founded = foundedOf(w, id)!;
    if (pool !== undefined) founded.pool = pool;
    if (due !== undefined && founded.lead !== undefined) founded.lead.sharesDue = due;
  }
}

/**
 * Somebody else is played, and what the one before founded is of the dynasty, with all its limits: shares they had paid for themself are the founder's now; what was kept or promised is cut to the shares they
 * have, and `onCut` hears to whom less is due; and none spends less for being led by who founded it, unless they lead it.
 */
export function takeUpFounded(w: World, onCut: (personId: Id, companyId: Id) => void): void {
  const me = w.playerId!;
  for (const founded of Object.values(w.player?.founded ?? {})) {
    const { id, lead, payers } = founded, c = w.companies[id];
    if (payers?.[me] !== undefined) {
      // They may have paid another shareholder, and nothing came into the company then: of what did it is never more than all.
      founded.own = Math.min(founded.paidIn, founded.own + payers[me].paid);
      delete payers[me];
      if (Object.keys(payers).length === 0) delete founded.payers;
    }
    // Nobody promises anything to themself.
    if (lead?.personId === me) delete lead.sharesDue;
    const due = lead?.sharesDue ?? 0;
    trimPool(w, id, c?.shares[me] ?? 0);
    if (lead !== undefined && due > (lead.sharesDue ?? 0)) onCut(lead.personId, id);
    if (c?.ceoId !== me) delete founded.lean;
  }
}

/** Before a save is judged: until 30 December an heir who had bought shares from another holder left more of the founder's in the company than was ever paid in, and such a game would not open. */
export function mendOwn(founded: unknown): void {
  for (const one of Object.values((founded ?? {}) as Record<string, Partial<FoundedCompany> | null>)) {
    if (typeof one?.own === 'number' && typeof one.paidIn === 'number' && one.own > one.paidIn) one.own = one.paidIn;
  }
}

/** What that holder has paid for shares of a company the player founded, and how many; null if they paid for none they still have. */
export const paidBy = (w: World, companyId: Id, holderId: Id): { shares: number; paid: Cents } | null =>
  foundedOf(w, companyId)?.payers?.[holderId] ?? null;

/** To be told of shares that somebody other than the player has just paid for. */
export function notePaid(w: World, companyId: Id, holderId: Id, shares: number, paid: Cents): void {
  const founded = foundedOf(w, companyId);
  if (founded === null || holderId === w.playerId || shares === 0) return;
  const before = paidBy(w, companyId, holderId) ?? { shares: 0, paid: 0 };
  (founded.payers ??= {})[holderId] = { shares: before.shares + shares, paid: before.paid + paid };
}

/** To be told by `captable.ts` that so many shares have left a holder, for another or for nobody: those they paid for go first, with what they cost. */
export function movePaid(w: World, companyId: Id, from: Id, to: Id | null, shares: number): void {
  const [founded, had] = [foundedOf(w, companyId), paidBy(w, companyId, from)];
  if (founded === null || had === null) return;
  const moved = Math.min(shares, had.shares);
  const cost = mulDiv(had.paid, moved, had.shares).quotient;
  if (moved === had.shares) delete founded.payers![from];
  else founded.payers![from] = { shares: had.shares - moved, paid: had.paid - cost };
  if (to !== null) notePaid(w, companyId, to, moved, cost);
  if (Object.keys(founded.payers!).length === 0) delete founded.payers;
}

/** The most that anybody else has paid on average for a share they still have; 0 if nobody has paid. */
export function dearestPaid(w: World, companyId: Id): Cents {
  const payers = Object.values(foundedOf(w, companyId)?.payers ?? {});
  return payers.reduce((most, { shares, paid }) => Math.max(most, Math.ceil(paid / shares)), 0);
}

/** The part of its usual costs that a company spends, but for the pay of those at the top: less while its founder does much of the work themself; 1 for any other. */
export const leanPart = (w: World, c: Company): number => (foundedOf(w, c.id)?.lean === true ? w.pack.params.founder.leanCosts : 1);

/** To be told when somebody else leads the company or has put money in it, or it is an idea no more: from then on it spends as any other, whatever comes after. */
export function endLean(w: World, companyId: Id): void {
  const founded = foundedOf(w, companyId);
  if (founded !== null) delete founded.lean;
}

/** To be told when the player comes to lead a company: one they founded hires nobody, sends nobody away and asks for no capital by itself until they say so. */
export function keepPowers(w: World, companyId: Id): void {
  if (foundedOf(w, companyId) !== null) w.player!.delegated[companyId] = { hiring: false, funding: false };
}

/** The company is no more: nothing of it is left to give. */
export function keepNothing(w: World, companyId: Id): void {
  const founded = foundedOf(w, companyId);
  if (founded === null) return;
  delete founded.pool;
  delete founded.payers;
  delete founded.toldOfCash;
  delete founded.lean;
  if (founded.lead !== undefined) delete founded.lead.sharesDue;
}

/** Nobody comes after its founder: nothing more is promised of it. */
export function letGoOf(w: World, companyId: Id): void {
  const founded = foundedOf(w, companyId);
  if (founded === null) return;
  delete founded.pool;
  delete founded.lean;
  if (founded.lead !== undefined) delete founded.lead.sharesDue;
}

/**
 * Until when at the latest the player may not sell the shares of a company they founded: the first day on which they may,
 * sooner if the company leaves the stages of `founder.lock`. Null if they may already. `lockedShares` (playerBooks.ts)
 * asks it: from there it reaches sales, bids and every view.
 */
export function founderLock(w: World, c: Company): { until: Day } | null {
  const founded = foundedOf(w, c.id);
  const { lock } = w.pack.params.founder;
  if (founded === null || c.listed || !lock.stages.includes(c.stage)) return null;
  const until = addMonths(founded.day, lock.monthsMost);
  return w.day < until ? { until } : null;
}

/** Whether that holder has shares the founder gave them, to lead the company or as an executive, or left them, as to any relative, which are not to be sold sooner than the founder's own. */
export const holdsLockedGift = (w: World, c: Company, holderId: Id): boolean =>
  founderLock(w, c) !== null && (foundedOf(w, c.id)!.lead?.personId === holderId || c.grants.some(({ to }) => to === holderId) || (holderId !== w.playerId && isInHand(w, holderId)));
