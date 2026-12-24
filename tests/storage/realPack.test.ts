import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { openDB } from 'idb';
import { beforeEach, describe, expect, it } from 'vitest';
import { closePacks, importPack, listPacks, readLogo, readWorld, removePack } from '../../src/storage/packs';
import { MAX_LOGO_BYTES, PackError } from '../../src/storage/realPack';
import type { DrawLogo } from '../../src/storage/realPack';
import { company, filesOf, inventedPack, person } from '../pack/invented';
import type { Invented } from '../pack/invented';
import { zip } from '../pack/zip';
import type { ZipFile } from '../pack/zip';

beforeEach(() => {
  closePacks();
  globalThis.indexedDB = new IDBFactory();
});

/** A PNG as far as its header goes. */
function png(width: number, height: number): Uint8Array<ArrayBuffer> {
  const bytes = Buffer.alloc(33);
  bytes.write('\x89PNG\r\n\x1a\n\0\0\0\rIHDR', 0, 'latin1');
  bytes.writeUInt32BE(width, 16);
  bytes.writeUInt32BE(height, 20);
  return new Uint8Array(bytes);
}

/** Stands for the page, which draws what it trusts: here all but what says «brutto». */
const draw: DrawLogo = async (data) => {
  const text = new TextDecoder().decode(data);
  return text.includes('brutto') ? null : { png: png(256, 256), dark: text.includes('bianco') };
};

const blob = (bytes: Uint8Array<ArrayBuffer>) => new Blob([bytes]);
const load = (what?: Invented) => importPack(blob(inventedPack(what)), draw);
const loadFiles = (files: ZipFile[]) => importPack(blob(zip(files)), draw);
/** The archive with one of its files written otherwise. */
const withFile = (name: string, data: string) => filesOf().map((f) => (f.name === name ? { ...f, data } : f));

async function refusal(work: Promise<unknown>): Promise<PackError> {
  const error = await work.then(() => null, (e: unknown) => e);
  expect(error).toBeInstanceOf(PackError);
  expect(await listPacks()).toEqual([]);
  return error as PackError;
}

