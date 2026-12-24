/**
 * A file with the names and logos of real companies and people, which the player keeps
 * and gives to the game: format 1, a ZIP with `manifest.json`, `companies.json`,
 * `people.json` and `logos/`. Whatever is in it is taken for what anybody may have
 * written: here it is limited, checked and reduced to what the game uses.
 */
import { z } from 'zod';
import type { IdentitySource } from '../engine/overlay';
import { openZip, ZipError } from './zip';
import type { ZipArchive, ZipErrorCode } from './zip';

const MB = 1024 * 1024;
const LIMITS = { fileBytes: 300 * MB, entries: 20_000, totalBytes: 300 * MB };
const MAX_JSON_BYTES = 40 * MB;
export const MAX_LOGO_BYTES = 100 * 1024;
/** Of a side of a PNG: a small file can be a picture of any size. */
const MAX_LOGO_SIDE = 1024;
const MAX_COMPANIES = 10_000;
const MAX_PEOPLE = 20_000;
/** Logos unpacked at the same time. */
const LOGOS_AT_ONCE = 16;

/** `missing`: without the files there should be; `wrongFormat`: of a version not known here; `invalid`: written wrong. */
export type PackErrorCode = ZipErrorCode | 'missing' | 'wrongFormat' | 'invalid' | 'storageFull' | 'unavailable';

export class PackError extends Error {
  /** `detail` says where, for whoever made the file. */
  constructor(readonly code: PackErrorCode, readonly detail = '', options?: ErrorOptions) {
    super(`${code} ${detail}`, options);
    this.name = 'PackError';
  }
}

/** Letters only: neither controls nor marks that turn the direction of what follows. */
// eslint-disable-next-line no-control-regex -- just what must not be there
const line = (max: number) => z.string().max(max).regex(/^[^\u0000-\u001f\u007f-\u009f\u200e\u200f\u2028-\u202e\u2066-\u2069]*$/);
const id = line(120).min(1);
const amount = z.number().nullable();

