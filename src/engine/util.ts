/** Small helpers shared by the engine modules. */
import type { Company, Id, World } from './types';

/** The live company with this id; throws if there is none. */
export function companyOf(w: World, companyId: Id): Company {
  const company = w.companies[companyId];
  if (company === undefined) throw new Error(`unknown company ${companyId}`);
  return company;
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
