/**
 * A file with the names and logos of real companies and people, which the player keeps
 * and gives to the game: format 1, a ZIP with `manifest.json`, `companies.json`,
 * `people.json` and `logos/`. Whatever is in it is taken for what anybody may have
 * written: here it is limited and checked.
 */
import { z } from 'zod';
import type { RealCompany, RealPerson, RealWorld } from '../engine/worldSource';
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
/** What a file may leave out altogether is what it does not know. */
const maybe = <T extends z.ZodType>(type: T) => type.nullish().transform((x) => x ?? null);
const note = maybe(line(2000));
const word = maybe(line(100));
const amount = maybe(z.number());
const year = maybe(z.int().min(0).max(3000));

const manifestSchema = z.object({
  format: z.literal(1),
  id,
  title: line(120).min(1),
  scope: word,
  createdOn: z.iso.date(),
  sources: z.array(z.object({ name: line(200), url: note, licence: note })).max(1000).default([]),
});

const companySchema: z.ZodType<RealCompany> = z.object({
  id,
  name: line(200).min(1),
  shortName: line(100),
  country: word,
  city: word,
  exchange: word,
  ticker: word,
  currency: word,
  sector: word,
  sectorOriginal: maybe(line(300)),
  foundedYear: year,
  marketCapUsd: amount,
  revenueUsd: amount,
  profitUsd: amount,
  employees: maybe(z.number().nonnegative()),
  asOf: word,
  logo: maybe(z.string().max(200).regex(/^logos\/[^/\\:]+\.(svg|png)$/)),
  source: note,
  logoSource: note,
  logoLicence: note,
});

const personSchema: z.ZodType<RealPerson> = z.object({
  id,
  firstName: line(80),
  lastName: line(80),
  sex: maybe(z.enum(['m', 'f'])),
  country: word,
  birthYear: year,
  wealthUsd: amount,
  asOf: word,
  roles: z.array(z.object({ companyId: id, kind: z.enum(['owner', 'founder', 'ceo', 'chair']) })).max(500),
  rank: amount,
  source: note,
});

/** Always a plain picture, whatever it was in the file; `dark` if it is so white that it needs a dark tile. */
export interface DrawnLogo {
  png: Uint8Array<ArrayBuffer>;
  dark: boolean;
}

export type PackLogo = DrawnLogo & { key: string };

/** Draws the logo of a file as it is kept; null if it is not to be trusted or cannot be drawn. */
export type DrawLogo = (data: Uint8Array<ArrayBuffer>, type: 'image/svg+xml' | 'image/png') => Promise<DrawnLogo | null>;

/** A pack as it has been read, without its logos, which come one by one. */
export interface RealPack {
  /** With every value of the file, whether or not the game uses it yet: a file is not to be loaded again for that. */
  world: RealWorld;
  /**
   * Unpacks the logos of the companies and gives each to `keep`. Those that are missing,
   * too large, damaged or not what they should be are left out: returns their keys.
   */
  readLogos(draw: DrawLogo, keep: (logo: PackLogo) => void | Promise<void>): Promise<Set<string>>;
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

const PNG_START = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** Whether it is a PNG of a size that can be drawn: a small file can be a picture that fills the memory. */
function isGoodPng(data: Uint8Array): boolean {
  if (data.length < 24 || PNG_START.some((byte, i) => data[i] !== byte)) return false;
  const view = new DataView(data.buffer, data.byteOffset);
  return Math.max(view.getUint32(16), view.getUint32(20)) <= MAX_LOGO_SIDE;
}

/** Throws `PackError`; stores nothing. */
export async function readRealPack(file: Blob): Promise<RealPack> {
  return told(async () => {
    const zip = await openZip(file, LIMITS);
    const raw = await readJson(zip, 'manifest.json');
    if ((raw as { format?: unknown } | null)?.format !== 1) throw new PackError('wrongFormat');
    const manifest = manifestSchema.safeParse(raw);
    if (!manifest.success) throw new PackError('invalid', where('manifest.json', manifest.error.issues[0]!.path));
    const world: RealWorld = {
      id: manifest.data.id,
      title: manifest.data.title,
      scope: manifest.data.scope,
      createdOn: manifest.data.createdOn,
      sources: manifest.data.sources,
      companies: await readList(zip, 'companies.json', companySchema, MAX_COMPANIES),
      people: await readList(zip, 'people.json', personSchema, MAX_PEOPLE),
    };
    return { world, readLogos: (draw, keep) => told(() => unpackLogos(zip, world.companies, draw, keep)) };
  });
}

async function unpackLogos(
  zip: ZipArchive, companies: RealCompany[], draw: DrawLogo, keep: (logo: PackLogo) => void | Promise<void>,
): Promise<Set<string>> {
  const keys = [...new Set(companies.flatMap(({ logo }) => (logo === null ? [] : [logo])))];
  const leftOut = new Set<string>();
  const waiting = keys.values();
  const work = async () => {
    for (const key of waiting) {
      if (!zip.has(key) || zip.sizeOf(key) > MAX_LOGO_BYTES) {
        leftOut.add(key);
        continue;
      }
      // One that is damaged is only that one; too much in all is a reason to stop.
      const data = await zip.read(key, MAX_LOGO_BYTES).catch((error: unknown) => {
        if (error instanceof ZipError && error.code === 'damaged') return null;
        throw error;
      });
      const isPng = key.endsWith('.png');
      const drawn = data === null || (isPng && !isGoodPng(data)) ? null : await draw(data, isPng ? 'image/png' : 'image/svg+xml');
      if (drawn === null || !isGoodPng(drawn.png)) leftOut.add(key);
      else await keep({ key, ...drawn });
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
