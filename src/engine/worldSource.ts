/**
 * Where a new world comes from: nowhere but the game, or a file of the player's about
 * the real world. `createWorld` takes one and is the only place that acts on it.
 */
import type { IdentityRole, IdentitySource } from './overlay';

/** As the file says it: null is what it does not know, never what the game would guess. Money in whole dollars, not cents. */
export interface RealCompany {
  id: string;
  name: string;
  shortName: string;
  country: string | null;
  city: string | null;
  exchange: string | null;
  ticker: string | null;
  currency: string | null;
  /** Of the game's sectors, where the file could tell; `sectorOriginal` is what its source called it. */
  sector: string | null;
  sectorOriginal: string | null;
  foundedYear: number | null;
  marketCapUsd: number | null;
  revenueUsd: number | null;
  profitUsd: number | null;
  employees: number | null;
  /** The date of the figures. */
  asOf: string | null;
  /** Key of the logo, which is kept apart. */
  logo: string | null;
  source: string | null;
  logoSource: string | null;
  logoLicence: string | null;
}

export interface RealPerson {
  id: string;
  firstName: string;
  lastName: string;
  sex: 'm' | 'f' | null;
  country: string | null;
  birthYear: number | null;
  wealthUsd: number | null;
  asOf: string | null;
  roles: { companyId: string; kind: IdentityRole }[];
  rank: number | null;
  source: string | null;
}

/** Everything a file says, checked and complete, in the order of the file: companies from the largest. */
export interface RealWorld {
  id: string;
  title: string;
  scope: string | null;
  createdOn: string;
  sources: { name: string; url: string | null; licence: string | null }[];
  companies: RealCompany[];
  people: RealPerson[];
}

export type WorldSource = { kind: 'invented' } | { kind: 'pack'; pack: RealWorld };

/** From the largest, with those not known at the end: they stay in the order they had. */
const down = (a: number | null, b: number | null) => (a === b ? 0 : (b ?? -Infinity) - (a ?? -Infinity));

/** What a world made by the game takes from a file: who its companies and people are, and none of their values. */
export function identitiesOf({ id, title, companies, people }: RealWorld): IdentitySource {
  const rankOf = (p: RealPerson) => p.rank ?? Infinity;
  return {
    packId: id,
    title,
    companies: [...companies].sort((a, b) => down(a.marketCapUsd, b.marketCapUsd)).map((c) => ({
      id: c.id, name: c.name.trim(), shortName: c.shortName.trim(), sectorId: c.sector, city: c.city?.trim() || null, logo: c.logo,
    })),
    people: people
      .filter((p) => p.firstName.trim() !== '' && p.lastName.trim() !== '')
      .sort((a, b) => (rankOf(a) === rankOf(b) ? down(a.wealthUsd, b.wealthUsd) : rankOf(a) - rankOf(b)))
      .map(({ id: personId, firstName, lastName, sex, roles }) =>
        ({ id: personId, firstName: firstName.trim(), lastName: lastName.trim(), sex, roles })),
  };
}
