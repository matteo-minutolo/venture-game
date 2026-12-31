/**
 * A game begun before characters, whose player does nothing, goes on exactly as it did with the engine before them, everything switched on: in
 * it nothing counts until its player has chosen a character. Every save of a published version, for 800 days.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, it } from 'vitest';
import { deserialize, serialize } from '../../src/engine/save';
import { advanceDays } from '../../src/engine/tick';
import { fingerprintOf10, fingerprintOf11, fingerprintOf12, fingerprintOf13, fingerprintOf14, fingerprintOf15, fingerprintOf16, fingerprintOf17 } from './playOn';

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
/** And what the engine of version 12 (6465d7e) makes of its own, to whom life brings what it brought: cards that nobody answers. */
const OF_12 = ['v12-6465d7e.vgsave', 'e4db65fc7e770a2f77424af02fb8236976a1ef5a916f67dd8761a2f777f25d93'] as const;
/** And that of version 13 (71640c5), whose player has married and has a child they have adopted. */
const OF_13 = ['v13-71640c5.vgsave', '4ce5a28d3ed409061fc68608a878ca612daef4154a30521cfd2ac64dd506e0be'] as const;
/** And that of version 14 (83a0a19), whose player has two holdings besides. */
const OF_14 = ['v14-83a0a19.vgsave', '40bb1f88ad6c2d12feb6445ac528a5d8a326d44442a5ef497491668e020b2dcd'] as const;
/** And that of version 15 (9d68d9a), whose player has seen to what they leave. */
const OF_15 = ['v15-9d68d9a.vgsave', '801811536fec7b3a98e9cc9797813c2260438abb213d2f7b8bb7b139d3b23d97'] as const;
/** And that of the engine published last with that version (31540167), whose player has found people by name among everybody. */
const OF_SEARCH = ['v15-ricerca.vgsave', '666c54da7ac84ae3b02c9931390a6f66f2a7f43a11efee3089ca91d5709b5e03'] as const;
/** And that of version 16 as it was published (dab9501a), whose world has great families. */
const OF_16 = ['v16-dab9501.vgsave', '8e2142ec0eeb443343466e5ad778ebe6b955bed0ec4c15b92ea1b8e6b97650f4'] as const;
/** And that of the first half of layer 5 (version 17, aa2cf8ed), whose player is known by everybody, is paid for their face and has an offer on the table. */
const OF_17 = ['v17-aa2cf8e.vgsave', '196263c200fadfb8d9500060092d5e7c0a0f4003eceb5c455b50d3300631d1dc'] as const;

it('is held to every save there is', () => {
  const names = readdirSync(folder).filter((name) => /^v\d+-/.test(name));
  expect([...EXPECTED, OF_11, OF_12, OF_13, OF_14, OF_15, OF_SEARCH, OF_16, OF_17].map(([name]) => name).sort()).toEqual(names.sort());
});

it.each([...EXPECTED.map(([name, expected]) => [name, expected, fingerprintOf10] as const), [...OF_11, fingerprintOf11] as const, [...OF_12, fingerprintOf12] as const, [...OF_13, fingerprintOf13] as const, [...OF_14, fingerprintOf14] as const, [...OF_15, fingerprintOf15] as const, [...OF_SEARCH, fingerprintOf15] as const, [...OF_16, fingerprintOf16] as const, [...OF_17, fingerprintOf17] as const])('%s goes on as it did', (name, expected, fingerprintOf) => {
  const w = deserialize(gunzipSync(readFileSync(new URL(name, folder))).toString('utf8'));
  // What life brings to a player with a character is new, and moves nothing but them (see lifeEvents.test.ts); to the others it brings nothing.
  if (name === OF_11[0]) {
    w.pack.params.lifeEvents.perYear = 0;
    // Nor did they count their parents among those they had met.
    for (const id of w.persons[w.playerId!]!.kin!.parents) delete w.player!.met[id];
  }
  // Whoever is known is talked about and invited from version 18 on, and so are the others: all of it is new, and but for that it goes on as it did.
  if (name === OF_17[0]) {
    const { news, talk, known } = w.pack.params.publicLife, { lifeEvents } = w.pack, talks = lifeEvents.findIndex(({ facts }) => facts !== undefined);
    news.aYear = 0;
    known.setbacks = {};
    for (const kind in talk.facts) talk.facts[kind as keyof typeof talk.facts] = 0;
    w.pack.lifeEvents = lifeEvents.slice(0, talks);
  }
  advanceDays(w, DAYS / 2);
  const again = deserialize(serialize(w));
  advanceDays(again, DAYS / 2);
  expect(fingerprintOf(again)).toBe(expected);
}, 60_000);
