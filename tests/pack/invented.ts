/** An invented pack in the format of the private one: no name in it belongs to anybody. */
import { sectors } from './sectors';
import { zip } from './zip';
import type { ZipFile } from './zip';

export interface RawCompany {
  id: string; name: string; shortName: string; country: string; city: string | null; exchange: string; ticker: string;
  currency: string; sector: string | null; sectorOriginal: string | null; foundedYear: number | null;
  marketCapUsd: number | null; revenueUsd: number | null; profitUsd: number | null; employees: number | null;
  asOf: string | null; logo: string | null; source: string; logoSource: string | null; logoLicence: string | null;
}

export interface RawPerson {
  id: string; firstName: string; lastName: string; sex: 'm' | 'f' | null; country: string; birthYear: number | null;
  wealthUsd: number | null; asOf: string | null;
  roles: { companyId: string; kind: 'owner' | 'founder' | 'ceo' | 'chair' }[];
  rank: number | null; source: string;
}

export function company(n: number, change: Partial<RawCompany> = {}): RawCompany {
  return {
    id: `zorb-${n}`, name: `Zorblax ${n} S.p.A.`, shortName: `Zorblax ${n}`, country: 'IT', city: 'Vattelapesca',
    exchange: 'Prova', ticker: `ZRB${n}`, currency: 'EUR', sector: sectors[n % sectors.length]!, sectorOriginal: null,
    foundedYear: 1900, marketCapUsd: 1e12 - n * 1e6, revenueUsd: null, profitUsd: null, employees: null, asOf: null,
    logo: `logos/zorb-${n}.svg`, source: 'inventata', logoSource: null, logoLicence: null, ...change,
  };
}

export function person(n: number, companyId: string, change: Partial<RawPerson> = {}): RawPerson {
  return {
    id: `quix-${n}`, firstName: `Quixo${n}`, lastName: `Brambazza${n}`, sex: n % 2 === 0 ? 'f' : 'm', country: 'IT',
    birthYear: 1950, wealthUsd: null, asOf: null, roles: [{ companyId, kind: 'ceo' }], rank: n + 1, source: 'inventata', ...change,
  };
}

export const logo = (n: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="hsl(${(n * 47) % 360} 70% 50%)"/><circle cx="5" cy="5" r="3" fill="#fff"/></svg>`;

export interface Invented {
  id?: string;
  title?: string;
  companies?: RawCompany[];
  people?: RawPerson[];
  /** Added to the archive after the others. */
  extra?: ZipFile[];
}

export function filesOf({ id = 'mondo-di-prova', title = 'Mondo di prova', companies, people, extra = [] }: Invented = {}): ZipFile[] {
  const all = companies ?? Array.from({ length: 42 }, (_, n) => company(n));
  const everyone = people ?? all.slice(0, 14).map((c, n) => person(n, c.id));
  const logos = all.flatMap((c, n) => (c.logo === null ? [] : [{ name: c.logo, data: logo(n) }]));
  const manifest = {
    format: 1, id, title, scope: 'IT', createdOn: '2026-12-24',
    counts: { companies: all.length, people: everyone.length, logos: logos.length }, sources: [],
  };
  return [
    { name: 'manifest.json', data: JSON.stringify(manifest) },
    { name: 'companies.json', data: JSON.stringify(all) },
    { name: 'people.json', data: JSON.stringify(everyone) },
    ...logos,
    ...extra,
  ];
}

export const inventedPack = (what?: Invented) => zip(filesOf(what));