const manifestSchema = z.object({
  format: z.literal(1),
  id,
  title: line(120).min(1),
  createdOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

const companySchema = z.object({
  id,
  name: line(200).min(1),
  shortName: line(100),
  sector: line(60).nullable(),
  city: line(100).nullable(),
  marketCapUsd: amount,
  revenueUsd: amount,
  logo: z.string().max(200).regex(/^logos\/[^/\\:]+\.(svg|png)$/).nullable(),
});

const personSchema = z.object({
  id,
  firstName: line(80),
  lastName: line(80),
  sex: z.enum(['m', 'f']).nullable(),
  wealthUsd: amount,
  rank: amount,
  roles: z.array(z.object({ companyId: id, kind: z.enum(['owner', 'founder', 'ceo', 'chair']) })).max(500),
});

export interface PackInfo {
  id: string;
  title: string;
  createdOn: string;
}

export interface PackLogo {
  key: string;
  type: 'image/svg+xml' | 'image/png';
  data: Uint8Array<ArrayBuffer>;
}

/** A pack as it has been read, without its logos, which come one by one. */
export interface RealPack {
  info: PackInfo;
  source: IdentitySource;
  /**
   * Unpacks the logos of the companies and gives each to `keep`. Those that are missing,
   * too large or not what they should be are left out: returns their keys.
   */
  readLogos(keep: (logo: PackLogo) => void | Promise<void>): Promise<Set<string>>;
}

/** `companies.json, 12, name`: places in a list count from one, as people do. */
const where = (file: string, path: PropertyKey[]) =>
  [file, ...path.map((step) => (typeof step === 'number' ? step + 1 : String(step)))].join(', ');

async function readJson(zip: ZipArchive, name: string): Promise<unknown> {
  if (!zip.has(name)) throw new PackError('missing', name);
  const bytes = await zip.read(name, MAX_JSON_BYTES);
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    throw new PackError('invalid', name);
  }
}

async function readList<T extends { id: string }>(zip: ZipArchive, name: string, schema: z.ZodType<T>, max: number): Promise<T[]> {
  const raw = await readJson(zip, name);
  if (!Array.isArray(raw)) throw new PackError('invalid', name);
  if (raw.length > max) throw new PackError('tooMany', name);
  const ids = new Set<string>();
  return raw.map((entry: unknown, i) => {
    // One by one: the first mistake is enough, and a list of thousands of them is of no use.
    const { success, data, error } = schema.safeParse(entry);
    if (!success) throw new PackError('invalid', where(name, [i, ...error.issues[0]!.path]));
    if (ids.has(data.id)) throw new PackError('invalid', `${where(name, [i, 'id'])}: ${data.id}`);
    ids.add(data.id);
    return data;
  });
}

const last = (x: number | null) => x ?? -Infinity;
/** From the largest, with those not known at the end; equal infinities are equal. */
const down = (a: number | null, b: number | null) => (last(a) === last(b) ? 0 : last(b) - last(a));

const PNG_START = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** The type of a picture that may be shown; null if it is not what its name says, or would weigh too much once drawn. */
function logoType(key: string, data: Uint8Array): PackLogo['type'] | null {
  if (key.endsWith('.png')) {
    if (data.length < 24 || PNG_START.some((byte, i) => data[i] !== byte)) return null;
    const view = new DataView(data.buffer, data.byteOffset);
    return Math.max(view.getUint32(16), view.getUint32(20)) <= MAX_LOGO_SIDE ? 'image/png' : null;
  }
  const text = new TextDecoder().decode(data);
  // Shown only as a picture, where scripts and links are dead: entities can still fill the memory.
  return /<svg[\s>]/i.test(text) && !/<!ENTITY/i.test(text) ? 'image/svg+xml' : null;
}

/** Throws `PackError`; stores nothing. */
export async function readRealPack(file: Blob): Promise<RealPack> {
  return told(async () => {
    const zip = await openZip(file, LIMITS);
    const raw = await readJson(zip, 'manifest.json');
    if ((raw as { format?: unknown } | null)?.format !== 1) throw new PackError('wrongFormat');
    const manifest = manifestSchema.safeParse(raw);
    if (!manifest.success) throw new PackError('invalid', where('manifest.json', manifest.error.issues[0]!.path));
    const { id: packId, title, createdOn } = manifest.data;
    const companies = await readList(zip, 'companies.json', companySchema, MAX_COMPANIES);
    const people = await readList(zip, 'people.json', personSchema, MAX_PEOPLE);

    const source: IdentitySource = {
      packId,
      title,
      companies: companies
        .sort((a, b) => down(a.marketCapUsd, b.marketCapUsd) || down(a.revenueUsd, b.revenueUsd))
        .map(({ id, name, shortName, sector, city, logo }) => ({
          id, name: name.trim(), shortName: shortName.trim(), sectorId: sector, city: city?.trim() || null, logo,
        })),
      people: people
        .filter((p) => p.firstName.trim() !== '' && p.lastName.trim() !== '')
        .sort((a, b) => (a.rank ?? Infinity) === (b.rank ?? Infinity) ? down(a.wealthUsd, b.wealthUsd) : (a.rank ?? Infinity) - (b.rank ?? Infinity))
        .map(({ id, firstName, lastName, sex, roles }) => ({ id, firstName: firstName.trim(), lastName: lastName.trim(), sex, roles })),
    };
    return {
      info: { id: packId, title, createdOn },
      source,
      readLogos: (keep) => told(() => unpackLogos(zip, source, keep)),
    };
  });
}

async function unpackLogos(zip: ZipArchive, source: IdentitySource, keep: (logo: PackLogo) => void | Promise<void>): Promise<Set<string>> {
  const keys = [...new Set(source.companies.flatMap(({ logo }) => (logo === null ? [] : [logo])))];
  const leftOut = new Set<string>();
  const waiting = keys.values();
  const work = async () => {
    for (const key of waiting) {
      if (!zip.has(key) || zip.sizeOf(key) > MAX_LOGO_BYTES) {
        leftOut.add(key);
        continue;
      }
      const data = await zip.read(key, MAX_LOGO_BYTES);
      const type = logoType(key, data);
      if (type === null) leftOut.add(key);
      else await keep({ key, type, data });
    }
  };
  // All of them, so that nothing is kept any more once this has failed.
  const ends = await Promise.allSettled(Array.from({ length: LOGOS_AT_ONCE }, work));
  for (const end of ends) if (end.status === 'rejected') throw end.reason;
  return leftOut;
}

/** Does it, with what is wrong with the archive told as what is wrong with the pack. */
async function told<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof ZipError) throw new PackError(error.code, error.message, { cause: error });
    if (error instanceof PackError) throw error;
    // The file cannot be read, as when it has been moved away meanwhile.
    throw new PackError('damaged', String(error), { cause: error });
  }
}