describe('a pack of real names', () => {
  it('is kept with its counts, its people and its logos', async () => {
    const meta = await load();
    expect(meta).toMatchObject({
      id: 'mondo-di-prova', title: 'Mondo di prova', createdOn: '2026-12-24', companies: 42, people: 14, logos: 42, logosLeftOut: 0,
    });
    expect(await listPacks()).toEqual([meta]);
    // Every value of the file, those the game does not use yet too, in its order.
    const world = (await readWorld('mondo-di-prova'))!;
    expect(world).toMatchObject({ id: 'mondo-di-prova', title: 'Mondo di prova', scope: 'IT', createdOn: '2026-12-24', sources: [] });
    expect(world.companies[0]).toEqual(company(0));
    expect(world.companies.map((c) => c.id)).toEqual(Array.from({ length: 42 }, (_, n) => `zorb-${n}`));
    expect(world.people[0]).toEqual(person(0, 'zorb-0'));
    const { picture: image, dark } = (await readLogo('mondo-di-prova', 'logos/zorb-3.svg'))!;
    // Drawn once and for all: what was written in the SVG is not kept.
    expect(image.type).toBe('image/png');
    expect(dark).toBe(false);
    expect(new Uint8Array(await image.arrayBuffer())).toEqual(png(256, 256));
  });

  it('counts of how many companies and people the file knows each value', async () => {
    const meta = await load({
      companies: [
        company(1, { marketCapUsd: null, revenueUsd: 5, profitUsd: -3, asOf: '2025-12-31' }),
        company(2, { marketCapUsd: null, revenueUsd: 0, foundedYear: null, employees: 12 }),
      ],
      people: [person(1, 'zorb-1', { wealthUsd: 8, birthYear: null }), person(2, 'zorb-2')],
    });
    expect(meta.known).toEqual({
      companies: { marketCapUsd: 0, revenueUsd: 2, profitUsd: 1, employees: 1, foundedYear: 1 }, people: { wealthUsd: 1, birthYear: 1 },
    });
    expect((await readWorld('mondo-di-prova'))!.companies[0]).toMatchObject({ revenueUsd: 5, profitUsd: -3, asOf: '2025-12-31' });
  });

  it('takes what a file leaves out for what it does not know', async () => {
    // Written without the keys that are undefined.
    const bare = [{ ...company(1), exchange: undefined, revenueUsd: undefined }];
    await loadFiles(withFile('companies.json', JSON.stringify(bare)));
    expect((await readWorld('mondo-di-prova'))!.companies[0]).toMatchObject({ exchange: null, revenueUsd: null });
  });

  it('takes the place of the one with the same id, and stays beside the others', async () => {
    await load();
    await load({ id: 'altro', title: 'Altro' });
    await load({ title: 'Più nuovo', companies: [company(3)] });
    expect((await listPacks()).map((p) => p.title).sort()).toEqual(['Altro', 'Più nuovo']);
    expect(await readLogo('mondo-di-prova', 'logos/zorb-3.svg')).not.toBeNull();
    expect(await readLogo('mondo-di-prova', 'logos/zorb-4.svg')).toBeNull();
    expect(await readLogo('altro', 'logos/zorb-4.svg')).not.toBeNull();
    await removePack('altro');
    expect((await listPacks()).map((p) => p.id)).toEqual(['mondo-di-prova']);
    expect(await readLogo('altro', 'logos/zorb-4.svg')).toBeNull();
    expect(await readWorld('altro')).toBeNull();
    await removePack('mai-visto');
  });

  it('sweeps away what a tab closed half way has left', async () => {
    await load({ id: 'altro' });
    const db = await openDB('venture-game-packs');
    await db.put('logos', { at: 'mai-finito', key: 'logos/x.svg', png: new ArrayBuffer(4) });
    await load();
    expect(await db.count('logos')).toBe(84);
    db.close();
  });

  it('leaves the one there as it was when the new one is refused', async () => {
    await load();
    await expect(importPack(blob(zip(withFile('people.json', '[{}]'))), draw)).rejects.toBeInstanceOf(PackError);
    expect(await listPacks()).toHaveLength(1);
    expect(await readLogo('mondo-di-prova', 'logos/zorb-4.svg')).not.toBeNull();
  });

  it('leaves out the logos that are not what they should be, and says how many', async () => {
    const at = (n: number, ext = 'png') => company(n, { logo: `logos/zorb-${n}.${ext}` });
    const logos: ZipFile[] = [
      { name: 'logos/zorb-1.png', data: png(256, 200) },
      // A small file that would fill the memory once drawn.
      { name: 'logos/zorb-2.png', data: png(60_000, 60_000) },
      { name: 'logos/zorb-3.png', data: '<html>' },
      { name: 'logos/zorb-4.svg', data: '<svg>brutto</svg>' },
      { name: 'logos/zorb-5.svg', data: `<svg>${' '.repeat(MAX_LOGO_BYTES)}</svg>` },
      // Damaged: it is not as long as it says.
      { name: 'logos/zorb-6.svg', data: '<svg/>', claims: 3 },
    ];
    const companies = [at(1), at(2), at(3), at(4, 'svg'), at(5, 'svg'), at(6, 'svg'), at(7), company(8, { logo: null })];
    const files = filesOf({ companies, people: [] }).filter((f) => !f.name.startsWith('logos/'));
    expect(await loadFiles([...files, ...logos])).toMatchObject({ companies: 8, logos: 1, logosLeftOut: 6 });
    const world = (await readWorld('mondo-di-prova'))!;
    expect(world.companies.map((c) => c.logo)).toEqual(['logos/zorb-1.png', null, null, null, null, null, null, null]);
    expect((await readLogo('mondo-di-prova', 'logos/zorb-1.png'))!.picture.type).toBe('image/png');
  });

  it('remembers which logos need a dark tile', async () => {
    const files = filesOf({ companies: [company(1), company(2)], people: [] })
      .map((f) => (f.name === 'logos/zorb-2.svg' ? { ...f, data: '<svg>bianco</svg>' } : f));
    await loadFiles(files);
    expect((await readLogo('mondo-di-prova', 'logos/zorb-1.svg'))!.dark).toBe(false);
    expect((await readLogo('mondo-di-prova', 'logos/zorb-2.svg'))!.dark).toBe(true);
  });

  it('is refused when it is not a pack at all', async () => {
    expect((await refusal(importPack(new Blob(['ciao']), draw))).code).toBe('notZip');
    expect((await refusal(importPack(new Blob([]), draw))).code).toBe('notZip');
    expect((await refusal(loadFiles([{ name: 'foto.txt', data: 'x' }]))).code).toBe('missing');
    expect((await refusal(loadFiles(withFile('manifest.json', '{"format": 2}')))).code).toBe('wrongFormat');
    const manifest = '{"format": 1, "id": "x", "title": "X", "createdOn": "2026-99-99"}';
    expect((await refusal(loadFiles(withFile('manifest.json', manifest)))).detail).toBe('manifest.json, createdOn');
  });

  it('is refused when it is damaged, encrypted or cut short', async () => {
    const whole = inventedPack();
    expect((await refusal(importPack(blob(whole.slice(0, whole.length - 200)), draw))).code).toBe('notZip');
    const holed = whole.slice();
    holed.fill(0xff, 60, 160);
    expect((await refusal(importPack(blob(holed), draw))).code).toBe('damaged');
    expect((await refusal(loadFiles(filesOf().map((f) => ({ ...f, flags: 1 }))))).code).toBe('damaged');
    expect((await refusal(loadFiles(withFile('companies.json', '[{')))).code).toBe('invalid');
  });

  it('says where it is written wrong', async () => {
    const wrong = async (companies: unknown[], people: unknown[] = []) =>
      refusal(loadFiles(filesOf({ companies: companies as never, people: people as never })));
    expect(await wrong([company(1), { ...company(2), name: 7 }])).toMatchObject({ code: 'invalid', detail: 'companies.json, 2, name' });
    expect((await wrong([company(1), { ...company(2), id: 'zorb-1' }])).detail).toContain('zorb-1');
    expect((await wrong([{ ...company(1), name: 'a\u202eb' }])).detail).toBe('companies.json, 1, name');
    expect((await wrong([{ ...company(1), name: 'a'.repeat(5000) }])).code).toBe('invalid');
    const elsewhere = JSON.stringify([{ ...company(1), logo: 'https://example.com/x.svg' }]);
    expect((await refusal(loadFiles(withFile('companies.json', elsewhere)))).detail).toBe('companies.json, 1, logo');
    expect((await wrong([company(1)], [{ ...person(1, 'zorb-1'), roles: [{ companyId: 'zorb-1', kind: 're' }] }])).detail)
      .toBe('people.json, 1, roles, 1, kind');
  });

  it.each(['../fuori.svg', 'logos/../../x', '/etc/x', 'C:\\x', 'logos\\x.svg', 'logos/./x.svg', 'a\0b'])('is refused for the path %j', async (name) => {
    expect((await refusal(loadFiles([...filesOf(), { name, data: 'x' }]))).code).toBe('unsafe');
  });

  it('is refused for two files with one name', async () => {
    expect((await refusal(loadFiles([...filesOf(), { name: 'people.json', data: '[]' }]))).code).toBe('unsafe');
  });

  it('is refused when it would unpack to more than it may, whatever it declares', async () => {
    const bomb = '0'.repeat(41 * 1024 * 1024);
    expect((await refusal(loadFiles(withFile('people.json', bomb)))).code).toBe('tooLarge');
    const lying = filesOf().map((f) => (f.name === 'people.json' ? { ...f, data: bomb, claims: 10 } : f));
    expect((await refusal(loadFiles(lying))).code).toBe('damaged');
  });

  it('is refused with too many files or too many companies', async () => {
    const many = Array.from({ length: 20_001 }, (_, i) => ({ name: `x${i}`, data: '', stored: true }));
    expect((await refusal(loadFiles(many))).code).toBe('tooMany');
    const companies = Array.from({ length: 10_001 }, (_, n) => company(n, { logo: null }));
    expect((await refusal(load({ companies, people: [] }))).code).toBe('tooMany');
  }, 30_000);
});
