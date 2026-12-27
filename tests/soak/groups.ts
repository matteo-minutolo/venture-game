/**
 * Worlds with groups in them, before the world makes any by itself (Task H7): so many, of so many levels, over companies there are. For measuring: who has them is made to have
 * enough of each company, and enough cash to keep them, which nobody gives in a game.
 */
import { layGroup } from '../../src/engine/groups';
import { holdersOf, transferShares } from '../../src/engine/captable';
import { syncBoard } from '../../src/engine/board';
import { transfer } from '../../src/engine/ledger';
import { WORLD } from '../../src/engine/types';
import type { Id, World } from '../../src/engine/types';

/** Companies directly under the holdings of a group, all together. */
const COMPANIES = 5;
/** The part of each that the group has. */
const PART = 0.6;
const CASH = 5_000_000_00;

/** Takes from the other holders, the largest first, what the owner lacks of that part of the company. */
function giveMost(w: World, companyId: Id, ownerId: Id): void {
  const c = w.companies[companyId]!;
  let missing = Math.floor(PART * c.sharesOutstanding) - (c.shares[ownerId] ?? 0);
  for (const { holderId, shares } of holdersOf(w, companyId)) {
    const given = Math.min(shares, missing);
    if (holderId === ownerId || given <= 0) continue;
    transferShares(w, companyId, holderId, ownerId, given);
    missing -= given;
  }
  syncBoard(w, c);
}

/** The grown companies on which nobody votes today and of which no holding has a part: shares are taken here by hand, and the books of a holding would not know. */
const grownAlone = (w: World): Id[] => w.companyIds.filter((id) => ['growth', 'mature'].includes(w.companies[id]!.stage) && w.companies[id]!.pendingMotionIds.length === 0
  && !w.holdingIds.some((holdingId) => w.companies[id]!.shares[holdingId] !== undefined));

/** Gives the player that many companies, all in one line of `levels` holdings; says the highest. Of the grown ones that are in no group, here and there in the world. */
export function givePlayerGroup(w: World, companies: number, levels: number): Id {
  const ownerId = w.playerId!;
  const grown = grownAlone(w);
  const step = Math.max(1, Math.floor(grown.length / companies)), companyIds = grown.filter((_, i) => i % step === 0).slice(0, companies);
  companyIds.forEach((id) => giveMost(w, id, ownerId));
  transfer(w, WORLD, ownerId, levels * CASH, 'seed');
  return layGroup(w, ownerId, Array.from({ length: levels }, (_, level) => companyIds.filter((_id, i) => i % levels === level)), { cash: CASH })[0]!;
}

/** Founds that many groups, each of a line of `levels` holdings; says the highest of each. Always the same for the same world. */
export function addWorldGroups(w: World, groups: number, levels: number): Id[] {
  const grown = grownAlone(w);
  // Here and there in the world, and not the oldest alone.
  const step = Math.max(1, Math.floor(grown.length / (groups * COMPANIES)));
  const taken = grown.filter((_, i) => i % step === 0);
  return Array.from({ length: Math.min(groups, Math.floor(taken.length / COMPANIES)) }, (_, g) => {
    const companyIds = taken.slice(g * COMPANIES, (g + 1) * COMPANIES);
    const ownerId = w.companies[companyIds[0]!]!.ceoId;
    companyIds.forEach((id) => giveMost(w, id, ownerId));
    transfer(w, WORLD, ownerId, levels * CASH, 'seed');
    // Shared out among the levels, those of the lowest first.
    const byLevel = Array.from({ length: levels }, (_, level) => companyIds.filter((_id, i) => i % levels === level));
    return layGroup(w, ownerId, byLevel, { cash: CASH })[0]!;
  });
}
