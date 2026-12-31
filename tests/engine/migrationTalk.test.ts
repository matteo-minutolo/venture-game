/** Games saved by the first half of layer 5 (version 17): there is public life in them, and nobody is talked about. And games of before, which pass through both steps. */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import rawPublicCards from '../../src/datapacks/fittizio-it/publicEvents.json';
import rawPublicLife from '../../src/datapacks/fittizio-it/publicLife.json';
import { rawFittizioIt } from '../../src/datapacks/fittizio-it';
import { unpackColumns } from '../../src/engine/columns';
import { loadDataPack } from '../../src/engine/datapack';
import { facedBy, facesOf } from '../../src/engine/faces';
import { checkInvariants } from '../../src/engine/invariants';
import { lifeDefOf } from '../../src/engine/lifeEvents';
import { PUBLIC_CARDS_FOR_OLD_GAMES, PUBLIC_LIFE_FOR_OLD_GAMES } from '../../src/engine/migrations/publicLife';
import { applyCommand } from '../../src/engine/player';
import { deserialize, SAVE_VERSION, serialize } from '../../src/engine/save';
import { advanceDay } from '../../src/engine/tick';
import { lifeCardViews } from '../../src/engine/views/life';
import { publicLifeView } from '../../src/engine/views';
import { talkView } from '../../src/engine/views/talk';
import type { World } from '../../src/engine/types';
import { PUBLIC_CARDS, PUBLIC_NUMBERS } from './helpers';

const read = (name: string) => gunzipSync(readFileSync(new URL(`../fixtures/${name}`, import.meta.url))).toString('utf8');
/** Made with `scripts/make-old-save.ts … known` by the engine of the first half (aa2cf8ed). */
const text = read('v17-aa2cf8e.vgsave');
/* eslint-disable @typescript-eslint/no-explicit-any -- old saves have no type */
const opened = (): any => { const raw = JSON.parse(text); unpackColumns(raw); return raw; };
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Years of it, by a player who answers what comes, in turn one way and another, and opens it again now and then: what has been told, by kind, and what they have been asked. */
function lived(w: World, years: number): { w: World; told: Map<string, number>; cards: string[] } {
  const told = new Map<string, number>(), cards: string[] = [];
  let since = w.news.at(-1)?.id ?? 0;
  for (let day = 1; day <= years * 365 && !w.player!.gameOver; day++) {
    advanceDay(w);
    for (const { id, kind } of w.news) if (id > since) told.set(kind, (told.get(kind) ?? 0) + 1);
    since = w.news.at(-1)?.id ?? since;
    for (const motionId of [...w.attention.motionIds]) applyCommand(w, { c: 'castVote', motionId, vote: 'yes' });
    for (const card of Object.values(w.player!.lifeCards)) {
      const { options } = lifeCardViews(w, w.playerId!).find(({ id }) => id === card.id)!, open = options.filter(({ block }) => block === null);
      cards.push(card.defId);
      expect(applyCommand(w, { c: 'answerLife', cardId: card.id, option: open[cards.length % open.length]!.option })).toEqual({ ok: true });
    }
    if (day % 240 === 0) {
      const again = serialize(w);
      w = deserialize(again);
      expect(serialize(w)).toBe(again);
      expect(checkInvariants(w)).toEqual([]);
    }
  }
  return { w, told, cards };
}

describe('v17-aa2cf8e.vgsave', () => {
  it('has a contract of the player’s under way, an offer on the table, and somebody hired for a company they lead', () => {
    const raw = opened(), w = deserialize(text), me = w.playerId!;
    expect(raw.version).toBe(17);
    expect(raw.pack.params.publicLife).toEqual({ ...PUBLIC_LIFE_FOR_OLD_GAMES, reach: 'world' });
    expect(raw.pack.lifeEvents.slice(-2)).toEqual(PUBLIC_CARDS_FOR_OLD_GAMES);
    const { deals, offers } = publicLifeView(w, me)!;
    expect([deals.length, offers.length]).toEqual([1, 1]);
    expect(lifeCardViews(w, me).map(({ offer }) => offer?.payM)).toEqual([offers[0]!.payM]);
    const own = w.companyIds.map((id) => w.companies[id]!).find((c) => c.ceoId === me)!;
    expect(facesOf(own).filter(({ personId }) => personId !== me)).toHaveLength(1);
  });

  it('keeps everything there was, and has only what is new besides', () => {
    const { pack: { params, ...pack }, version, ...others } = opened(), w = deserialize(text);
    expect([version, w.version, SAVE_VERSION]).toEqual([17, 18, 18]);
    expect({ ...w, pack: null, version: null }).toEqual({ ...others, pack: null, version: null });
    expect(w.pack).toEqual({ ...pack, lifeEvents: [...pack.lifeEvents, ...PUBLIC_CARDS.slice(2)], params: { ...params, publicLife: { ...PUBLIC_NUMBERS.publicLife, reach: 'world' } } });
    // All that a game begun today has.
    const today = loadDataPack(rawFittizioIt);
    expect(w.pack.params.publicLife).toEqual(today.params.publicLife);
    expect(w.pack.lifeEvents).toEqual(today.lifeEvents);
    expect(checkInvariants(w)).toEqual([]);
    expect(serialize(deserialize(serialize(w)))).toBe(serialize(w));
  });

  it('takes the offer that was open, and goes on for twelve years with all there is: invitations, what is said, what happens to the others', () => {
    const w = deserialize(text), me = w.playerId!, [card] = Object.values(w.player!.lifeCards);
    expect(applyCommand(w, { c: 'answerLife', cardId: card!.id, option: 2 })).toEqual({ ok: true });
    expect(facedBy(w, me)).toHaveLength(2);
    const { w: later, told, cards } = lived(w, 12);
    expect(later.day - deserialize(text).day).toBe(12 * 365);
    const themes = new Set(cards.map((defId) => { const def = lifeDefOf(later, { defId })!; return def.needs.includes('offerWaits') ? 'offers' : def.facts !== undefined ? 'said' : def.theme === 'public' ? 'known' : 'other'; }));
    expect([...themes]).toEqual(expect.arrayContaining(['offers', 'known']));
    expect(told.get('publicTalk') ?? 0).toBeGreaterThan(0);
    expect(told.get('publicPrize') ?? 0).toBeGreaterThan(0);
    expect(() => talkView(later, me)).not.toThrow();
  }, 240_000);
});

it('a game of version 16 passes through both steps, and public life in it is of who is played alone', () => {
  const w = deserialize(read('v16-dab9501.vgsave'));
  expect(w.version).toBe(SAVE_VERSION);
  expect(w.pack.params.publicLife).toEqual({ ...loadDataPack(rawFittizioIt).params.publicLife, reach: 'player' });
  expect(applyCommand(w, { c: 'setProfile', presence: 'bold', care: 'self' })).toEqual({ ok: true });
  const { told } = lived(w, 6);
  expect(told.get('publicPrize')).toBeUndefined();
}, 240_000);

it('gives old games the numbers and the cards of the pack as they were', () => {
  // While the second half is not published, the two go together: whoever changes publicLife.json or publicEvents.json changes the copy too, in the step it belongs to.
  expect(loadDataPack(rawFittizioIt).params.publicLife).toEqual(rawPublicLife);
  // In them it is of who is played alone, as soon as it is of everybody in a new one.
  expect(PUBLIC_NUMBERS.publicLife).toEqual({ ...rawPublicLife, reach: rawPublicLife.reach === 'world' ? 'player' : 'none' });
  expect(PUBLIC_CARDS).toEqual(rawPublicCards);
});
