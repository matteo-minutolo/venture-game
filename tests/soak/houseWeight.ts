import { serialize } from '../../src/engine';
import { isHouseKinId } from '../../src/engine/kinIds';
import type { Id, World } from '../../src/engine/types';

/** What part of the save is there for them: how much shorter it is without who has come into the world for them, alive or remembered, without the families themselves, and without what is told of them once the log lets go of it. */
export function weightOf(w: World): number {
  const less = <T>(record: Record<Id, T>) => Object.fromEntries(Object.entries(record).filter(([key]) => !isHouseKinId(Number(key)))) as Record<Id, T>;
  const all = serialize(w).length;
  return 1 - serialize({ ...w, persons: less(w.persons), past: less(w.past), families: less(w.families), cash: less(w.cash), holdingCash: less(w.holdingCash), roles: less(w.roles), careers: less(w.careers), holdings: less(w.holdings), houses: {}, houseNews: [] }).length / all;
}
