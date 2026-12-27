/**
 * Two great families who fight for a market (R260): each counts the most in a company of weight there, and one takes the first place from the other, or much of what it sold within a few years. All of it is read off
 * what the companies have sold month by month, which everybody knows; nothing is kept, and nothing is drawn. What comes of it between the two is in houseTies.ts.
 */
import { blocOf, companiesDecidedBy } from './blocs';
import { countsMost, houseOf, isEstablished, membersOf } from './houses';
import { isHolding } from './holdings';
import { isRealCompany } from './identities';
import type { Cents, Company, HouseMarket, Id, World } from './types';
import { companiesById, companyOf } from './util';

/** A market that a family has lost to that other, and in it which company to which. */
export interface Fight extends HouseMarket { withId: Id }

/** What the company sold in the twelve months that ended so many ago. */
function soldIn({ history }: Company, monthsAgo: number): Cents {
  const end = Math.max(0, history.length - monthsAgo);
  return history.slice(Math.max(0, end - 12), end).reduce((sum, { revenue }) => sum + revenue, 0);
}

/** The great family that counts the most in the company, if one does. */
function familyIn(w: World, c: Company): Id | null {
  const families = new Set(Object.keys(blocOf(w, c)).map((id) => houseOf(w, Number(id))));
  for (const familyId of families) if (familyId !== null && countsMost(w, c, membersOf(w, familyId))) return familyId;
  return null;
}

/**
 * The markets that the family has lost to another great one in the last twelve months: asked once a year it tells of each once. One for each of the others, and if there are more that in which it was the first. Never where one of the two companies has a real name.
 */
export function fightsLost(w: World, familyId: Id): Fight[] {
  const { weight, years, lost } = w.pack.params.houses.market, members = membersOf(w, familyId), found = new Map<Id, Fight>();
  const theirs = [...new Set(members.flatMap((id) => companiesDecidedBy(w, id)))].map((id) => companyOf(w, id))
    // What it has lost may be why it weighs less today.
    .filter((c) => !isHolding(c) && !isRealCompany(w, c.id) && isEstablished(c) && c.marketShare > 0 && Math.max(1, soldIn(c, 12 * years) / Math.max(1, soldIn(c, 0))) * c.marketShare >= weight && countsMost(w, c, members));
  for (const loser of theirs) {
    // Of those who are there today, then and now: who is no more has lost its market to nobody.
    const all = companiesById(w).filter(({ sectorId }) => sectorId === loser.sectorId), totals = new Map<number, Cents>();
    const firstAt = (monthsAgo: number) => all.reduce((first, c) => (soldIn(c, monthsAgo) > soldIn(first, monthsAgo) ? c : first));
    const partAt = (c: Company, monthsAgo: number) => {
      if (!totals.has(monthsAgo)) totals.set(monthsAgo, Math.max(1, all.reduce((sum, one) => sum + soldIn(one, monthsAgo), 0)));
      return soldIn(c, monthsAgo) / totals.get(monthsAgo)!;
    };
    /** By that day much of what it had some years before is gone, and at least half of it to this one, who is ahead. */
    const hasTaken = (c: Company, monthsAgo: number) => {
      const before = monthsAgo + 12 * years, gone = partAt(loser, before) - partAt(loser, monthsAgo);
      return gone >= lost * partAt(loser, before) && gone > 0 && 2 * (partAt(c, monthsAgo) - partAt(c, before)) >= gone && partAt(c, monthsAgo) > partAt(loser, monthsAgo);
    };
    const wasFirst = firstAt(12) === loser, first = wasFirst ? firstAt(0) : null;
    for (const taker of all) {
      if (taker === loser || taker.marketShare < weight || !isEstablished(taker) || isRealCompany(w, taker.id)) continue;
      const isFirst = taker === first;
      if (!isFirst && !(hasTaken(taker, 0) && !hasTaken(taker, 12))) continue;
      const withId = familyIn(w, taker);
      if (withId === null || withId === familyId || (found.has(withId) && !isFirst)) continue;
      found.set(withId, { withId, sectorId: loser.sectorId, companyId: taker.id, lostId: loser.id, isFirst });
    }
  }
  return [...found.values()].sort((a, b) => a.withId - b.withId);
}
