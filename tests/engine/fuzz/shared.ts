import type { Id, World } from '../../../src/engine/types';

/** The part of a company that somebody holds, 0..1. */
export const partOf = (w: World, companyId: Id, holderId: Id) =>
  (w.companies[companyId]!.shares[holderId] ?? 0) / w.companies[companyId]!.sharesOutstanding;
