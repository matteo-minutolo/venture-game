/** Small helpers shared by the engine modules. */
import { companiesInOrder, companyAt } from './beside';
import type { Company, Id, World } from './types';

/** The live company with this id; throws if there is none. */
export function companyOf(w: World, companyId: Id): Company {
  const company = companyAt(w, companyId);
  if (company === undefined) throw new Error(`unknown company ${companyId}`);
  return company;
}

/** Every live company, by ascending id. */
export function companiesById(w: World): Company[] {
  return [...companiesInOrder(w)];
}

/** Puts the id in its place in an ascending list that does not have it; new ids go last. */
export function insertAscending(ids: Id[], id: Id): void {
  let i = ids.length;
  while (i > 0 && ids[i - 1]! > id) i--;
  ids.splice(i, 0, id);
}

/** floor(a * b / divisor) and its remainder, exact even where a * b exceeds 2^53. */
export function mulDiv(
  a: number,
  b: number,
  divisor: number,
): { quotient: number; remainder: number } {
  const product = BigInt(a) * BigInt(b);
  const d = BigInt(divisor);
  return { quotient: Number(product / d), remainder: Number(product % d) };
}
