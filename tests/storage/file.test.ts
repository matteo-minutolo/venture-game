import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { serialize } from '../../src/engine/save';
import { damagedFile, exportToFile, importFromFile } from '../../src/storage/file';
import { mkWorld } from '../engine/helpers';

const gzipped = (text: string) => new Blob([gzipSync(text)]);

describe('export and import', () => {
  const world = mkWorld(4);

  it('give back the same world', async () => {
    const file = await exportToFile(world, 'La mia partita');
    const bytes = new Uint8Array(await file.arrayBuffer());
    expect([bytes[0], bytes[1]]).toEqual([0x1f, 0x8b]);
    expect(JSON.stringify(await importFromFile(file))).toBe(JSON.stringify(world));
  });

  it('name the file after the game', async () => {
    expect((await exportToFile(world, 'Prova: 1/2')).name).toBe('Prova- 1-2.vgsave');
    expect((await exportToFile(world, '  ')).name).toBe('partita.vgsave');
  });

  it('mark in its name the copy of a damaged game', () => {
    const copy = { data: new ArrayBuffer(1), problems: [], dateIso: '2155-03-01', isDamaged: true };
    expect(damagedFile(copy, 'Prova: 1').name).toBe('Prova- 1 2155-03-01 DANNEGGIATA.vgsave');
    expect(damagedFile({ ...copy, dateIso: '' }, 'Prova').name).toBe('Prova DANNEGGIATA.vgsave');
    expect(damagedFile({ ...copy, isDamaged: false }, 'Prova').name).toBe('Prova 2155-03-01 DA ESAMINARE.vgsave');
  });

  it('know the copy of a damaged game even when it is larger than any save may be', async () => {
    const text = `{"damaged":{},"x":"${'x'.repeat(200)}"}`;
    for (const file of [gzipped(text), new Blob([text])]) {
      await expect(importFromFile(file, 100)).rejects.toMatchObject({ code: 'damaged' });
    }
  });

  it('accept plain JSON', async () => {
    const w = await importFromFile(new Blob([serialize(world)]));
    expect(JSON.stringify(w)).toBe(JSON.stringify(world));
  });

  it.each([
    ['nothing', new Blob([])],
    ['text', new Blob(['hello'])],
    ['random bytes', new Blob([Uint8Array.from({ length: 500 }, (_, i) => (i * 97 + 131) % 256)])],
    ['a gzip header and nonsense', new Blob([Uint8Array.from([0x1f, 0x8b, 8, 0, 1, 2, 3, 4, 5])])],
    ['gzipped text', gzipped('hello')],
    ['gzipped bytes that are no text', new Blob([gzipSync(Uint8Array.from([0xff, 0xfe, 0xfd]))])],
  ])('call %s corrupt', async (_, file) => {
    await expect(importFromFile(file)).rejects.toMatchObject({ name: 'SaveError', code: 'corrupt' });
  });

  it('call a truncated file corrupt', async () => {
    const file = await exportToFile(world, 'x');
    for (const size of [2, 20, Math.floor(file.size / 2), file.size - 1]) {
      await expect(importFromFile(file.slice(0, size))).rejects.toMatchObject({ code: 'corrupt' });
    }
  });

  it('say when a save is from a newer version, or not a world', async () => {
    await expect(importFromFile(gzipped('{"version":999}'))).rejects.toMatchObject({ code: 'tooNew' });
    await expect(importFromFile(gzipped('{"version":1}'))).rejects.toMatchObject({ code: 'invalid' });
  });

  it('stop unpacking beyond the size limit', async () => {
    const json = serialize(world);
    const limit = Buffer.byteLength(json);
    await expect(importFromFile(gzipped(json), limit)).resolves.toBeDefined();
    await expect(importFromFile(gzipped(`${json} `), limit))
      .rejects.toMatchObject({ code: 'corrupt' });
    await expect(importFromFile(new Blob([`${json} `]), limit))
      .rejects.toMatchObject({ code: 'corrupt' });
    // A bomb: little in the file, much inside.
    await expect(importFromFile(gzipped(' '.repeat(5_000_000)), 1_000_000))
      .rejects.toMatchObject({ code: 'corrupt' });
  });
});
