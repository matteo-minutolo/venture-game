/**
 * When a result counts as a success of whoever obtained it, and raises how far they may
 * go: the growth of a company that lasted, for those at its top; a great sale of shares
 * held for long, for the player, who alone has books of what shares cost. Never a price
 * that rose, a size that was bought, or a sale to oneself.
 */
import { learn, raisePotential } from './abilities';
import { addMonths } from './calendar';
import { holdersOf } from './captable';
import { isInHand } from './kin';
import { playerEscrow } from './playerBooks';
import { netWorth } from './rankings';
import { directorsOf } from './roles';
import { ABILITIES } from './types';
import type { Ability, Cents, Company, Day, Id, World } from './types';

/** Months of a company that are looked at: the year just ended, the one before, and the one to compare it with. */
const MONTHS = 36;
/** Part of a success that is the Chair's. */
const CHAIR_SHARE = 0.5;

interface AtTheTop {
  personId: Id;
  ability: Ability;
  share: number;
  sinceDay: Day;
}

/** Whose doing the results of the company are, and in what; whoever holds two posts counts once, for the first of them. */
function atTheTop(c: Company): AtTheTop[] {
  const found: AtTheTop[] = [{ personId: c.ceoId, ability: 'lead', share: 1, sinceDay: c.ceoSinceDay }];
  const chairId = c.board?.chairId ?? null;
  if (chairId !== null) found.push({ personId: chairId, ability: 'lead', share: CHAIR_SHARE, sinceDay: c.board!.chairSinceDay! });
  for (const ability of ABILITIES) {
    const exec = ability === 'lead' ? null : c.execs[ability];
    if (exec !== null) found.push({ personId: exec.personId, ability, share: 1, sinceDay: exec.sinceDay });
  }
  return found.filter((one, i) => found.findIndex(({ personId }) => personId === one.personId) === i);
}

/** Whether the company has come to sell many times what it sold two years before, growing in both and without buying others. */
function hasGrown(w: World, c: Company): boolean {
  const { growthTimes, minRevenueY } = w.pack.params.abilities.success;
  const { history } = c;
  if (history.length < MONTHS) return false;
  const year = (ago: number): Cents => {
    const end = history.length - 12 * ago;
    let sum = 0;
    for (let i = end - 12; i < end; i++) sum += history[i]!.revenue;
    return sum;
  };
  const [first, second, last] = [year(2), year(1), year(0)];
  if (last < minRevenueY || last < growthTimes * first || !(first < second && second < last)) return false;
  const since = addMonths(w.day, -MONTHS);
  return !(w.stories[c.id] ?? []).some(({ kind, day }) => kind === 'bought' && day >= since);
}

/** Those at the top for long enough to call that growth theirs. */
function grewIt(w: World, c: Company): AtTheTop[] {
  if (!w.pack.params.abilities.grows || !hasGrown(w, c)) return [];
  const since = addMonths(w.day, -w.pack.params.abilities.success.minTenureMonths);
  return atTheTop(c).filter(({ sinceDay }) => sinceDay <= since);
}

/** Each 1 January: growth that lasted. It teaches once, however many companies of theirs have grown. */
export function stepSuccessYear(w: World): void {
  const taught = new Set<string>();
  for (const id of w.companyIds) {
    for (const { personId, ability, share } of grewIt(w, w.companies[id]!)) {
      raisePotential(w, personId, ability, share);
      if (taught.has(`${personId}:${ability}`)) continue;
      taught.add(`${personId}:${ability}`);
      learn(w, personId, ability, w.pack.params.abilities.success.learn);
    }
  }
}

/** The part of a success that teaches: once for each that raised their potential, however many pieces it came in. */
function succeed(w: World, personId: Id, ability: Ability, share = 1): void {
  if (raisePotential(w, personId, ability, share)) learn(w, personId, ability, w.pack.params.abilities.success.learn);
}

/**
 * The company goes to the market, or is about to be sold whole to `buyerId`: the growth that
 * brought it there counts today, for next 1 January may find it gone or in other hands.
 */
export function onSaleOrListing(w: World, c: Company, buyerId: Id | null): void {
  for (const { personId, ability, share } of grewIt(w, c)) {
    if (buyerId === null || !isInOwnHands(w, personId, buyerId)) succeed(w, personId, ability, share);
  }
}

/**
 * The company has gone bankrupt: who ran it learns something from that too, not who only chaired
 * it, or a year in ten chairs could teach more than any company one leads. To be called while it
 * still says who was at its top.
 */
export function onBankruptcy(w: World, c: Company): void {
  const { failureLearn } = w.pack.params.abilities.success;
  for (const { personId, ability, share } of atTheTop(c)) if (share === 1) learn(w, personId, ability, failureLearn);
}

/**
 * Whether what is sold to `holderId` stays with the person: it is them, or one of the family of
 * the player, or a fund of the family, or a company where one of those has a post or a share,
 * directly or through other companies.
 */
export function isInOwnHands(w: World, personId: Id, holderId: Id, asked = new Set<Id>()): boolean {
  if (asked.has(holderId)) return false;
  asked.add(holderId);
  if (holderId === personId) return true;
  const isPlayer = personId === w.playerId;
  if (w.persons[holderId] !== undefined) return isPlayer && isInHand(w, holderId);
  const fund = w.funds[holderId];
  // Of who is played also that of who began the dynasty: the heir may have another surname.
  if (fund !== undefined) return fund.familyId !== null && (fund.familyId === w.persons[personId]?.familyId || (isPlayer && fund.familyId === w.dynasty?.familyId));
  const c = w.companies[holderId];
  if (c === undefined) return false;
  const execs = Object.values(c.execs).flatMap((exec) => (exec === null ? [] : [exec.personId]));
  const involved = [c.ceoId, ...execs, ...directorsOf(c), ...holdersOf(w, c.id).map((holder) => holder.holderId)];
  return involved.some((id) => isInOwnHands(w, personId, id, asked));
}

/**
 * Shares have been sold. To be called once they are paid for and before they leave the
 * seller, and only for shares that were bought; `heldDays` is null when nobody remembers the day of the purchase.
 */
export function onRealisedGain(w: World, sale: {
  personId: Id; companyId: Id; buyerId: Id; cost: Cents; proceeds: Cents; heldDays: number | null;
}): void {
  const { grows, success: { gainTimes, minHeldDays, minGain, minGainOfWorth } } = w.pack.params.abilities;
  const { personId, buyerId, cost, proceeds, heldDays } = sale;
  const gain = proceeds - cost;
  if (!grows || heldDays === null || heldDays < minHeldDays || proceeds < gainTimes * cost || gain < minGain) return;
  // What they had before: the money is already there, and the shares still are. Money waiting in an offer is theirs too.
  const worth = netWorth(w, personId) - proceeds + (personId === w.playerId ? playerEscrow(w) : 0);
  if (gain < minGainOfWorth * worth || isInOwnHands(w, personId, buyerId)) return;
  succeed(w, personId, 'finance');
}
