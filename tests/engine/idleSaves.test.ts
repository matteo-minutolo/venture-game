/**
 * A game begun before characters, whose player does nothing, goes on exactly as it did with the engine before them, everything switched on: in
 * it nothing counts until its player has chosen a character. Every save of a published version, for 800 days.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, it } from 'vitest';
import { deserialize, serialize } from '../../src/engine/save';
import { advanceDays } from '../../src/engine/tick';
import { fingerprintOf10, fingerprintOf11, fingerprintOf12, fingerprintOf13, fingerprintOf14, fingerprintOf15 } from './playOn';

const folder = new URL('../fixtures/', import.meta.url);
const DAYS = 800;

/**
 * What the engine of version 10 as it was published (3590ae1) makes of them. They are taken again only with an engine that has no characters: a rule of
 * the world changed on purpose there, never one of delivery 3B.
 */
const EXPECTED: readonly [name: string, fingerprint: string][] = [
  ['v1-eaf46b6.vgsave', '7f508cfe6f7f5a02be3839e99f90945fe45db7c77fa956de463877f3ae8ce0c2'],
  ['v10-3590ae1.vgsave', 'bc7da4d4fb676805acd41faf1f34103ad48dab3a9af23e98b39960c0657624b8'],
  ['v2-7c29552.vgsave', '4c580cac7e43254aec48f491fb6270ae6e9b2904d4f21eeec794db94bd0687ef'],
  ['v4-5237c85.vgsave', '976fbe541b3e004e8d89148645c883a2fc1bf65b05eae7709951b1efb510b278'],
  ['v5-f7bf1d2.vgsave', '21cd95e30e77e25fc99928844c09509edc5d42898ba51de199996af7d11371fd'],
  ['v6-f0413f1.vgsave', 'e4db72c500eb905a5ff11a6127068beff1fe5c61a629e8d69b0a72020ee79baf'],
  ['v7-9e248bf.vgsave', '8c1829387546267be43e9253c4411952b8c0c5523f7863345cfaebf4ff07f806'],
  ['v7-nomi.vgsave', '8c8cecd9a4e4a7053002057ace5f7c35338117e8fe4a56331fa8dea169946192'],
  ['v8-f96b31a.vgsave', '3b5189b30fdb53118ec479df7dc7b2c50ea8babaaf6bdf08e7eb793d6b48d2ee'],
  ['v8-presidente.vgsave', '59be31cb11de76dc1903a3120ba6ea2da7d5ca8239480f8ec229e696db435c76'],
  ['v9-77d8abf.vgsave', '4aeb26ceef89fba23d299eec87a9516329684a66cff2c1e57bb78e048517a0e2'],
];
/** What the engine of version 11 (5f1c9a2) makes of its own, whose player has a character: relations and life count there, and still nothing is done by who does nothing. */
const OF_11 = ['v11-5f1c9a2.vgsave', '2138f9ee3c491717b6e48efa91c32fcc6b189c1d2fd1efd53ca9f982f7222a96'] as const;
/**
 * And what the engine of version 12, not published yet, makes of a save of its own (made with 6e023b1), to whom life brings what it brought: cards that nobody answers. Taken with
 * 30ebb83, which has the whole of 3C and nothing of families. To be made again, save and fingerprint, from the 3C that is published.
 */
const OF_12 = ['v12-6e023b1.vgsave', 'baf63fb29a98e2a6dbbc980240adcaef93762feaa573da675b1976356cb23788'] as const;
/** The engine of version 13, not published yet, of a save of its own (3af2446), whose player has a husband and a child: to be made again too, from the 4A that is published. */
const OF_13 = ['v13-3af2446.vgsave', 'c7ec94b3d6c06f84f8c6f7f4541e36030cc2931a67e70c22044554e685106bb0'] as const;
/** The engine of version 14, not published yet, of a save of its own (8535065), whose player has two holdings besides: to be made again from the 4B that is published. */
const OF_14 = ['v14-8535065.vgsave', '6227b1cca8537805a9b5d97e778d42c7b913da1c01a4af11aae9c8daa06e106c'] as const;
/** The engine of version 15, not published yet, of a save of its own (44e2cca), whose player has seen to what they leave: to be made again from the 4C that is published. */
const OF_15 = ['v15-44e2cca.vgsave', '64b269af4eacbe73643b023c78ff70417054c917a5fe053618c5de63714ef692'] as const;

it('is held to every save there is', () => {
  const names = readdirSync(folder).filter((name) => /^v\d+-/.test(name));
  expect([...EXPECTED, OF_11, OF_12, OF_13, OF_14, OF_15].map(([name]) => name).sort()).toEqual(names.sort());
});

it.each([...EXPECTED.map(([name, expected]) => [name, expected, fingerprintOf10] as const), [...OF_11, fingerprintOf11] as const, [...OF_12, fingerprintOf12] as const, [...OF_13, fingerprintOf13] as const, [...OF_14, fingerprintOf14] as const, [...OF_15, fingerprintOf15] as const])('%s goes on as it did', (name, expected, fingerprintOf) => {
  const w = deserialize(gunzipSync(readFileSync(new URL(name, folder))).toString('utf8'));
  // What life brings to a player with a character is new, and moves nothing but them (see lifeEvents.test.ts); to the others it brings nothing.
  if (name === OF_11[0]) {
    w.pack.params.lifeEvents.perYear = 0;
    // Nor did they count their parents among those they had met.
    for (const id of w.persons[w.playerId!]!.kin!.parents) delete w.player!.met[id];
  }
  advanceDays(w, DAYS / 2);
  const again = deserialize(serialize(w));
  advanceDays(again, DAYS / 2);
  expect(fingerprintOf(again)).toBe(expected);
}, 60_000);
